const validCover = url=>typeof url == 'string' && /^https?:\/\//i.test(url)

// Titles that mean "no folder": the server may answer with either spelling, and
// upstream files come from browsers in any language.
const isUnsorted = title=>{
	const value = String(title || '').trim().toLowerCase()
	return !value || value == 'unsorted' || value == 'uncategorized' || value == 'unsorted bookmarks'
}

export const countBookmarks = nodes=>
	(nodes || []).reduce((total, node)=>
		total + (node.bookmarks || []).length + countBookmarks(node.folders), 0)

export async function importTree(nodes, { request, signal, check, counts, onProgress }) {

	const runNode = async (node, parentId)=>{
		check()
		let collectionId = -1

		if (!isUnsorted(node.title)){
			counts.pendingFolder = true
			const collection = await request('collection', {
				method: 'POST', signal, retries: 0,
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ title: node.title, ...(parentId ? { parentId } : {}) })
			})
			if (!collection.item?._id) throw new Error('Missing folder ID')
			counts.pendingFolder = false
			collectionId = collection.item._id
			check()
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
			check()
			const batch = items.slice(i, i+500)
			counts.pending = batch.length
			await request('raindrops', {
				method: 'POST', signal, retries: 0,
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ items: batch })
			})
			counts.done += batch.length
			counts.pending = 0
			check()
			onProgress(counts.done)
		}

		for (const child of node.folders || [])
			await runNode(child, collectionId > 0 ? collectionId : 0)
	}

	for (const node of nodes)
		await runNode(node, 0)

	check()
}
