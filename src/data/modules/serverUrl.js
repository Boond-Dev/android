// Pure server-address helpers: no imports, no React Native globals, so they can be
// unit tested with `node --test` (see tests/).

export function isLocalHostname(hostname) {
	return hostname == 'localhost' ||
		hostname == '127.0.0.1' ||
		hostname == '::1' ||
		hostname == '10.0.2.2' ||
		hostname.endsWith('.local')
}

// Accepts "example.com", "example.com/boond", "https://example.com/v1/" and returns
// "https://example.com" / "https://example.com/boond".
// `allowInsecure` defaults to development builds; release builds only allow plain
// http on a local network.
export function normalizeServerUrl(raw, allowInsecure) {
	if (allowInsecure === undefined)
		allowInsecure = typeof __DEV__ != 'undefined' && !!__DEV__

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
	if (u.protocol == 'http:' && !allowInsecure && !isLocalHostname(u.hostname))
		throw new Error('Use https:// for this server. Plain http is only allowed on localhost, 10.0.2.2 or a .local name.')

	let path = u.pathname.replace(/\/+$/, '')
	path = path.replace(/\/v1$/i, '')
	return u.origin + path
}

// 0.16.9 vs 0.17.0 -> -1
export function compareVersions(a, b) {
	const pa = String(a || '').replace(/^v/i, '').split('.').map(n=>parseInt(n, 10) || 0)
	const pb = String(b || '').replace(/^v/i, '').split('.').map(n=>parseInt(n, 10) || 0)
	for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
		const d = (pa[i] || 0) - (pb[i] || 0)
		if (d)
			return d > 0 ? 1 : -1
	}
	return 0
}

export const MIN_SERVER_VERSION = '0.16.0'
