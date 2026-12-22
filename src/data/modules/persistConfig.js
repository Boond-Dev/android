import { owner, identity, signedOut } from 'local/session'
import Immutable from 'seamless-immutable'
import { createTransform } from 'redux-persist'

// redux-persist is throttled: with 0 every dispatch serialised and wrote every
// whitelisted slice to MMKV, synchronously, on the JS thread. A short window also
// batches the many dispatches one action produces.
var throttle = 750

const ImmutableTransform = createTransform(
	//save
	(state, key) => state.asMutable ? state.asMutable({deep: true}) : state,
	//get
	(state, key) => Immutable(state)
)

let storage

//browser env
if (RAINDROP_ENVIRONMENT == 'browser')
	storage = require('localforage')
//react native
else {
	const mmkv = require('react-native-mmkv').createMMKV({ id: 'redux-persist' })

	storage = {
		getItem: (key) => Promise.resolve(mmkv.getString(key) ?? null),
		setItem: (key, value) => { mmkv.set(key, value); return Promise.resolve(true) },
		removeItem: (key) => { mmkv.remove(key); return Promise.resolve() }
	}
}

const version = 43

// Keep the owner in the same serialized snapshot as the cached records.
const snapshotOwner = createTransform(
	user=>({ ...user, cacheOwner: owner() }),
	user=>user,
	{ whitelist: ['user'] }
)

export default {
	key: 'primary',
	version,
	migrate: async state=>{
		if (!state) return {}
		const user = state.user
		const id = user?.current?._id
		if (!signedOut() && state._persist?.version === version && id != null &&
			user.status?.authorized === 'yes' && user.cacheOwner === owner() &&
			user.cacheOwner === identity(id))
			return state

		// Old builds cannot prove ownership. Retain device appearance only.
		return { local: state.local, config: { lang: state.config?.lang || '' } }
	},
	whitelist: [
		'backups',
		'config',
		'collections',
		'bookmarks',
		'filters',
		'tags',
		'user',
		'local',
		...(process.env.NODE_ENV == 'development' ? ['import'] : []),

		//app specifics
		'app'
	],
	throttle,
	storage,
	transforms: [ImmutableTransform, snapshotOwner],
	debug: false,
	stateReconciler: false
}