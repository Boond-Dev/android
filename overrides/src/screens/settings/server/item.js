import Goto from 'co/goto'

export default function Server({ navigation }) {
	return (
		<Goto
			icon='settings'
			label='Server'
			onPress={()=>navigation.navigate('settings/server')}
		/>
	)
}
