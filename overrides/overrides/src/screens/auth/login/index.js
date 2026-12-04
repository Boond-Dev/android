import { useRef, useState, useEffect } from 'react'
import t from 't'
import { Linking, StyleSheet, Text } from 'react-native'
import { useDispatch, useSelector } from 'react-redux'
import { loginWithPassword } from 'data/actions/user'
import { userStatus, errorReason } from 'data/selectors/user'
import { links } from 'config'

import { ScrollForm, Form, InputPassword, Input } from 'co/form'
import Button, { Buttons } from 'co/button'

function AuthEmailLogin({ navigation }) {
	const dispatch = useDispatch()
	const passwordRef = useRef(null)

	const [email, setEmail] = useState('')
	const [password, setPassword] = useState('')
	const status = useSelector(state=>userStatus(state).login)
	const error = useSelector(state=>errorReason(state).login)
	const loading = status == 'loading'
	const message = status == 'error' && error ? (error.message || t.s('error')) : ''

	// Boond: react-native-screens (native-stack) leaves a pushed screen's views "not laid
	// out" after attach, and Android defers autofill until the field is laid out - so the
	// fields never start an autofill session. Mounting the form one frame after the screen
	// lets the layout settle, which is when autofill suggestions start working.
	const [formMounted, setFormMounted] = useState(false)
	useEffect(()=>{
		const frame = requestAnimationFrame(()=>setFormMounted(true))
		return ()=>cancelAnimationFrame(frame)
	}, [])

	const onSubmit = ()=>{
		if (loading)
			return

		//keyboard autocomplete can leave a trailing space, which the server rejects as
		//"invalid email or username"
		dispatch(loginWithPassword({ email: email.trim(), password }, success=>{
			if (success?.tfa)
				navigation.replace('tfa', { token: success.tfa })
		}))
	}

	return (
		<ScrollForm>
			{formMounted ? (
				<Form>
					<Input
						editable={!loading}
						value={email}
						autoFocus={true}
						blurOnSubmit={false}
						placeholder={t.s('emailOrUsername')}
						textContentType='username'
						autoComplete='username'
						importantForAutofill='yes'
						autoCapitalize='none'
						returnKeyType='next'
						onChangeText={setEmail}
						onSubmitEditing={()=>passwordRef.current?.focus()} />

					<InputPassword
						last
						ref={passwordRef}
						editable={!loading}
						value={password}
						placeholder={t.s('password')}
						textContentType='password'
						autoComplete='current-password'
						importantForAutofill='yes'
						returnKeyType='done'
						onChangeText={setPassword}
						onSubmitEditing={onSubmit} />
				</Form>
			) : null}

			{!!message ? (
				<Text style={styles.error}>{message}</Text>
			) : null}

			<Buttons vertical>
				<Button
					bold
					background='color.accent'
					disabled={loading}
					onPress={onSubmit}
					title={t.s('signIn')} />
			</Buttons>

			<Buttons vertical>
				<Button
					disabled={loading}
					onPress={()=>Linking.openURL(links.app.account.lost)}
					title={t.s('recoverPassword')} />
			</Buttons>
		</ScrollForm>
	)
}

const styles = StyleSheet.create({
	error: {
		marginTop: 12,
		marginHorizontal: 16,
		color: '#d93025',
		fontSize: 14,
		lineHeight: 19
	}
})

AuthEmailLogin.options = {
	title: t.s('signIn'),
	headerShadowVisible: false
}

export default AuthEmailLogin
