import { createMMKV } from 'react-native-mmkv'
import { Alert } from 'react-native'
import { clearCookies } from 'modules/native'
import { API_ENDPOINT_URL } from 'data/constants/app'
import { withNativeHeaders } from 'data/modules/headers'
import { invalidateSession } from 'data/modules/session'
import { getServerUrl } from './server'

// Written synchronously, independently of the throttled Redux snapshot.
// An interrupted logout must never be undone by a later refresh.
const storage = createMMKV({ id: 'boond' })
const OWNER = 'sessionOwner'
const PENDING = 'cookieCleanupPending'
export const owner = ()=>storage.getString(OWNER)
export const signedOut = ()=>owner() === '' || !!storage.getBoolean(PENDING)
export const identity = id=>JSON.stringify([getServerUrl(), String(id)])
export function rememberOwner(id) {
	const next = identity(id)
	if (owner() !== next) storage.set(OWNER, next)
}

let cleanup

async function revoke(url, all) {
	const controller = new AbortController()
	const timer = setTimeout(()=>controller.abort(), 4000)
	try {
		const response = await fetch(url + 'auth/logout?no_redirect&' + (all ? 'all' : ''), {
			method: 'POST', credentials: 'include', headers: withNativeHeaders(),
			signal: controller.signal
		})
		return response.ok
	} catch {
		return false
	} finally {
		clearTimeout(timer)
	}
}

export function finishCleanup(revokeRemote = false, all = false) {
	if (cleanup) return cleanup
	if (!storage.getBoolean(PENDING)) return Promise.resolve()
	cleanup = (async ()=>{
		const revoked = !revokeRemote || await revoke(API_ENDPOINT_URL, all)
		await clearCookies()
		storage.remove(PENDING)
		if (!revoked)
			Alert.alert('Signed out on this device', 'The server could not confirm sign-out. Your remote session may still be active.')
	})().finally(()=>{ cleanup = undefined })
	return cleanup
}

export function endSession(revokeRemote, all) {
	storage.set(PENDING, true)
	storage.set(OWNER, '')
	invalidateSession()
	return finishCleanup(revokeRemote, all)
}
