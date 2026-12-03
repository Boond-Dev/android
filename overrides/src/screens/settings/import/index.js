import { useState } from 'react'
import t from 't'
import { Alert } from 'react-native'
import { useDispatch } from 'react-redux'
import { pick, errorCodes } from '@react-native-documents/picker'
import { API_ENDPOINT_URL } from 'data/constants/app'
import { load as loadCollections } from 'data/actions/collections'

import { ScrollForm, Form, FormSection } from 'co/form'
import { SectionText } from 'co/style/section'
import Button, { Buttons } from 'co/button'
import Goto from 'co/goto'
import { withNativeHeaders } from 'data/modules/headers'

const request = async (path, options={})=>{
	const res = await fetch(API_ENDPOINT_URL + path, {
		credentials: 'include',
		headers: withNativeHeaders({ 'Accept': 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}) }),
		...options
	})
	const json = await res.json().catch(()=>({}))
	if (!res.ok || json.result === false)
		throw new Error(json.errorMessage || json.error || `HTTP ${res.status}`)
	return json
}

const validCover = url=>typeof url == 'string' && /^https:\/\//i.test(url)

// Boond: PUT /v1/import/file only parses the upload and returns a folder tree -
// the client persists it. Do that here (collections + batched bookmarks) so the
// import works without the web client.
function SettingsImport({ navigation }) {
	const dispatch = useDispatch()
	const [busy, setBusy] = useState(false)
	const [status, setStatus] = useState('')

	const importTree = async (nodes, onProgress)=>{
		let bookmarks = 0
		const runNode = async (node, parentId)=>{
			let collectionId = -1

			if (node.title && node.title != 'Unsorted' && node.title != 'Uncategorized'){
				const collection = await request('collection', {
					method: 'POST',
					body: JSON.stringify({ title: node.title, ...(parentId ? { parentId } : {}) })
				})
				collectionId = collection.item?._id ?? -1
			}

			const items = (node.bookmarks || []).map(bookmark=>({
				link: bookmark.link,
				title: bookmark.title || bookmark.link,
				excerpt: bookmark.excerpt || '',
				note: bookmark.note || '',
				tags: Array.isArray(bookmark.tags) ? bookmark.tags : [],
				...(validCover(bookmark.cover) ? { cover: bookmark.cover } : {}),
				collectionId
			}))

			for (let i=0; i<items.length; i+=500){
				await request('raindrops', {
					method: 'POST',
					body: JSON.stringify({ items: items.slice(i, i+500) })
				})
				bookmarks += items.slice(i, i+500).length
				onProgress(bookmarks)
			}

			for (const child of node.folders || [])
				await runNode(child, collectionId > 0 ? collectionId : 0)
		}

		for (const node of nodes)
			await runNode(node, 0)

		return bookmarks
	}

	const onPick = async ()=>{
		let files = []
		try{
			files = await pick()
		}catch(error){
			if (error?.code != errorCodes.OPERATION_CANCELED)
				Alert.alert(t.s('error'), error?.message)
		}

		if (!files?.length)
			return

		const file = files[0]
		setBusy(true)
		setStatus('Uploading…')

		try{
			const form = new FormData()
			form.append('import', {
				uri: file.uri,
				name: file.name || 'import',
				type: file.type || 'application/octet-stream'
			})

			const res = await fetch(`${API_ENDPOINT_URL}import/file`, {
				method: 'PUT',
				body: form,
				credentials: 'include',
				headers: withNativeHeaders()
			})
			const json = await res.json().catch(()=>({}))
			if (!res.ok || json.result === false)
				throw new Error(json.errorMessage || json.error || `HTTP ${res.status}`)

			const total = await importTree(json.items || [], count=>setStatus(`Importing… ${count}`))

			dispatch(loadCollections())
			Alert.alert(
				t.s('import'),
				`Imported ${total} bookmark${total == 1 ? '' : 's'}.`,
				[{ text: 'OK', onPress: ()=>navigation.goBack() }]
			)
		}catch(error){
			//part of the file may already be on the server: show it
			dispatch(loadCollections())
			Alert.alert(t.s('error'), error?.message || 'Import failed')
		}finally{
			setBusy(false)
			setStatus('')
		}
	}

	return (
		<ScrollForm>
			<FormSection><SectionText>{t.s('import')}</SectionText></FormSection>

			<Form>
				<Goto
					last
					icon='file-text'
					color='purple'
					label='Netscape HTML, CSV, TXT, JSON, ENEX'
					subLabel='Pick file'
					onPress={busy ? undefined : onPick} />
			</Form>

			{status ? (
				<FormSection><SectionText>{status}</SectionText></FormSection>
			) : null}

			<Buttons vertical>
				<Button
					bold
					background='color.accent'
					disabled={busy}
					title={busy ? 'Importing…' : 'Choose file'}
					onPress={onPick} />
			</Buttons>
		</ScrollForm>
	)
}

SettingsImport.options = {
	title: t.s('import')
}

export default SettingsImport
