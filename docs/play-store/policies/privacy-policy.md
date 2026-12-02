# Privacy policy (template for server operators)

> The app's own policy is [PRIVACY.md](../../../PRIVACY.md) at the repository root — use that one in Play Console. This file is for someone who runs a Boond server for other people and needs a policy covering the data on it.

> Host this at a public URL (GitHub Pages, the server itself, anywhere) and put
> that URL in Play Console → App content → Privacy policy. Replace everything in
> `[BRACKETS]`. The text below matches what the app actually does; if you add
> analytics, crash reporting or a hosted backend, change it.

**Effective date:** [DATE]

[OPERATOR] ("we") publishes the Android application **Boond: Bookmarks**
("the app"). This policy explains what the app does with your information.

## The short version

The app is a client for a Boond server that **you** choose and operate. We do not
run a hosted service, we do not receive your bookmarks, and the app contains no
analytics or advertising SDKs.

## What the app stores on your device

- **Server address** — the URL you type on first launch, stored locally so the
  app knows where to connect.
- **Session cookie** — issued by your server when you sign in, stored in the
  app's cookie store so requests are authenticated.
- **Local preferences and caches** — theme, language, view options and cached
  data, stored in the app's private storage.

Uninstalling the app, or using the logout action, removes this local state.

## What the app sends to your server

When you sign in and use the app, it sends to the server address you configured:

- your email address and password (only at sign-in, over the connection you
  configured),
- the bookmarks, collections, tags, notes and highlights you create or edit,
- files and images you choose to upload (avatars, covers, attachments).

That server belongs to you or to whoever gave you the account. Their operator —
not us — controls that data, its backups and its retention. Contact them for
access, correction or deletion requests.

## What we receive

Nothing. The app does not contain third-party analytics, advertising,
crash-reporting or attribution SDKs. The only network destinations are:

1. the server address you configure, and
2. the websites you bookmark or open in the app's reader, plus their favicons —
   fetched by your server, not by your device.

## Permissions

- **Internet / network state** — to reach your server.
- **Notifications** — only if you enable them, used for nothing else.
- **Camera / photo picker** — only when you attach an image.

The app does not read your contacts, location, calendar, SMS or call logs.

## Children

The app is not directed at children and does not knowingly collect personal
information from them.

## Security

All traffic uses the scheme you configure; use `https://` so credentials and
cookies are encrypted in transit. Authentication cookies are HTTP-only. The app
supports two-factor authentication through your server.

## Changes

If this policy changes, the effective date above changes and the new text is
published at the same URL.

## Contact

[CONTACT EMAIL]
