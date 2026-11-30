import { useState } from 'react'
import { Image, LoadingWrap } from './style'
import getFavicon from 'data/modules/format/favicon'

// Boond: upstream asks the server to screenshot links that have no cover
// (/render/{url}). A self-hosted server only has a renderer when one is
// configured, and otherwise answers "render is not configured" - the slot then
// stays empty. Fall back to the (public, cached) site favicon so every item
// still shows an image.
export default function Cover({ mode='crop', ar='', preloader=false, domain, ...props }) {
	const [loaded, setLoaded] = useState(false)
	const [failed, setFailed] = useState(false)

	const favicon = getFavicon(domain)
	const useFavicon = failed && favicon

	const image = (
		<Image
			key={useFavicon ? 'favicon' : 'image'}
			{...props}
			{...(useFavicon ? { src: favicon, link: undefined } : {})}
			mode={mode}
			ar={ar}
			onError={useFavicon ? undefined : ()=>setFailed(true)}
			onLoadEnd={preloader ? ()=>setLoaded(true) : undefined} />
	)

	if (preloader && !loaded)
		return [ <LoadingWrap key='loading'/>, image ]
	return image
}
