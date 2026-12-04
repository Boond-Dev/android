import { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Alert, Image, Linking, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from 'styled-components/native'

import Icon from 'co/icon'
import { checkServer, normalizeServerUrl, serverLabel } from 'local/server'

const REPO = 'https://github.com/Boond-Dev/boond'
const flexOne = { flex: 1 }

// Boond: server address screen, used for first launch ("onboarding"), from the sign-in
// screen and from Settings ("change"). It verifies the address really is a Boond
// server before saving it, so a typo is caught here instead of as a confusing
// "failed to load" after sign-in.
//
//   onSubmit(url) -> Promise   saves the server and (for a change) signs out of the old one
export default function ServerSetup({
	mode = 'onboarding',
	initial = '',
	current = '',
	onSubmit
}) {
	const theme = useTheme()
	const insets = useSafeAreaInsets()
	const keyboard = useReanimatedKeyboardAnimation()
	const keyboardStyle = useAnimatedStyle(()=>({ paddingBottom: -keyboard.height.value }))
	const mounted = useRef(true)
	useEffect(()=>()=>{ mounted.current = false }, [])

	const change = mode == 'change'
	const [value, setValue] = useState(initial)
	const [phase, setPhase] = useState('idle') // idle | checking | ok | saving | error
	const [problem, setProblem] = useState(null) // { message, retryable }
	const [serverVersion, setServerVersion] = useState('')

	const busy = phase == 'checking' || phase == 'ok' || phase == 'saving'
	const insecure = /^http:\/\//i.test(value.trim())

	const save = useCallback(async (url)=>{
		setPhase('saving')
		try {
			await onSubmit(url)
		} catch (e) {
			if (mounted.current) {
				setPhase('error')
				setProblem({ message: e.message || 'Something went wrong. Try again.' })
			}
		}
	}, [onSubmit])

	const confirmChange = useCallback(()=>
		new Promise(resolve=>{
			Alert.alert(
				'Switch server?',
				'You will be signed out of the current server and bookmarks cached on this device will be removed. Nothing is deleted from either server.',
				[
					{ text: 'Cancel', style: 'cancel', onPress: ()=>resolve(false) },
					{ text: 'Switch', style: 'destructive', onPress: ()=>resolve(true) }
				],
				{ cancelable: true, onDismiss: ()=>resolve(false) }
			)
		}), [])

	const onContinue = useCallback(async (skipCheck = false)=>{
		if (busy) return
		let url
		try {
			url = normalizeServerUrl(value)
		} catch (e) {
			setPhase('error')
			setProblem({ message: e.message })
			return
		}
		setProblem(null)

		if (change && url != current && !await confirmChange()) {
			if (mounted.current) setPhase('idle')
			return
		}

		if (!skipCheck && url != current) {
			setPhase('checking')
			const res = await checkServer(url)
			if (!mounted.current) return
			if (!res.ok) {
				setPhase('error')
				setProblem({ message: res.message, retryable: true })
				return
			}
			setPhase('ok')
			if (res.version) setServerVersion(res.version)
			if (!mounted.current) return
		}
		save(url)
	}, [busy, value, current, change, confirmChange, save])

	const onChange = useCallback(text=>{
		setValue(text)
		if (phase == 'error') {
			setPhase('idle')
			setProblem(null)
		}
	}, [phase])

	const c = {
		bg: theme.background.regular,
		card: theme.background.alternative,
		text: theme.text.regular,
		muted: theme.text.secondary,
		faint: theme.text.tertiary,
		accent: theme.color.accent,
		onAccent: theme.background.regular,
		border: theme.color.border,
		danger: theme.color.danger,
		ok: theme.color.green
	}

	let label = change ? 'Switch server' : 'Connect'
	if (phase == 'checking') label = 'Checking server…'
	if (phase == 'ok') label = 'Connected'
	if (phase == 'saving') label = change ? 'Switching…' : 'Connecting…'

	const borderColor = phase == 'error' ? c.danger : phase == 'ok' ? c.ok : c.border

	return (
		<Animated.View style={[flexOne, { backgroundColor: c.bg }, keyboardStyle]}>
			<ScrollView
				keyboardShouldPersistTaps='handled'
				contentContainerStyle={[
					styles.scroll,
					{ paddingTop: (change ? 24 : insets.top + 24), paddingBottom: insets.bottom + 24, paddingLeft: insets.left + 24, paddingRight: insets.right + 24 }
				]}>

				{change ? (
					<View style={[styles.currentCard, { backgroundColor: c.card }]}>
						<Icon name='server' color='accent' size={22} />
						<View style={styles.currentText}>
							<Text style={[styles.currentLabel, { color: c.muted }]}>Current server</Text>
							<Text style={[styles.currentValue, { color: c.text }]} numberOfLines={1}>{serverLabel(current)}</Text>
						</View>
					</View>
				) : (
					<View style={styles.hero}>
						<Image source={require('screens/auth/home/assets/logoBig.png')} style={styles.logo} resizeMode='contain' fadeDuration={0} />
						<Text style={[styles.title, { color: c.text }]}>Welcome to Boond</Text>
						<Text style={[styles.subtitle, { color: c.muted }]}>Your bookmarks, on your own server.{'\n'}Enter its address to get started.</Text>
					</View>
				)}

				<View style={styles.form}>
					<Text style={[styles.label, { color: c.muted }]}>Server address</Text>
					<View style={[styles.inputWrap, { backgroundColor: c.card, borderColor }]}>
						<Icon name='global' color={phase == 'error' ? 'danger' : phase == 'ok' ? 'green' : 'text.secondary'} size={20} />
						<TextInput
							value={value}
							onChangeText={onChange}
							onSubmitEditing={()=>onContinue()}
							editable={!busy}
							autoCapitalize='none'
							autoCorrect={false}
							autoComplete='off'
							spellCheck={false}
							keyboardType='url'
							textContentType='URL'
							returnKeyType='go'
							placeholder='boond.example.com'
							placeholderTextColor={c.faint}
							selectionColor={c.accent}
							keyboardAppearance={theme.dark ? 'dark' : 'default'}
							underlineColorAndroid='transparent'
							disableFullscreenUI
							style={[styles.input, { color: c.text }]}
						/>
					</View>

					{problem ? (
						<View style={styles.messageRow}>
							<Icon name='error-warning' variant='fill' color='danger' size={16} />
							<Text style={[styles.message, { color: c.danger }]}>{problem.message}</Text>
						</View>
					) : insecure ? (
						<View style={styles.messageRow}>
							<Icon name='error-warning' variant='fill' color='warning' size={16} />
							<Text style={[styles.message, { color: c.muted }]}>http:// is not encrypted. Only use it on a network you trust.</Text>
						</View>
					) : (
						<Text style={[styles.help, { color: c.faint }]}>
							{serverVersion ? `Boond ${serverVersion}` : 'The address you use to open Boond in a browser.'}
						</Text>
					)}

					<TouchableOpacity
						activeOpacity={0.85}
						disabled={busy}
						onPress={()=>onContinue()}
						style={[styles.button, { backgroundColor: phase == 'ok' ? c.ok : c.accent }]}>
						{phase == 'checking' || phase == 'saving' ? <ActivityIndicator color={c.onAccent} style={styles.spinner} /> : null}
						{phase == 'ok' ? <Icon name='check' color='background.regular' size={20} /> : null}
						<Text style={[styles.buttonText, { color: phase == 'ok' ? '#fff' : c.onAccent }]}>{label}</Text>
					</TouchableOpacity>

					{problem?.retryable ? (
						<TouchableOpacity onPress={()=>onContinue(true)} style={styles.link}>
							<Text style={[styles.linkText, { color: c.accent }]}>Use this address anyway</Text>
						</TouchableOpacity>
					) : null}

					{change ? (
						<View style={[styles.notice, { borderColor: c.border }]}>
							<Icon name='information' color='text.secondary' size={18} />
							<Text style={[styles.noticeText, { color: c.muted }]}>
								Switching servers signs you out and removes bookmarks cached on this device. Nothing is deleted from either server.
							</Text>
						</View>
					) : null}
				</View>

				{!change ? (
					<View style={styles.footer}>
						<Text style={[styles.footnote, { color: c.faint }]}>The address is stored only on this device.</Text>
						<TouchableOpacity onPress={()=>Linking.openURL(REPO)} hitSlop={8}>
							<Text style={[styles.linkText, { color: c.accent }]}>Don’t have a server? Set one up</Text>
						</TouchableOpacity>
					</View>
				) : null}
			</ScrollView>
		</Animated.View>
	)
}

const styles = StyleSheet.create({
	scroll: { flexGrow: 1, justifyContent: 'center' },
	hero: { alignItems: 'center', marginBottom: 36 },
	logo: { width: 112, height: 112, marginBottom: 20 },
	title: { fontSize: 28, fontWeight: '700', letterSpacing: -0.3 },
	subtitle: { fontSize: 16, lineHeight: 23, marginTop: 10, textAlign: 'center' },

	currentCard: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, padding: 14, marginBottom: 28 },
	currentText: { flex: 1, marginLeft: 10 },
	currentLabel: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.6 },
	currentValue: { fontSize: 16, marginTop: 2 },

	form: { width: '100%', maxWidth: 440, alignSelf: 'center' },
	label: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8, marginLeft: 2 },
	inputWrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: 14, paddingLeft: 14, paddingRight: 8 },
	input: { flex: 1, fontSize: 17, paddingVertical: 14, paddingLeft: 8, textAlignVertical: 'center' },
	help: { fontSize: 13, marginTop: 10, marginLeft: 2 },
	messageRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 10, marginLeft: 2 },
	message: { flex: 1, fontSize: 13, lineHeight: 18, marginLeft: 4, marginTop: 1 },

	button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 14, paddingVertical: 15, marginTop: 20 },
	buttonText: { fontSize: 17, fontWeight: '700' },
	spinner: { marginRight: 10 },
	link: { alignSelf: 'center', paddingVertical: 14 },
	linkText: { fontSize: 14, fontWeight: '600' },

	notice: { flexDirection: 'row', alignItems: 'flex-start', borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 12, marginTop: 22 },
	noticeText: { flex: 1, fontSize: 13, lineHeight: 19, marginLeft: 8 },

	footer: { alignItems: 'center', marginTop: 34 },
	footnote: { fontSize: 12, marginBottom: 10 }
})
