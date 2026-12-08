import { memo } from 'react';
import t from 't'
import { parseDate } from './parse'
import dateFnsFormat from 'date-fns/format'

let _format
let _formatLang
function getFormat() {
    //t.currentLang does not exist: the device locale was always used, and the
    //formatter was cached across a language change
    const lang = t.locale || 'en'

    if (!_format || _formatLang != lang) {
        _format = new Intl.DateTimeFormat(
            lang,
            {
                year: 'numeric',
                month: 'long',
            }
        ).format

        _formatLang = lang
    }

    return _format
}

export const monthDate = (original) => {
    let d
    try{ d = parseDate(original) } catch(e){}

    try{
        return getFormat()(d)
    }catch(e){}

    try{
        return dateFnsFormat(d, 'MMMM yyyy')
    }catch(e){}

    return ''
}

export const MonthDate = memo(
    function({ date }) {
        return monthDate(date)
    }
)