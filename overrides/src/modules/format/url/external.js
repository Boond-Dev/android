import { APP_DOMAIN } from 'data/constants/app'

// Boond: resolve links that belong to the configured server through the in-app
// browser, so the session cookie is sent. Compare the parsed hostname, not a
// substring: `https://evil.example/?x=boond.example.com` also contains the domain.
export default async function external(link) {
	if (!APP_DOMAIN || !link)
		return link

	let hostname
	try {
		hostname = new URL(link).hostname
	} catch (e) {
		return link
	}

	if (hostname != APP_DOMAIN && !hostname.endsWith('.' + APP_DOMAIN))
		return link

	try {
		const res = await fetch(link, {
			method: 'HEAD',
			credentials: 'include',
		})
		return res.url || link
	} catch (e) {
		//offline or blocked: keep the original link
		return link
	}
}
