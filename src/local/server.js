import { createMMKV } from 'react-native-mmkv'
import { withNativeHeaders } from 'data/modules/headers'
import { configureServer, normalizeServerUrl, compareVersions, MIN_SERVER_VERSION } from 'data/constants/app'

export { normalizeServerUrl }

const storage = createMMKV({ id: 'boond' })
const KEY = 'server_url'
const RECENT_KEY = 'recent_servers'
const RECENT_LIMIT = 4

// Boond: the App component re-renders (and the signed-in navigator is torn down) when
// the server changes, so a change made from Settings or the sign-in screen actually
// takes effect instead of only rewriting a stored string.
const listeners = new Set()

export function subscribeServer(fn) {
	listeners.add(fn)
	return ()=>listeners.delete(fn)
}

export function getServerUrl() {
	return storage.getString(KEY) || ''
}

export function saveServerUrl(raw) {
	//configure first: the bindings must be right before any listener re-renders
	const url = configureServer(raw)
	storage.set(KEY, url)
	rememberServer(url)
	listeners.forEach(fn=>fn(url))
	return url
}

// The last few addresses, newest first, offered on the setup screen.
export function getRecentServers() {
	try {
		const list = JSON.parse(storage.getString(RECENT_KEY) || '[]')
		return Array.isArray(list) ? list.filter(url=>typeof url == 'string' && url) : []
	} catch (e) {
		return []
	}
}

function rememberServer(url) {
	const list = [url, ...getRecentServers().filter(item=>item != url)].slice(0, RECENT_LIMIT)
	storage.set(RECENT_KEY, JSON.stringify(list))
}

export function clearServerUrl() {
	storage.remove(KEY)
	listeners.forEach(fn=>fn(''))
}

// "https://boond.example.com/sub" -> "boond.example.com/sub"
export function serverLabel(url) {
	return String(url || '').replace(/^https?:\/\//i, '')
}

// Ask the server what it is: GET /version answers {"name":"boond","version":"v0.16.9"}.
// That identifies a Boond server exactly, and gives the app something to negotiate
// with. Servers too old to have /version fall back to the API probe below.
export async function checkServer(raw, timeout = 8000) {
	const url = normalizeServerUrl(raw)
	const host = serverLabel(url)

	// The body is read inside the same window: a server that answers with headers
	// and then stalls cannot leave the first-launch check spinning forever.
	const get = async (path) => {
		const abort = new AbortController()
		const timer = setTimeout(()=>abort.abort(), timeout)
		try {
			const res = await fetch(url + path, {
				credentials: 'omit',
				headers: withNativeHeaders({ Accept: 'application/json' }),
				signal: abort.signal
			})
			const text = await res.text()

			return { res, text }
		} finally {
			clearTimeout(timer)
		}
	}

	try {
		const { res, text } = await get('/version')
		const type = (res.headers.get('Content-Type') || '').toLowerCase()
		if (res.ok && type.includes('json')) {
			let json = null
			try { json = JSON.parse(text) } catch (e) {}
			if (json && json.name == 'boond') {
				const version = String(json.version || '').replace(/^v/i, '')
				if (version && compareVersions(version, MIN_SERVER_VERSION) < 0)
					return {
						ok: false, reason: 'outdated', url, version,
						message: `${host} runs Boond ${version}. This app needs ${MIN_SERVER_VERSION} or newer.`
					}
				return { ok: true, url, version }
			}
			if (json)
				return {
					ok: false, reason: 'invalid', url,
					message: `${host} answered, but it isn’t a Boond server.`
				}
		}
	} catch (e) {
		return {
			ok: false, reason: 'network', url,
			message: `Couldn’t reach ${host}. Check the address and your connection.`
		}
	}

	//no /version: older server, or something else entirely
	try {
		const { res, text } = await get('/v1/user')
		const type = (res.headers.get('Content-Type') || '').toLowerCase()
		if (type.includes('json')) {
			let json = null
			try { json = JSON.parse(text) } catch (e) {}
			if (json && typeof json == 'object' && ('result' in json || 'errorMessage' in json || 'error' in json || 'user' in json))
				return { ok: true, url }
		}
	} catch (e) {}

	return {
		ok: false, reason: 'invalid', url,
		message: `${host} answered, but it isn’t a Boond server. Check the address.`
	}
}
