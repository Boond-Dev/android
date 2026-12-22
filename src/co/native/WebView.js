import styled from 'styled-components/native'
import { Linking } from 'react-native'
import { WebView as NativeWebView } from 'react-native-webview'
import { ActivityIndicator } from './ActivityIndicator'

const Loading = styled(ActivityIndicator)`
	position: absolute;
	left:0;right:0;bottom:0;top:0;
	align-items: center;
	justify-content: center;
	background-color: transparent;
`

export const WebView = styled(NativeWebView).attrs(({ source, onShouldStartLoadWithRequest })=>({
	//keep this in step with NetworkGuard.USER_AGENT, so the server sees one client
	applicationNameForUserAgent: 'BoondMobile',

	androidLayerType: 'hardware',
	startInLoadingState: true,
    allowsInlineMediaPlayback: true,
    thirdPartyCookiesEnabled: false,
    sharedCookiesEnabled: true,
	javaScriptCanOpenWindowsAutomatically: true,
	setSupportMultipleWindows: false, //must be false on android, otherwise onShouldStartLoadWithRequest not works
    
	renderLoading: ()=><Loading />,
	
	onShouldStartLoadWithRequest: (r)=>{
		if (typeof onShouldStartLoadWithRequest == 'function' &&
			!onShouldStartLoadWithRequest(r))
			return false

		//about:, data: and malformed URLs have no hostname, and a source can lack
		//`uri`: treat anything unparseable as external instead of throwing
		let sameHost = false
		try{
			sameHost = new URL(r.url).hostname == new URL(source?.uri || '').hostname && !!new URL(r.url).hostname
		}catch(e){
			sameHost = false
		}

		if (!sameHost){
			Linking.openURL(r.url).catch(()=>{})
			return false
		}

		return true
	}
}))`
	flex:1;
	background-color: transparent;
`