import { Platform } from 'react-native'
import t from 't'
import { SafeAreaView } from 'react-native-safe-area-context'

import { Form, FormSection, ScrollForm } from 'co/form'
import { SectionText } from 'co/style/section'

import Backups from '../backups/item'
import Browser from '../browser/item'
import Files from '../files/item'
import Import from '../import/item'
import Logout from '../logout/item'
import Pro from '../pro/item'
import Profile from '../profile/item'
import Appearance from '../appearance/item'
import Language from '../language/item'
import ShareExtension from '../share_extension/item'
import Server from '../server/item'
import About from '../about/item'

// Boond: upstream points at Raindrop-owned pages (web/desktop app, blog, help,
// support). A self-hosted server has none of those, so the menu keeps only the
// entries that work against the configured server plus an About entry.
// Account settings, imports and backups open the server's web client.
function SettingsMenu(props) {
    return (
        <ScrollForm>
            <Form>
                <Profile {...props} />
                <Pro last {...props} />
            </Form>

            <FormSection><SectionText>{t.s('appSettings')}</SectionText></FormSection>
            <Form>
                <Browser {...props} />
                <Appearance {...props} />
                {Platform.OS == 'android' ? (<Language {...props} />) : null}
                <ShareExtension {...props} />
                <Server last {...props} />
            </Form>

            <Form>
                <Import {...props} />
                <Backups {...props} />
                <Files last {...props} />
            </Form>

            <Form>
                <About last {...props} />
            </Form>

            <Form>
                <Logout last {...props} />
            </Form>
        </ScrollForm>
    )
}

SettingsMenu.options = {
    title: t.s('settings')
}

export default SettingsMenu
