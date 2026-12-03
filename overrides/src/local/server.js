import { createMMKV } from 'react-native-mmkv'
import { withNativeHeaders } from 'data/modules/headers'

const storage = createMMKV({ id: 'boond' })
const KEY = 'server_url'

// Boond: the App component re-renders (and the signed-in navigator is torn down) when
// the server changes, so a change made from Settings or the sign-in screen actually
// takes effect instead of only rewriting a stored string.
const listeners = new Set()

export function subscribeServer(fn) {
	listeners.add(fn)
	return ()=>listeners.delete(fn)
}

export function normalizeServerUrl(raw) {
	let value = String(raw || '').trim()
	if (!value)
		throw new Error('Enter your Boond server address')
	if (!/^https?:\/\//i.test(value)) {
		if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value))
			throw new Error('Server address must start with http:// or https://')
		value = 'https://' + value
	}
	let u
	try {
		u = new URL(value)
	} catch (e) {
		throw new Error('That doesn’t look like a valid address')
	}
	if (u.protocol != 'http:' && u.protocol != 'https:')
		throw new Error('Server address must start with http:// or https://')
	if (!u.hostname || !/^[^\s]+$/.test(u.hostname))
		throw new Error('That doesn’t look like a valid address')
	let path = u.pathname.replace(/\/+$/, '')
	path = path.replace(/\/v1$/i, '')
	return u.origin + path
}

export function getServerUrl() {
	return storage.getString(KEY) || ''
}

export function saveServerUrl(raw) {
	const url = normalizeServerUrl(raw)
	storage.set(KEY, url)
	listeners.forEach(fn=>fn(url))
	return url
}

export function clearServerUrl() {
	storage.remove(KEY)
	listeners.forEach(fn=>fn(''))
}

// "https://boond.example.com/sub" -> "boond.example.com/sub"
export function serverLabel(url) {
	return String(url || '').replace(/^https?:\/\//i, '')
}

// Ask the server whether it is a Boond/Raindrop-compatible API. An unauthenticated
// GET /v1/user answers 401 with a JSON body ({"result":false,...}) on a real server,
// which is enough to tell it apart from a random website without needing an account.
// Resolves { ok: true } or { ok: false, reason: 'network'|'invalid', message }.
export async function checkServer(raw, timeout = 8000) {
	const url = normalizeServerUrl(raw)
	const host = serverLabel(url)
	const abort = new AbortController()
	const timer = setTimeout(()=>abort.abort(), timeout)

	try {
		const res = await fetch(url + '/v1/user', {
			headers: withNativeHeaders({ Accept: 'application/json' }),
			signal: abort.signal
		})
		const type = (res.headers.get('Content-Type') || '').toLowerCase()
		let json
		if (type.includes('json'))
			try { json = await res.json() } catch (e) {}

		if (json && typeof json == 'object' && ('result' in json || 'errorMessage' in json || 'error' in json || 'user' in json))
			return { ok: true, url }

		return {
			ok: false, reason: 'invalid', url,
			message: `${host} answered, but it doesn’t look like a Boond server. Check the address.`
		}
	} catch (e) {
		return {
			ok: false, reason: 'network', url,
			message: abort.signal.aborted
				? `${host} took too long to respond.`
				: `Couldn’t reach ${host}. Check the address and your connection.`
		}
	} finally {
		clearTimeout(timer)
	}
}
