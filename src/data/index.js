import { applyMiddleware, combineReducers, compose, createStore } from 'redux'
import { invalidateSession } from './modules/session'
import { Alert } from 'react-native'
import { endSession, signedOut, rememberOwner } from 'local/session'
import { USER_LOGOUT_REQ, USER_NOT_AUTHORIZED, USER_LOAD_SUCCESS, USER_REFRESH_REQ, USER_UPDATE_SUCCESS } from './constants/user'
import { COLLECTIONS_LOAD_SUCCESS } from './constants/collections'
import createSagaMiddleware from 'redux-saga'
import { persistStore, persistReducer } from 'redux-persist'
import persistConfig from './modules/persistConfig'

//Roots
const getRootSaga = ()=>
	require('./sagas').default
const getRootReducer = (additional={})=>
	persistReducer(persistConfig, combineReducers({...require('./reducers').default, ...additional}))

const composeEnhancers = process.env.NODE_ENV!='production' && window.__REDUX_DEVTOOLS_EXTENSION_COMPOSE__ ? window.__REDUX_DEVTOOLS_EXTENSION_COMPOSE__ || compose : compose

//Configure store
var store, persistor, sagaMiddleware;
let rootTask
const runRoot = ()=>{ rootTask = sagaMiddleware.run(getRootSaga()) }

const sessionBoundary = ({ getState })=>next=>action=>{
	const { type } = action
	if (type === USER_LOGOUT_REQ || type === USER_NOT_AUTHORIZED) {
		const revoke = (type === USER_LOGOUT_REQ || action.switching) && getState().user.status.authorized === 'yes'
		const pending = endSession(revoke, action.all)
		rootTask.cancel()
		// Remove the old account immediately, even if the OS stops this process
		// before the throttled writer serializes the reset state.
		persistConfig.storage.removeItem('persist:' + persistConfig.key)
		runRoot()
		next({ type: 'RESET' })
		next({ type: USER_NOT_AUTHORIZED })
		return pending.catch(()=>{
			const message = 'Could not clear local cookies. Sign-in is blocked until cleanup succeeds.'
			if (action.switching) throw new Error(message)
			Alert.alert('Signed out', message)
		})
	}
	if (type === USER_REFRESH_REQ && !action.way && signedOut())
		return next({ type: USER_NOT_AUTHORIZED })

	if ([USER_LOAD_SUCCESS, USER_UPDATE_SUCCESS, COLLECTIONS_LOAD_SUCCESS].includes(type)) {
		const id = action.user?._id
		const oldId = getState().user.current?._id
		if (signedOut() && !(type === USER_LOAD_SUCCESS && action.way)) return
		if (id != null) {
			if (oldId != null && String(oldId) !== String(id)) {
				invalidateSession()
				rootTask.cancel()
				runRoot()
				next({ type: 'RESET' })
			}
			rememberOwner(id)
		}
	}
	return next(action)
}

const withLocalReducer = (additional={})=>{
	// Both registered roots must share one writer and one set of saga watchers.
	if (store) return { store, persistor }
	sagaMiddleware = createSagaMiddleware()

	store = createStore(
		getRootReducer(additional),
		composeEnhancers(
			applyMiddleware(
				sessionBoundary,
				sagaMiddleware //should be last!!!
			)
		)
	)

	//Configure middlewares
	persistor = persistStore(store)
	runRoot()

	return {store, persistor}
}

export {store, persistor, withLocalReducer}