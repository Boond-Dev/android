import { useCallback, useEffect, useRef, useState } from 'react'
import t from 't'
import { Alert, Linking } from 'react-native'
import { API_ENDPOINT_URL } from 'data/constants/app'
import { fileSize } from 'modules/format/number'
import { downloadFile } from 'modules/native'
import request from 'data/modules/nativeFetch'

import { ScrollForm, Form, FormSection } from 'co/form'
import { SectionText } from 'co/style/section'
import Button, { Buttons } from 'co/button'
import Goto from 'co/goto'
import ActionList from './actions'

const pad = n=>String(n).padStart(2, '0')
const formatDate = iso=>{
	const d = new Date(iso)
	if (isNaN(d.getTime()))
		return ''
	return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const mimeFor = format=>({
	html: 'text/html',
	csv: 'text/csv',
	zip: 'application/zip'
}[format] || 'application/octet-stream')

// Boond: /v1/backups and /v1/backup exist on the self-hosted server, while the
// web page upstream points at does not. List, create, download and push to S3
// natively.
function SettingsBackup({ navigation }) {
	const [items, setItems] = useState(null)
	const [loadError, setLoadError] = useState('')
	const [destination, setDestination] = useState(null)
	const [busy, setBusy] = useState(false)
	const [sheet, setSheet] = useState(null)
	const alive = useRef(true)

	useEffect(()=>()=>{ alive.current = false }, [])

	const load = useCallback(async ()=>{
		try{
			const json = await request('backups')
			if (!alive.current) return
			setItems(Array.isArray(json.items) ? json.items : [])
			setLoadError('')
		}catch(error){
			if (!alive.current) return
			//keep what is already on screen; a failed refresh is not "no backups"
			setItems(prev=>prev ?? [])
			setLoadError(error?.message || 'Failed to load')
		}
	}, [])

	const loadDestination = useCallback(async ()=>{
		try{
			const json = await request('user/backup_destination')
			if (alive.current) setDestination(json.destination || null)
		}catch(error){}
	}, [])

	//on open and every time we come back (e.g. from the S3 screen). The first
	//refresh is deferred out of the effect body: both loaders set state, and
	//doing that during the commit phase would render twice.
	useEffect(()=>{
		const refresh = ()=>{ load(); loadDestination() }
		const timer = setTimeout(refresh, 0)
		const unsubscribe = navigation.addListener('focus', refresh)
		return ()=>{ clearTimeout(timer); unsubscribe() }
	}, [navigation, load, loadDestination])

	const onError = error=>
		Alert.alert(t.s('error'), error?.message || 'Something went wrong')

	const startDownload = async (item, format)=>{
		const url = `${API_ENDPOINT_URL}backup/${item._id}.${format}`
		const stamp = item.created ? String(item.created).slice(0, 10) : new Date().toISOString().slice(0, 10)
		const name = `boond-backup-${stamp}.${format}`

		if (typeof downloadFile == 'function') {
			try {
				await downloadFile(url, mimeFor(format), name)
				Alert.alert('Download started', `It appears in Downloads and in your notifications as ${name}.`)
			} catch (error) {
				Alert.alert(t.s('error'), error?.message || 'Could not start the download')
			}
		}
		else
			Linking.openURL(url)
	}

	const uploadToS3 = async item=>{
		setBusy(true)
		try{
			await request(`backup/${item._id}/s3`, { method: 'POST' })
			Alert.alert('', 'Backup uploaded to S3')
			load()
		}catch(error){
			onError(error)
		}finally{
			if (alive.current) setBusy(false)
		}
	}

	const deleteFromS3 = async item=>{
		setBusy(true)
		try{
			await request(`backup/${item._id}/s3`, { method: 'DELETE' })
			Alert.alert('', 'Remote copy deleted')
			load()
		}catch(error){
			onError(error)
		}finally{
			if (alive.current) setBusy(false)
		}
	}

	const onOpen = item=>{
		const formats = Array.isArray(item.format) && item.format.length ? item.format : ['html']
		const actions = [
			...formats.map(format=>({
				text: `Download ${String(format).toUpperCase()}`,
				onPress: ()=>startDownload(item, format)
			})),
			{ text: 'Upload to S3', onPress: ()=>uploadToS3(item) }
		]

		if (item.destination && item.destination != 'local')
			actions.push({ text: 'Delete remote copy', destructive: true, onPress: ()=>deleteFromS3(item) })

		setSheet({ title: formatDate(item.created), message: item.remoteError || '', actions })
	}

	const onCreate = async ()=>{
		setBusy(true)
		try{
			await request('backup', { headers: { Accept: 'application/json' } })

			Alert.alert(
				t.s('backups'),
				t.s('backupQueued') || 'Backup queued. It will appear here when it is ready.'
			)
			setTimeout(()=>{ if (alive.current) load() }, 2000)
		}catch(error){
			onError(error)
		}finally{
			if (alive.current) setBusy(false)
		}
	}

	const destinationLabel = destination?.configured
		? (destination.bucket || 'Configured')
		: destination?.operator
			? 'Shared by the server'
			: 'Not configured'

	return (
		<ScrollForm>
			<FormSection><SectionText>{t.s('backups')}</SectionText></FormSection>

			<Form>
				<Goto
					last
					icon='cloud'
					color={destination?.configured ? 'green' : undefined}
					label='S3 destination'
					subLabel={destinationLabel}
					onPress={()=>navigation.navigate('settings/backups/s3')} />
			</Form>

			<FormSection><SectionText>History</SectionText></FormSection>
			{loadError && items?.length ? (
				<FormSection><SectionText>Couldn’t refresh: {loadError}</SectionText></FormSection>
			) : null}

			<Form>
				{items === null ? (
					<Goto last icon='time' label='Loading…' />
				) : items.length ? (
					items.map((item, index)=>(
						<Goto
							key={item._id}
							last={index == items.length - 1}
							icon='file-cloud'
							color={item.remoteError ? 'danger' : 'green'}
							label={formatDate(item.created)}
							subLabel={[
								item.size ? fileSize(item.size) : '',
								(item.format || []).join(' '),
								item.destination && item.destination != 'local' ? item.destination : ''
							].filter(Boolean).join(' · ')}
							onPress={()=>onOpen(item)} />
					))
				) : loadError ? (
					<Goto last icon='error-warning' color='danger' label='Couldn’t load backups' subLabel={loadError} onPress={load} />
				) : (
					<Goto last icon='file-cloud' label='No backups yet' subLabel={t.s('create') || 'Create'} onPress={busy ? undefined : onCreate} />
				)}

			</Form>

			<Buttons vertical>
				<Button
					bold
					background='color.accent'
					disabled={busy}
					title={busy ? 'Working…' : 'Create backup'}
					onPress={onCreate} />

				<Button
					title='Refresh'
					onPress={load} />
			</Buttons>

			<ActionList
				visible={!!sheet}
				title={sheet?.title}
				message={sheet?.message}
				actions={sheet?.actions}
				cancelLabel={t.s('cancel')}
				onClose={()=>setSheet(null)} />
		</ScrollForm>
	)
}

SettingsBackup.options = {
	title: t.s('backups')
}

export default SettingsBackup
