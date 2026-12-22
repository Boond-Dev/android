import { NativeModules } from 'react-native'

export const {
	isTablet,
	appVersion,
	appVersionCode,
	openFileUrl,
	downloadFile,
	copyText,
	readClipboard,
	readPreview,
	clearCookies
} = NativeModules.NativeBridge
