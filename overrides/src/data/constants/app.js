// Boond server configuration. A server URL is chosen on first launch and stored
// locally; exported bindings are reassigned so every API call uses that server.
export let APP_DOMAIN = ''
export let APP_BASE_URL = ''
export let WORKERS_BASE_URL = ''
export let LEGACY_WORKERS_BASE_URL = ''
export let API_ENDPOINT_URL = ''
export let FAVICON_URL = ''
export let RENDER_URL = ''

export function configureServer(raw) {
	const value = String(raw || '').trim()
	if (!value)
		return
	const withScheme = /^https?:\/\//i.test(value) ? value : 'https://' + value
	const u = new URL(withScheme)
	let path = u.pathname.replace(/\/+$/, '').replace(/\/v1$/i, '')
	const base = u.origin + path
	APP_DOMAIN = u.hostname
	APP_BASE_URL = base
	WORKERS_BASE_URL = base
	LEGACY_WORKERS_BASE_URL = base
	API_ENDPOINT_URL = base + '/v1/'
	FAVICON_URL = base + '/favicon'
	RENDER_URL = base + '/render'
}

export const
	API_RETRIES = 3,
	API_TIMEOUT = 30000,
	PREVIEW_URL = '',
	BETA_AI_URL = ''
