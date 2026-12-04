# Play Store release kit

Everything needed to publish **Boond for Android** on Google Play, minus the
screenshots (which have to come from a device running the app).

```
docs/play-store/
├─ graphics/
│  ├─ icon-512.png                  Play listing icon (512×512, 32-bit PNG)
│  ├─ feature-graphic-1024x500.png  Feature graphic (no alpha)
│  └─ brand/                        Press / site assets
├─ listing/en-US/                   Title, descriptions, release notes, category
├─ policies/                        Privacy policy, Data safety answers, IARC prep
├─ screenshots/                     Spec, capture script, drop-in folder
├─ fastlane/                        Supply-compatible metadata scaffold
├─ checklist.md                     Console-by-console launch checklist
└─ tools/make-assets.py             Regenerates every graphic from the logo
```

## Status

| Item | State |
| --- | --- |
| 512×512 store icon | ✅ `graphics/icon-512.png` |
| 1024×500 feature graphic | ✅ `graphics/feature-graphic-1024x500.png` |
| Title / short / full description | ✅ `listing/en-US/` |
| Privacy policy | ✅ [`PRIVACY.md`](../../PRIVACY.md) (canonical, linkable from Play Console); `policies/privacy-policy.md` is the template for people hosting a server for others |
| Data safety answers | ✅ `policies/data-safety.md` |
| Content rating prep | ✅ `policies/content-rating.md` |
| Phone screenshots | ⬜ capture from a device, see `screenshots/README.md` |
| AAB | ✅ produced by `.github/workflows/release.yml` (`boond-<version>-release.aab`) |

## Regenerating the graphics

The logo is the launcher foreground, the background is white since 0.8.5, and
the brand palette is navy `#0F0F47`, drop `#3A639E`, ring `#BCDAF1`.

```powershell
python docs/play-store/tools/make-assets.py
```

Requires Pillow. Any change to `mipmap-xxxhdpi/ic_launcher_foreground.png` flows
into the icon, feature graphic and lockups on the next run.

## Listing copy

The text in `listing/en-US/` is ready to paste into Play Console, and the same
strings are in `fastlane/metadata/android/en-US/` if you prefer `fastlane supply`:

```powershell
# from a machine with the service-account JSON
fastlane supply --aab <path-to.aab> --json_key play-service-account.json `
                --package_name com.boond.app --track internal
```

Copy `docs/play-store/fastlane` to the repository root first.

## Screenshots

Google requires 2–8 phone screenshots. Capture them from the seeded demo
account (see `scripts/seed-demo-user.ps1` and the credentials in the release
thread), then drop them in `screenshots/raw/` and tell me — I crop, pad to the
required aspect ratio and (optionally) add device frames here.

Recommended set, in listing order:

1. Collections — home screen, 7 collections with counts
2. Collection list — “Design Inspiration”, favicons and titles
3. Grid view — covers in a masonry grid
4. Reader — an article with the toolbar
5. Highlights — the Paul Graham bookmark with two highlights and a note
6. Search — “design” with results
7. Icon picker — the Boond catalog with the search field filled
8. Settings — account + backups, showing the About row

## Closed testing: instructions for testers

Paste this wherever you announce the app — it is the whole onboarding:

> **Boond is on Google Play through a closed test.**
>
> 1. Join the tester group: <https://groups.google.com/g/boond-closed-testers>
>    (`boond-closed-testers@googlegroups.com`). It is open to everyone — there is
>    no approval step.
> 2. Open <https://play.google.com/apps/testing/com.boond.app> and tap **Become a
>    tester**. The Play listing stays hidden, and the Play button does nothing,
>    until you do this.
> 3. Install Boond from the Play Store listing, or from the link shown after you
>    become a tester.
>
> **Demo account** — server `https://api.200144.xyz`, username `demo`, password
> `demodemo`. Public sandbox, may be reset without notice.
>
> Play can take a few minutes to notice a new group membership. Staying in the
> group keeps the app updated automatically.

Track URLs are stable, so this text does not change between releases. The same
steps are in the repository [README](../../README.md#install-from-google-play).
## Demo account hygiene

The public demo account (`demo` / `demodemo` on `api.200144.xyz`) is writable by
anyone who reads the README. Reset its password and re-run
`scripts/seed-demo-user.ps1` on a schedule (monthly is enough), and keep nothing
private in it.

## Notes

- Package name is `com.boond.app`; switching it after the first upload is not
  possible.
- Every release is signed by the workflow; keep `ANDROID_KEYSTORE_*` secrets and
  Play App Signing aligned (upload key vs signing key).
- The client is open source; the listing links to
  <https://github.com/Boond-Dev/android> and <https://github.com/Boond-Dev/boond>.
