import { useCallback, useRef, useState } from 'react'
import t from 't'
import { Alert } from 'react-native'
import { useDispatch } from 'react-redux'
import { pick, errorCodes } from '@react-native-documents/picker'
import { load as loadCollections } from 'data/actions/collections'
import request, { raw as rawFetch, readJSON } from 'data/modules/nativeFetch'

import { ScrollForm, Form, FormSection } from 'co/form'
import { SectionText } from 'co/style/section'
import Button, { Buttons } from 'co/button'
import Goto from 'co/goto'

import { getSessionId } from 'data/modules/session'
import { countBookmarks, importTree } from 'data/modules/importTree'
import { useFocusEffect } from '@react-navigation/native'

// Boond: PUT /v1/import/file only parses the upload and returns a folder tree -
// the client persists it. Do that here (collections + batched bookmarks) so the
// import works without the web client.
function SettingsImport({ navigation }) {
	const dispatch = useDispatch()
	const [busy, setBusy] = useState(false)
	const [status, setStatus] = useState('')
	const [progress, setProgress] = useState(null) // { done, total }
	const cancel = useRef(null)

	const onCancel = useCallback(()=>{
		if (cancel.current)
			cancel.current.abort()
	}, [])

	useFocusEffect(useCallback(()=>onCancel, [onCancel]))

	const onPick = async ()=>{
		if (busy || cancel.current)
			return

		const session = getSessionId()
		const active = ()=>session == getSessionId() && navigation.isFocused()
		let files = []
		try{
			files = await pick()
		}catch(error){
			if (error?.code != errorCodes.OPERATION_CANCELED)
				Alert.alert(t.s('error'), error?.message)
		}

		if (!files?.length || !active() || cancel.current)
			return

		const file = files[0]
		const controller = new AbortController()
		cancel.current = controller

		setBusy(true)
		setStatus(t.s('boondImportUploading'))
		setProgress(null)

		const counts = { done: 0, pending: 0, pendingFolder: false }
		const check = ()=>{
			if (controller.signal.aborted || !active())
				throw new Error('cancelled')
		}
		let total = 0

		try{
			const form = new FormData()
			form.append('import', {
				uri: file.uri,
				name: file.name || 'import',
				type: file.type || 'application/octet-stream'
			})

			const res = await rawFetch('import/file', {
				method: 'PUT',
				body: form,
				timeout: 120000,
				retries: 0,
				signal: controller.signal
			})
			check()
			if (!res.ok)
				throw new Error(`HTTP ${res.status}`)
			const json = await readJSON(res)
			check()
			if (json.result === false)
				throw new Error(json.errorMessage || json.error || 'Import failed')

			const nodes = json.items || []
			total = countBookmarks(nodes)
			setProgress({ done: 0, total })

			await importTree(nodes, {
				request, check, counts,
				signal: controller.signal,
				onProgress: done=>setProgress({ done, total })
			})

			check()
			dispatch(loadCollections())
			Alert.alert(
				t.s('import'),
				t.s('boondImportDone').replace('{count}', String(counts.done)),
				[{ text: 'OK', onPress: ()=>navigation.goBack() }]
			)
		}catch(error){
			if (session != getSessionId()) return
			dispatch(loadCollections())
			if (!active()) return
			const remaining = Math.max(0, total - counts.done - counts.pending)
			const message = [
				controller.signal.aborted ? t.s('boondImportCancelled').replace('{done}', String(counts.done)) : error?.message || 'Import failed',
				total ? remaining + ' bookmarks were not sent.' : '',
				!controller.signal.aborted && total ? counts.done + ' bookmarks confirmed.' : '',
				counts.pending ? 'Check your server before retrying. The last ' + counts.pending + ' bookmarks may already be saved.' : '',
				counts.pendingFolder ? 'The last folder may already be saved. Check before retrying.' : ''
			].filter(Boolean).join('\n')
			Alert.alert(t.s('import'), message)
		}finally{
			cancel.current = null
			setProgress(null)
			setBusy(false)
			setStatus('')
		}
	}

	return (
		<ScrollForm>
			<FormSection>
				<SectionText>
					Imports a browser export or an Evernote file. Folders become collections,
					bookmarks are added in batches, and a failure halfway keeps what was already
					imported.
				</SectionText>
			</FormSection>

			<Form>
				<Goto
					last
					icon='file-text'
					color='purple'
					label='Netscape HTML, CSV, TXT, JSON, ENEX'
					subLabel={progress ? t.s('boondWorking') : busy ? t.s('boondImportUploading') : t.s('boondImportPick')} />
			</Form>

			{progress ? (
				<FormSection>
					<SectionText>
						{t.s('boondImportProgress')
							.replace('{done}', String(progress.done))
							.replace('{total}', String(progress.total))}
					</SectionText>
				</FormSection>
			) : status ? (
				<FormSection><SectionText>{status}</SectionText></FormSection>
			) : null}

			<Buttons vertical>
				<Button
					bold
					background='color.accent'
					disabled={busy}
					title={t.s('boondImportPick')}
					onPress={onPick} />

				{busy ? (
					<Button
						title={t.s('boondImportCancel')}
						onPress={onCancel} />
				) : null}
			</Buttons>
		</ScrollForm>
	)
}

SettingsImport.options = {
	title: t.s('import')
}

export default SettingsImport
