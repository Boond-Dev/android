import t from 't'

let _cache = {}
const localCodes = {
    'pt_BR': 'ptBR',
    'zh-Hans': 'zhCN',
    'zh-Hant': 'zhTW'
}

// Resolved on each call: reading the getter once at import time snapshotted the
// language before the persisted choice was applied.
export function getLocale() {
    if (typeof _cache[t.locale] == 'undefined')
        _cache[t.locale] = require('date-fns/locale')[localCodes[t.locale]||t.locale] || null

    return _cache[t.locale]
}

export const locale = {
    get code() {
        return getLocale()
    }
}