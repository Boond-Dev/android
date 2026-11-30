import { createMMKV } from 'react-native-mmkv'

const storage = createMMKV({ id: 'boond' })
const KEY = 'server_url'

export function normalizeServerUrl(raw) {
	let value = String(raw || '').trim()
	if (!value)
		throw new Error('Enter your Boond server URL')
	if (!/^https?:\/\//i.test(value))
		value = 'https://' + value
	const u = new URL(value)
	if (u.protocol != 'http:' && u.protocol != 'https:')
		throw new Error('Server URL must start with http:// or https://')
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
	return url
}

export function clearServerUrl() {
	storage.remove(KEY)
}
