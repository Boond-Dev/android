import { useState, useEffect } from 'react'
import t from 't'
import { Linking, Alert } from 'react-native'
import { useDispatch, useSelector } from 'react-redux'
import { loginWithPassword } from 'data/actions/user'
import { userStatus, errorReason } from 'data/selectors/user'
import { links } from 'config'

import { ScrollForm, Form, InputPassword, Input } from 'co/form'
import Button, { Buttons } from 'co/button'

function AuthEmailLogin({ navigation }) {
	const dispatch = useDispatch()

	const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
	const status = useSelector(state=>userStatus(state).login)
    const error = useSelector(state=>errorReason(state).login)

	// Boond: react-native-screens (native-stack) leaves a pushed screen's views "not laid
	// out" after attach, and Android defers autofill until the field is laid out - so the
	// fields never start an autofill session. Mounting the form one frame after the screen
	// lets the layout settle, which is when autofill suggestions start working.
	const [formMounted, setFormMounted] = useState(false)
	useEffect(()=>{
		const frame = requestAnimationFrame(()=>setFormMounted(true))
		return ()=>cancelAnimationFrame(frame)
	}, [])

	useEffect(()=>{
        if (status == 'error' && error)
			Alert.alert(t.s('error'), error?.message)
    }, [status, error])

	const onSubmit = ()=>{
        dispatch(loginWithPassword({ email, password }, success=>{
            if (success?.tfa)
				navigation.replace('tfa', { token: success.tfa })
        }))
    }

	return (
		<ScrollForm>
			{formMounted ? (
				<Form>
					<Input
						editable={status != 'loading'}
						value={email}
						autoFocus={true}
						blurOnSubmit={false}
						placeholder={t.s('emailOrUsername')}
						textContentType='username'
						autoComplete='username'
						importantForAutofill='yes'
						autoCapitalize='none'
						returnKeyType='done'
						onChangeText={setEmail}
						onSubmitEditing={onSubmit} />

					<InputPassword
						last
						editable={status != 'loading'}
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

			<Buttons vertical>
				<Button
					bold
					background='color.accent'
					disabled={status == 'loading'}
					onPress={onSubmit}
					title={t.s('signIn')} />
			</Buttons>

			<Buttons vertical>
				<Button
					disabled={status == 'loading'}
					onPress={()=>Linking.openURL(links.app.account.lost)}
					title={t.s('recoverPassword')} />
			</Buttons>
		</ScrollForm>
	)
}

AuthEmailLogin.options = {
	title: t.s('signIn'),
	headerShadowVisible: false
}

export default AuthEmailLogin
