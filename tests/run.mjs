// Unit tests for the pure helpers, without a test framework or a bundler.
//
// The app's modules are ESM inside a CommonJS package, so Node cannot import the
// `.js` files directly. This runner copies the pure modules to `.generated/*.mjs`
// (same text, importable extension) and then exercises them.
//
//   npm test        or        node tests/run.mjs

import assert from 'node:assert/strict'
import { copyFile, mkdir, rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = dirname(here)
const generated = join(here, '.generated')

const modules = ['serverUrl', 'errors']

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

const { compareVersions, isLocalHostname, normalizeServerUrl } = await import(pathToFileURL(join(generated, 'serverUrl.mjs')))
const { describeApiError, hostMatches } = await import(pathToFileURL(join(generated, 'errors.mjs')))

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

await rm(generated, { recursive: true, force: true })

console.log('')
console.log(`${passed} passed, ${failures} failed`)

if (failures)
	process.exit(1)
