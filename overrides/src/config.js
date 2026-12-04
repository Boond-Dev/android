// Boond links. The web client is served by the same self-hosted server as the
// API, so anything that used to point at app.raindrop.io points at the configured
// server. Accessors are getters because the server URL is only known after
// configureServer() runs (first launch / settings).
import { APP_BASE_URL } from 'data/constants/app'

export const repo = 'https://github.com/Boond-Dev/android'
const server = (path = '') => `${APP_BASE_URL}${path}`

export const links = {
    stella: repo,
    app: {
        account: {
            get lost() { return server('/account/lost') }
        },
        settings: {
            get account() { return server('/account') },
            get backups() { return server('/settings/backups') }
        },
        get import() { return server('/settings/import') }
    },
    site: {
        index: repo
    },
    help: {
        contact: repo + '/issues',
        // resolved files, not the bare repository: the policy lives in PRIVACY.md
        terms: repo + '/blob/main/PRIVACY.md',
        privacy: repo + '/blob/main/PRIVACY.md',
        shareExtension: repo + '/blob/main/START_HERE.md',
        index: repo + '/blob/main/README.md',
        desktopApp: repo + '/releases',
        get import() { return server('/settings/import') },
        search: repo + '/blob/main/README.md',
        highlights: {
            index: repo + '/blob/main/README.md',
            add_mobile: repo + '/blob/main/README.md'
        }
    },
    blog: repo + '/releases'
}
