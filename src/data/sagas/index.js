import { all, spawn, delay, call } from 'redux-saga/effects'

import common from './common'
import user from './user'
import backups from './backups'
import collections from './collections'
import bookmarks from './bookmarks'
import filters from './filters'
import tags from './tags'
import covers from './covers'
import config from './config'
import oauth from './oauth'
import _import from './import'

//saga is restarted on failure; API errors already reach the UI
function* failSafe(saga) {
	return yield spawn(function* () {
		while (true) {
			try {
				yield call(saga)
				break
			} catch (e) {
				if (process.env.NODE_ENV!='production')
					console.error('saga fail', e)
			
				yield delay(1000)
			}
		}
	})
}

const root = function* () {
	yield all([
		user,
		config,
		backups,
		collections,
		bookmarks,
		filters,
		tags,
		covers,
		oauth,
		_import,

		common
	].map(failSafe))
}

export default root