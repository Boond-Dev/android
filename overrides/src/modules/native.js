import { NativeModules } from 'react-native'

export const {
	isTablet,
	appVersion,
	openFileUrl,
	downloadFile,
	copyText
} = NativeModules.NativeBridge
