import { useState } from 'react'
import t from 't'
import { Alert } from 'react-native'
import { useDispatch, useSelector } from 'react-redux'
import { user as getUser } from 'data/selectors/user'
import { save, avatarUpload, sendEmailConfirm } from 'data/actions/user'
import { launchImageLibrary } from 'react-native-image-picker'

import { ScrollForm, Form, FormSection, Input, InputPassword } from 'co/form'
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
	const [saving, setSaving] = useState(false)

	const onError = error=>
		Alert.alert(t.s('error'), error?.message || 'Something went wrong')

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
			()=>Alert.alert(t.s('account'), t.s('confirmEmailSent') || 'Confirmation email sent'),
			onError))

	const onSave = ()=>{
		if (saving)
			return

		const set = {}

		if (fullName && fullName != user.fullName)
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
			Alert.alert(t.s('error'), 'Enter your current password to change your email or password')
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
					subLabel={t.s('change') || 'Change'}
					onPress={onAvatar} />
			</Form>

			<FormSection><SectionText>{t.s('account')}</SectionText></FormSection>
			<Form>
				<Input
					value={fullName}
					placeholder='Full name'
					returnKeyType='done'
					onChangeText={setFullName} />

				<Input
					value={name}
					placeholder='Username'
					autoCapitalize='none'
					autoCorrect={false}
					returnKeyType='done'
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
					onChangeText={setEmail} />
			</Form>

			{!user.emailConfirmed && (
				<Form>
					<Goto
						last
						icon='mail'
						label={t.s('confirmEmail') || 'Confirm email'}
						onPress={onConfirmEmail} />
				</Form>
			)}

			<FormSection><SectionText>{t.s('password')}</SectionText></FormSection>
			<Form>
				<InputPassword
					value={password}
					placeholder={t.s('currentPassword') || 'Current password'}
					textContentType='password'
					autoComplete='current-password'
					importantForAutofill='yes'
					returnKeyType='next'
					onChangeText={setPassword} />

				<InputPassword
					last
					value={newPassword}
					placeholder={t.s('newPassword') || 'New password'}
					textContentType='newPassword'
					autoComplete='new-password'
					importantForAutofill='yes'
					returnKeyType='done'
					onChangeText={setNewPassword} />
			</Form>

			<FormSection><SectionText>Security</SectionText></FormSection>
			<Form>
				<Goto
					last
					icon={user?.tfa?.enabled ? 'shield-check' : 'shield'}
					color={user?.tfa?.enabled ? 'green' : undefined}
					label='Two-factor authentication'
					subLabel={user?.tfa?.enabled ? 'Enabled' : 'Disabled'}
					onPress={()=>navigation.navigate('settings/profile/tfa')} />
			</Form>
			<Form>
				<Goto
					last
					icon='delete-bin'
					color='danger'
					label={t.s('deleteAccount') || 'Delete account'}
					subLabel='Removes the account and all its bookmarks from the server'
					onPress={()=>navigation.navigate('settings/profile/delete')} />
			</Form>

			<Buttons vertical>
				<Button
					bold
					background='color.accent'
					disabled={saving}
					title={t.s('save')}
					onPress={onSave} />
			</Buttons>
		</ScrollForm>
	)
}

SettingsProfile.options = {
	title: t.s('accountSettings')
}

export default SettingsProfile
