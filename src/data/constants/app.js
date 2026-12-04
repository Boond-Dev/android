// Boond server configuration. A server URL is chosen on first launch and stored
// locally; exported bindings are reassigned so every API call uses that server.
//
// The address parsing itself lives in data/modules/serverUrl.js: pure, no imports,
// so it can be unit tested outside React Native.
import { normalizeServerUrl } from 'data/modules/serverUrl'

export { isLocalHostname, normalizeServerUrl, compareVersions, MIN_SERVER_VERSION } from 'data/modules/serverUrl'
export let APP_DOMAIN = ''
export let APP_BASE_URL = ''
export let WORKERS_BASE_URL = ''
export let LEGACY_WORKERS_BASE_URL = ''
export let API_ENDPOINT_URL = ''
export let FAVICON_URL = ''
export let RENDER_URL = ''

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
