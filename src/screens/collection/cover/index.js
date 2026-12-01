import { useMemo } from 'react'
import PropTypes from 'prop-types'
import t from 't'
import { Alert } from 'react-native'
import { useTheme } from 'styled-components/native'
import { WebView } from 'react-native-webview'
import { API_ENDPOINT_URL, APP_BASE_URL } from 'data/constants/app'

// Boond: collection icons live in the server's icon catalog (the same picker the
// web client uses). The glyphs are WOFF2 fonts served by the server, which the
// RN text layer cannot load, so the picker runs inside a WebView: it searches
// /v1/collections/covers, renders the glyphs with the pack fonts, rasterizes the
// chosen glyph to a PNG and uploads it as the collection cover.
//
// The WebView is loaded with `baseUrl` set to the server origin on purpose: a
// document loaded from inline HTML otherwise has a `null` origin, so the
// session is not sent and the browser blocks the catalog search, the pack fonts
// and the cover upload (the server only allows its configured origins in CORS).
const html = ({ api, collectionId, colors, labels }) => `<!doctype html>
<html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>
:root{color-scheme:${colors.dark ? 'dark' : 'light'}}
*{box-sizing:border-box}
html,body{margin:0;padding:0;height:100%;background:${colors.background};color:${colors.text};font:15px -apple-system,Roboto,sans-serif}
#wrap{display:flex;flex-direction:column;height:100%}
#bar{padding:10px 12px;display:flex;gap:8px;align-items:center;border-bottom:1px solid ${colors.border}}
#q{flex:1;min-width:0;height:38px;padding:0 12px;border-radius:10px;border:1px solid ${colors.border};background:transparent;color:${colors.text};font-size:15px;outline:none}
#clear{border:0;background:transparent;color:${colors.accent};font-size:15px;padding:8px}
#scroll{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding-bottom:24px}
h3{margin:16px 12px 6px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.06em;opacity:.55}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(52px,1fr));gap:6px;padding:0 10px}
.icon{display:flex;align-items:center;justify-content:center;height:52px;border-radius:10px;cursor:pointer;background:${colors.card};overflow:hidden}
.icon:active{opacity:.6}
.icon i{font-size:28px;line-height:1;font-style:normal;font-family:var(--f)}
#hint{padding:28px 16px;text-align:center;opacity:.5;font-size:14px}
#busy{position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:${colors.background}cc;font-size:15px}
</style></head>
<body>
<div id="wrap">
  <div id="bar">
    <input id="q" type="search" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${labels.search}">
    <button id="clear" type="button">${labels.reset}</button>
  </div>
  <div id="scroll"><div id="hint">${labels.hint}</div></div>
</div>
<div id="busy">${labels.saving}</div>
<script>
const API = ${JSON.stringify(api)};
const COLLECTION_ID = ${JSON.stringify(collectionId)};
const LABELS = ${JSON.stringify(labels)};
const fonts = new Map();
const post = (msg)=>window.ReactNativeWebView.postMessage(JSON.stringify(msg));
const el = (tag, cls, text)=>{const n=document.createElement(tag); if(cls) n.className=cls; if(text!=null) n.textContent=text; return n;};

function family(pack){ return 'boond-icon-' + pack }
function loadFont(pack){
  if (fonts.has(pack)) return fonts.get(pack);
  const p = (async()=>{
    try{
      const face = new FontFace(family(pack), 'url(' + API + 'icons/font/' + encodeURIComponent(pack) + ')');
      document.fonts.add(face);
      await face.load();
      return true;
    }catch(e){ return false }
  })();
  fonts.set(pack, p);
  return p;
}

function showMessage(text){
  const scroll = document.getElementById('scroll');
  scroll.innerHTML = '';
  const hint = el('div','',text);
  hint.id = 'hint';
  scroll.appendChild(hint);
}

async function search(q){
  const scroll = document.getElementById('scroll');
  if (!q){ showMessage(LABELS.hint); return }
  showMessage(LABELS.loading);

  let items = [];
  try{
    const r = await fetch(API + 'collections/covers/' + encodeURIComponent(q), {credentials:'include'});
    if (!r.ok){
      const j = await r.json().catch(()=>({}));
      showMessage(LABELS.failed + ' (' + (j.errorMessage || j.error || r.status) + ')');
      return;
    }
    const j = await r.json();
    if (j && Array.isArray(j.items)) items = j.items;
  }catch(e){
    showMessage(LABELS.failed + ' (' + (e && e.message || e) + ')');
    return;
  }

  if (q !== document.getElementById('q').value.trim()) return;
  scroll.innerHTML = '';
  if (!items.length){ showMessage(LABELS.empty); return }

  for (const group of items){
    if (!group.icons || !group.icons.length) continue;
    scroll.appendChild(el('h3','',group.title));
    const grid = el('div','grid');
    for (const icon of group.icons){
      const cell = el('div','icon');
      cell.title = icon.title || icon.key || '';
      cell.style.setProperty('--f', '"' + family(icon.pack) + '"');
      cell.appendChild(el('i','',icon.glyph));
      cell.addEventListener('click', ()=>pick(icon));
      grid.appendChild(cell);
      loadFont(icon.pack);
    }
    scroll.appendChild(grid);
  }
}

async function pick(icon){
  if (!COLLECTION_ID || COLLECTION_ID <= 0){
    post({type:'error', message:LABELS.saveFirst});
    return
  }

  const busy = document.getElementById('busy');
  busy.style.display = 'flex';
  try{
    await loadFont(icon.pack);
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0,0,size,size);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '112px "' + family(icon.pack) + '"';
    ctx.fillStyle = '#000';
    ctx.fillText(icon.glyph, size/2, size/2 + 4);
    const blob = await new Promise(resolve=>canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('could not rasterize icon');

    const form = new FormData();
    form.append('cover', blob, 'icon.png');
    const r = await fetch(API + 'collection/' + COLLECTION_ID + '/cover', {method:'PUT', body:form, credentials:'include'});
    const j = await r.json().catch(()=>({}));
    if (!r.ok || !j.result) throw new Error(j.errorMessage || j.error || ('HTTP ' + r.status));
    post({type:'select', cover:(j.item && j.item.cover && j.item.cover[0]) || ''});
  }catch(e){
    post({type:'error', message: String(e && e.message || e)});
  }finally{
    busy.style.display = 'none';
  }
}

async function reset(){
  if (!COLLECTION_ID || COLLECTION_ID <= 0){ post({type:'select', cover:''}); return }
  const busy = document.getElementById('busy');
  busy.style.display = 'flex';
  try{
    const r = await fetch(API + 'collection/' + COLLECTION_ID, {
      method:'PUT', credentials:'include',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({cover:[]})
    });
    const j = await r.json().catch(()=>({}));
    if (!r.ok || !j.result) throw new Error(j.errorMessage || j.error || ('HTTP ' + r.status));
    post({type:'select', cover:''});
  }catch(e){
    post({type:'error', message: String(e && e.message || e)});
  }finally{
    busy.style.display = 'none';
  }
}

let timer = null;
document.getElementById('q').addEventListener('input', (e)=>{
  const q = e.target.value.trim();
  clearTimeout(timer);
  timer = setTimeout(()=>search(q), 300);
});
document.getElementById('clear').addEventListener('click', reset);
</script>
</body></html>`

function CollectionCovers({ route: { params = {} }, navigation }) {
	const theme = useTheme()

	const source = useMemo(()=>{
		const colors = {
			dark: !!theme.dark,
			background: theme.background.regular,
			card: theme.background.alternative || theme.background.regular,
			text: theme.text.regular,
			border: theme.color.border,
			accent: theme.color.accent
		}
		const labels = {
			search: t.s('search') || 'Search',
			reset: t.s('remove') || 'Remove',
			hint: 'Search an icon to get started',
			loading: 'Searching…',
			empty: 'No icons found',
			failed: 'Search failed',
			saving: 'Saving…',
			saveFirst: 'Save the collection first, then choose its icon'
		}
		return {
			html: html({
				api: API_ENDPOINT_URL,
				collectionId: params._id,
				colors,
				labels
			}),
			baseUrl: APP_BASE_URL
		}
	}, [theme.dark, theme.background.regular, theme.background.alternative, theme.text.regular, theme.color.border, theme.color.accent, params._id])

	const onMessage = ({ nativeEvent })=>{
		let msg = {}
		try{ msg = JSON.parse(nativeEvent.data) }catch(e){ return }

		if (msg.type == 'error'){
			Alert.alert(t.s('error'), msg.message)
			return
		}

		if (msg.type == 'select'){
			params.onChange && params.onChange({ cover: msg.cover ? [msg.cover] : [] })
			navigation.goBack()
		}
	}

	return (
		<WebView
			originWhitelist={['*']}
			source={source}
			onMessage={onMessage}
			javaScriptEnabled
			domStorageEnabled
			mixedContentMode='compatibility'
			setSupportMultipleWindows={false}
			style={{ flex: 1 }} />
	)
}

CollectionCovers.options = {
	animation: 'fade',
	title: t.s('icon')
}

CollectionCovers.propTypes = {
	route: PropTypes.shape({
		params: PropTypes.shape({
			_id: PropTypes.number,
			onChange: PropTypes.func
		})
	})
}

export default CollectionCovers
