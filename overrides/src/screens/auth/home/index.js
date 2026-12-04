import { Alert, Image } from 'react-native'
import t from 't'
import { getServerUrl, serverLabel } from 'local/server'
import { useSwitchServer } from 'local/switchServer'

import { Form } from 'co/form'
import Goto from 'co/goto'
import { WelcomeView, IntroView, IntroTitle, IntroSubtitle } from './style'

function AuthWelcome({ navigation }) {
	const onLogin = ()=>
		navigation.navigate('login')

	const onRegister = ()=>
		navigation.navigate('register')

	const server = getServerUrl()
	const switchServer = useSwitchServer()

	const onDemo = async ()=>{
		try {
			await switchServer(t.s('boondDemoServer'))
			Alert.alert(
				t.s('boondTryDemo'),
				`${t.s('boondDemoServer')}\n\nDemo / demodemo`,
				[{ text: t.s('signIn'), onPress: onLogin }]
			)
		} catch (error) {
			Alert.alert(t.s('error'), error?.message || t.s('somethingWentWrong'))
		}
	}

	return (
		<WelcomeView>
			<IntroView>
				<Image
					source={require('./assets/logoBig.png')}
					fadeDuration={0}
					accessibilityRole='image'
					accessibilityLabel='Boond' />
				<IntroTitle>{t.s('boondWelcome')}</IntroTitle>
				<IntroSubtitle>{t.s('boondTagline')}</IntroSubtitle>
			</IntroView>

			{/* the server is the first thing to get right, so it comes before signing in */}
			<Form>
				<Goto
					last
					icon='server'
					color={server ? 'green' : 'danger'}
					label={t.s('boondCurrentServer')}
					subLabel={server ? serverLabel(server) : t.s('boondNotConfigured')}
					onPress={()=>navigation.navigate('server')} />
			</Form>

			<Form>
				<Goto
					icon='mail' variant='fill'
					label={t.s('signIn')}
					onPress={onLogin} />

				<Goto
					icon='user-add' variant='fill'
					label={t.s('register')}
					onPress={onRegister} />

				<Goto
					last
					icon='server'
					label={t.s('boondTryDemo')}
					subLabel='demo / demodemo'
					onPress={onDemo} />
			</Form>
		</WelcomeView>
	)
}

AuthWelcome.options = {
	headerShown: false
}

export default AuthWelcome
