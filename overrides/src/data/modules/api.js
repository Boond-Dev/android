import { getSessionId, trackRequest } from './session'
import { cancelled, delay, race, call } from 'redux-saga/effects'
import { runSaga } from 'redux-saga'
import { 
	API_ENDPOINT_URL,
	APP_BASE_URL,
	API_RETRIES_GET,
	API_TIMEOUT,
	API_TIMEOUT_GET
} from '../constants/app'
import ApiError from './error'
import { withNativeHeaders } from './headers'

// A reverse proxy or captive portal answers with HTML where JSON was expected.
// Without this the caller got a raw SyntaxError, which says nothing useful.
const unexpected = (res)=>new ApiError({ status: res.status || 502, errorMessage: 'The server returned something unexpected. Check the server address.' })

// Bodies are read inside the request's timeout window (see req/fetchWrap), so a
// server that sends headers and then stalls cannot hang the caller.
const parseJSON = (res, text)=>{
	try {
		return JSON.parse(text || '{}')
	} catch (e) {
		throw unexpected(res)
	}
}

function* get(url, overrideOptions={}) {
	const { res, text } = yield req(url, { timeout: API_TIMEOUT_GET, ...overrideOptions }, API_RETRIES_GET)

	if (res.headers){
		const contentType = (res.headers.get('Content-Type')||'').toLowerCase()

		if (contentType.includes('application/json')){
			const json = parseJSON(res, text)
			checkJSON(json)
			return json
		}
		if (contentType.includes('text/plain'))
			return text
	}

	// A 204 (no content) is a valid empty answer; anything else without JSON is not.
	if (res.status == 204 || res.status == 205)
		return {}

	throw unexpected(res)
}

function* put(url, data={}, options={}) {
	const { res, text } = yield req(url, {
		...options,
		method: 'PUT',
		headers: {
			'Accept': 'application/json',
			'Content-Type': 'application/json'
		},
		body: JSON.stringify(data)
	})
	const json = parseJSON(res, text)
	checkJSON(json)

	return json;
}

function* post(url, data={}, options={}, retries=0) {
	const { res, text } = yield req(url, {
		...options,
		method: 'POST',
		headers: {
			'Accept': 'application/json',
			'Content-Type': 'application/json'
		},
		body: JSON.stringify(data)
	}, retries)
	const json = parseJSON(res, text)
	checkJSON(json)

	return json;
}

/*
	url, {
		file: {uri, name, type:'image/jpeg'}
	}
*/
function* upload(url, _body, options={}, retries=0) {
	const body = new FormData()

	for (const key in _body ) {
		const val = _body[key]
		body.append(key, val)
	}

	//uploads are large and slow: the generous timeout is a default, so a caller
	//that passes its own (including timeout: 0) keeps it
	const { res, text } = yield req(url, {
		timeout: 120000,
		...options,
		method: 'PUT',
		body
	}, retries)

	const json = parseJSON(res, text)
	checkJSON(json)

	return json;
}

function* del(url, data={}, options={}) {
	const { res, text } = yield req(url, {
		...options,
		method: 'DELETE',
		headers: {
			'Accept': 'application/json',
			'Content-Type': 'application/json'
		},
		...(data ? { body: JSON.stringify(data) } : {})
	})
	const json = parseJSON(res, text)
	checkJSON(json)

	return json;
}

function* req(url, options={}, retries=0) {
	//per-request timeout, and the body is read inside that window
	const { timeout = API_TIMEOUT, parse = 'text', ...rest } = options

	var finalURL = API_ENDPOINT_URL + url

	if (url.indexOf('/') == 0)
		finalURL = APP_BASE_URL + url
	else if (url.indexOf('http') == 0)
		finalURL = url

	const session = getSessionId()
	let errorMessage = 'failed to load'
	let status

	for(let i = 0; i <= retries; i++){
		if (getSessionId() !== session) throw new ApiError({ status: 401 })
		const abort = new AbortController()
		const release = trackRequest(abort)

		try{
			//the server needs `Sec-Fetch-Site` on cookie-authenticated writes, see headers.js
			const requestOptions = {
				...defaultOptions,
				...rest,
				headers: withNativeHeaders(rest.headers),
				signal: abort.signal
			}

			const winner = yield race({
				req: call(fetchWrap, finalURL, requestOptions, parse),
				...( timeout !== 0 ? { t: delay(timeout) } : {}) //timeout can be turned off with timeout: 0
			})

			if (!winner.req){
				abort.abort()
				throw new ApiError({ status: 408 })
			}

			if (getSessionId() !== session) break
			return winner.req;
		}catch(e){
			errorMessage = e.message || ''
			status = e.status

			//stop if client error, except timeout, which is exactly the case worth retrying
			if (e && e.status && e.status >= 400 && e.status < 500 && e.status != 408)
				break;
			//exponential backoff, gives the network time to recover (doze, wi-fi wake, etc)
			else if(i < retries)
				yield delay(Math.min(500 * 2 ** i, 5000) + Math.random() * 250)
		} finally {
			release()
			if (yield cancelled()) abort.abort()
		}
	}

	// Transport exceptions may contain the full URL, including private query values.
	throw new ApiError({ status, errorMessage: status ? errorMessage : 'Could not reach the server. Check your connection.' })
}

// Reads the body before resolving, so the caller's timeout covers the whole
// response and not just the headers. Resolves { res, text }.
const fetchWrap = async (url, options, parse='text') => {
	const res = await fetch(url, options)

	if (!(res.status >= 200 && res.status < 300)) {
		//Prefer the API's own message: Boond/Raindrop answer errors with
		//{"result":false,"errorMessage":"Invalid email or password"}.
		//Without it callers can only show the generic "fail_fetch_status".
		let errorMessage
		try{
			const json = JSON.parse(await res.text())
			errorMessage = json.errorMessage || (typeof json.error == 'string' ? json.error : '')
		}catch(e){}

		throw new ApiError({ status: res.status, errorMessage })
	}

	if (parse == 'none')
		return { res, text: undefined }

	return { res, text: await res.text() }
}

const checkJSON = (json)=>{
	if (typeof json.auth === 'boolean')
		if (json.auth === false)
			throw new ApiError({ status: 401 })

	if (!json.result)
		if (json.error || json.errorMessage || json.status >= 300)
			throw new ApiError(json)
}

const defaultOptions = {
	credentials: 'include',
	mode: 'cors'
}

const convertGeneratorToPromise = (gen)=>function(){
	const a=arguments; 
	return runSaga({onError:()=>{}}, function*(){
		return yield gen(...a)
	}).toPromise()
}

export default {
	get,
	put,
	post,
	del,
	upload,

	_get: convertGeneratorToPromise(get),
	_put: convertGeneratorToPromise(put),
	_post: convertGeneratorToPromise(post),
	_del: convertGeneratorToPromise(del),
	_upload: convertGeneratorToPromise(upload)
}