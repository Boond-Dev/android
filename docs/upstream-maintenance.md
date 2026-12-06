# Upstream Android maintenance

Boond Android is a **patch layer** over
[`raindropio/android`](https://github.com/raindropio/android), published as
[`Boond-Dev/android`](https://github.com/Boond-Dev/android).

The goal is to make future upstream updates a copy-and-build operation rather than a
merge exercise.

## Request headers (CSRF)

- `overrides/src/data/modules/headers.js` - adds `Sec-Fetch-Site: same-origin` and `X-Boond-Client: android` to every API request.
- `overrides/src/data/modules/api.js` - merges those headers in `req()`.
- `overrides/src/local/server.js`, `src/local/switchServer.js`, `src/screens/settings/backups/{index,s3}.js`, `src/screens/settings/import/index.js` - same headers on the fetch calls these screens make directly.

## Overlay files

- `overrides/` mirrors every file Boond changes, byte for byte.
- `overrides/DELETE.txt` lists upstream files Boond removes; `apply-overrides` honours
  it and `scripts/check-overrides.{sh,ps1}` fails when the two drift apart. CI runs the
  check on every push.
- `scripts/apply-overrides.{sh,ps1}` copy the overlay and then delete the manifest
  entries.

## Page metadata

- `overrides/src/data/modules/pageMeta.js` - fetches the page on the phone and
  extracts Open Graph / `<title>` / JSON-LD metadata. The server has no HTML parser
  (`/v1/import/url/parse` echoes the URL), so the app sends title, excerpt, cover,
  media and type with the bookmark and the server stores them.
- `overrides/src/data/sagas/bookmarks/{single,draft}.js` - use it when creating,
  enriching and re-parsing a bookmark, with the server parse as fallback.

## Native pieces

- `overrides/android/.../NetworkGuard.kt` - app User-Agent (`Boond/<version>`) and the
  cookie-jar guard. `src/co/native/WebView.js` sets `applicationNameForUserAgent:
  'BoondMobile'`; keep the two in step.
- `overrides/android/.../nativebridge/NativeBridge.kt` - `downloadFile` (DownloadManager,
  resolves a promise), `copyText`, `clearCookies`, `openFileUrl`.
- `overrides/android/app/src/main/res/xml/network_security_config.xml` - HTTPS-only in
  release, cleartext allowed for localhost/10.0.2.2/.local; the debug source set
  overrides it and allows any cleartext.
- Removed from upstream: Firebase/FCM (`fcm/` package, `MessagingService`, push
  permission, google-services plugin), Apple/Google sign-in and the Pro purchase flow.
  `scripts/apply-overrides` cannot express deletions - this list is the deletion
  manifest until the script grows one.

## Source of truth

`overrides/` is the complete set of Boond-modified files. Every file in that directory
is copied verbatim over a fresh upstream checkout. Files not present in `overrides/`
should stay untouched.

`overrides/` currently covers:

- `src/data/constants/app.js` — dynamic API/public/favicon/render endpoints
- `src/data/modules/api.js` — keeps the API's own error message on failed requests
- `src/data/sagas/common.js` — only drops a session on 401 when one actually exists,
  so a failed sign-in is not swallowed
- `src/co/form/index.js` — platform inputs, so Android keeps long-press selection/paste
- `src/screens/auth/login/index.js` — autofill-capable sign-in form
- `src/config.js` — account/import/backups/pro links resolve against the configured server
- `src/screens/settings/menu/index.js` — self-hosted settings menu: no Raindrop web/desktop,
  blog, help, support or Go Pro cards; About added
- `src/screens/settings/about/` — About screen (version, server, source code, license)
- `src/screens/settings/profile/` — native account settings (full name, username, email, password, avatar)
- `src/screens/settings/profile/tfa.js` — two-factor setup and disable (`/v1/user/tfa`)
- `src/screens/settings/backups/` — native backup list/create/download and S3 push; `actions.js` is the action list (Android `Alert` caps at 3 buttons)
- `src/screens/settings/backups/s3.js` — per-account S3 destination (save/test/remove)
- `src/screens/settings/import/` — native import (file picker, parse, persist with progress)
- `src/data/sagas/user.js` — log out always clears local state, even if the server is unreachable
- `android/.../NetworkGuard.kt` — User-Agent `Boond/<version>`
- `src/modules/native.js` and `android/.../nativebridge/NativeBridge.kt` — authenticated downloads
- `src/screens/settings/index.js` — exports the new settings screens
- `src/screens/collection/cover/index.js` — Boond icon-catalog picker (WebView, glyph fonts)
- `src/screens/collection/edit/form.js` — passes the collection id to the icon picker
- `src/co/bookmarks/item/view/cover/index.js` — favicon fallback when no cover/renderer
- `src/data/modules/format/favicon.js` — favicon host normalization
- `src/screens/server/` — server address screen (onboarding + change), verifies the server before saving;
  `change.js` is the Settings / sign-in variant
- `src/local/server.js` — persisted server URL, change subscription, `checkServer` probe
- `src/local/switchServer.js` — switching servers signs out, clears local data and returns to sign-in
- `src/screens/auth/home/index.js` — shows the active server on the sign-in screen with a Change entry
- `src/screens/auth/home/assets/logoBig*.png` — bare Boond drop on a transparent background
- `src/app.js` — server setup gate before navigation, `server` route, navigator keyed by server
- `src/screens/space/home/index.js` and `src/screens/space/browse/index.js` — no AI (Stella) header button
- `src/screens/browser/internal/footer.js` — no AI action in the in-app browser toolbar
- `src/assets/languages/*.json` — Raindrop → Boond UI strings
- launcher/auth logo assets
- `android/app/build.gradle` and `strings.xml` — app id, signing, Boond name
- `.env.example` — version defaults
- `.github/workflows/release.yml` — signed release workflow
- `README.md` — fork documentation

## Update from upstream

```sh
# Use a clean checkout; do not run this over existing local changes.
rm -rf /tmp/raindrop-android
git clone --depth 1 https://github.com/raindropio/android.git /tmp/raindrop-android
cd /tmp/raindrop-android
/path/to/boond-android/scripts/apply-overrides.sh
npm ci
npm run local:prod
```

On Windows:

```powershell
git clone --depth 1 https://github.com/raindropio/android.git C:\tmp\raindrop-android
Set-Location C:\tmp\raindrop-android
C:\repos\boond-android\scripts\apply-overrides.ps1
```

If upstream changed a file that Boond patches, re-apply the Boond change into
`overrides/`, rebuild, and commit the refreshed overlay. Never edit only the working
tree; the working tree must remain reproducible from upstream + `overrides/`.

## Server URL patch

The app does not hard-code `api.raindrop.io`:

1. `src/data/constants/app.js` exports mutable `APP_BASE_URL`,
   `API_ENDPOINT_URL`, `FAVICON_URL`, and `RENDER_URL` bindings and a
   `configureServer(raw)` function.
2. `src/local/server.js` stores the chosen URL in MMKV.
3. `src/app.js` loads the saved URL before navigation and `ServerSetup` asks for it on
   first launch.
4. API calls read the live bindings, so after setup every request goes to the chosen
   server. Path prefixes are preserved; `/v1` is stripped if pasted.

If upstream introduces a new hard-coded host, add it to the same `configureServer`
flow rather than replacing it in a component.

## Branding patch checklist

When refreshing the overlay, verify:

- [ ] `android/app/src/main/res/values/strings.xml` says Boond
- [ ] launcher icons and `src/screens/auth/home/assets/logoBig*.png` use the Boond logo
- [ ] language JSON contains no visible “Raindrop” product strings
- [ ] `applicationId` is `com.boond.app`
- [ ] public collection share URL uses `${APP_BASE_URL}/p/...`
- [ ] no remaining `api.raindrop.io`, `app.raindrop.io`, or `rdl.ink` runtime hosts

Use `git grep -i raindrop` after applying overlays to catch new upstream strings.

## Release

See [README](../README.md#release-workflow). Required secrets:

- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`
- optional `GOOGLE_SERVICES_JSON_BASE64`

The tag without `v` becomes `versionName`; the workflow run number becomes
`versionCode`. Every release is a GitHub **pre-release** (test builds; dispatch with
`prerelease=false` to promote one) containing the signed APK and AAB (versionCode is
derived from the tag: `8700000 + major*10000 + minor*100 + patch`).