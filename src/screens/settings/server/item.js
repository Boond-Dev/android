import Goto from 'co/goto'

// Boond: forward `last` so the final row of a card has no divider
export default function Server({ navigation, last }) {
	return (
		<Goto
			last={last}
			icon='settings'
			label='Server'
			onPress={()=>navigation.navigate('settings/server')}
		/>
	)
}
