import { useEffect, useState } from 'react'
import { useDispatch } from 'react-redux'
import { draftLoad } from 'data/actions/bookmarks'

// Scope feedback to this request. Cached draft status cannot tell a previous
// bookmark apart from one created by this particular share.
export default function useSave(values) {
    const dispatch = useDispatch()
    const [result, setResult] = useState(['loading', []])

    useEffect(()=>{
        const [item] = values
        let active = true
        dispatch(draftLoad(item.link, {
            item,
            autoCreate: true,
            onExisting: existing=>{
                const removed = (existing.collectionId ?? existing.collection?.$id) == -99
                if (active) setResult([removed ? 'removed' : 'existing', []])
            },
            onSuccess: items=>{
                if (active) setResult(items?.[0]?._id ? ['loaded', items] : ['error', []])
            },
            onFail: error=>{
                if (active) setResult(['error', [], error])
            }
        }))
        return ()=>{ active = false }
    }, [dispatch, values])

    return result
}
