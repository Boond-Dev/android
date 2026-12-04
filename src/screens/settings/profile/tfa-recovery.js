import { StyleSheet, Share, Text, View } from 'react-native'
import { copyText } from 'modules/native'

import { ScrollForm, Form, FormSection } from 'co/form'
import { SectionText } from 'co/style/section'
import Button, { Buttons } from 'co/button'

// Boond: the recovery code is shown exactly once. An Alert cannot be copied from, so
// it gets a real screen with copy/share and an explicit "I saved it" step.
export default function SettingsProfileTfaRecovery({ route, navigation }) {
	const code = route?.params?.code || ''

	return (
		<ScrollForm>
			<FormSection><SectionText>Save this recovery code</SectionText></FormSection>

			<Text style={styles.help}>
				It is the only way back into your account if you lose your authenticator app.
				It works once and cannot be shown again.
			</Text>

			<View style={styles.codeBox}>
				<Text selectable style={styles.code}>{code}</Text>
			</View>

			<Buttons vertical>
				<Button
					bold
					background='color.accent'
					title='Copy code'
					onPress={()=>copyText(code)} />
				<Button
					title='Share code'
					onPress={()=>Share.share({ message: `Boond two-factor recovery code: ${code}` })} />
			</Buttons>

			<Form>
				<FormSection><SectionText>Then</SectionText></FormSection>
			</Form>

			<Buttons vertical>
				<Button
					bold
					title='I saved it'
					onPress={()=>navigation.goBack()} />
			</Buttons>
		</ScrollForm>
	)
}

const styles = StyleSheet.create({
	help: { fontSize: 14, lineHeight: 20, color: '#555', marginHorizontal: 16, marginTop: 8 },
	codeBox: { marginHorizontal: 16, marginTop: 16, marginBottom: 8, paddingVertical: 18, paddingHorizontal: 16, borderRadius: 12, backgroundColor: '#f2f2f2', alignItems: 'center' },
	code: { fontSize: 22, letterSpacing: 1.5, fontWeight: '600', color: '#111' }
})

SettingsProfileTfaRecovery.options = {
	title: 'Recovery code',
	headerBackVisible: false,
	gestureEnabled: false
}
