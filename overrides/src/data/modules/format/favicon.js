import { FAVICON_URL } from '../../constants/app'

// Boond: be forgiving about what ends up in `domain` (some sources store the
// full link); the server's /favicon endpoint only accepts a bare hostname.
export default function(domain=''){
    domain = String(domain || '').trim()
    domain = domain.replace(/^[a-z]+:\/\//i, '').split('/')[0]

    if (!domain)
        return ''

    return `${FAVICON_URL}/${domain}`
}
