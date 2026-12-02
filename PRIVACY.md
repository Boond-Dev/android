# Privacy policy — Boond for Android

**Effective date:** 2 December 2026

Boond is an open-source bookmark manager. This policy covers the Android
application **Boond: Bookmarks** (`com.boond.app`) published from
<https://github.com/Boond-Dev/android>.

## The short version

The app is a client for a Boond server that **you choose and operate**. We do not
run a hosted service, we do not receive your bookmarks, and the app contains no
analytics, advertising or crash-reporting SDKs. Your data lives on your server.

## What the app stores on your device

| Data | Why | Where |
| --- | --- | --- |
| Server address | so the app knows where to connect | app-private storage (MMKV) |
| Session cookie | issued by your server when you sign in; authenticates requests | the app's cookie store |
| Preferences and caches | theme, language, view options, cached lists | app-private storage |

Uninstalling the app removes this local state. Signing out revokes the session on
your server and clears the stored cookie.

## What the app sends to your server

Once you enter a server address, the app talks to that address and nowhere else.
It sends:

- the email address and password you type at sign-in (over the connection you
  configured);
- the bookmarks, collections, tags, notes and highlights you create, edit or
  delete;
- files and images you choose to upload (avatar, covers, attachments);
- the search terms you enter.

Your server — and whoever operates it — controls that data, its backups and its
retention. If you use someone else's server, ask them for access, correction or
deletion. If you run the server, you are the operator and this policy describes
the app's behaviour, not your obligations.

## What we receive

Nothing. There is no backend operated by the Boond project for the app, so there
is nothing for us to collect.

The default build also contains no third-party analytics, advertising,
attribution or crash-reporting SDKs. The only network destinations the app can
reach are:

1. the server address you configure;
2. websites you bookmark or open in the in-app browser or reader.

Page thumbnails and favicons are fetched by **your server**, not by your device.

### Firebase Cloud Messaging

Builds produced by this repository's release workflow use a placeholder Firebase
configuration, so no push token is exchanged with Google. If an operator supplies
their own Firebase project, the build registers a device token with Google solely
to deliver notifications they choose to send; that token identifies the
installation, not you.

## Permissions

| Permission | When it is used |
| --- | --- |
| Internet / network state | every request to your server |
| Notifications | only if you enable them |
| Photo picker / camera | only when you attach an image |
| Files (document picker) | only when you import a file |

The app does not request or read your contacts, location, calendar, SMS, call logs
or installed-application list.

## Children

The app is not directed at children and does not knowingly collect personal
information from them.

## Security

Use an `https://` server address so credentials, cookies and content are encrypted
in transit. Session cookies are HTTP-only. The app supports two-factor
authentication through your server, and settings let you change your password.

## Your choices

- **Delete local data:** sign out, or uninstall the app.
- **Delete your account and content:** through your server (Settings → Account
  offers account removal when the server enables it), or by asking the server
  operator.
- **Export your data:** the app and server support exporting bookmarks (HTML, CSV,
  TXT, ZIP) and downloading backups.

## Changes

If this policy changes, the effective date above changes and the new version is
published at this path. Material changes are noted in the release notes of the
app.

## Contact

Open an issue at <https://github.com/Boond-Dev/android/issues> or
<https://github.com/Boond-Dev/boond/issues>.

If you operate a server for other people, you are responsible for your own privacy
policy covering the data on it. A template for that case lives in
[`docs/play-store/policies/privacy-policy.md`](docs/play-store/policies/privacy-policy.md).
