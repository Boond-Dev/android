import { useRef, useState, useEffect } from 'react'
import { useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { API_ENDPOINT_URL } from 'data/constants/app'
import { useSelector } from 'react-redux'
import { useTheme } from 'styled-components/native'

import HighlightWebView from 'co/highlights/webview'
import { HorizontalPreloader } from './style'
import useError from './useError'

const transparentStyle = { backgroundColor: 'transparent' }

function getSource({ _id, link, type }, view, { dark, font_family, font_size }) {
    switch(view) {
        case 'cache':
            return { uri: `${API_ENDPOINT_URL}raindrop/${_id}/cache` }
        case 'article':
        case 'embed':
            return { uri: `${API_ENDPOINT_URL}raindrop/preview/${_id}?platform=android&type=${type}#solid-bg=false&theme=${dark?'night':'day'}&font-family=${encodeURIComponent(font_family)}&font-size=${font_size}` }
        default:
            return { uri: link }
    }
}

export default function OpenInternalWebView({ bookmark: { _id, link, type }, view, navigation }) {
    const ref = useRef(null)

    //appearance
    const { font_size, font_family } = useSelector(state=>state.config)
    const { dark } = useTheme()

    //source
    const source = getSource({ _id, link, type }, view, { dark, font_family, font_size })

    //back gesture
    const [canGoBack, setCanGoBack] = useState(false)
    useEffect(() => navigation.addListener('beforeRemove', (e) => {
        if (!canGoBack) return
        e.preventDefault()
        ref.current?.goBack()
    }), [navigation, canGoBack])

    //progress: the bar is animated on the UI thread, so the events no longer
    //re-render the webview; state only changes when a boolean flips
    const progress = useSharedValue(0)
    const [loaded, setLoaded] = useState(false)
    const canGoBackRef = useRef(false)

    const onLoadProgress = ({ nativeEvent })=>{
        progress.value = nativeEvent.progress

        if (canGoBackRef.current != nativeEvent.canGoBack) {
            canGoBackRef.current = nativeEvent.canGoBack
            setCanGoBack(nativeEvent.canGoBack)
        }

        const done = nativeEvent.progress == 1
        if (loaded != done)
            setLoaded(done)
    }

    const onError = useError(ref, navigation)
    const progressStyle = useAnimatedStyle(() => ({transform: [{ scaleX: progress.value }]}))
    const webViewStyle = loaded && view == 'web' ? undefined : transparentStyle

    return (
        <HighlightWebView
            outerRef={ref}

            //highlighting
            enabled={view == 'web'}
            bookmarkId={_id}

            //source
            source={source}
            sharedCookiesEnabled={view != 'web'}
            setSupportMultipleWindows={false}

            //loading
            onLoadProgress={onLoadProgress}
            onError={onError}
            startInLoadingState={true}
            renderLoading={()=><HorizontalPreloader style={progressStyle} />}
            style={webViewStyle}

            //gestures
            allowsBackForwardNavigationGestures
            pullToRefreshEnabled={true}

            //maybe fix select text issue on some devices?
            nestedScrollEnabled={true}
            overScrollMode='never'

            //media
            autoManageStatusBarEnabled
            allowsFullscreenVideo
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false} />
    )
}