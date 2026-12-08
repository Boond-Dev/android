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

const validCover = url=>typeof url == 'string' && /^https?:\/\//i.test(url)

// Titles that mean "no folder": the server may answer with either spelling, and
// upstream files come from browsers in any language.
const isUnsorted = title=>{
	const value = String(title || '').trim().toLowerCase()
	return !value || value == 'unsorted' || value == 'uncategorized' || value == 'unsorted bookmarks'
}

const countBookmarks = nodes=>
	(nodes || []).reduce((total, node)=>
		total + (node.bookmarks || []).length + countBookmarks(node.folders), 0)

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

	const imported = useRef(0)

	const importTree = async (nodes, { total, onProgress, signal })=>{
		let bookmarks = 0

		const runNode = async (node, parentId)=>{
			let collectionId = -1

			if (!isUnsorted(node.title)){
				const collection = await request('collection', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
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
				if (signal.aborted)
					throw new Error('cancelled')

				await request('raindrops', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ items: items.slice(i, i+500) })
				})
				bookmarks += items.slice(i, i+500).length
				imported.current = bookmarks
				onProgress(bookmarks, total)
			}

			for (const child of node.folders || [])
				await runNode(child, collectionId > 0 ? collectionId : 0)
		}

		for (const node of nodes)
			await runNode(node, 0)

		return bookmarks
	}

	const onPick = async ()=>{
		if (busy)
			return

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
		const controller = new AbortController()
		cancel.current = controller

		setBusy(true)
		setStatus(t.s('boondImportUploading'))
		setProgress(null)

		imported.current = 0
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
			if (!res.ok)
				throw new Error(`HTTP ${res.status}`)
			const json = await readJSON(res)
			if (json.result === false)
				throw new Error(json.errorMessage || json.error || 'Import failed')

			const nodes = json.items || []
			total = countBookmarks(nodes)
			setProgress({ done: 0, total })

			await importTree(nodes, {
				total,
				signal: controller.signal,
				onProgress: (done, all)=>setProgress({ done, total: all })
			})

			dispatch(loadCollections())
			Alert.alert(
				t.s('import'),
				t.s('boondImportDone').replace('{count}', String(imported.current)),
				[{ text: 'OK', onPress: ()=>navigation.goBack() }]
			)
		}catch(error){
			dispatch(loadCollections())

			if (controller.signal.aborted)
				Alert.alert(
					t.s('import'),
					t.s('boondImportCancelled').replace('{done}', String(imported.current))
				)
			else if (imported.current > 0)
				Alert.alert(
					t.s('error'),
					t.s('boondImportPartial')
						.replace('{done}', String(imported.current))
						.replace('{total}', String(total || imported.current))
						.replace('{error}', error?.message || 'Import failed')
				)
			else
				Alert.alert(t.s('error'), error?.message || 'Import failed')
		}finally{
			cancel.current = null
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
					subLabel={busy ? t.s('boondImportUploading') : t.s('boondImportPick')} />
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
