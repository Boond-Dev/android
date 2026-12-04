// Boond server configuration. A server URL is chosen on first launch and stored
// locally; exported bindings are reassigned so every API call uses that server.
export let APP_DOMAIN = ''
export let APP_BASE_URL = ''
export let WORKERS_BASE_URL = ''
export let LEGACY_WORKERS_BASE_URL = ''
export let API_ENDPOINT_URL = ''
export let FAVICON_URL = ''
export let RENDER_URL = ''

// Release builds are HTTPS-only except on a local network, where a self-hosted
// server has no certificate to offer. This mirrors network_security_config.xml:
// the OS would block the request anyway, so refuse it here with a readable reason.
export function isLocalHostname(hostname) {
	return hostname == 'localhost' ||
		hostname == '127.0.0.1' ||
		hostname == '::1' ||
		hostname == '10.0.2.2' ||
		hostname.endsWith('.local')
}

// The single URL parser: the setup screen, the switch flow and configureServer all
// go through it, so they cannot disagree about what a server address is.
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
	if (u.protocol == 'http:' && !__DEV__ && !isLocalHostname(u.hostname))
		throw new Error('Use https:// for this server. Plain http is only allowed on localhost, 10.0.2.2 or a .local name.')
	let path = u.pathname.replace(/\/+$/, '')
	path = path.replace(/\/v1$/i, '')
	return u.origin + path
}

// Accepts a raw or a normalised address; returns the normalised one.
export function configureServer(raw) {
	const base = normalizeServerUrl(raw)
	const u = new URL(base)
	APP_DOMAIN = u.hostname
	APP_BASE_URL = base
	WORKERS_BASE_URL = base
	LEGACY_WORKERS_BASE_URL = base
	API_ENDPOINT_URL = base + '/v1/'
	FAVICON_URL = base + '/favicon'
	RENDER_URL = base + '/render'
	return base
}

export const
	API_RETRIES = 2,
	API_TIMEOUT = 20000,
	//GETs are for the UI: fail fast instead of leaving the screen loading for a
	//minute on an unreachable self-hosted server
	API_TIMEOUT_GET = 12000,
	API_RETRIES_GET = 1,
	PREVIEW_URL = '',
	BETA_AI_URL = ''
