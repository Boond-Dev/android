import t from 't'
import { links } from 'config'

import { WebView } from 'co/native'

// Boond: the server's web client owns imports; open it in-app so the session
// cookie carries over instead of sending the user to an external site.
function SettingsImport() {
	return (
		<WebView
			source={{ uri: links.app.import }} />
	)
}

SettingsImport.options = {
	title: t.s('import')
}

export default SettingsImport
