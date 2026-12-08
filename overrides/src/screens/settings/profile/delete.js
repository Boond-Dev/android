import { useState } from 'react'
import t from 't'
import { StyleSheet, Text } from 'react-native'
import { useDispatch, useSelector } from 'react-redux'
import { user as getUser } from 'data/selectors/user'
import { API_ENDPOINT_URL } from 'data/constants/app'
import { USER_NOT_AUTHORIZED } from 'data/constants/user'
import { withNativeHeaders } from 'data/modules/headers'

import { ScrollForm, Form, FormSection, Input, InputPassword } from 'co/form'
import { SectionText } from 'co/style/section'
import Button, { Buttons } from 'co/button'

// Boond: Play requires an in-app way to delete an account. The self-hosted server
// exposes POST /v1/user/remove (the same endpoint its own account page posts to):
// form fields `confirm=DELETE`, `password` and, when 2FA is on, `code`. It revokes
// every session and clears the cookie, so the app can simply drop its own state.
async function errorMessageOf(res) {
	try {
		const json = await res.json()
		return json.errorMessage || json.error || `HTTP ${res.status}`
	} catch (e) {
		return `HTTP ${res.status}`
	}
}

function SettingsProfileDelete({ navigation }) {
	const dispatch = useDispatch()
	const user = useSelector(getUser) || {}
	const tfaEnabled = !!user?.tfa?.enabled

	const [password, setPassword] = useState('')
	const [code, setCode] = useState('')
	const [confirm, setConfirm] = useState('')
	const [busy, setBusy] = useState(false)
	const [problem, setProblem] = useState('')

	const ready = confirm.trim().toUpperCase() == 'DELETE' && (!!password || !user.password) && (!tfaEnabled || !!code.trim())

	const onDelete = async ()=>{
		if (!ready || busy)
			return

		setBusy(true)
		setProblem('')

		try{
			const body = [
				'confirm=DELETE',
				'password=' + encodeURIComponent(password),
				code ? 'code=' + encodeURIComponent(code.trim()) : ''
			].filter(Boolean).join('&')

			const res = await fetch(API_ENDPOINT_URL + 'user/remove', {
				method: 'POST',
				credentials: 'include',
				headers: withNativeHeaders({ 'Content-Type': 'application/x-www-form-urlencoded' }),
				body
			})

			// A non-2xx answer is never a success: a 502 page or an expired-session
			// redirect used to fall through and wipe the local state while the
			// account still existed.
			if (!res.ok)
				throw new Error(await errorMessageOf(res))

			//the endpoint redirects to the web app on success; an error answers JSON
			const type = (res.headers.get('Content-Type') || '').toLowerCase()
			if (type.includes('json')) {
				const json = await res.json().catch(()=>({}))
				if (json.error || json.result === false)
					throw new Error(json.errorMessage || json.error || 'Could not delete the account')
			}

			dispatch({ type: 'RESET' })
			dispatch({ type: USER_NOT_AUTHORIZED })
		}catch(error){
			if (!error?.message || error.message == 'Failed to fetch')
				setProblem('The server could not be reached. The account was not deleted.')
			else
				setProblem(error.message)
			setBusy(false)
		}
	}

	return (
		<ScrollForm>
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
					title={t.s('cancel')}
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
