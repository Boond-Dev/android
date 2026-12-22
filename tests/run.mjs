// Unit tests for the pure helpers, without a test framework or a bundler.
//
// The app's modules are ESM inside a CommonJS package, so Node cannot import the
// `.js` files directly. This runner copies the pure modules to `.generated/*.mjs`
// (same text, importable extension) and then exercises them.
//
//   npm test        or        node tests/run.mjs

import assert from 'node:assert/strict'
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = dirname(here)
const generated = join(here, '.generated')

const modules = ['serverUrl', 'errors', 'pageMeta', 'session']

let failures = 0
let passed = 0

async function check(name, fn) {
	try {
		await fn()
		passed++
		console.log(`  ok   ${name}`)
	} catch (error) {
		failures++
		console.log(`  FAIL ${name}`)
		console.log(`       ${error.message}`)
	}
}

await rm(generated, { recursive: true, force: true })
await mkdir(generated, { recursive: true })

for (const name of modules)
	await copyFile(join(root, 'src', 'data', 'modules', `${name}.js`), join(generated, `${name}.mjs`))

// The API module imports the app constants and two siblings; a copy with those
// imports made explicit can run under Node with a stubbed fetch.
async function writeTransformed(source, target, replacements) {
	let text = await readFile(join(root, source), 'utf8')
	for (const [from, to] of replacements)
		text = text.split(from).join(to)
	await writeFile(join(generated, target), text)
}

await writeTransformed('src/data/constants/app.js', 'app.mjs', [
	["from 'data/modules/serverUrl'", "from './serverUrl.mjs'"]
])
await copyFile(join(root, 'src', 'data', 'modules', 'error.js'), join(generated, 'error.mjs'))
await copyFile(join(root, 'src', 'data', 'modules', 'headers.js'), join(generated, 'headers.mjs'))
await writeTransformed('src/data/modules/nativeFetch.js', 'nativeFetch.mjs', [
	["from 'data/constants/app'", "from './app.mjs'"],
	["from './errors'", "from './errors.mjs'"],
	["from './headers'", "from './headers.mjs'"],
	["from './session'", "from './session.mjs'"]
])
await writeTransformed('src/data/modules/api.js', 'api.mjs', [
	["from './session'", "from './session.mjs'"],
	["from '../constants/app'", "from './app.mjs'"],
	["from './error'", "from './error.mjs'"],
	["from './headers'", "from './headers.mjs'"]
])

const { compareVersions, isLocalHostname, normalizeServerUrl } = await import(pathToFileURL(join(generated, 'serverUrl.mjs')))
const { describeApiError, hostMatches } = await import(pathToFileURL(join(generated, 'errors.mjs')))
const { decodeEntities, metaToFields, parsePageMeta } = await import(pathToFileURL(join(generated, 'pageMeta.mjs')))

console.log('serverUrl')

await check('adds https and trims paths', ()=>{
	assert.equal(normalizeServerUrl('boond.example.com'), 'https://boond.example.com')
	assert.equal(normalizeServerUrl('  https://boond.example.com/  '), 'https://boond.example.com')
	assert.equal(normalizeServerUrl('https://boond.example.com/boond/'), 'https://boond.example.com/boond')
	assert.equal(normalizeServerUrl('https://boond.example.com/v1/'), 'https://boond.example.com')
	assert.equal(normalizeServerUrl('https://boond.example.com/boond/v1'), 'https://boond.example.com/boond')
})

await check('rejects nonsense', ()=>{
	assert.throws(()=>normalizeServerUrl(''), /Enter your Boond server address/)
	assert.throws(()=>normalizeServerUrl('ftp://example.com'), /must start with http/)
	assert.throws(()=>normalizeServerUrl('javascript://example.com'), /must start with http/)
})

await check('release builds refuse plain http except on a local network', ()=>{
	assert.equal(normalizeServerUrl('http://localhost:8080', false), 'http://localhost:8080')
	assert.equal(normalizeServerUrl('http://10.0.2.2:3000', false), 'http://10.0.2.2:3000')
	assert.equal(normalizeServerUrl('http://nas.local', false), 'http://nas.local')
	assert.throws(()=>normalizeServerUrl('http://boond.example.com', false), /Use https/)
	assert.equal(normalizeServerUrl('http://boond.example.com', true), 'http://boond.example.com')
})

await check('isLocalHostname', ()=>{
	assert.equal(isLocalHostname('localhost'), true)
	assert.equal(isLocalHostname('127.0.0.1'), true)
	assert.equal(isLocalHostname('10.0.2.2'), true)
	assert.equal(isLocalHostname('box.local'), true)
	assert.equal(isLocalHostname('boond.example.com'), false)
})

await check('compareVersions orders numerically', ()=>{
	assert.equal(compareVersions('0.16.9', '0.17.0'), -1)
	assert.equal(compareVersions('0.17.0', '0.16.9'), 1)
	assert.equal(compareVersions('v0.17.0', '0.17.0'), 0)
	assert.equal(compareVersions('10.0.0', '9.9.9'), 1)
	assert.equal(compareVersions('0.9', '0.9.0'), 0)
})

console.log('errors')

await check('hostMatches only accepts the server host and its subdomains', ()=>{
	assert.equal(hostMatches('https://boond.example.com/collection/1', 'boond.example.com'), true)
	assert.equal(hostMatches('https://app.boond.example.com/x', 'boond.example.com'), true)
	assert.equal(hostMatches('https://evil.example/?x=boond.example.com', 'boond.example.com'), false)
	assert.equal(hostMatches('https://notboond.example.com', 'boond.example.com'), false)
	assert.equal(hostMatches('not a url', 'boond.example.com'), false)
	assert.equal(hostMatches('https://boond.example.com', ''), false)
})

await check('describeApiError prefers the server message', ()=>{
	assert.equal(describeApiError({ errorMessage: 'Invalid password' }, 401), 'Invalid password')
	assert.equal(describeApiError({ error: 'csrf' }, 403), 'csrf')
	assert.equal(describeApiError({}, 401), 'Your session expired. Sign in again.')
	assert.equal(describeApiError({}, 502), 'The server had a problem. Try again.')
	assert.equal(describeApiError(null, 418), 'HTTP 418')
})

console.log('pageMeta')

await check('reads Open Graph tags', ()=>{
	const meta = parsePageMeta(`
		<html><head>
			<title>Fallback title</title>
			<meta property="og:title" content="The real &amp; proper title">
			<meta property="og:description" content="A short summary.">
			<meta property="og:image" content="https://cdn.example.com/cover.jpg">
			<meta property="og:type" content="article">
			<meta property="og:site_name" content="Example">
			<link rel="canonical" href="https://example.com/canonical">
		</head><body></body></html>`, 'https://example.com/post')

	assert.equal(meta.title, 'The real & proper title')
	assert.equal(meta.excerpt, 'A short summary.')
	assert.equal(meta.cover, 'https://cdn.example.com/cover.jpg')
	assert.equal(meta.type, 'article')
	assert.equal(meta.siteName, 'Example')
	assert.equal(meta.link, 'https://example.com/canonical')
	assert.deepEqual(meta.media, [{ link: 'https://cdn.example.com/cover.jpg', type: 'image' }])
})

await check('falls back to <title> and meta description', ()=>{
	const meta = parsePageMeta('<html><head><title>  Plain   title </title><meta name="description" content="Desc here"></head></html>', 'https://example.com/')
	assert.equal(meta.title, 'Plain title')
	assert.equal(meta.excerpt, 'Desc here')
	assert.equal(meta.type, 'link')
})

await check('resolves relative images and upgrades same-host http', ()=>{
	const relative = parsePageMeta('<meta property="og:image" content="/img/a.png">', 'https://example.com/x/y')
	assert.equal(relative.cover, 'https://example.com/img/a.png')

	const upgraded = parsePageMeta('<meta property="og:image" content="http://example.com/a.png">', 'https://example.com/x')
	assert.equal(upgraded.cover, 'https://example.com/a.png')

	const dropped = parsePageMeta('<meta property="og:image" content="http://other.example/a.png">', 'https://example.com/x')
	assert.equal(dropped.cover, '')
})

await check('ignores markup inside scripts and styles', ()=>{
	const meta = parsePageMeta('<script>var t = "<title>Not this</title>"</script><style>.x{}</style><title>Real</title>', 'https://example.com/')
	assert.equal(meta.title, 'Real')
})

await check('uses JSON-LD when no Open Graph tags exist', ()=>{
	const meta = parsePageMeta('<script type="application/ld+json">{"@type":"Article","headline":"LD title","description":"LD desc","image":"https://example.com/ld.jpg"}</script>', 'https://example.com/')
	assert.equal(meta.title, 'LD title')
	assert.equal(meta.excerpt, 'LD desc')
	assert.equal(meta.cover, 'https://example.com/ld.jpg')
})

await check('decodes entities and drops control characters', ()=>{
	assert.equal(decodeEntities('a &amp; b &#39;c&#39; &mdash; &#x27;d&#x27;'), "a & b 'c' — 'd'")
	const meta = parsePageMeta('<title>Tab\there</title>', 'https://example.com/')
	assert.equal(meta.title, 'Tab here')
})

await check('metaToFields omits empty values', ()=>{
	assert.deepEqual(metaToFields({ title: 'T', excerpt: '', cover: '', media: [], type: 'link' }), { title: 'T', type: 'link' })
	assert.deepEqual(metaToFields(null), {})
})

console.log('api')

{
	const app = await import(pathToFileURL(join(generated, 'app.mjs')))
	app.configureServer('https://example.test')

	const Api = (await import(pathToFileURL(join(generated, 'api.mjs')))).default
	const calls = []
	let behaviour = 'ok-json'

	globalThis.fetch = (url, options = {}) => {
		calls.push({ url, options })

		const signal = options.signal
		const aborted = ()=>Object.assign(new Error('Aborted'), { name: 'AbortError' })
		const answer = (status, contentType, body)=>({
			status,
			ok: status >= 200 && status < 300,
			url,
			headers: { get: ()=>contentType },
			text: async ()=>body
		})

		switch (behaviour) {
			case 'ok-json':
				return Promise.resolve(answer(200, 'application/json', JSON.stringify({ result: true, item: { _id: 1 } })))
			case 'text':
				return Promise.resolve(answer(200, 'text/plain', 'plain'))
			case 'no-content':
				return Promise.resolve(answer(204, '', ''))
			case 'html':
				return Promise.resolve(answer(200, 'text/html', '<html></html>'))
			case 'error':
				return Promise.resolve(answer(401, 'application/json', JSON.stringify({ result: false, errorMessage: 'Invalid password' })))
			case 'stall':
				//headers arrive, the body never does: the timeout has to cover it
				return new Promise((resolve, reject)=>{
					if (signal)
						signal.addEventListener('abort', ()=>reject(aborted()))

					resolve({
						status: 200,
						ok: true,
						url,
						headers: { get: ()=>'application/json' },
						text: ()=>new Promise(()=>{})
					})
				})
		}

		return Promise.reject(new Error('unknown behaviour'))
	}

	await check('a JSON answer is parsed', async ()=>{
		behaviour = 'ok-json'
		const json = await Api._get('user')
		assert.equal(json.item._id, 1)
	})

	await check('text/plain is returned as text', async ()=>{
		behaviour = 'text'
		assert.equal(await Api._get('raw'), 'plain')
	})

	await check('204 answers with an empty object', async ()=>{
		behaviour = 'no-content'
		assert.deepEqual(await Api._get('nothing'), {})
	})

	await check('HTML where JSON was expected is a readable error', async ()=>{
		behaviour = 'html'
		await assert.rejects(()=>Api._get('portal'), /something unexpected/i)
	})

	await check("the server's own error message is carried through", async ()=>{
		behaviour = 'error'
		await assert.rejects(()=>Api._post('auth/login', {}), /Invalid password/)
	})

	await check('a per-request timeout is honoured', async ()=>{
		behaviour = 'stall'
		const started = Date.now()
		await assert.rejects(()=>Api._get('slow', { timeout: 150 }), (error)=>error.status == 408)
		assert.ok(Date.now() - started < 1200)
	})

	await check('the timeout covers a stalled body', async ()=>{
		behaviour = 'stall'
		const started = Date.now()
		await assert.rejects(()=>Api._post('slow-body', {}, { timeout: 150 }, 0), (error)=>error.status == 408)
		assert.ok(Date.now() - started < 1200)
	})

	await check('a caller can disable the timeout on an upload', async ()=>{
		behaviour = 'ok-json'
		calls.length = 0
		await Api._upload('raindrop/1/cover', { cover: { uri: 'file://a.jpg' } }, { timeout: 0 })
		assert.equal(calls.length, 1)
		assert.ok(calls[0].options.body)
	})

	await check('requests identify as the native client', async ()=>{
		behaviour = 'ok-json'
		calls.length = 0
		await Api._get('user')
		assert.equal(calls[0].options.headers['X-Boond-Client'], 'android')
	})
	const { raw } = await import(pathToFileURL(join(generated, 'nativeFetch.mjs')))
	const { invalidateSession } = await import(pathToFileURL(join(generated, 'session.mjs')))
	await check('a lost acknowledgement never replays a write or prints its URL', async ()=>{
		let attempts = 0
		globalThis.fetch = async url=>{ attempts++; throw new Error(url) }
		await assert.rejects(raw('collection?private=test', { method: 'POST' }), /network request failed/i)
		assert.equal(attempts, 1)
		await assert.rejects(Api._post('raindrop?private=test'), /Could not reach the server/)
		assert.equal(attempts, 2)
	})
	await check('session changes abort active requests and suppress late results', async ()=>{
		let finish, signal
		globalThis.fetch = (url, options)=>new Promise(resolve=>{ finish = resolve; signal = options.signal })
		const pending = raw('user')
		invalidateSession()
		assert.equal(signal.aborted, true)
		finish({ ok: true })
		await assert.rejects(pending, /cancelled/)
	})
}

await rm(generated, { recursive: true, force: true })

for (const suite of ['settings', 'search', 'share', 'session'])
	await check(suite + ' regression suite', ()=>import('./' + suite + '.mjs'))

console.log('')
console.log(`${passed} passed, ${failures} failed`)

if (failures)
	process.exit(1)
