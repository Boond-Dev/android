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

	// The OkHttp client under RN has no read timeout of its own: without an
	// explicit abort, tapping a bookmark on an unreachable server blocks for
	// minutes before falling back.
	const abort = new AbortController()
	const timer = setTimeout(()=>abort.abort(), 5000)

	try {
		const res = await fetch(link, {
			method: 'HEAD',
			credentials: 'include',
			signal: abort.signal
		})
		return res.url || link
	} catch (e) {
		//offline, blocked or too slow: keep the original link
		return link
	} finally {
		clearTimeout(timer)
	}
}
