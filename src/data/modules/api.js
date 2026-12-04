import { delay, race, call } from 'redux-saga/effects'
import { runSaga } from 'redux-saga'
import { 
	API_ENDPOINT_URL,
	APP_BASE_URL,
	API_RETRIES,
	API_RETRIES_GET,
	API_TIMEOUT,
	API_TIMEOUT_GET
} from '../constants/app'
import ApiError from './error'
import { withNativeHeaders } from './headers'

// A reverse proxy or captive portal answers with HTML where JSON was expected.
// Without this the caller got a raw SyntaxError, which says nothing useful.
const unexpected = (res)=>new ApiError({ status: res.status || 502, errorMessage: 'The server returned something unexpected. Check the server address.' })

function* readJSON(res) {
	try {
		return yield res.json()
	} catch (e) {
		throw unexpected(res)
	}
}

function* get(url, overrideOptions={}) {
	const res = yield req(url, { timeout: API_TIMEOUT_GET, ...overrideOptions }, API_RETRIES_GET)

	if (res.headers){
		const contentType = (res.headers.get('Content-Type')||'').toLowerCase()

		if (contentType.includes('application/json')){
			const json = yield readJSON(res)
			checkJSON(json)
			return json
		}
		if (contentType.includes('text/plain'))
			return yield res.text()
	}

	// A 204 (no content) is a valid empty answer; anything else without JSON is not.
	if (res.status == 204 || res.status == 205)
		return {}

	throw unexpected(res)
}

function* put(url, data={}, options={}) {
	const res = yield req(url, {
		...options,
		method: 'PUT',
		headers: {
			'Accept': 'application/json',
			'Content-Type': 'application/json'
		},
		body: JSON.stringify(data)
	})
	const json = yield readJSON(res)
	checkJSON(json)

	return json;
}

function* post(url, data={}, options={}, retries=0) {
	const res = yield req(url, {
		...options,
		method: 'POST',
		headers: {
			'Accept': 'application/json',
			'Content-Type': 'application/json'
		},
		body: JSON.stringify(data)
	}, retries)
	const json = yield readJSON(res)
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

	const res = yield req(url, {
		...options,
		method: 'PUT',
		body,
		timeout: 120000
	}, retries)

	const json = yield readJSON(res)
	checkJSON(json)

	return json;
}

function* del(url, data={}, options={}) {
	const res = yield req(url, {
		...options,
		method: 'DELETE',
		headers: {
			'Accept': 'application/json',
			'Content-Type': 'application/json'
		},
		...(data ? { body: JSON.stringify(data) } : {})
	})
	const json = yield readJSON(res)
	checkJSON(json)

	return json;
}

function* req(url, options={}, retries=0) {
	var finalURL = API_ENDPOINT_URL + url

	if (url.indexOf('/') == 0)
		finalURL = APP_BASE_URL + url
	else if (url.indexOf('http') == 0)
		finalURL = url

	let errorMessage = 'failed to load'
	let status

	for(let i = 0; i <= retries; i++){
		const abort = new AbortController()

		try{
			//the server needs `Sec-Fetch-Site` on cookie-authenticated writes, see headers.js
			const requestOptions = {
				...defaultOptions,
				...options,
				headers: withNativeHeaders(options.headers),
				signal: abort.signal
			}

			const winner = yield race({
				req: call(fetchWrap, finalURL, requestOptions),
				...( options.timeout !== 0 ? { t: delay(API_TIMEOUT) } : {}) //timeout could be turned off if options.timeout=0
			})

			if (!winner.req){
				abort.abort()
				throw new ApiError({ status: 408 })
			}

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
		}
	}

	//HTTP errors carry the API's own message; only transport failures need the
	//URL to make the alert actionable
	throw new ApiError({ status, errorMessage: status ? errorMessage : `${errorMessage} ${finalURL}` })
}

const fetchWrap = (url, options)=>(
	fetch(url, options)
		.then(async (res)=>{
			if (res.status >= 200 && res.status < 300)
				return res

			//Prefer the API's own message: Boond/Raindrop answer errors with
			//{"result":false,"errorMessage":"Invalid email or password"}.
			//Without it callers can only show the generic "fail_fetch_status".
			let errorMessage
			try{
				const json = await res.json()
				errorMessage = json.errorMessage || (typeof json.error == 'string' ? json.error : '')
			}catch(e){}

			throw new ApiError({ status: res.status, errorMessage })
		})
)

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