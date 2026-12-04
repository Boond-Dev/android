import { APP_DOMAIN } from 'data/constants/app'
import { hostMatches } from 'data/modules/errors'

// Boond: resolve links that belong to the configured server through the in-app
// browser, so the session cookie is sent. Compare the parsed hostname, not a
// substring: `https://evil.example/?x=boond.example.com` also contains the domain.
export default async function external(link) {
	if (!APP_DOMAIN || !link)
		return link

	if (!hostMatches(link, APP_DOMAIN))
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
