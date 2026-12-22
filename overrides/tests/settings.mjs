import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

// Load pure client modules directly, regardless of package.json's module type.
async function load(name) {
	const file = new URL('../src/data/modules/' + name + '.js', import.meta.url)
	return import('data:text/javascript;base64,' + (await readFile(file)).toString('base64'))
}

const { hasNewRelease, deletionOutcome } = await load('settingsChecks')
assert.equal(hasNewRelease('v1.9.9', '1.10.0'), false)
assert.equal(hasNewRelease('1.10.0', 'v1.9.9'), true)
assert.equal(hasNewRelease('1.9.9', '1.9.9+android'), false)
assert.equal(hasNewRelease('1.9.9', '1.9.9-rc.1'), true)
assert.throws(()=>hasNewRelease('invalid', '1.0.0'))

const response = (body, type='application/json', ok=true, redirected=false)=>({
	ok, redirected,
	headers: { get: ()=>type },
	json: async ()=>JSON.parse(body)
})
assert.equal((await deletionOutcome(response('{"result":true}'))).confirmed, true)
assert.ok(!(await deletionOutcome({ ...response('{"result":true}'), url: '/login' }, '/user/remove')).confirmed)
for (const reply of [
	response('{"result":false}'), response('not json'), response('{}'),
	response('<html>Sign in</html>', 'text/html'),
	response('{"result":true}', 'application/json', false),
	response('{"result":true}', 'application/json', true, true)
]) assert.ok(!(await deletionOutcome(reply)).confirmed)

const { importTree, countBookmarks } = await load('importTree')
const tree = [{ title: 'Folder', bookmarks: Array(501).fill({ link: 'https://example.org' }), folders: [{ title: 'Nested' }] }]
assert.equal(countBookmarks(tree), 501)
for (const stop of [0, 1, 2, 3, 4, Infinity]) {
	const controller = new AbortController()
	const calls = []
	const counts = { done: 0 }
	if (!stop) controller.abort()
	const task = importTree(tree, {
		signal: controller.signal,
		counts,
		check() { if (controller.signal.aborted) throw new Error('cancelled') },
		onProgress() {},
		async request(path, options) {
			assert.equal(options.signal, controller.signal)
			assert.equal(options.retries, 0)
			calls.push(path)
			if (calls.length == stop) controller.abort()
			return { item: { _id: 7 } }
		}
	})
	if (stop == Infinity) await task
	else await assert.rejects(task, /cancelled/)
	assert.deepEqual(calls, ['collection', 'raindrops', 'raindrops', 'collection'].slice(0, stop))
	assert.equal(counts.done, stop < 2 ? 0 : stop == 2 ? 500 : 501)
}
console.log('Settings checks passed')
