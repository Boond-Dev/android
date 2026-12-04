# START HERE

Boond Android is a **Boond-branded, self-hosted-compatible patch layer** over the
upstream [`raindropio/android`](https://github.com/raindropio/android) client.

It is not developed as a hard fork of every upstream file. The goal is to keep future
Raindrop Android updates applicable by:

```text
clone upstream -> copy Boond overrides -> build/test -> publish
```

The server, web client, and browser extensions live in the sibling repository:

[`Boond-Dev/server`](https://github.com/Boond-Dev/server)

## Install from Google Play

The install steps (tester group, "Become a tester", the demo account) live in one
place: [README § Install from Google Play](README.md#install-from-google-play).

## Repository layout

| Path | What it is |
| --- | --- |
| [`src/`](src) | React Native app source |
| [`android/`](android) | Native Android project, manifest, icons, signing config |
| [`overrides/`](overrides) | **All Boond-modified files**; the maintainable patch layer |
| [`scripts/apply-overrides.sh`](scripts/apply-overrides.sh) | Apply overlay on macOS/Linux |
| [`scripts/apply-overrides.ps1`](scripts/apply-overrides.ps1) | Apply overlay on Windows |
| [`docs/upstream-maintenance.md`](docs/upstream-maintenance.md) | Detailed upstream update/branding checklist |
| [`.github/workflows/release.yml`](.github/workflows/release.yml) | Signed release workflow |
| [`README.md`](README.md) | Build, install, signing, and release instructions |

## What Boond changes

- First-launch **server URL** setup, stored locally in MMKV.
- **Settings → Server** to change the server later.
- Dynamic API/public-page/favicon/render endpoints; no hard-coded `api.raindrop.io`.
- Boond name/package/icons/welcome logo and UI strings.
- Public collection share links use `${server}/p/...`.
- Signed APK/AAB releases derived from tags.

There is no desktop client in scope. Android is the mobile roadmap item.

## First steps for a new agent

1. Read [`README.md`](README.md).
2. Read [`docs/upstream-maintenance.md`](docs/upstream-maintenance.md) **before**
   changing any upstream-owned file.
3. Confirm the remote is yours:

   ```sh
   git remote -v
   # origin https://github.com/Boond-Dev/android.git
   ```

4. For local development:

   ```sh
   cp .env.example .env
   npm ci
   npm run local:prod
   ```

   Requirements: Node.js 22+, Java 17, Android SDK Platform 37.0 (`compileSdk 37`),
   NDK `27.1.12297006`.

5. Before a release, set the repository secrets listed in [`README.md`](README.md).

## Updating from upstream

Never hand-merge a fresh upstream checkout into this working tree. Use the overlay:

```sh
rm -rf /tmp/raindrop-android
git clone --depth 1 https://github.com/raindropio/android.git /tmp/raindrop-android
cd /tmp/raindrop-android
/path/to/boond-android/scripts/apply-overrides.sh
npm ci
npm run local:prod
```

Windows:

```powershell
git clone --depth 1 https://github.com/raindropio/android.git C:\tmp\raindrop-android
Set-Location C:\tmp\raindrop-android
C:\repos\boond-android\scripts\apply-overrides.ps1
npm ci
npm run local:prod
```

If upstream changed a patched area, update the corresponding file **inside
`overrides/`**, rebuild, and commit the refreshed overlay. The repository working tree
must remain reproducible from upstream + overrides.

After an upstream refresh, run:

```sh
git grep -in 'raindrop'
```

and review remaining hits. Internal keys such as `raindropTagline` are acceptable;
visible product names and runtime hosts are not.

## Release workflow

Tag push or manual dispatch of **Build and Publish Android Release**.

```sh
git tag v0.1.0
git push origin v0.1.0
```

- Tag without `v` becomes `versionName`.
- Workflow run number becomes `versionCode`.

- APK and AAB are attached.

Required secrets:

- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`
- optional `GOOGLE_SERVICES_JSON_BASE64`

## Related docs

- [Server START_HERE](https://github.com/Boond-Dev/server/blob/main/START_HERE.md)
- [Server README](https://github.com/Boond-Dev/server/blob/main/README.md)
- [Server PROGRESS](https://github.com/Boond-Dev/server/blob/main/PROGRESS.md)
- [Android upstream maintenance](docs/upstream-maintenance.md)
- [Android README](README.md)
- [Release workflow](.github/workflows/release.yml)

## Working agreements

- Keep changes in `overrides/`; update the working copy and overlay together.
- Never commit keystores, passwords, `google-services.json`, or local `.env` files.
- Keep the app version equal to the release tag.
- Test first-launch setup, Settings → Server, login, bookmark listing, and upload
  before publishing.
