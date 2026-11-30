import { useEffect, useState } from 'react'
import t from 't'
import { Alert, Linking } from 'react-native'
import { API_ENDPOINT_URL } from 'data/constants/app'
import { fileSize } from 'modules/format/number'
import { downloadFile } from 'modules/native'

import { ScrollForm, Form, FormSection } from 'co/form'
import { SectionText } from 'co/style/section'
import Button, { Buttons } from 'co/button'
import Goto from 'co/goto'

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

const request = async (path, options={})=>{
	const res = await fetch(API_ENDPOINT_URL + path, { credentials: 'include', ...options })
	const json = await res.json().catch(()=>({}))
	if (!res.ok || json.result === false)
		throw new Error(json.errorMessage || json.error || `HTTP ${res.status}`)
	return json
}

// Boond: /v1/backups and /v1/backup exist on the self-hosted server, while the
// web page upstream points at does not. List, create, download and push to S3
// natively.
function SettingsBackup({ navigation }) {
	const [items, setItems] = useState(null)
	const [destination, setDestination] = useState(null)
	const [busy, setBusy] = useState(false)

	const load = async ()=>{
		try{
			const json = await request('backups')
			setItems(Array.isArray(json.items) ? json.items : [])
		}catch(error){
			setItems([])
		}
	}

	useEffect(()=>{
		let alive = true
		fetch(`${API_ENDPOINT_URL}backups`, { credentials: 'include' })
			.then(res=>res.json())
			.then(json=>{ if (alive) setItems(Array.isArray(json.items) ? json.items : []) })
			.catch(()=>{ if (alive) setItems([]) })

		fetch(`${API_ENDPOINT_URL}user/backup_destination`, { credentials: 'include' })
			.then(res=>res.json())
			.then(json=>{ if (alive) setDestination(json.destination || null) })
			.catch(()=>{})

		return ()=>{ alive = false }
	}, [])

	const onError = error=>
		Alert.alert(t.s('error'), error?.message || 'Something went wrong')

	const startDownload = (item, format)=>{
		const url = `${API_ENDPOINT_URL}backup/${item._id}.${format}`
		if (typeof downloadFile == 'function')
			downloadFile(url, mimeFor(format))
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
			setBusy(false)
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
			setBusy(false)
		}
	}

	const onOpen = item=>{
		const formats = Array.isArray(item.format) && item.format.length ? item.format : ['html']
		const buttons = [
			...formats.map(format=>({
				text: `Download ${String(format).toUpperCase()}`,
				onPress: ()=>startDownload(item, format)
			})),
			{ text: 'Upload to S3', onPress: ()=>uploadToS3(item) }
		]

		if (item.destination && item.destination != 'local')
			buttons.push({ text: 'Delete remote copy', style: 'destructive', onPress: ()=>deleteFromS3(item) })

		buttons.push({ text: t.s('cancel'), style: 'cancel' })

		Alert.alert(formatDate(item.created), item.remoteError || '', buttons)
	}

	const onCreate = async ()=>{
		setBusy(true)
		try{
			const res = await fetch(`${API_ENDPOINT_URL}backup`, {
				method: 'GET',
				headers: { Accept: 'application/json' },
				credentials: 'include'
			})
			const json = await res.json().catch(()=>({}))
			if (!res.ok)
				throw new Error(json.errorMessage || json.error || `HTTP ${res.status}`)

			Alert.alert(
				t.s('backups'),
				t.s('backupQueued') || 'Backup queued. It will appear here when it is ready.'
			)
			setTimeout(load, 2000)
		}catch(error){
			onError(error)
		}finally{
			setBusy(false)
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
				) : (
					<Goto last icon='file-cloud' label='No backups yet' subLabel={t.s('create') || 'Create'} />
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
		</ScrollForm>
	)
}

SettingsBackup.options = {
	title: t.s('backups')
}

export default SettingsBackup
