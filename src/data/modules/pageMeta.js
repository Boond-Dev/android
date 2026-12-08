// Page metadata, extracted on the phone.
//
// The self-hosted server has no HTML parser: its /v1/import/url/parse answers with a
// title built from the URL path and nothing else. So the app fetches the page itself
// (through the phone's network, VPN included) and sends the title, excerpt, cover and
// media along with the bookmark - the server then stores them like any other field.
//
// Pure functions over strings plus one fetch, so it is unit tested in tests/run.mjs.

const MAX_HTML = 512 * 1024
const MAX_TITLE = 512
const MAX_EXCERPT = 1000

// A plain mobile browser UA: some sites serve no Open Graph tags to unknown clients.
const USER_AGENT = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36'

const NAMED_ENTITIES = {
	amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
	ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘',
	rdquo: '”', ldquo: '“', laquo: '«', raquo: '»', middot: '·',
	bull: '•', deg: '°', copy: '©', reg: '®', trade: '™', euro: '€',
	pound: '£', yen: '¥', cent: '¢', sect: '§', para: '¶', times: '×',
	divide: '÷', plusmn: '±', frac12: '½', frac14: '¼', frac34: '¾',
	eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç', uuml: 'ü',
	ouml: 'ö', auml: 'ä', szlig: 'ß', ntilde: 'ñ', aacute: 'á',
	iacute: 'í', oacute: 'ó', uacute: 'ú', shy: ''
}

export function decodeEntities(text) {
	return String(text || '')
		.replace(/&#x([0-9a-f]+);/gi, (m, hex)=>{
			try { return String.fromCodePoint(parseInt(hex, 16)) } catch (e) { return m }
		})
		.replace(/&#(\d+);/g, (m, dec)=>{
			try { return String.fromCodePoint(parseInt(dec, 10)) } catch (e) { return m }
		})
		.replace(/&([a-z][a-z0-9]*);/gi, (m, name)=>{
			const value = NAMED_ENTITIES[name.toLowerCase()]
			return value === undefined ? m : value
		})
}

// Control characters and zero-width marks would break the list UI, so drop them.
function stripInvisible(text) {
	let out = ''
	for (const char of String(text || '')) {
		const code = char.codePointAt(0)

		//zero-width marks carry no meaning: drop them
		if ((code >= 0x200b && code <= 0x200f) || code == 0xfeff)
			continue

		//tabs and newlines separate words, so keep the separation
		if (code < 0x20 || (code >= 0x7f && code <= 0x9f)) {
			out += ' '
			continue
		}

		out += char
	}
	return out
}

function clean(text) {
	return stripInvisible(decodeEntities(text))
		.replace(/\s+/g, ' ')
		.trim()
}

function clip(text, max) {
	const value = clean(text)
	return value.length > max ? value.slice(0, max - 1).trimEnd() + '…' : value
}

function parseAttributes(tag) {
	const attributes = {}
	const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/g
	let m
	while ((m = re.exec(tag))) {
		const name = m[1].toLowerCase()
		const value = m[3] !== undefined ? m[3] : (m[4] !== undefined ? m[4] : m[5])
		if (!(name in attributes))
			attributes[name] = value
	}
	return attributes
}

// <meta>/<link>/<title> out of the document, without a full HTML parser.
function scan(html) {
	const meta = {}
	const links = []
	let title = ''

	const withoutNoise = String(html || '')
		.replace(/<!--[\s\S]*?-->/g, ' ')
		.replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
		.replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
		.replace(/<noscript\b[\s\S]*?<\/noscript>/gi, ' ')

	const titleMatch = withoutNoise.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)
	if (titleMatch)
		title = titleMatch[1]

	const metaRe = /<meta\b[^>]*>/gi
	let m
	while ((m = metaRe.exec(withoutNoise))) {
		const attributes = parseAttributes(m[0])
		const key = (attributes.property || attributes.name || attributes.itemprop || '').toLowerCase()
		if (key && attributes.content !== undefined && !(key in meta))
			meta[key] = attributes.content
	}

	const linkRe = /<link\b[^>]*>/gi
	while ((m = linkRe.exec(withoutNoise))) {
		const attributes = parseAttributes(m[0])
		if (attributes.rel && attributes.href)
			links.push({ rel: attributes.rel.toLowerCase(), href: attributes.href, sizes: attributes.sizes || '' })
	}

	// JSON-LD occasionally carries the only description a page has
	let jsonLd = null
	const ldRe = /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
	while ((m = ldRe.exec(String(html || '')))) {
		try {
			const data = JSON.parse(m[1])
			const first = Array.isArray(data) ? data[0] : data
			if (first && typeof first == 'object' && (first.headline || first.name || first.description))
				jsonLd = jsonLd || first
		} catch (e) {}
	}

	return { meta, links, title, jsonLd }
}

function absolute(value, baseUrl) {
	const raw = clean(value)
	if (!raw)
		return ''

	try {
		return new URL(raw, baseUrl).toString()
	} catch (e) {
		return ''
	}
}

// The server only stores https media, so an http image is dropped unless the page
// itself is https and the image can be upgraded safely (same host).
function storableImage(value, baseUrl, pageUrl) {
	const url = absolute(value, baseUrl)
	if (!url)
		return ''

	if (url.startsWith('https://'))
		return url

	try {
		const image = new URL(url)
		const page = new URL(pageUrl)

		//only a page served over https can be assumed to have an https image host
		if (image.protocol == 'http:' && page.protocol == 'https:' && image.hostname == page.hostname)
			return 'https://' + url.slice('http://'.length)
	} catch (e) {}

	return ''
}

function pickType(meta, contentType) {
	const type = String(contentType || '').toLowerCase()
	if (type.startsWith('image/'))
		return 'image'
	if (type.startsWith('video/'))
		return 'video'
	if (type.startsWith('audio/'))
		return 'audio'

	const og = String(meta['og:type'] || '').toLowerCase()
	if (og.startsWith('article') || og == 'news')
		return 'article'
	if (og.startsWith('video'))
		return 'video'
	if (og.startsWith('music') || og.startsWith('audio'))
		return 'audio'
	if (og.startsWith('image'))
		return 'image'
	if (og.startsWith('book'))
		return 'link'

	return 'link'
}

// Pure: HTML in, metadata out. `pageUrl` resolves relative links and is what the
// server stores as the canonical address.
export function parsePageMeta(html, pageUrl, contentType) {
	const { meta, links, title, jsonLd } = scan(html)

	const titleText =
		meta['og:title'] ||
		meta['twitter:title'] ||
		title ||
		(jsonLd && (jsonLd.headline || jsonLd.name)) ||
		''

	const excerptText =
		meta['og:description'] ||
		meta['twitter:description'] ||
		meta['description'] ||
		(jsonLd && jsonLd.description) ||
		''

	const imageValue =
		meta['og:image:secure_url'] ||
		meta['og:image'] ||
		meta['og:image:url'] ||
		meta['twitter:image'] ||
		meta['twitter:image:src'] ||
		(links.find(link=>link.rel == 'image_src') || {}).href ||
		(jsonLd && (typeof jsonLd.image == 'string' ? jsonLd.image : (jsonLd.image && jsonLd.image.url))) ||
		''

	const canonicalLink = (links.find(link=>link.rel == 'canonical') || {}).href
	const canonical = absolute(canonicalLink, pageUrl) || pageUrl
	const image = storableImage(imageValue, pageUrl, pageUrl)
	const type = pickType(meta, contentType)

	const published =
		meta['article:published_time'] ||
		meta['og:article:published_time'] ||
		meta['datepublished'] ||
		(jsonLd && (jsonLd.datePublished || jsonLd.dateCreated)) ||
		''

	const author =
		meta['article:author'] ||
		meta['author'] ||
		(jsonLd && (typeof jsonLd.author == 'string' ? jsonLd.author : (jsonLd.author && jsonLd.author.name))) ||
		''

	const siteName = meta['og:site_name'] || ''

	const media = []
	if (image)
		media.push({ link: image, type: 'image' })
	if (type == 'video' && meta['og:video'])
		media.push({ link: absolute(meta['og:video'], pageUrl), type: 'video' })

	return {
		link: canonical,
		title: clip(titleText, MAX_TITLE),
		excerpt: clip(excerptText, MAX_EXCERPT),
		cover: image,
		media: media.filter(item=>item.link),
		type,
		siteName: clip(siteName, 200),
		published: clean(published).slice(0, 40),
		author: clip(author, 200)
	}
}

// Fetch through the phone and parse. Throws on network failure or a non-HTML
// answer, so callers can fall back to the server's (poor) parse.
export async function fetchPageMeta(link, options = {}) {
	const { timeout = 12000, maxBytes = MAX_HTML } = options

	const abort = new AbortController()
	const timer = setTimeout(()=>abort.abort(), timeout)

	try {
		const res = await fetch(link, {
			headers: {
				'User-Agent': USER_AGENT,
				'Accept': 'text/html,application/xhtml+xml,image/*;q=0.8,*/*;q=0.5',
				'Accept-Language': 'en;q=0.9,*;q=0.5'
			},
			redirect: 'follow',
			signal: abort.signal
		})

		if (!res.ok)
			throw new Error(`HTTP ${res.status}`)

		const finalUrl = res.url || link
		const contentType = (res.headers.get('Content-Type') || '').toLowerCase()

		//a direct image link is its own cover
		if (contentType.startsWith('image/'))
			return {
				link: finalUrl,
				title: '',
				excerpt: '',
				cover: finalUrl,
				media: [{ link: finalUrl, type: 'image' }],
				type: 'image'
			}

		if (contentType && !/text\/html|application\/xhtml\+xml/.test(contentType))
			throw new Error(`unsupported content type ${contentType}`)

		let html = await res.text()
		if (html.length > maxBytes)
			html = html.slice(0, maxBytes)

		return { ...parsePageMeta(html, finalUrl, contentType), link: finalUrl }
	} finally {
		clearTimeout(timer)
	}
}

// Never throws: callers fall back to the server's parse when the phone cannot
// read the page (offline, paywall, JS-only, non-HTML).
export async function safePageMeta(link, options) {
	try {
		return await fetchPageMeta(link, options)
	} catch (e) {
		return null
	}
}

// The subset of fields a raindrop stores, empty values omitted.
export function metaToFields(meta) {
	const fields = {}
	if (!meta)
		return fields

	if (meta.title) fields.title = meta.title
	if (meta.excerpt) fields.excerpt = meta.excerpt
	if (meta.cover) fields.cover = meta.cover
	if (meta.media && meta.media.length) fields.media = meta.media
	if (meta.type) fields.type = meta.type

	return fields
}
