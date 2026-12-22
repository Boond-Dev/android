import { useEffect, useState } from 'react'
import { useDispatch } from 'react-redux'
import { oneUpload } from 'data/actions/bookmarks'
import { getSessionId } from 'data/modules/session'
import { uploadBatch } from './batch'

export default function useSave(values) {
    const dispatch = useDispatch()
    const [result, setResult] = useState(['saving', []])

    useEffect(()=>{
        const session = getSessionId()
        let mounted = true
        let busy = false
        const active = ()=>mounted && getSessionId() === session
        const upload = item=>new Promise((resolve, reject)=>
            dispatch(oneUpload(item, resolve, reject)))
        const run = async (pending, saved=[])=>{
            if (busy || !active()) return
            busy = true
            setResult(['saving', []])
            const { items, failed } = await uploadBatch(pending, upload, active)
            busy = false
            if (!active()) return
            const all = [...saved, ...items]
            setResult(failed.length
                ? ['partial', all, null, { failed, retry: ()=>run(failed, all) }]
                : ['loaded', all])
        }
        run(values)
        return ()=>{ mounted = false }
    }, [dispatch, values])

    return result
}
