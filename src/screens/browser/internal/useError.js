import t from 't'
import { Alert, Linking } from 'react-native'

// There is no 'overlay' route in this app, so the old implementation navigated
// nowhere and a failed page load was silent. A dialog is the smallest surface
// that actually works here.
export default function useError(ref) {
    return ({ nativeEvent })=>{
        const { url, description } = nativeEvent

        Alert.alert(
            t.s('error'),
            `Unable to open ${url}\n${description || ''}`,
            [
                { text: t.s('cancel'), style: 'cancel' },
                { text: t.s('openInBrowser'), onPress: ()=>Linking.openURL(url).catch(()=>{}) },
                { text: t.s('tryAgain'), onPress: ()=>ref.current?.reload() }
            ]
        )
    }
}