# Release notes

The **GitHub Release body** is the published copy - see `skills/release-notes/SKILL.md`.
These notes are the long-form history and the source for Play's `What's new`.

Play Console shows one "What's new" block per version code
(`fastlane/.../changelogs/<versionCode>.txt`, ≤ 500 characters). Keep this file
as the long-form, version-controlled history and copy the latest entry into the
changelog file for the release you are shipping.

Version codes follow the formula in `android/app/build.gradle`.

---

## 0.9.9

- Sharing an existing bookmark shows “Already saved”. Undo applies only to new records. Retry failed files without re-uploading successful ones.
- Keep editing while a save completes. Search ignores late responses, and canceled imports report partial progress.
- Signing out or changing servers clears cookies, including in-app website logins. Previews use a separate cookie-free connection.
- Backup progress resumes when you return. S3 settings explain when testing also saves changes.
- Server setup has stronger contrast. Core actions have TalkBack labels, and controls allow more room for large text.

## 0.9.8

Reliability pass: fewer dead ends, less silent failure, less background work.

- Per-request HTTP timeouts are honoured again, and large uploads are no longer cut off
  after 20 seconds.
- A collection that fails to load can be refreshed again instead of staying on the
  error until the app restarts.
- Merging or deleting selected collections no longer reports success as failure, and
  pending edits survive a failed save.
- A failed bookmark create no longer leaves a broken draft behind.
- Deleting an account, removing a collection, moving and tagging bookmarks now report
  failures instead of closing as if they worked.
- The share sheet handles text/html links, and the title it carries is no longer
  overwritten.
- Server links open even when the HEAD request is slow, and protocol-relative links
  follow the server's scheme.
- Daily-driver fixes: file sizes under 1 KB, month names in the chosen language, dates
  following a language change, stale list measurements after a rotation.
- Performance: persist writes are batched, opening a bookmark editor no longer reloads
  the whole collection list, the reader's progress bar no longer re-renders the page,
  and typing in search no longer re-renders the screen for every keystroke.

## 0.9.7

Bookmarks now come with real metadata again, fetched by the phone.

- The app reads the page itself (Open Graph, `<title>`, description, cover image,
  JSON-LD) and sends the title, excerpt, cover and media with the bookmark, so the
  server stores them like any other field. Previously every bookmark got a title
  derived from the URL and nothing else.
- Because the fetch happens on the phone, it works for sites that are blocked on
  the server's network but reachable from your phone - including through a VPN.
- Share-sheet saves are enriched in the background after they are created.
- "Re-parse" now actually re-reads the page instead of asking the server, which
  cannot parse.
- Falls back to the server's URL-derived title when the phone cannot read the page.

## 0.9.6

Two follow-ups from the same review, neither visible in the UI:

- API requests identify themselves with `X-Boond-Client: android` instead of
  pretending to be a browser with `Sec-Fetch-Site: same-origin`.
- `prop-types` moved to runtime dependencies: 30+ components import it, so a
  production install without dev dependencies would have crashed.

## 0.9.5

No visible changes: this release is about how the project is built and checked.

- Unit tests for the pure helpers (server address parsing, version compare, server
  link matching, error messages) run in CI on every push and pull request.
- CI lints, tests and verifies that `overrides/` matches the working tree before a
  release is assembled; the overlay can now express deletions.
- Release actions are pinned to commit SHAs, builds are serialised per tag, and each
  release carries a SHA-256 checksum file next to the APK and AAB.
- Release builds keep `console.warn`/`console.error`, so a user's log still explains
  a failure.

## 0.9.4

- The app's own screens are translated: server setup, backups, S3, import, two-factor,
  account and about use the app language, falling back to English.
- Server setup: the current address is filled in, a Paste shortcut reads the clipboard,
  recent servers are offered, and the screen has proper accessibility labels.
- Backups: pull to refresh, a visible "backup in progress" row, polling until the
  archive appears, confirmation before deleting a remote copy, and toasts instead of
  dialogs. Upload to S3 only appears when a destination exists.
- Import: shows progress against a total, can be cancelled, and reports how many
  bookmarks were imported before a failure.
- Sign-in screen: the server is shown first, with a demo-server shortcut.
- Account: show/hide password, confirm the new password, clear the full name, and a
  warning before discarding edits.
- About: version, build number, server version, privacy/release/issue links, copy
  diagnostics and a "check for updates" button.
- Bookmarks without a cover and without a favicon show a coloured letter tile instead
  of an empty slot.
- Sharing into Boond confirms the save with an Undo button.

## 0.9.3

- Downloads have friendly names (`boond-backup-2026-12-04.html`) and report when they
  start or fail instead of failing silently.
- Files open with the right MIME type, and documents get read permission.
- Crash reports can be symbolicated: the R8 mapping and native symbols are attached to
  every release.
- Android 12+ never carries app data between devices.
- The WebView identifies as BoondMobile, matching the app's own User-Agent.
- Removed the last Firebase push code (no notification permission, no Google traffic).

## 0.9.2

- One HTTP layer for the screens that talk to the server directly: every request now
  has a timeout, one retry, and a readable message when a proxy answers with HTML
  instead of JSON.
- Server setup asks the server for its version: an outdated server says so, and a
  wrong address is rejected instead of "connected".
- Switching servers asks for confirmation and clears the old session cookie even when
  the old server is unreachable.
- Deep links work while the app is running, and use the `boond://` scheme.
- Signing out asks the server to end the session properly.
- Removed the Pro purchase screens, in-app billing, the old AI screen and the unused
  Help/Blog/Desktop/Support screens; runtime libraries moved out of
  optionalDependencies so a partial install cannot break the app.

## 0.9.1

- Sharing a link from another app works on a cold start, and says so when no server
  is configured yet.
- Removed the Apple and Google sign-in buttons; Boond servers use email and password.
- Delete account: Settings → Account now removes the account and its data from the
  server, with password and two-factor confirmation.
- Two-factor: the recovery code gets its own screen with copy and share, the secret
  can be copied, and an authenticator can be opened directly.
- S3: "Test connection" now saves unsaved edits before testing.
- Sign-in: the keyboard moves to the password field, trailing spaces are trimmed, and
  errors appear inline instead of in a dialog.
- Security: release builds refuse plain http except on localhost and .local names,
  and the app no longer talks to Firebase at all (no notification prompt on launch).
- Removed leftover Sentry and App Center code.

## 0.8.9

- Create, edit and delete work again: the app now identifies itself to the server,
  so bookmarks, collections, backups and account changes no longer fail with
  "CSRF check failed".

## 0.8.8

- Settings: the Server row now lines up with the rest of its card.

## 0.8.7

- Fixed a startup crash triggered by malformed cookies left behind by the system
  WebView.
- Backups: tap an entry to download a copy, push it to your S3 bucket, or delete
  the remote copy.
- S3 destination: clearer validation and error messages.
- Import and account screens: reliability fixes.

## 0.8.6

- New server setup: the address is checked, failures are explained, and the URL is
  remembered for next time.
- Change the server from Settings — the app signs out of the old one, clears its
  local data and starts fresh.
- New Boond logo on the welcome screen.

## 0.8.5

- Launcher icon on a white background; the drop keeps its colours.

## 0.8.4

- Removed the "Go Pro" card — billing is disabled on self-hosted servers.

## 0.8.3

- Removed the AI (Stella) buttons from the home header, the collection header and
  the in-app browser toolbar.

## 0.8.2

- Collection icons: nine more libraries (Bootstrap, Boxicons, css.gg, Font
  Awesome, Feather, Heroicons, Ionicons, Material, Remix) alongside the existing
  font packs.
- Icon picker restyled to match the desktop app: five columns, larger icons, no
  boxes.

## 0.8.1

- Fixed collection icon search and saving against a self-hosted server.

## 0.8.0

- Backups: set a personal S3 destination (save, test, remove) and push a backup
  to it.
- Two-factor authentication: enable with a QR code, save the one-time recovery
  code, disable with a code.

## 0.7.0

- Native account settings: full name, username, email, password, avatar and email
  confirmation.
- Native backups: create, list and download.
- Native import: pick a file, parse it, and import with progress.

---

## Writing the next entry

1. Take the commits since the previous tag:
   `git log --oneline $(git describe --tags --abbrev=0 <tag>^)..<tag>`
2. Translate them into **what the user sees**, not what changed in the code.
   "Removed the AI buttons" yes, "refactored the header component" no.
3. Newest first, one line per change, no version numbers inside the text.
4. Copy the entry to `fastlane/metadata/android/en-US/changelogs/<versionCode>.txt`
   and keep it under 500 characters.
5. Avoid: "beta", internal names, upstream branding (Raindrop), or promises the
   build does not keep.
