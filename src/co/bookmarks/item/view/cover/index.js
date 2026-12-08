import { StyleSheet, Text, View } from 'react-native'
import { useState } from 'react'
import { Image, LoadingWrap } from './style'
import getFavicon from 'data/modules/format/favicon'

// Boond: upstream asks the server to screenshot links that have no cover
// (/render/{url}). A self-hosted server only has a renderer when one is
// configured, and otherwise answers "render is not configured" - the slot then
// stays empty. Fall back to the site favicon, and when that fails too, to a
// coloured tile with the first letter of the domain, so a slot is never blank.
const PALETTE = ['#3a639e', '#8a5cf6', '#0e9f6e', '#d97706', '#db2777', '#0891b2', '#65a30d', '#c2410c']

const hostnameOf = domain=>String(domain || '').replace(/^https?:\/\//i, '').replace(/^www\./i, '').split('/')[0]

const colorFor = domain=>{
	const host = hostnameOf(domain)
	let hash = 0
	for (let i = 0; i < host.length; i++)
		hash = (hash * 31 + host.charCodeAt(i)) % 997
	return PALETTE[hash % PALETTE.length]
}

export default function Cover({ mode='crop', ar='', preloader=false, domain, ...props }) {
	const [loaded, setLoaded] = useState(false)
	//remember which URL failed, so a new src or domain resets the fallback chain
	const [failedImage, setFailedImage] = useState(null)
	const [failedFavicon, setFailedFavicon] = useState(null)

	// `props.src` is undefined when the cover comes from `link` (the screenshot
	// URL), so the failure has to be keyed on what was actually attempted.
	const attempted = props.src || (props.link ? `link:${props.link}` : '')
	const favicon = getFavicon(domain)
	const imageFailed = !!attempted && failedImage == attempted
	const useFavicon = imageFailed && favicon && failedFavicon != favicon
	const useLetter = imageFailed && (!favicon || failedFavicon == favicon)

	const letter = hostnameOf(domain).replace(/[^a-z0-9]/i, '').charAt(0).toUpperCase()

	let content
	if (useLetter)
		content = (
			<View style={[styles.letter, { backgroundColor: colorFor(domain) }]} accessibilityRole='image' accessibilityLabel={hostnameOf(domain)}>
				<Text style={styles.letterText}>{letter || '?'}</Text>
			</View>
		)
	else
		content = (
			<Image
				key={useFavicon ? 'favicon' : 'image'}
				{...props}
				{...(useFavicon ? { src: favicon, link: undefined } : {})}
				mode={mode}
				ar={ar}
				onError={useFavicon ? ()=>setFailedFavicon(favicon) : ()=>setFailedImage(attempted)}
				onLoadEnd={preloader ? ()=>setLoaded(true) : undefined} />
		)

	if (preloader && !loaded && !useLetter)
		return [ <LoadingWrap key='loading'/>, content ]
	return content
}

const styles = StyleSheet.create({
	letter: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 40, borderRadius: 6 },
	letterText: { color: '#fff', fontSize: 20, fontWeight: '700' }
})
