import { useState } from 'react'
import t from 't'
import { Alert, Image, Linking, StyleSheet, Text, View } from 'react-native'
import { useDispatch, useSelector } from 'react-redux'
import { user as getUser } from 'data/selectors/user'
import { tfaConfigure, tfaVerify, tfaRevoke } from 'data/actions/user'
import { copyText } from 'modules/native'

import { ScrollForm, Form, FormSection, Input } from 'co/form'
import { SectionText } from 'co/style/section'
import Button, { Buttons } from 'co/button'
import Goto from 'co/goto'

// Boond: 2FA setup against GET/POST/DELETE /v1/user/tfa. The secret and QR are shown
// first, then a code confirms it; the one-time recovery code gets its own screen
// (it can be copied, shared, and cannot be recovered later).
function SettingsProfileTfa({ navigation }) {
	const dispatch = useDispatch()
	const user = useSelector(getUser) || {}
	const enabled = !!user?.tfa?.enabled

	const [setup, setSetup] = useState(null)
	const [code, setCode] = useState('')
	const [busy, setBusy] = useState(false)

	const onError = error=>
		Alert.alert(t.s('error'), error?.message || 'Something went wrong')

	const onStart = ()=>{
		setBusy(true)
		dispatch(tfaConfigure(({ secret, qrCode })=>{
			setBusy(false)
			setSetup({ secret, qrCode })
		}, error=>{
			setBusy(false)
			onError(error)
		}))
	}

	const onVerify = ()=>{
		setBusy(true)
		dispatch(tfaVerify({ code }, ({ recoveryCode })=>{
			setBusy(false)
			setCode('')
			setSetup(null)
			//replace, so "back" cannot land on the setup form of an enabled account
			navigation.replace('settings/profile/tfa-recovery', { code: recoveryCode })
		}, error=>{
			setBusy(false)
			onError(error)
		}))
	}

	const onDisable = ()=>{
		setBusy(true)
		dispatch(tfaRevoke({ code: code.trim() }, ()=>{
			setBusy(false)
			setCode('')
			Alert.alert('Two-factor authentication disabled')
		}, error=>{
			setBusy(false)
			onError(error)
		}))
	}

	const otpauth = setup ? `otpauth://totp/${encodeURIComponent(`Boond:${user.email || user.name || 'account'}`)}?secret=${setup.secret}&issuer=Boond` : ''

	if (setup)
		return (
			<ScrollForm>
				<FormSection><SectionText>Scan the QR code with your authenticator app</SectionText></FormSection>

				{!!setup.qrCode && (
					<View style={styles.qr}>
						<Image source={{ uri: setup.qrCode }} style={styles.qrImage} resizeMode='contain' />
					</View>
				)}

				<Form>
					<Goto
						icon='key'
						label='Secret'
						subLabel={setup.secret}
						onPress={()=>copyText(setup.secret).then(()=>Alert.alert('', 'Secret copied'))} />

					<Goto
						last
						icon='external-link'
						label='Open in authenticator app'
						onPress={()=>Linking.openURL(otpauth).catch(()=>Alert.alert('', 'No authenticator app found'))} />
				</Form>

				<FormSection><SectionText>Enter the 6-digit code to confirm</SectionText></FormSection>
				<Form>
					<Input
						last
						value={code}
						placeholder='123456'
						keyboardType='number-pad'
						maxLength={6}
						autoComplete='one-time-code'
						onChangeText={setCode} />
				</Form>

				<Buttons vertical>
					<Button bold background='color.accent' disabled={busy || code.length < 6} title='Enable' onPress={onVerify} />
					<Button title={t.s('cancel')} onPress={()=>{ setSetup(null); setCode('') }} />
				</Buttons>
			</ScrollForm>
		)

	return (
		<ScrollForm>
			<Form>
				<Goto
					last
					icon={enabled ? 'shield-check' : 'shield'}
					color={enabled ? 'green' : undefined}
					label='Two-factor authentication'
					subLabel={enabled ? 'Enabled' : 'Disabled'} />
			</Form>

			{enabled ? (
				<>
					<FormSection><SectionText>Enter a current code, or one of your recovery codes, to disable</SectionText></FormSection>
					<Form>
						<Input
							last
							value={code}
							placeholder='123456 or recovery code'
							autoCapitalize='characters'
							autoCorrect={false}
							autoComplete='one-time-code'
							onChangeText={setCode} />
					</Form>

					<Buttons vertical>
						<Button
							bold
							background='color.danger'
							disabled={busy || code.trim().length < 6}
							title='Disable'
							onPress={onDisable} />
					</Buttons>
				</>
			) : (
				<>
					<Text style={styles.help}>
						Two-factor authentication asks for a code from your authenticator app when you
						sign in. You will be given a recovery code once — keep it somewhere safe.
					</Text>
					<Buttons vertical>
						<Button
							bold
							background='color.accent'
							disabled={busy}
							title='Enable two-factor authentication'
							onPress={onStart} />
					</Buttons>
				</>
			)}
		</ScrollForm>
	)
}

const styles = StyleSheet.create({
	qr: { alignItems: 'center', padding: 16 },
	qrImage: { width: 200, height: 200 },
	help: { fontSize: 14, lineHeight: 20, color: '#555', marginHorizontal: 16, marginTop: 8, marginBottom: 4 }
})

SettingsProfileTfa.options = {
	title: 'Two-factor authentication'
}

export default SettingsProfileTfa
