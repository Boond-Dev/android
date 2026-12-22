import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import t from 't'
import { Alert } from 'react-native'
import request from 'data/modules/nativeFetch'
import { getSessionId } from 'data/modules/session'

import { ScrollForm, Form, FormSection, Input } from 'co/form'
import Toggle from 'co/form/toggle'
import { SectionText } from 'co/style/section'
import Button, { Buttons } from 'co/button'
import Goto from 'co/goto'

// Boond: per-account S3 backup destination (GET/PUT/DELETE
// /v1/user/backup_destination + /test). The operator can additionally offer a
// shared destination; both are surfaced here.
export default function SettingsBackupsS3() {
	const [destination, setDestination] = useState(null)
	const [loadError, setLoadError] = useState('')
	const [busy, setBusy] = useState(false)

	const [endpoint, setEndpoint] = useState('')
	const [region, setRegion] = useState('us-east-1')
	const [bucket, setBucket] = useState('')
	const [prefix, setPrefix] = useState('')
	const [accessKey, setAccessKey] = useState('')
	const [secretKey, setSecretKey] = useState('')
	const [pathStyle, setPathStyle] = useState(false)
	const [sse, setSse] = useState('')
	const [enabled, setEnabled] = useState(true)

	const apply = destination=>{
		setDestination(destination)
		setEndpoint(destination.endpoint || '')
		setRegion(destination.region || 'us-east-1')
		setBucket(destination.bucket || '')
		setPrefix(destination.prefix || '')
		setAccessKey(destination.accessKey || '')
		setSecretKey('')
		setPathStyle(!!destination.pathStyle)
		setSse(destination.sse || '')
		setEnabled(destination.enabled !== false)
	}

	const alive = useRef(true)
	useEffect(()=>()=>{ alive.current = false }, [])

	const load = useCallback(async ()=>{
		setLoadError('')
		try{
			const json = await request('user/backup_destination')
			if (!alive.current) return
			if (json.destination)
				apply(json.destination)
			else
				setLoadError('The server returned no destination')
		}catch(error){
			if (alive.current)
				setLoadError(error?.message || 'Failed to load')
		}
	}, [])

	//deferred out of the effect body: load() sets state, doing that during the
	//commit phase would render twice
	useEffect(()=>{
		const timer = setTimeout(load, 0)
		return ()=>clearTimeout(timer)
	}, [load])

	const onError = error=>
		Alert.alert(t.s('error'), error?.message || 'Something went wrong')

	const onSave = async ({ quiet = false } = {})=>{
		setBusy(true)
		try{
			const body = {
				endpoint: endpoint.trim(),
				region: region.trim() || 'us-east-1',
				bucket: bucket.trim(),
				prefix: prefix.trim(),
				accessKey: accessKey.trim(),
				pathStyle,
				sse,
				enabled
			}
			if (secretKey)
				body.secretKey = secretKey

			const json = await request('user/backup_destination', {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(body)
			})
			apply(json.destination)
			if (!quiet)
				Alert.alert('', t.s('saved'))
			return true
		}catch(error){
			onError(error)
			return false
		}finally{
			if (alive.current) setBusy(false)
		}
	}

	//the form and the saved destination, so "Test" can save first instead of testing
	//whatever the server still has stored
	const dirty = useMemo(()=>{
		if (!destination) return false
		return endpoint.trim() != (destination.endpoint || '') ||
			(region.trim() || 'us-east-1') != (destination.region || 'us-east-1') ||
			bucket.trim() != (destination.bucket || '') ||
			prefix.trim() != (destination.prefix || '') ||
			accessKey.trim() != (destination.accessKey || '') ||
			!!secretKey ||
			pathStyle != !!destination.pathStyle ||
			(sse || '') != (destination.sse || '') ||
			enabled != (destination.enabled !== false)
	}, [destination, endpoint, region, bucket, prefix, accessKey, secretKey, pathStyle, sse, enabled])

	const onTest = async ()=>{
		const session = getSessionId()
		//unsaved edits would otherwise be tested against the previous configuration
		if (dirty && !await onSave({ quiet: true }))
			return

		if (!alive.current || getSessionId() != session) return
		setBusy(true)
		try{
			await request('user/backup_destination/test', { method: 'POST' })
			Alert.alert('', t.s('boondConnected'))
		}catch(error){
			if (dirty)
				Alert.alert(t.s('error'), 'The destination was saved but the test failed. ' + error.message)
			else
				onError(error)
		}finally{
			if (alive.current && getSessionId() == session) await load()
			if (alive.current) setBusy(false)
		}
	}

	const onRemove = ()=>{
		Alert.alert(t.s('remove'), '', [
			{ text: t.s('cancel'), style: 'cancel' },
			{ text: t.s('remove'), style: 'destructive', onPress: async ()=>{
				setBusy(true)
				try{
					await request('user/backup_destination', { method: 'DELETE' })
					await load()
					Alert.alert('', t.s('removeSuccess'))
				}catch(error){
					onError(error)
				}finally{
					if (alive.current) setBusy(false)
				}
			} }
		])
	}

	if (!destination)
		return (
			<ScrollForm>
				{loadError ? (
					<>
						<Form>
							<Goto last icon='error-warning' color='danger' label={t.s('boondS3Destination')} subLabel={loadError} onPress={load} />
						</Form>
						<Buttons vertical>
							<Button title={t.s('retry') || t.s('refresh')} onPress={load} />
						</Buttons>
					</>
				) : (
					<FormSection><SectionText>Loading…</SectionText></FormSection>
				)}
			</ScrollForm>
		)

	if (destination.operator && !destination.configured)
		return (
			<ScrollForm>
				<FormSection>
					<SectionText>{t.s('boondSharedByServer')}</SectionText>
				</FormSection>

				<Form>
					<Goto last icon='file-cloud' color='green' label={t.s('boondSharedByServer')} subLabel={t.s('boondEnabled')} />
				</Form>

				<FormSection><SectionText>{t.s('boondS3Destination')}</SectionText></FormSection>
				<Form>
					<Input editable={!busy} value={endpoint} placeholder='Endpoint (optional, https)' autoCapitalize='none' autoCorrect={false} onChangeText={setEndpoint} />
					<Input editable={!busy} value={region} placeholder='Region' autoCapitalize='none' autoCorrect={false} onChangeText={setRegion} />
					<Input editable={!busy} value={bucket} placeholder='Bucket' autoCapitalize='none' autoCorrect={false} onChangeText={setBucket} />
					<Input editable={!busy} value={prefix} placeholder='Prefix (optional)' autoCapitalize='none' autoCorrect={false} onChangeText={setPrefix} />
					<Input editable={!busy} value={accessKey} placeholder='Access key' autoCapitalize='none' autoCorrect={false} onChangeText={setAccessKey} />
					<Input editable={!busy} last value={secretKey} placeholder='Secret key' autoCapitalize='none' autoCorrect={false} secureTextEntry onChangeText={setSecretKey} />
				</Form>

				<Buttons vertical>
					<Button bold background='color.accent' disabled={busy} title={t.s('save')} onPress={onSave} />
				</Buttons>
			</ScrollForm>
		)

	return (
		<ScrollForm>
			<FormSection><SectionText>{t.s('boondS3Destination')}</SectionText></FormSection>

			{loadError ? (
				<FormSection><SectionText>{t.s('boondRefreshFailed').replace('{error}', loadError)}</SectionText></FormSection>
			) : destination.configured && (
				<Form>
					<Goto
						last
						icon='file-cloud'
						color={destination.lastTestOk === false ? 'danger' : 'green'}
						label={destination.lastTestOk === false ? t.s('error') : (destination.lastTestOk ? t.s('boondConnected') : 'Not tested')}
						subLabel={destination.lastTestError || ''} />
				</Form>
			)}

			<Form>
				<Input editable={!busy} value={endpoint} placeholder='Endpoint (optional, https)' autoCapitalize='none' autoCorrect={false} onChangeText={setEndpoint} />
				<Input editable={!busy} value={region} placeholder='Region' autoCapitalize='none' autoCorrect={false} onChangeText={setRegion} />
				<Input editable={!busy} value={bucket} placeholder='Bucket' autoCapitalize='none' autoCorrect={false} onChangeText={setBucket} />
				<Input editable={!busy} value={prefix} placeholder='Prefix (optional)' autoCapitalize='none' autoCorrect={false} onChangeText={setPrefix} />
				<Input editable={!busy} value={accessKey} placeholder='Access key' autoCapitalize='none' autoCorrect={false} onChangeText={setAccessKey} />
				<Input
					editable={!busy}
					last
					value={secretKey}
					placeholder={destination.hasSecret ? 'Secret key (saved, leave empty to keep)' : 'Secret key'}
					autoCapitalize='none'
					autoCorrect={false}
					secureTextEntry
					onChangeText={setSecretKey} />
			</Form>

			<Form>
				<Toggle disabled={busy} icon='lock' label='Path style' value={pathStyle} onChange={setPathStyle} />
				<Toggle disabled={busy} icon='shield-check' label='Enabled' value={enabled} onChange={setEnabled} />
				<Input
					editable={!busy}
					last
					value={sse}
					placeholder='Server-side encryption (AES256, aws:kms or empty)'
					autoCapitalize='none'
					autoCorrect={false}
					onChangeText={setSse} />
			</Form>

			{dirty && (
				<FormSection><SectionText>Save and test updates your backup destination even if the connection test fails.</SectionText></FormSection>
			)}
			<Buttons vertical>
				<Button bold background='color.accent' disabled={busy} title='Save' onPress={onSave} />
				<Button
					disabled={busy || (!destination.configured && !dirty)}
					title={dirty ? 'Save and test' : 'Test connection'}
					onPress={onTest} />
				{destination.configured && (
					<Button disabled={busy} title='Remove destination' onPress={onRemove} />
				)}
			</Buttons>
		</ScrollForm>
	)
}

SettingsBackupsS3.options = {
	title: 'S3 destination'
}
