import ServerSetup from 'screens/server'
import { configureServer } from 'data/constants/app'
import { getServerUrl, saveServerUrl } from 'local/server'

export default function SettingsServer({ navigation }) {
	return (
		<ServerSetup
			initial={getServerUrl()}
			title='Server'
			subtitle='Change the Boond server used by this app.'
			submitLabel='Save'
			onDone={url=>{
				const saved = saveServerUrl(url)
				configureServer(saved)
				navigation.goBack()
			}}
		/>
	)
}

SettingsServer.options = {
	title: 'Server'
}
