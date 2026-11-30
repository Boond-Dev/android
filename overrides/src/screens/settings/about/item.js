import { appVersion } from 'modules/native'

import Goto from 'co/goto'

export default function AboutItem({ last, navigation }) {
	return (
		<Goto
			last={last}
			label='About'
			subLabel={appVersion}
			icon='information'
			onPress={()=>navigation.navigate('settings/about')} />
	)
}
