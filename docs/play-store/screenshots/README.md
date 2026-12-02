# Screenshots

## What Google accepts

| Rule | Value |
| --- | --- |
| Count | 2–8 phone screenshots |
| Format | JPEG or 24-bit PNG (no alpha) |
| Minimum side | 320 px |
| Maximum side | 3840 px |
| Aspect ratio | 16:9 or 9:16 for the phone slot |
| File size | ≤ 8 MB each |

Modern phones capture 1080×2400 (20:9), which is **outside** the 16:9/9:16 rule.
Do not "fix" that by cropping content: send the raw capture and the kit turns it
into a 1080×1920 composition — screenshot centred on the brand background, with
the status bar kept — which is both compliant and consistent across the set.

## Capturing

Use the seeded demo account (`scripts/seed-demo-user.ps1`) on a real device or an
emulator with a **1080×1920, 1080×2400 or 1440×3120** display.

```powershell
# one-time: make sure adb sees the device
adb devices

# capture each screen while it is open
pwsh -File docs/play-store/screenshots/capture.ps1 -Name 01-collections
pwsh -File docs/play-store/screenshots/capture.ps1 -Name 02-collection-list
...
```

Raw files land in `screenshots/raw/`. Send those (or the folder) back and the kit
produces the final set in `screenshots/final/`.

## The eight slots, in listing order

| # | Screen | What should be visible |
| --- | --- | --- |
| 01 | Collections (home) | 7 collections and their counts, search icon, no empty state |
| 02 | Collection list — Design Inspiration | favicons, titles, a couple of tags |
| 03 | Grid view | covers in a grid (switch the collection view to grid first) |
| 04 | Reader | an article open from the in-app browser |
| 05 | Highlights | the Paul Graham bookmark: two highlights plus its note |
| 06 | Search | query `design`, results list |
| 07 | Icon picker | the catalogue with `book` typed in the field |
| 08 | Settings | account row, backups with the S3 destination, About |

## Presentation rules that actually matter

- **Dark or light, pick one** — mixing looks accidental. The demo data reads well
  in dark; use it unless the light theme is your brand.
- **No status-bar clutter** — enable demo mode so the clock is fixed:
  `adb shell settings put global sysui_demo_allowed 1` then
  `adb shell am broadcast -a com.android.systemui.demo -e command enter` and
  `... -e command clock -e hhmm 0900`, plus `-e command battery -e level 100 -e plugged false`.
  Exit with `-e command exit`.
- **Empty states and errors never ship.** If a screen shows a spinner, capture again.
- **No personal data** — the demo account's content is generic on purpose.
- **First screenshot sells the app**: it is the only one most users see in search
  results. Home + counts is the right choice.
