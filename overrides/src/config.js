// Boond links. The web client is served by the same self-hosted server as the
// API, so anything that used to point at app.raindrop.io now points at the
// configured server. Accessors are getters because the server URL is only known
// after configureServer() runs (first launch / settings).
import { APP_BASE_URL } from 'data/constants/app'

const repo = 'https://github.com/Boond-Dev/android'
const server = (path = '') => `${APP_BASE_URL}${path}`

export const links = {
    stella: repo,
    app: {
        account: {
            get lost() { return server('/account/lost') }
        },
        settings: {
            get account() { return server('/account') },
            get backups() { return server('/settings/backups') },
            get pro() { return server('/settings/pro') }
        },
        get import() { return server('/settings/import') }
    },
    site: {
        index: repo
    },
    help: {
        contact: repo + '/issues',
        terms: repo,
        privacy: repo,
        shareExtension: repo,
        index: repo,
        desktopApp: repo,
        get import() { return server('/settings/import') },
        pro: repo,
        search: repo,
        highlights: {
            index: repo,
            add_mobile: repo
        }
    },
    blog: repo
}
