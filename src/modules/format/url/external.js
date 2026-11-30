import { APP_DOMAIN } from 'data/constants/app'

export default async function external(link) {
    if (!APP_DOMAIN || !link.includes(APP_DOMAIN))
        return link

    const res = await fetch(link, {
        method: 'HEAD',
        credentials: 'include',
    })
    return res.url
}
