# Category and tags

## Console values

| Field | Value |
| --- | --- |
| App name | `Boond: Bookmarks` |
| Category | **Productivity** (alternative: Tools) |
| Tags | `bookmarks`, `self-hosted`, `read later`, `link manager` |
| Contact email | the address on the Play Console account |
| Website | `https://github.com/Boond-Dev/boond` |
| Privacy policy | must be a public URL (see `policies/privacy-policy.md`) |

Productivity is the better fit: the app is a personal information manager, and
Tools puts it next to utilities where nobody browses for bookmark managers.

## Why not "Personalisation" / "News & Magazines"

Google's reviewer looks at what the app *is*, not what it links to. Bookmark
management is Productivity; the reader view is a feature, not the product.

## Localisation

The client ships 20+ languages, but the store listing only needs English to
publish. If you add locales later, put them in
`fastlane/metadata/android/<locale>/` and keep the English screenshots — Play
accepts per-locale screenshots, and mismatched languages look worse than one
consistent set.

## What not to claim

- Do not advertise "read it later" as an offline feature: the reader needs the
  article to load.
- Do not call it free of charge for the *service*: the app is free, but only
  works with a server the user runs or pays for.
- Avoid the word "Raindrop" anywhere in the listing; the client is a Boond
  build, and brand confusion is a review risk.
