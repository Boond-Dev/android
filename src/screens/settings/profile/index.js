import { useEffect, useState } from 'react'
import t from 't'
import { Alert } from 'react-native'
import { useDispatch, useSelector } from 'react-redux'
import { user as getUser } from 'data/selectors/user'
import { save, avatarUpload, sendEmailConfirm } from 'data/actions/user'
import { launchImageLibrary } from 'react-native-image-picker'

import { ScrollForm, Form, FormSection, Input, InputPassword } from 'co/form'
import Toggle from 'co/form/toggle'
import { SectionText } from 'co/style/section'
import Button, { Buttons } from 'co/button'
import Goto from 'co/goto'
import Avatar from 'co/user/avatar'

// Boond: upstream opens app.raindrop.io/settings/account in a WebView. The
// self-hosted server only exposes the API, so the account is edited natively
// against PUT /v1/user (full name, username, email and password).
function SettingsProfile({ navigation }) {
	const dispatch = useDispatch()
	const user = useSelector(getUser) || {}

	const [fullName, setFullName] = useState(user.fullName || '')
	const [name, setName] = useState(user.name || '')
	const [email, setEmail] = useState(user.email || '')
	const [password, setPassword] = useState('')
	const [newPassword, setNewPassword] = useState('')
	const [confirmPassword, setConfirmPassword] = useState('')
	const [showPasswords, setShowPasswords] = useState(false)
	const [saving, setSaving] = useState(false)
	const [hydrated, setHydrated] = useState(false)

	//the user can arrive after the screen mounts (cold start on a cached session)
	useEffect(()=>{
		if (hydrated || !user._id)
			return

		const frame = requestAnimationFrame(()=>{
			setFullName(user.fullName || '')
			setName(user.name || '')
			setEmail(user.email || '')
			setHydrated(true)
		})
		return ()=>cancelAnimationFrame(frame)
	}, [user._id, user.fullName, user.name, user.email, hydrated])

	const dirty =
		fullName != (user.fullName || '') ||
		name != (user.name || '') ||
		email != (user.email || '') ||
		!!password ||
		!!newPassword ||
		!!confirmPassword

	//do not lose edits on a back gesture
	useEffect(()=>{
		const unsubscribe = navigation.addListener('beforeRemove', event=>{
			if (!dirty || saving)
				return

			event.preventDefault()
			Alert.alert(t.s('boondUnsavedChanges'), '', [
				{ text: t.s('boondKeepEditing'), style: 'cancel' },
				{ text: t.s('boondDiscard'), style: 'destructive', onPress: ()=>navigation.dispatch(event.data.action) }
			])
		})

		return unsubscribe
	}, [navigation, dirty, saving])

	const onError = error=>
		Alert.alert(t.s('error'), error?.message || t.s('somethingWentWrong'))

	const onAvatar = async ()=>{
		try{
			const result = await launchImageLibrary({ mediaType: 'photo', selectionLimit: 1 })
			const asset = result?.assets?.[0]
			if (!asset)
				return

			dispatch(avatarUpload({
				uri: asset.uri,
				name: asset.fileName || 'avatar.jpg',
				type: asset.type || 'image/jpeg'
			}, ()=>{}, onError))
		}catch(error){
			onError(error)
		}
	}

	const onConfirmEmail = ()=>
		dispatch(sendEmailConfirm(
			()=>Alert.alert(t.s('account'), t.s('confirmEmailSent') || t.s('boondConfirmEmail')),
			onError))

	const onSave = ()=>{
		if (saving)
			return

		if (newPassword && newPassword != confirmPassword) {
			Alert.alert(t.s('error'), t.s('boondPasswordsDontMatch'))
			return
		}

		const set = {}

		//an empty full name is meaningful: it means "clear it"
		if (fullName != (user.fullName || ''))
			set.fullName = fullName

		if (name && name != user.name)
			set.name = name

		if (email && email != user.email){
			set.email = email
			set.password = password
		}

		if (newPassword){
			set.newpassword = newPassword
			set.oldpassword = password
		}

		if (!Object.keys(set).length){
			navigation.goBack()
			return
		}

		if ((set.email || set.newpassword) && !password){
			Alert.alert(t.s('error'), t.s('currentPassword'))
			return
		}

		setSaving(true)
		dispatch(save(set,
			()=>{ setSaving(false); navigation.goBack() },
			error=>{ setSaving(false); onError(error) }))
	}

	return (
		<ScrollForm>
			<Form>
				<Goto
					last
					icon={<Avatar {...user} />}
					label={user.fullName || user.name || t.s('account')}
					subLabel={t.s('change')}
					onPress={onAvatar} />
			</Form>

			<FormSection><SectionText>{t.s('account')}</SectionText></FormSection>
			<Form>
				<Input
					value={fullName}
					placeholder={t.s('boondFullName')}
					returnKeyType='done'
					accessibilityLabel={t.s('boondFullName')}
					onChangeText={setFullName} />

				<Input
					value={name}
					placeholder={t.s('username')}
					autoCapitalize='none'
					autoCorrect={false}
					returnKeyType='done'
					accessibilityLabel={t.s('username')}
					onChangeText={setName} />

				<Input
					last
					value={email}
					placeholder={t.s('email')}
					keyboardType='email-address'
					autoCapitalize='none'
					autoCorrect={false}
					autoComplete='email'
					importantForAutofill='yes'
					returnKeyType='done'
					accessibilityLabel={t.s('email')}
					onChangeText={setEmail} />
			</Form>

			{!user.emailConfirmed && (
				<Form>
					<Goto
						last
						icon='mail'
						label={t.s('boondConfirmEmail')}
						onPress={onConfirmEmail} />
				</Form>
			)}

			<FormSection><SectionText>{t.s('password')}</SectionText></FormSection>
			<Form>
				<InputPassword
					value={password}
					placeholder={t.s('currentPassword')}
					secureTextEntry={!showPasswords}
					textContentType='password'
					autoComplete='current-password'
					importantForAutofill='yes'
					returnKeyType='next'
					accessibilityLabel={t.s('currentPassword')}
					onChangeText={setPassword} />

				<InputPassword
					value={newPassword}
					placeholder={t.s('newPassword')}
					secureTextEntry={!showPasswords}
					textContentType='newPassword'
					autoComplete='new-password'
					importantForAutofill='yes'
					returnKeyType='next'
					accessibilityLabel={t.s('newPassword')}
					onChangeText={setNewPassword} />

				<InputPassword
					last
					value={confirmPassword}
					placeholder={t.s('boondConfirmPassword')}
					secureTextEntry={!showPasswords}
					textContentType='newPassword'
					autoComplete='new-password'
					importantForAutofill='yes'
					returnKeyType='done'
					accessibilityLabel={t.s('boondConfirmPassword')}
					onChangeText={setConfirmPassword} />
			</Form>

			<Form>
				<Toggle
					last
					value={showPasswords}
					label={showPasswords ? t.s('boondHidePassword') : t.s('boondShowPassword')}
					onChange={setShowPasswords} />
			</Form>

			<FormSection><SectionText>{t.s('boondSecurity')}</SectionText></FormSection>
			<Form>
				<Goto
					last
					icon={user?.tfa?.enabled ? 'shield-check' : 'shield'}
					color={user?.tfa?.enabled ? 'green' : undefined}
					label={t.s('boondTwoFactor')}
					subLabel={user?.tfa?.enabled ? t.s('boondEnabled') : t.s('boondDisabled')}
					onPress={()=>navigation.navigate('settings/profile/tfa')} />
			</Form>

			<Form>
				<Goto
					last
					icon='delete-bin'
					color='danger'
					label={t.s('boondDeleteAccount')}
					subLabel={t.s('boondDeleteAccountHint')}
					onPress={()=>navigation.navigate('settings/profile/delete')} />
			</Form>

			<Buttons vertical>
				<Button
					bold
					background='color.accent'
					disabled={saving}
					title={saving ? t.s('boondWorking') : t.s('save')}
					onPress={onSave} />
			</Buttons>
		</ScrollForm>
	)
}

SettingsProfile.options = {
	title: t.s('accountSettings')
}

export default SettingsProfile
