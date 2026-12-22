import { useCallback, useRef, useState } from 'react'
import t from 't'
import { Alert, Linking, RefreshControl } from 'react-native'
import { useFocusEffect } from '@react-navigation/native'
import { API_ENDPOINT_URL } from 'data/constants/app'
import { fileSize } from 'modules/format/number'
import { shortDateTime } from 'modules/format/date'
import { downloadFile } from 'modules/native'
import request from 'data/modules/nativeFetch'
import { getSessionId } from 'data/modules/session'

import { ScrollForm, Form, FormSection } from 'co/form'
import { SectionText } from 'co/style/section'
import Button, { Buttons } from 'co/button'
import Goto from 'co/goto'
import Toast from 'co/toast'
import ActionList from './actions'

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
	const [job, setJob] = useState(null)
	const creating = !!job
	const [refreshing, setRefreshing] = useState(false)
	const [sheet, setSheet] = useState(null)
	const [toast, setToast] = useState('')
	const alive = useRef(true)
	const refreshId = useRef(0)

	const load = useCallback(async ()=>{
		const generation = refreshId.current
		try{
			const json = await request('backups')
			if (!alive.current || generation != refreshId.current) return
			setItems(Array.isArray(json.items) ? json.items : [])
			setLoadError('')
		}catch(error){
			if (!alive.current || generation != refreshId.current) return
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

	//on open and every time we come back (e.g. from the S3 screen)
	useFocusEffect(useCallback(()=>{
		alive.current = true
		load()
		loadDestination()
		return ()=>{ alive.current = false; refreshId.current++ }
	}, [load, loadDestination]))

	const refresh = useCallback(async ()=>{
		setRefreshing(true)
		await Promise.all([load(), loadDestination()])
		setRefreshing(false)
	}, [load, loadDestination])

	const onError = error=>
		Alert.alert(t.s('error'), error?.message || t.s('somethingWentWrong'))

	const startDownload = async (item, format)=>{
		const url = `${API_ENDPOINT_URL}backup/${item._id}.${format}`
		const stamp = item.created ? String(item.created).slice(0, 10) : new Date().toISOString().slice(0, 10)
		const name = `boond-backup-${stamp}.${format}`

		if (typeof downloadFile == 'function') {
			try {
				await downloadFile(url, mimeFor(format), name)
				setToast(t.s('boondDownloadStartedBody').replace('{name}', name))
			} catch (error) {
				Alert.alert(t.s('error'), error?.message || t.s('boondDownloadFailed'))
			}
		}
		else
			Linking.openURL(url)
	}

	const uploadToS3 = async item=>{
		setBusy(true)
		try{
			await request(`backup/${item._id}/s3`, { method: 'POST' })
			setToast(t.s('boondBackupUploaded'))
			load()
		}catch(error){
			onError(error)
		}finally{
			setBusy(false)
		}
	}

	const deleteFromS3 = item=>{
		Alert.alert(t.s('boondDeleteRemote'), t.s('boondDeleteRemoteConfirm'), [
			{ text: t.s('cancel'), style: 'cancel' },
			{ text: t.s('remove'), style: 'destructive', onPress: async ()=>{
				setBusy(true)
				try{
					await request(`backup/${item._id}/s3`, { method: 'DELETE' })
					setToast(t.s('boondRemoteDeleted'))
					load()
				}catch(error){
					onError(error)
				}finally{
					setBusy(false)
				}
			} }
		])
	}

	const onOpen = item=>{
		const formats = Array.isArray(item.format) && item.format.length ? item.format : ['html']
		const actions = [
			...formats.map(format=>({
				text: `${t.s('download')} ${String(format).toUpperCase()}`,
				onPress: ()=>startDownload(item, format)
			}))
		]

		if (destination?.configured)
			actions.push({ text: t.s('boondUploadToS3'), onPress: ()=>uploadToS3(item) })
		else
			actions.push({ text: t.s('boondS3Destination') + '…', onPress: ()=>navigation.navigate('settings/backups/s3') })

		if (item.destination && item.destination != 'local')
			actions.push({ text: t.s('boondDeleteRemote'), destructive: true, onPress: ()=>deleteFromS3(item) })

		setSheet({ title: shortDateTime(item.created), message: item.remoteError || '', actions })
	}

	// Keep the original deadline and archive IDs across blur/refocus. A new
	// archive may replace an older one without changing the list length.
	useFocusEffect(useCallback(()=>{
		if (!job) return
		const controller = new AbortController()
		const { signal } = controller
		let delay = 1500
		let timer
		const poll = async ()=>{
			if (signal.aborted) return
			if (getSessionId() != job.session || Date.now() >= job.deadline) {
				setJob(null)
				return
			}
			try {
				const json = await request('backups', { signal })
				if (signal.aborted || getSessionId() != job.session) return
				const next = Array.isArray(json.items) ? json.items : []
				refreshId.current++
				setItems(next)
				setLoadError('')
				if (next.some(item=>!job.ids.has(item._id))) {
					setJob(null)
					return
				}
			} catch (error) {
				if (signal.aborted) return
				setLoadError(error.message)
			}
			timer = setTimeout(poll, delay)
			delay = Math.min(delay + 1500, 6000)
		}
		poll()
		return ()=>{
			clearTimeout(timer)
			controller.abort()
		}
	}, [job]))

	const onCreate = async ()=>{
		const session = getSessionId()
		if (busy || creating)
			return

		setBusy(true)
		try{
			await request('backup', { retries: 0, headers: { Accept: 'application/json' } })
			if (getSessionId() != session) return
			setToast(t.s('boondBackupQueued'))
			setJob({ session, deadline: Date.now() + 30000, ids: new Set((items || []).map(item=>item._id)) })
		}catch(error){
			onError(error)
		}finally{
			setBusy(false)
		}
	}

	const destinationLabel = destination?.configured
		? (destination.bucket || t.s('boondConnected'))
		: destination?.operator
			? t.s('boondSharedByServer')
			: t.s('boondNotConfigured')

	return (
		<>
		<ScrollForm
			refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
			<FormSection><SectionText>{t.s('backups')}</SectionText></FormSection>

			<Form>
				<Goto
					last
					icon='cloud'
					color={destination?.configured ? 'green' : undefined}
					label={t.s('boondS3Destination')}
					subLabel={destinationLabel}
					onPress={()=>navigation.navigate('settings/backups/s3')} />
			</Form>

			<FormSection><SectionText>{t.s('boondHistory')}</SectionText></FormSection>
			{loadError && items?.length ? (
				<FormSection><SectionText>{t.s('boondRefreshFailed').replace('{error}', loadError)}</SectionText></FormSection>
			) : null}

			<Form>
				{creating ? (
					<Goto icon='time' label={t.s('boondBackupInProgress')} subLabel={t.s('boondWorking')} />
				) : null}

				{items === null ? (
					<Goto last={!creating} icon='time' label={t.s('loading')} />
				) : items.length ? (
					items.map((item, index)=>(
						<Goto
							key={item._id}
							last={index == items.length - 1 && !creating}
							icon='file-cloud'
							color={item.remoteError ? 'danger' : 'green'}
							label={shortDateTime(item.created)}
							subLabel={[
								item.size ? fileSize(item.size) : '',
								(item.format || []).join(' '),
								item.destination && item.destination != 'local' ? item.destination : ''
							].filter(Boolean).join(' · ')}
							onPress={()=>onOpen(item)} />
					))
				) : loadError ? (
					<Goto last={!creating} icon='error-warning' color='danger' label={t.s('boondLoadBackupsFailed')} subLabel={loadError} onPress={load} />
				) : (
					<Goto last={!creating} icon='file-cloud' label={t.s('boondNoBackups')} subLabel={t.s('boondCreateBackup')} />
				)}
			</Form>

			<Buttons vertical>
				<Button
					bold
					background='color.accent'
					disabled={busy || creating}
					title={busy ? t.s('boondWorking') : t.s('boondCreateBackup')}
					onPress={onCreate} />
			</Buttons>
		</ScrollForm>

		{toast ? <Toast message={toast} onHide={()=>setToast('')} /> : null}

		<ActionList
			visible={!!sheet}
			title={sheet?.title}
			message={sheet?.message}
			actions={sheet?.actions}
			cancelLabel={t.s('cancel')}
			onClose={()=>setSheet(null)} />
		</>
	)
}

SettingsBackup.options = {
	title: t.s('backups')
}

export default SettingsBackup
