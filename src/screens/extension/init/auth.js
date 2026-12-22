import { useEffect, useState } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import { userStatus } from 'data/selectors/user'
import { refresh } from 'data/actions/user'

export default function useAuth() {
    const dispatch = useDispatch()
    const authorized = useSelector(state=>userStatus(state).authorized)
    const [failure, setFailure] = useState(null)

    useEffect(()=>{
        if (authorized != 'idle' || failure) return
        let active = true
        // A competing refresh can supersede ours without invoking its callbacks.
        const timer = setTimeout(()=>setFailure('error'), 30000)
        dispatch({
            ...refresh(),
            onFail: error=>{
                if (active) setFailure(error?.status == 401 ? 'no' : 'error')
            }
        })
        return ()=>{
            active = false
            clearTimeout(timer)
        }
    }, [authorized, dispatch, failure])

    return [authorized == 'idle' && failure ? failure : authorized, ()=>setFailure(null)]
}
