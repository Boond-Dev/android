// Run the real bookmark and sort reducers in their normal order, without Metro.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { transformFileSync } from '@babel/core'
import Immutable from 'seamless-immutable'

function loadModule(filename) {
    const require = createRequire(filename)
    const { code } = transformFileSync(filename, {
        configFile: false,
        babelrc: false,
        plugins: ['@babel/plugin-transform-modules-commonjs']
    })
    const exports = {}
    const resolve = name=>{
        if (name.startsWith('.')) return loadModule(require.resolve(name))
        if (name == 'lodash-es') return require('lodash')
        if (name == 'redux-persist/src/constants') return require('redux-persist/lib/constants')
        return require(name)
    }
    new Function('require', 'exports', code)(resolve, exports)
    return exports
}

const require = createRequire(import.meta.url)
const space = loadModule(require.resolve('../src/data/reducers/bookmarks/space')).default
const sort = loadModule(require.resolve('../src/data/reducers/bookmarks/sort')).default
const actions = loadModule(require.resolve('../src/data/actions/bookmarks/space'))
let state = Immutable({ spaces: {}, elements: {}, meta: {} })
function dispatch(action) {
    state = space(state, action) || state
    state = sort(state, action) || state
    return action
}

const begin = search=>dispatch(actions.load('0s', { search }))
const version = action=>dispatch({ ...action, type: 'SPACE_LOAD_REQ', lastAction: 10, version: 1 })
const finish = (action, ids)=>dispatch({
    ...action, type: 'SPACE_LOAD_SUCCESS', items: ids.map(_id=>({ _id })), count: ids.length
})
const fail = action=>dispatch({ ...action, type: 'SPACE_LOAD_ERROR', error: { status: 503 } })
const current = ()=>state.spaces['0s']

const first = begin('first')
fail(first)
assert.equal(current().status.main, 'error')
const retry = begin('first')
const newer = begin('second')
assert.equal(version(retry).ignore, true)
const second = version(newer)
assert.equal(version(first).ignore, true)
assert.equal(second.query.search, 'second')
const third = version(begin('third'))
finish(second, [1])
assert.equal(current().ids.length, 0)
assert.equal(current().status.main, 'loading')
finish(third, [])
fail(second)
assert.equal(current().status.main, 'empty')

const earlier = version(begin('A'))
begin('B')
const latest = version(begin('A'))
finish(earlier, [2])
fail(earlier)
assert.equal(current().status.main, 'loading')
finish(latest, [3])
assert.equal(current().ids[0], 3)

const sorted = dispatch(actions.changeSort('0s', 'title'))
dispatch({ ...sorted, type: 'SPACE_LOAD_SUCCESS', items: [{ _id: 3 }], count: 5 })
const page = dispatch(actions.nextPage('0s'))
assert.equal(page.query.page, 1)
dispatch({ ...page, type: 'SPACE_NEXTPAGE_SUCCESS', items: [{ _id: 4 }], count: 5 })
assert.equal(version(dispatch(actions.refresh('0s'))).ignore, true)
assert.equal(current().query.page, 1)
const oldPage = dispatch(actions.nextPage('0s'))
fail(dispatch(actions.refresh('0s')))
dispatch({ ...oldPage, type: 'SPACE_NEXTPAGE_SUCCESS', items: [{ _id: 5 }], count: 5 })
assert.equal(current().ids.length, 0)
const next = version(begin('D'))
dispatch({ ...oldPage, type: 'SPACE_NEXTPAGE_SUCCESS', items: [{ _id: 5 }], count: 5 })
finish(next, [6])
assert.deepEqual([...current().ids], [6])
console.log('Search race, retry, empty result, sort and pagination checks passed')
