# Content rating (IARC questionnaire) prep

Play Console → App content → Content rating → questionnaire. Answers for the
current app; the questionnaire branches, so this is the map, not the literal
wording.

## Category

**Utility, Productivity, Communication or Other** → *Utility / Productivity*.

## Violence, sex, language, controlled substances

All **No** — the app has no game content, no media feed and no third-party
content of its own.

## User-generated content and interaction

| Question | Answer | Why |
| --- | --- | --- |
| Can users interact or communicate with each other? | **No** | No messaging, comments or profiles of other users |
| Can users share user-generated content publicly? | **Yes** | Collections can be made public and shared as a link |
| Is the shared content moderated? | **Yes** (owner-controlled) | The owner decides what is public; the app has no global feed |

If the reviewer asks for detail: public sharing is opt-in per collection, off by
default, and the link is unlisted — there is no discovery surface inside the app.

## Other questions

| Question | Answer |
| --- | --- |
| Does the app allow purchases? | **No** — billing is disabled server-side |
| Does it contain ads? | **No** |
| Does it collect or share location? | **No** |
| Does it allow users to share personal information? | Only with their own server |
| Is it a web browser? | No — it embeds a reader and can open pages, but it is not a general browser |

## Expected outcome

**Everyone / PEGI 3**, with the IARC "users can interact online" disclosure if the
public-collection answer triggers it. That is fine for a productivity app; the
disclosure is informational, not a rejection.

## If the form asks about gambling, crypto or financial features

None. The "Go Pro" card was removed in 0.8.4 and billing is disabled on the
server, so there is no purchase flow to declare.
