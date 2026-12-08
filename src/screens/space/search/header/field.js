import { useEffect, useRef, useState } from 'react'
import { Wrap } from './field.style'
import useQuery from '../useQuery'
import Search from 'co/form/search'

//how long typing settles before the route params (and with them the screen and
//the suggestions) update
const TYPING_DELAY = 180

function SearchField({ route: { params }, navigation, inputRef }) {
    const { autoFocus=true } = params
    const { query, setQuery } = useQuery(params, navigation)

    //the text is local while typing: navigation.setParams per keystroke re-rendered
    //the whole search screen for a list that only changes on submit
    const [value, setValue] = useState(query)
    const [syncedQuery, setSyncedQuery] = useState(query)
    const timer = useRef(null)

    //an external change (a filter appended from the menu) wins over the local text
    if (query != syncedQuery) {
        setSyncedQuery(query)
        setValue(query)
    }

    useEffect(()=>()=>{
        if (timer.current)
            clearTimeout(timer.current)
    }, [])

    //form events
    const onValueChange = next=>{
        setValue(next)

        if (timer.current)
            clearTimeout(timer.current)

        timer.current = setTimeout(()=>setQuery(next, true), TYPING_DELAY)
    }

    const onValueSubmit = ()=>{
        if (timer.current)
            clearTimeout(timer.current)

        setQuery(value, false)
    }

    //a menu action appends to the query, so a pending keystroke has to be in the
    //params before the field loses focus
    const onBlur = ()=>{
        if (!timer.current)
            return

        clearTimeout(timer.current)
        timer.current = null
        setQuery(value, true)
    }

    //auto submit
    // const setQueryDebounced = useMemo(()=>
    //     _.debounce(setQuery, 350, { maxWait: 1000 }),
    //     [setQuery]
    // )

    // useEffect(()=>{
    //     setQueryDebounced.cancel()

    //     //ignore incomplete token
    //     if (query.endsWith(':'))
    //         return

    //     //submit later bounced
    //     setQueryDebounced(query, false)
    // }, [query, onValueSubmit, setQueryDebounced])

    return (
        <Wrap>
            <Search
                ref={inputRef}
                autoFocus={autoFocus}
                variant='head'
                value={value}
                onChange={onValueChange}
                onSubmit={onValueSubmit}
                onBlur={onBlur} />
        </Wrap>
    )
}

export default SearchField