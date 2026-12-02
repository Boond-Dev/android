# Data safety answers

Play Console → App content → Data safety. Answer for the shipped configuration
(no analytics, no ads, one user-chosen server).

## Section 1 — Data collection and security

| Question | Answer |
| --- | --- |
| Does your app collect or share any of the required user data types? | **Yes** |
| Is all of the user data collected by your app encrypted in transit? | **Yes** (users are asked for an `https://` server URL; the app also allows `http://` for LAN installs — if you want a clean answer, drop `http` support or note it) |
| Do you provide a way for users to request that their data is deleted? | **Yes** — deleting the account on the server, or the server operator deleting it |

## Section 2 — Data types

| Category | Type | Collected | Shared | Purpose | Optional? |
| --- | --- | --- | --- | --- | --- |
| Personal info | Email address | Yes | No | Account management, app functionality | No |
| Personal info | Name | Yes | No | Account management | Yes (username is required, display name is optional) |
| Photos and videos | Photos | Yes | No | App functionality (avatars, covers, attachments) | Yes |
| Files and docs | Files and docs | Yes | No | App functionality (uploads, imports) | Yes |
| App activity | Other user-generated content | Yes | No | App functionality (bookmarks, notes, highlights) | No |

Notes for the reviewer, if the form asks for one:

> The app is a client for a server the user operates. Data is transmitted only to
> the server address the user configures; the developer does not receive it. No
> analytics, advertising or attribution SDKs are included.

## Section 3 — What the app does *not* do

- No advertising or ad identifiers.
- No analytics or crash reporting SDKs.
- No location, contacts, calendar, SMS or call-log access.
- No data sold or shared with third parties.

## If you ship with Firebase Cloud Messaging

The upstream project has optional FCM push. If your build includes a real
`google-services.json`, add:

| Category | Type | Collected | Shared | Purpose |
| --- | --- | --- | --- | --- |
| Device or other IDs | Device or other IDs | Yes | Yes (Google) | App functionality (push delivery) |

If you do not need push, the cleaner option is to ship without Firebase: remove
`FCM.init` from `MainActivity` and the placeholder `google-services.json` step in
the workflow. That keeps the whole form to "no data shared".

## Reviewer's quick check

Uploading a build with no Google services JSON still works: the workflow writes a
placeholder file so Gradle is happy, and no messages are ever delivered.
