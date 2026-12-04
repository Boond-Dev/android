import { put, takeEvery, select } from 'redux-saga/effects'
import ApiError from '../modules/error'

import { USER_NOT_AUTHORIZED, USER_LOAD_SUCCESS, USER_UPDATE_SUCCESS } from '../constants/user'
import { userStatus } from '../selectors/user'

//Requests
export default function* () {
	yield takeEvery(action => action.error, checkAuth)
	}

//Auth / error check
function* checkAuth(action={}) {
	const { error } = action

	if (typeof error != 'object' ||
		error instanceof ApiError == false){
		throw error
	}

	if (error.status != 401)
		return

	//A 401 while signed out is just a failed attempt: wrong credentials, or the
	//first authenticated request before the session cookie was accepted.
	//Resetting the whole user state here wiped the error the login screen was
	//about to show, so tapping "sign in" looked like it did nothing at all.
	//Only drop a session that actually exists.
	const authorized = yield select(state=>userStatus(state).authorized)
	if (authorized != 'yes')
		return

	yield put({type: 'RESET'})
	yield put({type: USER_NOT_AUTHORIZED})
}
