import { useCallback } from 'react'
import { useDispatch, useStore } from 'react-redux'
import { userStatus } from 'data/selectors/user'
import { USER_NOT_AUTHORIZED } from 'data/constants/user'
import { API_ENDPOINT_URL } from 'data/constants/app'
import { clearCookies } from 'modules/native'
import { getServerUrl, saveServerUrl, normalizeServerUrl } from 'local/server'
import { withNativeHeaders } from 'data/modules/headers'

// Boond: switching servers is an account switch, not just a URL change. Everything
// cached locally (collections, bookmarks, tags, user) belongs to the old server, and
// the session cookie belongs to its domain. So we
//   1. sign out of the old server (best effort - it may be unreachable),
//   2. point the API at the new server,
//   3. wipe the local state and mark the app signed out.
// Marking the app signed out swaps the navigator to the sign-in screens; the new
// server is then logged into like a fresh install.
async function logoutOldServer() {
	const abort = new AbortController()
	const timer = setTimeout(()=>abort.abort(), 4000)
	try {
		await fetch(API_ENDPOINT_URL + 'auth/logout?no_redirect&', {
			method: 'POST',
			headers: withNativeHeaders(),
			signal: abort.signal
		})
	} catch (e) {
		//unreachable or already signed out: nothing more to do
	} finally {
		clearTimeout(timer)
	}

	//the cookie lives in the shared cookie store: drop it even when the old server
	//never answered, so the next server cannot receive it
	try { await clearCookies() } catch (e) {}
}

export function useSwitchServer() {
	const dispatch = useDispatch()
	const store = useStore()

	return useCallback(async (raw)=>{
		const next = normalizeServerUrl(raw)
		const changed = next != getServerUrl()

		if (changed && userStatus(store.getState()).authorized == 'yes')
			await logoutOldServer()

		//saveServerUrl configures the API bindings as part of saving
		const saved = saveServerUrl(raw)

		if (changed) {
			dispatch({ type: 'RESET' })
			dispatch({ type: USER_NOT_AUTHORIZED })
		}

		return { url: saved, changed }
	}, [dispatch, store])
}
