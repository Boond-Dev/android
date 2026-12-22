// Real draft reducer + saga, with an in-memory Redux store and no network.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { transformSync } from '@babel/core'
import { createStore, applyMiddleware } from 'redux'
import createSagaMiddleware from 'redux-saga'
import Immutable from 'seamless-immutable'

const require = createRequire(import.meta.url)
function load(path, mocks={}) {
    const source = readFileSync(new URL('../src/' + path + '.js', import.meta.url), 'utf8')
    const { code } = transformSync(source, {
        babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-modules-commonjs']
    })
    const exports = {}
    Function('require', 'exports', code)(id=>mocks[id] ?? require(id), exports)
    return exports
}

const { uploadBatch } = load('screens/create/types/batch')
const upload = async id=>{
    if (id == 2) throw new Error('offline')
    return [{ _id: id }]
}
const batch = await uploadBatch([1,2,3], upload, ()=>true)
assert.deepEqual(batch, { items: [{ _id: 1 }, { _id: 3 }], failed: [2] })
assert.deepEqual(await uploadBatch(batch.failed, async id=>[{ _id: id }], ()=>true), {
    items: [{ _id: 2 }], failed: []
})
assert.deepEqual(await uploadBatch([1], upload, ()=>false), { items: [], failed: [] })

const constants = load('data/constants/bookmarks')
const helpers = load('data/helpers/bookmarks/index', {
    './blankSpace': {}, './getUrl': {}, './queryIsEqual': {}, './normalizeRecentSearch': {}
})
const dependencies = {
    '../../constants/bookmarks': constants,
    '../../helpers/bookmarks': helpers,
    '../../modules/api': { get: path=>path.includes('exists') ? { ids: [7] } : { item: { _id: 7 } } },
    '../../modules/pageMeta': {}
}
const reducer = load('data/reducers/bookmarks/draft', dependencies).default
const saga = load('data/sagas/bookmarks/draft', dependencies).default
const effects = createSagaMiddleware()
const sent = []
const store = createStore((state={ bookmarks: Immutable({ drafts: {}, meta: {}, elements: {} }) }, action)=>{
    sent.push(action)
    return { bookmarks: reducer(state.bookmarks, action) || state.bookmarks }
}, applyMiddleware(effects))
const task = effects.run(saga)
const emit = (type, props={})=>store.dispatch({ type, _id: 7, ...props })
let existing
emit(constants.BOOKMARK_DRAFT_LOAD_REQ, {
    _id: 'https://example.org', newOne: { autoCreate: true, onExisting: item=>{ existing = item } }
})
assert.equal(existing._id, 7)
assert.equal(sent.some(action=>action.type == constants.BOOKMARK_CREATE_REQ), false)

emit(constants.BOOKMARK_DRAFT_LOAD_SUCCESS, { item: { _id: 7, title: 'old' } })
emit(constants.BOOKMARK_DRAFT_CHANGE, { changed: { title: 'first', tags: ['tag'] } })
emit(constants.BOOKMARK_DRAFT_COMMIT)
const first = sent.at(-1)
assert.equal(first.type, constants.BOOKMARK_UPDATE_REQ)
emit(constants.BOOKMARK_DRAFT_CHANGE, { changed: { title: 'second', note: 'later' } })
emit(constants.BOOKMARK_DRAFT_COMMIT)
assert.equal(sent.at(-1).waitForSave, true)
emit(constants.BOOKMARK_UPDATE_SUCCESS, {
    draftSnapshot: first.draftSnapshot, item: { _id: 7, ...first.set }
})
const followup = sent.at(-1)
assert.equal(followup.type, constants.BOOKMARK_UPDATE_REQ)
assert.deepEqual(followup.set, { title: 'second', note: 'later' })
emit(constants.BOOKMARK_UPDATE_ERROR, { draftSnapshot: followup.draftSnapshot })
assert.deepEqual([...store.getState().bookmarks.drafts[7].changedFields], ['title','note'])
emit(constants.BOOKMARK_DRAFT_COMMIT)
const retry = sent.at(-1)
emit(constants.BOOKMARK_UPDATE_SUCCESS, {
    draftSnapshot: retry.draftSnapshot, item: { _id: 7, ...retry.set }
})
assert.equal(store.getState().bookmarks.drafts[7].changedFields.length, 0)
task.cancel()
console.log('Share and draft regression checks passed')
