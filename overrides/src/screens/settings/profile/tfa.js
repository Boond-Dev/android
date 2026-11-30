import { useState } from 'react'
import t from 't'
import { Alert, Image, View } from 'react-native'
import { useDispatch, useSelector } from 'react-redux'
import { user as getUser } from 'data/selectors/user'
import { tfaConfigure, tfaVerify, tfaRevoke } from 'data/actions/user'

import { ScrollForm, Form, FormSection, Input } from 'co/form'
import { SectionText } from 'co/style/section'
import Button, { Buttons } from 'co/button'
import Goto from 'co/goto'

// Boond: 2FA setup against GET/POST/DELETE /v1/user/tfa. The secret is shown
// with its QR code, then confirmed with a code; the recovery code is shown once.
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
			Alert.alert(
				'Two-factor authentication enabled',
				`Recovery code (save it now, it is shown once):\n\n${recoveryCode}`,
				[{ text: 'OK', onPress: ()=>navigation.goBack() }]
			)
		}, error=>{
			setBusy(false)
			onError(error)
		}))
	}

	const onDisable = ()=>{
		setBusy(true)
		dispatch(tfaRevoke({ code }, ()=>{
			setBusy(false)
			setCode('')
			Alert.alert('Two-factor authentication disabled')
		}, error=>{
			setBusy(false)
			onError(error)
		}))
	}

	if (setup)
		return (
			<ScrollForm>
				<FormSection><SectionText>Scan the QR code with your authenticator app</SectionText></FormSection>

				{!!setup.qrCode && (
					<View style={{ alignItems: 'center', padding: 16 }}>
						<Image source={{ uri: setup.qrCode }} style={{ width: 200, height: 200 }} resizeMode='contain' />
					</View>
				)}

				<Form>
					<Goto last icon='key' label='Secret' subLabel={setup.secret} />
				</Form>

				<FormSection><SectionText>Enter the 6-digit code to confirm</SectionText></FormSection>
				<Form>
					<Input
						last
						value={code}
						placeholder='123456'
						keyboardType='number-pad'
						maxLength={6}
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
					<FormSection><SectionText>Enter a current code to disable two-factor authentication</SectionText></FormSection>
					<Form>
						<Input
							last
							value={code}
							placeholder='123456'
							keyboardType='number-pad'
							maxLength={6}
							onChangeText={setCode} />
					</Form>

					<Buttons vertical>
						<Button
							bold
							background='color.danger'
							disabled={busy || code.length < 6}
							title='Disable'
							onPress={onDisable} />
					</Buttons>
				</>
			) : (
				<Buttons vertical>
					<Button
						bold
						background='color.accent'
						disabled={busy}
						title='Enable two-factor authentication'
						onPress={onStart} />
				</Buttons>
			)}
		</ScrollForm>
	)
}

SettingsProfileTfa.options = {
	title: 'Two-factor authentication'
}

export default SettingsProfileTfa
