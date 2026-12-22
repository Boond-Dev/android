import { getSessionId, trackRequest } from './session'
import { API_ENDPOINT_URL, API_TIMEOUT } from 'data/constants/app'
import { withNativeHeaders } from './headers'
import { describeApiError, isUnexpectedType } from './errors'

// One HTTP helper for the screens that cannot use the redux `Api` module
// (backups, S3, import, server probe). Before this existed there were four
// near-copies, each without a timeout, a retry or 401 handling.
//
//   request(path)                    -> parsed JSON, throws RequestError
//   request(path, { method, body })  -> same
//   raw(path)                        -> the Response, for uploads and probes
//
// Paths are relative to the API root (`/v1/`); absolute URLs are passed through.

export class RequestError extends Error {
	constructor(message, status) {
		super(message)
		this.name = 'RequestError'
		this.status = status
	}
}

const RETRIES = 1
const RETRY_DELAY = 500

function sleep(ms) {
	return new Promise(resolve=>setTimeout(resolve, ms))
}

function describe(error, aborted) {
	if (aborted)
		return 'The server took too long to respond.'
	if (!error?.message || /network request failed|failed to fetch/i.test(error.message))
		return 'Could not reach the server. Check your connection.'
	return 'The network request failed.'
}

export async function raw(path, options = {}) {
	const {
		timeout = API_TIMEOUT,
		retries = /^(GET|HEAD)$/i.test(options.method || 'GET') ? RETRIES : 0,
		signal: externalSignal,
		...init
	} = options

	const url = /^https?:\/\//i.test(path) ? path : API_ENDPOINT_URL + path
	const session = getSessionId()
	let lastError

	for (let attempt = 0; attempt <= retries; attempt++) {
		if (session !== getSessionId() || externalSignal?.aborted)
			throw new RequestError('cancelled', 0)
		const abort = new AbortController()
		const release = trackRequest(abort)
		const timer = setTimeout(()=>abort.abort(), timeout)

		//an outside signal (import cancel) aborts the request too
		const cancel = ()=>{ try { abort.abort() } catch (e) {} }
		if (externalSignal) {
			if (externalSignal.aborted)
				cancel()
			else
				externalSignal.addEventListener('abort', cancel)
		}

		try {
			const response = await fetch(url, {
				credentials: 'include',
				...init,
				headers: withNativeHeaders(init.headers),
				signal: abort.signal
			})
			if (session !== getSessionId()) throw new RequestError('cancelled', 0)
			return response
		} catch (error) {
			if (session !== getSessionId()) throw new RequestError('cancelled', 0)
			lastError = error
			//a timeout or an explicit abort is not retried: the network is there,
			//the server is not answering
			if (abort.signal.aborted) {
				if (externalSignal && externalSignal.aborted)
					throw new RequestError('cancelled', 0)
				throw new RequestError(describe(error, true), 408)
			}
			if (attempt < retries)
				await sleep(RETRY_DELAY * (attempt + 1))
		} finally {
			release()
			clearTimeout(timer)
			if (externalSignal)
				externalSignal.removeEventListener('abort', cancel)
		}
	}

	throw new RequestError(describe(lastError, false), 0)
}

export async function readJSON(res) {
	try {
		return await res.json()
	} catch (e) {
		throw new RequestError('The server returned something unexpected. Check the server address.', res.status)
	}
}

export default async function request(path, options = {}) {
	const res = await raw(path, options)

	const type = (res.headers.get('Content-Type') || '').toLowerCase()
	if (isUnexpectedType(type)) {
		if (!res.ok)
			throw new RequestError(`HTTP ${res.status}`, res.status)
		//an empty body with 204/205 is fine
		if (res.status == 204 || res.status == 205)
			return {}
		throw new RequestError('The server returned something unexpected. Check the server address.', res.status)
	}

	const json = await readJSON(res)

	if (!res.ok || json.result === false)
		throw new RequestError(describeApiError(json, res.status), res.status)

	return json
}
