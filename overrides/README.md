# Boond Android

[![Downloads](https://img.shields.io/github/downloads/Boond-Dev/android/total?style=for-the-badge&cacheSeconds=3600)](https://github.com/Boond-Dev/android/releases) [![Latest Release Downloads](https://img.shields.io/github/downloads/Boond-Dev/android/latest/total?style=for-the-badge&cacheSeconds=3600)](https://github.com/Boond-Dev/android/releases/latest)

[<img src="assets/obtainium-badge.png"
    alt="Get it on Obtainium"
    height="75">](https://apps.obtainium.imranr.dev/redirect?r=obtainium://add/https://github.com/Boond-Dev/android) [<img src="assets/google-play-badge.png"
    alt="Get it on Google Play"
    height="75">](https://play.google.com/store/apps/details?id=com.boond.app)

**Google Play is a closed test.** [Join the tester group](https://groups.google.com/g/boond-closed-testers), then open the [testing page](https://play.google.com/apps/testing/com.boond.app) and tap **Become a tester**; after that the listing and the Play button below work. Obtainium and the release APKs need neither step.

New here? Start with [START_HERE.md](START_HERE.md).

Boond Android is a Boond-branded client based on
[`raindropio/android`](https://github.com/raindropio/android). It connects to a
self-hosted [Boond server](https://github.com/Boond-Dev/server) and uses the Boond
name, colours, logo, and launcher icons.

**It only works with a Boond server.** The URL entered on first launch must point at
a running Boond instance; other Raindrop.io servers are not supported. The
[server repository](https://github.com/Boond-Dev/server) covers deployment and
configuration.

- Repository: https://github.com/Boond-Dev/android
- Server: https://github.com/Boond-Dev/server
- Package: `com.boond.app`
- Privacy policy: [PRIVACY.md](PRIVACY.md)

## Install from Google Play

The app ships through a **closed testing** track that anyone can join.

1. Join the tester group: <https://groups.google.com/g/boond-closed-testers>
   (`boond-closed-testers@googlegroups.com`). It is open to everyone — no approval
   step.
2. Open <https://play.google.com/apps/testing/com.boond.app> and tap **Become a
   tester**. The Play listing stays hidden until you do.
3. Install Boond from the Play Store listing, or from the link shown after you
   become a tester.

Play can take a few minutes to pick up a new group membership; if the testing page
still says you are not a tester, reopen it a little later. Staying in the group
keeps the app updating through Play.

Prefer sideloading? Every tag publishes a signed APK and AAB in
[Releases](https://github.com/Boond-Dev/android/releases). The GitHub APK is signed
with the upload key, while Play re-signs with the app-signing key, so if you
already installed from Play, uninstall it before installing the APK.

### Demo account

To try the app without your own server, sign in to the Boond test server:

```text
Server URL   https://api.200144.xyz
Username     demo
Password     demodemo
```

It is pre-filled with seven collections and a few dozen bookmarks, including
highlights and a note. Treat it as a public sandbox: anyone with these credentials
can read and change it, and it may be reset without notice, so do not put anything
private in it.

## First launch

The app asks for the URL of your Boond server before sign-in:

```text
https://boond.example.com
```

The URL is stored locally and used for API, public-page, favicon, and render
requests. Change it later under **Settings → Server**. The path prefix is preserved
if the server is mounted under one, e.g. `https://example.com/boond`.

Boond uses email/password login. Google/Apple native login is not configured.

## Local build

Requirements: Node.js 22+, Java 17, Android SDK Platform 37.0 (`compileSdk 37`),
NDK `27.1.12297006`.

```sh
cp .env.example .env
npm ci
npm run local:prod
```

For a release bundle:

```sh
cd android
./gradlew bundleRelease
```

## Release workflow

[`/.github/workflows/release.yml`](.github/workflows/release.yml) builds a signed APK,
an AAB and a GitHub release on tag push or manual dispatch.

Required repository secrets:

| Secret | Purpose |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Base64 of your `release.keystore` |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_ALIAS` | Key alias |
| `ANDROID_KEY_PASSWORD` | Key password |

Example:

```sh
base64 -w0 release.keystore
```

Push a tag:

```sh
git tag v0.1.0
git push origin v0.1.0
```

Or dispatch **Build and Publish Android Release** with `tag=v0.1.0`.

The tag (without `v`) becomes `APP_VERSION`/`versionName`; the workflow run number
becomes `APP_VERSION_CODE`.

Releases are **pre-releases** by default: they are test builds, so GitHub's "latest
release" and Obtainium keep pointing at the last build that was deliberately
promoted. Dispatch the workflow with `prerelease=false` for a full release.

Every release attaches:

- `boond-android-<version>.apk`
- `boond-android-<version>.aab`

CI builds release artifacts for **`armeabi-v7a` and `arm64-v8a` only** — the native
build dominates the job and x86 targets are only needed for emulators, which local
builds still include (see `reactNativeArchitectures` in `android/gradle.properties`).

## Play Store

Everything for a store submission - icon, feature graphic, brand lockups, listing
copy, privacy policy, data-safety and content-rating answers, screenshot
instructions - lives in [`docs/play-store/`](docs/play-store). The demo account
used for screenshots is created with [`scripts/seed-demo-user.ps1`](scripts/seed-demo-user.ps1).
## Upstream maintenance

The app is based on the upstream Raindrop Android client. Future upstream updates
should be applied as overlays/patches rather than resolving conflicts in vendored
files:

- `src/local/server.js` — server URL storage
- `src/data/constants/app.js` — dynamic API/public/favicon/render endpoints
- `src/data/modules/api.js` — server error messages, no silent 401s
- `src/data/sagas/common.js` — keeps a failed sign-in visible
- `src/co/form/index.js` — platform inputs (selectable, pasteable on Android)
- `src/screens/auth/login/index.js` — autofill-capable sign-in
- `src/config.js` — account/import/backups links point at the configured server
- `src/screens/settings/` — self-hosted menu, About, native account/backups/import, S3 destination, 2FA
- `src/screens/space/` and `src/screens/browser/internal/footer.js` — no AI (Stella) entry points
- `src/screens/collection/cover/` — Boond icon-catalog picker
- `src/co/bookmarks/item/view/cover/` — favicon fallback for items without covers
- `src/screens/server/` — first-launch server setup
- `src/screens/auth/home/assets/logoBig*.png` and launcher icons — Boond branding
- `android/app/src/main/res/values/strings.xml` — app name/share title
- `android/app/build.gradle` — `applicationId` (`com.boond.app`) and release signing
- `.github/workflows/release.yml` — CI release path

Keep upstream code otherwise untouched where possible.


