import { useCallback } from 'react'
import ServerSetup from './index'
import { getServerUrl } from 'local/server'
import { useSwitchServer } from 'local/switchServer'

// Boond: change the server from Settings (signed in) or from the sign-in screen
// (signed out). A real change signs out and clears local data, which swaps the
// navigator, so there is nothing to navigate back to in that case.
export default function ServerChange({ navigation }) {
	const switchServer = useSwitchServer()
	const current = getServerUrl()

	const onSubmit = useCallback(async url=>{
		const { changed } = await switchServer(url)
		if (!changed && navigation.canGoBack())
			navigation.goBack()
	}, [switchServer, navigation])

	return <ServerSetup mode='change' current={current} initial={current} onSubmit={onSubmit} />
}

ServerChange.options = {
	title: 'Server',
	headerShadowVisible: false
}
