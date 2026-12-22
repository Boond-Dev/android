import { useEffect, useState } from 'react'
import { Alert, Linking, Platform } from 'react-native'
import t from 't'
import { appVersion, appVersionCode, copyText } from 'modules/native'
import { getServerUrl } from 'local/server'
import { hasNewRelease } from 'data/modules/settingsChecks'
import { repo } from 'config'

import { Form, ScrollForm, FormSection } from 'co/form'
import { SectionText } from 'co/style/section'
import Goto from 'co/goto'

// Boond: replaces the upstream About-adjacent cards (web/desktop app, blog,
// help, support). Fills in the information that actually applies to a
// self-hosted build and links to the source.
function SettingsAbout({ navigation }) {
	const [checking, setChecking] = useState(false)
	const [serverVersion, setServerVersion] = useState('')
	const server = getServerUrl()

	const checkUpdates = async ()=>{
		if (checking)
			return

		setChecking(true)
		try {
			const res = await fetch('https://api.github.com/repos/Boond-Dev/android/releases/latest', {
				credentials: 'omit',
				headers: { Accept: 'application/vnd.github+json' }
			})
			const json = await res.json()
			const latest = String(json?.tag_name || '').replace(/^v/i, '')

			if (!latest)
				throw new Error('No release information available')

			if (!hasNewRelease(latest, appVersion))
				Alert.alert(t.s('boondCheckUpdates'), t.s('boondUpToDate'))
			else
				Alert.alert(
					t.s('boondCheckUpdates'),
					t.s('boondUpdateAvailable').replace('{version}', latest),
					[
						{ text: t.s('cancel'), style: 'cancel' },
						{ text: t.s('boondReleaseNotes'), onPress: ()=>Linking.openURL(`${repo}/releases/latest`) }
					]
				)
		} catch (error) {
			Alert.alert(t.s('error'), error?.message || t.s('error'))
		} finally {
			setChecking(false)
		}
	}

	const copyDiagnostics = async ()=>{
		const info = [
			`Boond ${appVersion} (${appVersionCode}) (${Platform.OS})`,
			`Server: ${server || 'not configured'}`,
			`Server version: ${serverVersion || 'unknown'}`,
			`Device: Android ${Platform.Version}`,
			`Repo: ${repo}`
		].join('\n')

		await copyText(info)
		Alert.alert(t.s('boondCopyDiagnostics'), t.s('boondDiagnosticsCopied'))
	}

	//ask the server for its version, for the diagnostics line. In an effect: the
	//old call sat in the render body and fired once per render (and the persisted
	//"did it fail" state meant one failure retried forever)
	useEffect(()=>{
		if (!server)
			return

		let cancelled = false

		fetch(`${server}/version`, { headers: { Accept: 'application/json' } })
			.then(res=>res.json())
			.then(json=>{
				if (cancelled || !json?.version)
					return

				setServerVersion(String(json.version).replace(/^v/i, ''))
			})
			.catch(()=>{})

		return ()=>{ cancelled = true }
	}, [server])

	return (
		<ScrollForm>
			<Form>
				<Goto
					icon='information'
					label='Boond'
					subLabel={`${t.s('boondVersion')} ${appVersion} (${appVersionCode}) · ${Platform.OS}`} />

				<Goto
					last
					icon='server'
					label={t.s('boondCurrentServer')}
					subLabel={server ? server.replace(/^https?:\/\//i, '') : t.s('boondNotConfigured')}
					onPress={()=>navigation.navigate('settings/server')} />
			</Form>

			<FormSection><SectionText>{t.s('boondSecurity')}</SectionText></FormSection>
			<Form>
				<Goto
					icon='shield-check'
					label={t.s('boondPrivacy')}
					onPress={()=>Linking.openURL(`${repo}/blob/main/PRIVACY.md`)} />

				<Goto
					icon='file-text'
					label={t.s('boondReleaseNotes')}
					onPress={()=>Linking.openURL(`${repo}/releases`)} />

				<Goto
					last
					icon='bug'
					label={t.s('boondReportIssue')}
					onPress={()=>Linking.openURL(`${repo}/issues`)} />
			</Form>

			<Form>
				<Goto
					icon='refresh'
					label={t.s('boondCheckUpdates')}
					subLabel={checking ? t.s('loading') : ''}
					onPress={checkUpdates} />

				<Goto
					icon='file-copy'
					label={t.s('boondCopyDiagnostics')}
					onPress={copyDiagnostics} />

				<Goto
					last
					icon='github'
					label='Source code'
					onPress={()=>Linking.openURL(repo)} />
			</Form>
		</ScrollForm>
	)
}

SettingsAbout.options = {
	title: t.s('about')
}

export default SettingsAbout
