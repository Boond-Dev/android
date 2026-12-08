import { useCallback, useEffect, useRef } from 'react'

/*
    const onMessage = useMessageEffect((type, payload)=>{})
*/
export function useMessageEffect(onMessage) {
    //react-native-webview re-subscribes its emitter when the handler identity
    //changes, which happened on every render
    const handler = useRef(onMessage)

    useEffect(()=>{ handler.current = onMessage }, [onMessage])

    return useCallback(({ nativeEvent })=>{
        // The page decides what it posts, so this can be anything: not JSON, a
        // bare null, an array. Only a well-formed message is acted on.
        let data
        try{
            data = JSON.parse(nativeEvent?.data)
        }catch(e){
            return
        }

        if (!data || typeof data != 'object' || typeof data.type != 'string') return

        const { type, payload } = data

        if (typeof handler.current == 'function')
            handler.current(type, payload)
    }, [])
}

/*
    const send = useSend(ref)
    send('some_type', {payload...})
*/
//stable: it's a dependency of effects that must only re-run on their own inputs
export function useSendCallback(ref) {
    return useCallback((type, payload) => {
        if (ref.current)
            ref.current.injectJavaScript(`window.ReactNativeWebViewSendMessage(${JSON.stringify({ type, payload })}); true`)
    }, [ref])
}