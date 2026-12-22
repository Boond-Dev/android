// One generation per account. The app and share activity use the same JS runtime.
let generation = 0
const pending = new Set()

export const getSessionId = ()=>generation

export function trackRequest(controller) {
	pending.add(controller)
	return ()=>pending.delete(controller)
}

export function invalidateSession() {
	generation++
	for (const controller of pending)
		controller.abort()
	pending.clear()
}
