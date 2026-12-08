import { useMemo } from 'react'
import PropTypes from 'prop-types'
import t from 't'
import { Alert } from 'react-native'
import { useTheme } from 'styled-components/native'
import { WebView } from 'react-native-webview'
import { API_ENDPOINT_URL, APP_BASE_URL } from 'data/constants/app'

// Boond: collection icons come from the server's catalog, exactly like the web
// client's picker. Two kinds of icons exist there:
//   - font packs (glyph + woff2), which the RN text layer cannot render;
//   - SVG packs, served as image URLs (`png`).
// Both are unnecessary to keep around in a WebView UI, but rendering them needs
// a browser, so the picker runs in one. Selecting an icon rasterizes it to a
// 128x128 PNG and uploads it as the collection cover: covers must be http(s)
// URLs, the media validator rejects data: URLs, and Android's image pipeline
// cannot decode SVG.
//
// The document is loaded with `baseUrl` set to the server origin on purpose:
// inline HTML otherwise has a null origin, so cookies are withheld and CORS
// blocks the catalog search, the pack fonts and the upload.
const html = ({ api, collectionId, colors, labels }) => `<!doctype html>
<html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>
:root{color-scheme:${colors.dark ? 'dark' : 'light'}}
*{box-sizing:border-box}
html,body{margin:0;padding:0;height:100%;background:${colors.background};color:${colors.text};font:15px -apple-system,Roboto,sans-serif;-webkit-tap-highlight-color:transparent}
#wrap{display:flex;flex-direction:column;height:100%}
#bar{display:flex;align-items:center;gap:8px;padding:8px 12px 12px}
#search{flex:1;display:flex;align-items:center;gap:8px;height:40px;padding:0 10px;border-radius:12px;background:${colors.field}}
#search svg{flex:none;opacity:.5}
#q{flex:1;min-width:0;border:0;background:transparent;color:${colors.text};font:16px -apple-system,Roboto,sans-serif;outline:none;padding:0}
#q::-webkit-search-cancel-button{display:none}
#x{border:0;background:transparent;color:${colors.text};opacity:.5;font-size:18px;line-height:1;padding:4px 2px;display:none}
#remove{border:0;background:transparent;color:${colors.accent};font-size:16px;padding:6px 2px}
#scroll{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding-bottom:32px}
h3{margin:20px 16px 10px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.08em;opacity:.5}
.grid{display:grid;grid-template-columns:repeat(5,1fr);gap:2px;padding:0 8px}
.cell{display:flex;align-items:center;justify-content:center;padding:8px 0;border-radius:10px}
.cell:active{opacity:.55}
.cell img,.cell i{display:block;width:44px;height:44px;object-fit:contain;font-size:38px;line-height:44px;text-align:center;font-style:normal;color:${colors.text}}
#hint{padding:32px 20px;text-align:center;opacity:.5;font-size:14px}
#busy{position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:${colors.background}cc;font-size:15px}
</style></head>
<body>
<div id="wrap">
  <div id="bar">
    <div id="search">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="${colors.text}" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"></circle><line x1="20" y1="20" x2="16.65" y2="16.65"></line></svg>
      <input id="q" type="search" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${labels.search}">
      <button id="x" type="button">&times;</button>
    </div>
    <button id="remove" type="button">${labels.reset}</button>
  </div>
  <div id="scroll"></div>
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

// The catalog's image URLs point at the API origin, which is the same origin as
// this document on a normal single-host deployment. Only ask for CORS when it
// really is cross-origin: a crossOrigin request without an ACAO header would
// fail to load at all, while a plain <img> still displays it.
function sameOrigin(url){
  try{ return new URL(url, location.href).origin === location.origin }catch(e){ return false }
}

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

function makeCell(icon){
  const cell = el('div','cell');
  cell.title = icon.title || icon.key || '';

  if (icon.png){
    const img = document.createElement('img');
    img.loading = 'lazy';
    img.decoding = 'async';
    img.alt = '';
    if (sameOrigin(icon.png))
      img.crossOrigin = 'anonymous';
    img.src = icon.png;
    cell.appendChild(img);
  }else if (icon.glyph && icon.pack){
    const glyph = el('i','',icon.glyph);
    glyph.style.fontFamily = '"' + family(icon.pack) + '"';
    cell.appendChild(glyph);
    loadFont(icon.pack);
  }else{
    return null;
  }

  cell.addEventListener('click', ()=>pick(icon));
  return cell;
}

async function search(q){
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

  const scroll = document.getElementById('scroll');
  scroll.innerHTML = '';

  let shown = 0;
  for (const group of items){
    if (!group.icons || !group.icons.length) continue;
    const grid = el('div','grid');
    for (const icon of group.icons){
      const cell = makeCell(icon);
      if (cell){ grid.appendChild(cell); shown++ }
    }
    if (!grid.children.length) continue;
    scroll.appendChild(el('h3','',group.title));
    scroll.appendChild(grid);
  }

  if (!shown) showMessage(q ? LABELS.empty : LABELS.hint);
}

function loadImage(url){
  return new Promise((resolve, reject)=>{
    const img = new Image();
    if (sameOrigin(url))
      img.crossOrigin = 'anonymous';
    img.onload = ()=>resolve(img);
    img.onerror = ()=>reject(new Error('could not load icon'));
    img.src = url;
  });
}

function upload(blob){
  const form = new FormData();
  form.append('cover', blob, 'icon.png');
  return fetch(API + 'collection/' + COLLECTION_ID + '/cover', {method:'PUT', body:form, credentials:'include'})
    .then(async r=>{
      const j = await r.json().catch(()=>({}));
      if (!r.ok || !j.result) throw new Error(j.errorMessage || j.error || ('HTTP ' + r.status));
      return (j.item && j.item.cover && j.item.cover[0]) || '';
    });
}

async function pick(icon){
  if (!COLLECTION_ID || COLLECTION_ID <= 0){
    post({type:'error', message:LABELS.saveFirst});
    return
  }

  const busy = document.getElementById('busy');
  busy.style.display = 'flex';
  try{
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0,0,size,size);

    if (icon.png){
      const img = await loadImage(icon.png);
      ctx.drawImage(img, 0, 0, size, size);
    }else{
      await loadFont(icon.pack);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '112px "' + family(icon.pack) + '"';
      ctx.fillStyle = '#000';
      ctx.fillText(icon.glyph, size/2, size/2 + 4);
    }

    const blob = await new Promise(resolve=>canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('could not rasterize icon');

    post({type:'select', cover: await upload(blob)});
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
const input = document.getElementById('q');
const clear = document.getElementById('x');

input.addEventListener('input', (e)=>{
  const q = e.target.value.trim();
  clear.style.display = q ? 'block' : 'none';
  clearTimeout(timer);
  timer = setTimeout(()=>search(q), 300);
});

clear.addEventListener('click', ()=>{
  //cancel the debounce first: a search queued by the previous keystroke would
  //run after the clear and leave the pane on "Searching..."
  clearTimeout(timer);
  input.value = '';
  clear.style.display = 'none';
  search('');
  input.focus();
});

document.getElementById('remove').addEventListener('click', reset);

search('');
</script>
</body></html>`

function CollectionCovers({ route: { params = {} }, navigation }) {
	const theme = useTheme()

	const source = useMemo(()=>{
		const colors = {
			dark: !!theme.dark,
			background: theme.background.regular,
			field: theme.background.alternative || theme.background.regular,
			text: theme.text.regular,
			accent: theme.color.accent
		}
		const labels = {
			search: t.s('search') || 'Search',
			reset: t.s('remove') || 'Delete',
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
	}, [theme.dark, theme.background.regular, theme.background.alternative, theme.text.regular, theme.color.accent, params._id])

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
