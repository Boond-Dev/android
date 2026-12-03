// Boond's API rejects cookie-authenticated writes that carry neither `Origin`
// nor `Sec-Fetch-Site` (server docs/auth-security.md §10). A browser always
// sends one of them; React Native is not a browser and sends neither, so every
// API request states it explicitly - otherwise creating, editing or deleting
// anything answers 403 with {"error":"csrf","errorMessage":"CSRF check failed"}.
//
// `Origin` is deliberately not spoofed: the server only accepts origins from its
// allowlist, and a self-hosted server may run on a host that is not in it.
export const nativeRequestHeaders = {
	'Sec-Fetch-Site': 'same-origin',
	//marks the request as a native client, mirroring the browser extension's
	//`X-Boond-Client: extension`; the server can key its CSRF exemption on it
	'X-Boond-Client': 'android'
}

export function withNativeHeaders(headers) {
	return { ...nativeRequestHeaders, ...(headers || {}) }
}

export default nativeRequestHeaders
