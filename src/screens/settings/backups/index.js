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

// Boond: /v1/backups and /v1/backup exist on the self-hosted server, while the
// web page upstream points at does not. List, create and download natively.
function SettingsBackup() {
	const [items, setItems] = useState(null)
	const [busy, setBusy] = useState(false)

	const load = async ()=>{
		try{
			const res = await fetch(`${API_ENDPOINT_URL}backups`, { credentials: 'include' })
			const json = await res.json()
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

	const onDownload = item=>{
		const formats = Array.isArray(item.format) && item.format.length ? item.format : ['html']

		if (formats.length == 1){
			startDownload(item, formats[0])
			return
		}

		Alert.alert(
			'Download backup',
			formatDate(item.created),
			formats.map(format=>({
				text: String(format).toUpperCase(),
				onPress: ()=>startDownload(item, format)
			}))
		)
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

	return (
		<ScrollForm>
			<FormSection><SectionText>{t.s('backups')}</SectionText></FormSection>

			<Form>
				{items === null ? (
					<Goto last icon='time' label='Loading…' />
				) : items.length ? (
					items.map((item, index)=>(
						<Goto
							key={item._id}
							last={index == items.length - 1}
							icon='file-cloud'
							color='green'
							label={formatDate(item.created)}
							subLabel={[item.size ? fileSize(item.size) : '', (item.format || []).join(' ')].filter(Boolean).join(' · ')}
							onPress={()=>onDownload(item)} />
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
					title={busy ? 'Creating…' : 'Create backup'}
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
