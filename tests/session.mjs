// Exercise the actual Redux boundary, session persistence and cancellation with
// in-memory native services. No Android or live server is needed.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { transformFileSync } from '@babel/core'
import { takeEvery, call, put } from 'redux-saga/effects'

const require = createRequire(import.meta.url)
const memory = new Map()
let server = 'https://one.test'
let clears = 0
let failClear = false
const fakeStorage = {
	getString: key=>memory.get(key),
	getBoolean: key=>memory.get(key),
	set: (key, value)=>memory.set(key, value),
	remove: key=>memory.delete(key)
}
const cache = new Map()
const stubs = {
	'react-native': { Alert: { alert() {} } },
	'react-native-mmkv': { createMMKV: ()=>fakeStorage },
	'modules/native': { clearCookies: async ()=>{ clears++; if (failClear) throw new Error('busy') } },
	'./server': { getServerUrl: ()=>server },
	'data/constants/app': { API_ENDPOINT_URL: server + '/v1/' },
	'redux-persist/src/constants': require('redux-persist/lib/constants')
}

function load(path) {
	if (cache.has(path)) return cache.get(path)
	const exports = {}
	cache.set(path, exports)
	const local = createRequire(path)
	const resolve = name=>{
		if (stubs[name]) return stubs[name]
		if (name.startsWith('.')) return load(local.resolve(name))
		if (/^(data|local)\//.test(name)) return load(require.resolve('../src/' + name))
		return require(name)
	}
	const { code } = transformFileSync(path, {
		configFile: false, babelrc: false, plugins: ['@babel/plugin-transform-modules-commonjs']
	})
	new Function('require', 'exports', 'RAINDROP_ENVIRONMENT', 'window', code)(resolve, exports, 'native', {})
	return exports
}

const source = name=>load(require.resolve('../src/' + name))
const session = source('local/session')
const config = source('data/modules/persistConfig').default
const user = source('data/reducers/user').default
stubs['./reducers'] = { default: { user } }
let finish
function* delayed() {
	yield call(()=>new Promise(resolve=>{ finish = resolve }))
	yield put({ type: 'COLLECTIONS_LOAD_SUCCESS', user: { _id: 1 } })
}
stubs['./sagas'] = { default: function* () { yield takeEvery('DELAYED', delayed) } }
const { withLocalReducer } = source('data/index')
const { store, persistor } = withLocalReducer()
assert.equal(withLocalReducer().store, store)
await new Promise(resolve=>setTimeout(resolve, 10))
const { dispatch, getState } = store
const login = { type: 'USER_LOAD_SUCCESS', way: 'login', user: { _id: 1 } }
dispatch(login)
assert.equal(getState().user.status.authorized, 'yes')
await persistor.flush()
const snapshot = JSON.parse(memory.get('persist:primary'))
const state = Object.fromEntries(Object.entries(snapshot).map(([key, value])=>[key, JSON.parse(value)]))
assert.equal((await config.migrate(state)).user.current._id, 1)
server = 'https://two.test'
assert.equal((await config.migrate(state)).user, undefined)
server = 'https://one.test'
dispatch({ type: 'DELAYED' })
globalThis.fetch = async ()=>{ throw new Error('offline') }
await dispatch({ type: 'USER_LOGOUT_REQ' })
assert.equal(clears, 1)
assert.equal(memory.has('persist:primary'), false)
assert.equal(session.signedOut(), true)
assert.equal((await config.migrate(state)).user, undefined)
dispatch({ ...login, user: { _id: 2 } })
finish()
await Promise.resolve()
assert.equal(getState().user.current._id, 2)
failClear = true
await dispatch({ type: 'USER_NOT_AUTHORIZED' })
dispatch({ type: 'USER_REFRESH_REQ' })
assert.equal(getState().user.status.authorized, 'no')
await assert.rejects(session.finishCleanup(), /busy/)
failClear = false
await session.finishCleanup()
assert.equal(session.signedOut(), true)
await persistor.flush()
persistor.pause()
console.log('Session checks passed')
