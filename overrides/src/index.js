//react + navigation
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { AppRegistry, I18nManager } from 'react-native'
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context'
import { enableFreeze } from 'react-native-screens'

//polyfills
import 'react-native-url-polyfill/auto'

//Boond: the share sheet starts this process with only ExtensionActivity, so the API
//base has to be configured before either component registers. Otherwise a cold share
//send runs with API_ENDPOINT_URL == "" and every request fails.
import { getServerUrl, clearServerUrl } from 'local/server'
import { configureServer } from 'data/constants/app'

//redux
import { Provider } from 'react-redux'
import { PersistGate } from 'redux-persist/es/integration/react'
import { withLocalReducer } from 'data'
import localReducers from 'local/reducers'

//styles
import Appearance from 'modules/appearance'
import Translate from 'modules/translate/component'

enableFreeze()

//disable RTL
I18nManager.allowRTL(false)

//configure the stored server before any component (app or extension) can run.
//A stored value that no longer validates (a release build rejects plain http, or
//the value is malformed) must not throw before the first render: drop it and the
//server-setup screen takes over.
const storedServer = getServerUrl()
if (storedServer)
    try {
        configureServer(storedServer)
    } catch (e) {
        clearServerUrl()
    }

//common bootstrap logic
const flexOne = {flex:1}
function Bootstrap(Component) {
    //init redux
    const storage = withLocalReducer(localReducers)

    //do not use <StrictMode> here, otherwise whole app re-renders twice O_o
    return ()=>(
        <Provider store={storage.store}>
            <PersistGate persistor={storage.persistor}>
                <Translate>
                    <Appearance>
                        <SafeAreaProvider style={flexOne} initialMetrics={initialWindowMetrics}>
                            <GestureHandlerRootView style={flexOne}>
                                <KeyboardProvider>
                                    <Component />
                                </KeyboardProvider>
                            </GestureHandlerRootView>
                        </SafeAreaProvider>
                    </Appearance>
                </Translate>
            </PersistGate>
        </Provider>
    )
}

//register targets
AppRegistry.registerComponent('app', () => 
    Bootstrap(require('./app').default)
)

AppRegistry.registerComponent('extension', () => 
    Bootstrap(require('./extension').default)
)