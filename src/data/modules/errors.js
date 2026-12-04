// Pure helpers shared by the API layers. No imports, unit tested in tests/.

// Boond: resolve links that belong to the configured server through the in-app
// browser, so the session cookie is sent. Compare the parsed hostname, not a
// substring: `https://evil.example/?x=boond.example.com` also contains the domain.
export function hostMatches(link, domain) {
	if (!link || !domain)
		return false

	let hostname
	try {
		hostname = new URL(link).hostname
	} catch (e) {
		return false
	}

	return hostname == domain || hostname.endsWith('.' + domain)
}

// One message for a failed API answer, preferring the server's own wording.
export function describeApiError(json, status) {
	if (json && typeof json == 'object') {
		if (typeof json.errorMessage == 'string' && json.errorMessage)
			return json.errorMessage
		if (typeof json.error == 'string' && json.error)
			return json.error
	}
	if (status == 401)
		return 'Your session expired. Sign in again.'
	if (status == 403)
		return 'The server refused that request.'
	if (status >= 500)
		return 'The server had a problem. Try again.'
	return `HTTP ${status}`
}

// A non-JSON answer (captive portal, reverse proxy error page) and a JSON answer
// that says result:false are different problems; both end up here.
export function isUnexpectedType(contentType) {
	const type = String(contentType || '').toLowerCase()
	return !type.includes('json')
}
