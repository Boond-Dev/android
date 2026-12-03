# Launch checklist

Work top to bottom; each line is a thing that blocks the next one if skipped.

## 0. Before the Console

- [ ] Play Console account exists, $25 paid, identity verified (takes 1–3 days)
- [ ] Package name is final: `com.boond.app` (cannot change after first upload)
- [ ] Release keystore backed up somewhere other than the GitHub secret
      (`ANDROID_KEYSTORE_BASE64`) — losing it means losing update ability unless
      Play App Signing is enabled and the upload key is rotated
- [ ] `targetSdkVersion` is 36 — Google requires a recent API level for new apps
      and updates; revisit yearly
- [ ] Version code is monotonic: the workflow derives it from the tag
      (`v0.8.5` → app version, code = `v0.8.5` number + offset), so never re-tag
- [ ] Build the release AAB: push a `v*` tag and download
      `boond-<version>-release.aab` from the workflow run
- [ ] Optional smoke test: install the APK from the same run on a device and sign
      in against the production server

## 1. App content (Console left menu)

- [ ] **Privacy policy** — `PRIVACY.md` at the repo root; use `https://github.com/Boond-Dev/android/blob/main/PRIVACY.md` or host it on your own domain
- [ ] **App access** — "All functionality is available without special access"?
      No: the app needs an account on the user's own server. Choose
      *All or some functionality is restricted* and give test credentials
      (the demo account) in the instructions field
- [ ] **Ads** — No
- [ ] **Content rating** — questionnaire, see `policies/content-rating.md`
- [ ] **Target audience** — 18+ or 13+; the app is a utility, not for children
- [ ] **News app** — No
- [ ] **Data safety** — see `policies/data-safety.md`
- [ ] **Government app** — No
- [ ] **Financial features** — None
- [ ] **Health** — None

## 2. Store listing

- [ ] App name: `Boond: Bookmarks` (`listing/en-US/title.txt`)
- [ ] Short description: `listing/en-US/short-description.txt`
- [ ] Full description: `listing/en-US/full-description.txt`
- [ ] App icon: `graphics/icon-512.png`
- [ ] Feature graphic: `graphics/feature-graphic-1024x500.png`
- [ ] Phone screenshots: 2–8, from `screenshots/` (see its README)
- [ ] Category: Productivity; tags set
- [ ] Contact details: email + website (GitHub)
- [ ] (Optional) tablet screenshots — only if you want tablet featuring; the app
      runs on tablets but the phone set is enough to ship

## 3. Testing tracks

- [ ] **Internal testing** — upload the AAB, add yourself, install from the opt-in
      link, sign in against the production server, add a bookmark, take a
      screenshot of the release screen ("you're on the internal track")
- [ ] **Closed testing** — required before production for accounts created after
      Nov 2023: **12 testers, opted in for 14 continuous days**. Plan for it; it
      is the single biggest schedule surprise
- [ ] Tester group live and open: <https://groups.google.com/g/boond-closed-testers>
      (`boond-closed-testers@googlegroups.com`), track URL
      <https://play.google.com/apps/testing/com.boond.app>. Testers join the group,
      tap *Become a tester*, then install; keep both links in the README
- [ ] Pre-launch report: fix any crash or accessibility warning it surfaces

## 4. Production

- [ ] Countries: all, or restrict to where you can support users
- [ ] Staged rollout: 10% → 50% → 100%, watching the pre-launch report and vitals
- [ ] Release notes: `listing/en-US/release-notes.md`
- [ ] Confirm the listing preview looks right on a phone **and** in the search
      results card (icon + first screenshot + short description)

## 5. After launch

- [ ] Watch Android vitals (ANR rate, crash rate) for the first 48 h
- [ ] Watch reviews; reply to the ones that are bug reports
- [ ] Tag the next release only after the previous one is at 100%
- [ ] Keep the store listing text in this folder in sync — it is the only copy
      that is version-controlled

## Things that get apps rejected, ranked by likelihood

1. **App access** section left as "unrestricted" while the app requires a server
   account — reviewers cannot get past the server screen.
2. Privacy policy URL 404s or is a GitHub README (Play wants a page).
3. Data safety says "no data collected" while the app asks for an email.
4. Screenshots containing another app's branding or a screenshot of a screenshot.
5. Using "Raindrop" in the listing (trademark).
