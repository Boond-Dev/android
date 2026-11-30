import { NativeModules } from 'react-native'

export const {
	isTablet,
	appVersion,
	openFileUrl,
	downloadFile
} = NativeModules.NativeBridge