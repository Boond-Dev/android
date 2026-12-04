// Boond's API only accepts cookie-authenticated writes that come from somewhere it
// trusts: an allowlisted browser Origin, or a client that says what it is. A
// browser cannot attach a custom header to a cross-site POST without a CORS
// preflight, so `X-Boond-Client` is the right signal for a native app - and it is
// honest about being one, unlike spoofing `Sec-Fetch-Site: same-origin`.
//
// `Origin` is deliberately not sent: the server only accepts origins from its
// allowlist, and a self-hosted server may run on a host that is not in it.
export const nativeRequestHeaders = {
	'X-Boond-Client': 'android'
}

export function withNativeHeaders(headers) {
	return { ...nativeRequestHeaders, ...(headers || {}) }
}

export default nativeRequestHeaders
