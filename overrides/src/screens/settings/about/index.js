import { Linking, Platform } from 'react-native'
import { appVersion } from 'modules/native'
import { getServerUrl } from 'local/server'

import { Form, ScrollForm } from 'co/form'
import Goto from 'co/goto'

export const repo = 'https://github.com/Boond-Dev/android'

// Boond: replaces the upstream About-adjacent cards (web/desktop app, blog,
// help, support). Fills in the information that actually applies to a
// self-hosted build and links to the source.
function SettingsAbout({ navigation }) {
	const server = getServerUrl()

	return (
		<ScrollForm>
			<Form>
				<Goto
					icon='information'
					label='Boond'
					subLabel={`${appVersion} (${Platform.OS})`} />

				<Goto
					last
					icon='server'
					label='Server'
					subLabel={server.replace(/^https?:\/\//i, '')}
					onPress={()=>navigation.navigate('settings/server')} />
			</Form>

			<Form>
				<Goto
					icon='github'
					label='Source code'
					onPress={()=>Linking.openURL(repo)} />

				<Goto
					last
					icon='file-text'
					label='License'
					onPress={()=>Linking.openURL(repo + '/blob/main/LICENSE')} />
			</Form>
		</ScrollForm>
	)
}

SettingsAbout.options = {
	title: 'About'
}

export default SettingsAbout
