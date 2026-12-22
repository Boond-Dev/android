import { useCallback } from 'react'
import { useDispatch } from 'react-redux'
import { USER_NOT_AUTHORIZED } from 'data/constants/user'
import { getServerUrl, saveServerUrl, normalizeServerUrl } from 'local/server'

let switching = false

export function useSwitchServer() {
	const dispatch = useDispatch()

	return useCallback(async raw=>{
		const next = normalizeServerUrl(raw)
		const current = getServerUrl()
		if (next === current)
			return { url: current, changed: false }
		if (switching)
			throw new Error('A server change is already in progress.')
		switching = true
		try {
			// Stop old work and remove cookies before making the new host visible.
			if (current)
				await dispatch({ type: USER_NOT_AUTHORIZED, switching: true })
			return { url: saveServerUrl(next), changed: true }
		} finally {
			switching = false
		}
	}, [dispatch])
}
