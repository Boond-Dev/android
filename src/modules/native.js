import { NativeModules } from 'react-native'

export const {
	isTablet,
	appVersion,
	appVersionCode,
	openFileUrl,
	downloadFile,
	copyText,
	readClipboard,
	clearCookies
} = NativeModules.NativeBridge
