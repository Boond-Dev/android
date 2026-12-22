import { useState, useRef } from 'react'
import t from 't'
import { Alert, StyleSheet, Text } from 'react-native'
import { useDispatch, useSelector } from 'react-redux'
import { user as getUser } from 'data/selectors/user'
import { API_ENDPOINT_URL } from 'data/constants/app'
import { raw } from 'data/modules/nativeFetch'
import { deletionOutcome } from 'data/modules/settingsChecks'
import { getSessionId } from 'data/modules/session'
import PreventClose from 'co/navigation/preventClose'
import { refresh } from 'data/actions/user'
import { USER_NOT_AUTHORIZED } from 'data/constants/user'

import { ScrollForm, Form, FormSection, Input, InputPassword } from 'co/form'
import { SectionText } from 'co/style/section'
import Button, { Buttons } from 'co/button'

// Boond: Play requires an in-app way to delete an account. The self-hosted server
// exposes POST /v1/user/remove (the same endpoint its own account page posts to):
// form fields `confirm=DELETE`, `password` and, when 2FA is on, `code`. It revokes
// every session and clears the cookie, so the app can simply drop its own state.
const unknownOutcome = 'Deletion could not be confirmed. Check with your server administrator before trying again.'

function SettingsProfileDelete({ navigation }) {
	const dispatch = useDispatch()
	const user = useSelector(getUser) || {}
	const tfaEnabled = !!user?.tfa?.enabled

	const [password, setPassword] = useState('')
	const [code, setCode] = useState('')
	const [confirm, setConfirm] = useState('')
	const [busy, setBusy] = useState(false)
	const [problem, setProblem] = useState('')

	const submitting = useRef(false)
	const ready = confirm.trim().toUpperCase() == 'DELETE' && (!!password || !user.password) && (!tfaEnabled || !!code.trim())

	const reconcile = ()=>{
		setConfirm('')
		setPassword('')
		setCode('')
		setProblem(unknownOutcome)
		Alert.alert(t.s('boondDeleteAccount'), unknownOutcome)
		dispatch(refresh())
	}

	const onDelete = async ()=>{
		if (!ready || busy || submitting.current)
			return

		const session = getSessionId()
		submitting.current = true
		setBusy(true)
		setProblem('')

		try{
			const body = [
				'confirm=DELETE',
				'password=' + encodeURIComponent(password),
				code ? 'code=' + encodeURIComponent(code.trim()) : ''
			].filter(Boolean).join('&')

			const endpoint = API_ENDPOINT_URL + 'user/remove'
			const res = await raw(endpoint, {
				method: 'POST',
				retries: 0,
				headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
				body
			})
			const outcome = await deletionOutcome(res, endpoint)
			if (session != getSessionId()) return
			if (!outcome.confirmed) {
				if (typeof outcome.error == 'string') setProblem(outcome.error)
				else reconcile()
				return
			}
			dispatch({ type: USER_NOT_AUTHORIZED })
		}catch {
			if (session == getSessionId()) reconcile()
		}finally{
			submitting.current = false
			setBusy(false)
		}
	}

	return (
		<ScrollForm>
			{busy && <PreventClose />}
			<FormSection><SectionText>{t.s('deleteAccount') || 'Delete account'}</SectionText></FormSection>

			<Text style={styles.warning}>
				{t.s('boondDeleteWarning').replace('{email}', user.email || user.name || '')}
			</Text>

			<Form>
				<InputPassword
					value={password}
					placeholder={t.s('password')}
					autoComplete='current-password'
					textContentType='password'
					returnKeyType='next'
					onChangeText={setPassword} />

				{tfaEnabled ? (
					<Input
						last
						value={code}
						placeholder={t.s('boondTwoFactor')}
						keyboardType='number-pad'
						autoComplete='one-time-code'
						onChangeText={setCode} />
				) : null}
			</Form>

			<FormSection><SectionText>{t.s('boondTypeDelete')}</SectionText></FormSection>
			<Form>
				<Input
					last
					value={confirm}
					placeholder='DELETE'
					autoCapitalize='characters'
					autoCorrect={false}
					onChangeText={setConfirm} />
			</Form>

			{problem ? <Text style={styles.problem}>{problem}</Text> : null}

			<Buttons vertical>
				<Button
					bold
					background='color.danger'
					disabled={!ready || busy}
					title={busy ? t.s('boondDeleting') : t.s('boondDeleteAccount')}
					onPress={onDelete} />
				<Button
					disabled={busy}
					title={problem == unknownOutcome ? 'Close' : t.s('cancel')}
					onPress={()=>navigation.goBack()} />
			</Buttons>
		</ScrollForm>
	)
}

const styles = StyleSheet.create({
	warning: { fontSize: 14, lineHeight: 20, color: '#555', marginHorizontal: 16, marginTop: 8, marginBottom: 14 },
	problem: { color: '#d93025', fontSize: 14, lineHeight: 19, marginHorizontal: 16, marginTop: 10 }
})

SettingsProfileDelete.options = {
	title: t.s('boondDeleteAccount')
}

export default SettingsProfileDelete
