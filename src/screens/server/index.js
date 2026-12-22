import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Alert, Image, Linking, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from 'styled-components/native'
import t from 't'

import Icon from 'co/icon'
import { checkServer, getRecentServers, normalizeServerUrl, serverLabel } from 'local/server'
import { readClipboard } from 'modules/native'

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
	const submitting = useRef(false)
	useEffect(()=>()=>{ mounted.current = false }, [])

	const change = mode == 'change'
	const [value, setValue] = useState(initial)
	const [phase, setPhase] = useState('idle') // idle | checking | ok | saving | error
	const [problem, setProblem] = useState(null) // { message, retryable }
	const [serverVersion, setServerVersion] = useState('')

	const recents = useMemo(()=>{
		if (!change)
			return []
		return getRecentServers().filter(url=>url != current)
	}, [change, current])

	const busy = phase == 'checking' || phase == 'ok' || phase == 'saving'
	const insecure = /^http:\/\//i.test(value.trim())

	const save = useCallback(async (url)=>{
		setPhase('saving')
		try {
			await onSubmit(url)
		} catch (e) {
			if (mounted.current) {
				setPhase('error')
				setProblem({ message: e.message || t.s('error') })
			}
		}
	}, [onSubmit])

	const confirmChange = useCallback(()=>
		new Promise(resolve=>{
			Alert.alert(
				t.s('boondSwitchConfirmTitle'),
				t.s('boondSwitchConfirmBody'),
				[
					{ text: t.s('cancel'), style: 'cancel', onPress: ()=>resolve(false) },
					{ text: t.s('boondSwitch'), style: 'destructive', onPress: ()=>resolve(true) }
				],
				{ cancelable: true, onDismiss: ()=>resolve(false) }
			)
		}), [])

	const onContinue = useCallback(async (skipCheck = false)=>{
		if (busy || submitting.current) return
		let url
		try {
			url = normalizeServerUrl(value)
		} catch (e) {
			setPhase('error')
			setProblem({ message: e.message })
			return
		}
		submitting.current = true
		setProblem(null)
		setPhase('checking')
		try {
			if (change && url != current && !await confirmChange()) {
				if (mounted.current) setPhase('idle')
				return
			}
			if (!mounted.current) return

			if (!skipCheck && url != current) {
				const res = await checkServer(url)
				if (!mounted.current) return
				if (!res.ok) {
					setPhase('error')
					setProblem({ message: res.message, retryable: true })
					return
				}
				setPhase('ok')
				if (res.version) setServerVersion(res.version)
			}
			await save(url)
		} finally {
			submitting.current = false
		}
	}, [busy, value, current, change, confirmChange, save])

	const onPaste = useCallback(async ()=>{
		try {
			const text = await readClipboard()
			const url = String(text || '').trim()
			if (!url || !mounted.current || submitting.current)
				return
			setValue(url)
			setPhase('idle')
			setProblem(null)
		} catch (e) {}
	}, [])

	const onChange = useCallback(text=>{
		if (submitting.current) return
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
		muted: theme.dark ? '#c8c8c8' : '#555555',
		faint: theme.dark ? '#b0b0b0' : '#646464',
		accent: theme.color.accent,
		onAccent: theme.background.regular,
		border: theme.color.border,
		danger: theme.color.danger,
		ok: theme.color.green
	}

	let label = change ? t.s('boondSwitchServer') : t.s('boondConnect')
	if (phase == 'checking') label = t.s('boondChecking')
	if (phase == 'ok') label = t.s('boondConnected')
	if (phase == 'saving') label = change ? t.s('boondSwitching') : t.s('boondConnecting')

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
							<Text style={[styles.currentLabel, { color: c.muted }]}>{t.s('boondCurrentServer')}</Text>
							<Text style={[styles.currentValue, { color: c.text }]} numberOfLines={1}>{serverLabel(current)}</Text>
						</View>
					</View>
				) : (
					<View style={styles.hero}>
						<Image
							source={require('screens/auth/home/assets/logoBig.png')}
							style={styles.logo}
							resizeMode='contain'
							fadeDuration={0}
							accessible
							accessibilityRole='image'
							accessibilityLabel='Boond' />
						<Text style={[styles.title, { color: c.text }]}>{t.s('boondWelcome')}</Text>
						<Text style={[styles.subtitle, { color: c.muted }]}>{t.s('boondWelcomeBody')}</Text>
					</View>
				)}

				<View style={styles.form}>
					<Text style={[styles.label, { color: c.muted }]}>{t.s('boondServerAddress')}</Text>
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
							accessibilityLabel={t.s('boondServerAddress')}
							style={[styles.input, { color: c.text }]}
						/>

						<TouchableOpacity
							onPress={onPaste}
							disabled={busy}
							hitSlop={10}
							accessibilityRole='button'
							accessibilityLabel={t.s('boondPasteHint')}
							style={styles.paste}>
							<Text style={[styles.pasteText, { color: c.accent }]}>{t.s('boondPaste')}</Text>
						</TouchableOpacity>
					</View>

					{problem ? (
						<View style={styles.messageRow}>
							<Icon name='error-warning' variant='fill' color='danger' size={16} />
							<Text style={[styles.message, { color: c.danger }]}>{problem.message}</Text>
						</View>
					) : insecure ? (
						<View style={styles.messageRow}>
							<Icon name='error-warning' variant='fill' color='warning' size={16} />
							<Text style={[styles.message, { color: c.muted }]}>{t.s('boondInsecure')}</Text>
						</View>
					) : (
						<Text style={[styles.help, { color: c.faint }]}>
							{serverVersion ? `Boond ${serverVersion}` : t.s('boondAddressHelp')}
						</Text>
					)}

					<TouchableOpacity
						activeOpacity={0.85}
						disabled={busy}
						onPress={()=>onContinue()}
						accessibilityRole='button'
						accessibilityState={{ disabled: busy, busy }}
						accessibilityLabel={label}
						style={[styles.button, { backgroundColor: phase == 'ok' ? c.ok : c.accent }]}>
						{phase == 'checking' || phase == 'saving' ? <ActivityIndicator color={c.onAccent} style={styles.spinner} /> : null}
						{phase == 'ok' ? <Icon name='check' color='background.regular' size={20} /> : null}
						<Text style={[styles.buttonText, { color: phase == 'ok' ? '#fff' : c.onAccent }]}>{label}</Text>
					</TouchableOpacity>

					{problem?.retryable ? (
						<TouchableOpacity
							onPress={()=>onContinue(true)}
							style={styles.link}
							accessibilityRole='button'
							accessibilityLabel={t.s('boondUseAnyway')}>
							<Text style={[styles.linkText, { color: c.accent }]}>{t.s('boondUseAnyway')}</Text>
						</TouchableOpacity>
					) : null}

					{change && recents.length ? (
						<View style={styles.recents}>
							<Text style={[styles.label, { color: c.muted, marginBottom: 6 }]}>{t.s('boondRecentServers')}</Text>
							{recents.slice(0, 3).map(url=>(
								<TouchableOpacity
									key={url}
									disabled={busy}
									onPress={()=>onChange(url)}
									style={styles.recentRow}
									accessibilityRole='button'
									accessibilityLabel={url}>
									<Icon name='server' color='text.secondary' size={16} />
									<Text style={[styles.recentText, { color: c.text }]} numberOfLines={1}>{serverLabel(url)}</Text>
								</TouchableOpacity>
							))}
						</View>
					) : null}

					{change ? (
						<View style={[styles.notice, { borderColor: c.border }]}>
							<Icon name='information' color='text.secondary' size={18} />
							<Text style={[styles.noticeText, { color: c.muted }]}>
								{t.s('boondSwitchConfirmBody')}
							</Text>
						</View>
					) : null}
				</View>

				{!change ? (
					<View style={styles.footer}>
						<Text style={[styles.footnote, { color: c.faint }]}>{t.s('boondStoredLocally')}</Text>
						<TouchableOpacity
							onPress={()=>Linking.openURL(REPO)}
							hitSlop={8}
							accessibilityRole='link'
							accessibilityLabel={t.s('boondNoServer')}>
							<Text style={[styles.linkText, { color: c.accent }]}>{t.s('boondNoServer')}</Text>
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
	paste: { paddingHorizontal: 10, paddingVertical: 8 },
	pasteText: { fontSize: 14, fontWeight: '600' },
	help: { fontSize: 13, marginTop: 10, marginLeft: 2 },
	messageRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 10, marginLeft: 2 },
	message: { flex: 1, fontSize: 13, lineHeight: 18, marginLeft: 4, marginTop: 1 },

	button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 14, paddingVertical: 15, marginTop: 20 },
	buttonText: { fontSize: 17, fontWeight: '700' },
	spinner: { marginRight: 10 },
	link: { alignSelf: 'center', paddingVertical: 14 },
	linkText: { fontSize: 14, fontWeight: '600' },

	recents: { marginTop: 22 },
	recentRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
	recentText: { flex: 1, marginLeft: 8, fontSize: 15 },

	notice: { flexDirection: 'row', alignItems: 'flex-start', borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 12, marginTop: 22 },
	noticeText: { flex: 1, fontSize: 13, lineHeight: 19, marginLeft: 8 },

	footer: { alignItems: 'center', marginTop: 34 },
	footnote: { fontSize: 12, marginBottom: 10 }
})
