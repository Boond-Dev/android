# Agent workflow

How agents take on work in this repo. Every task runs the same six-phase loop —
**recon → plan → change → verify → review → report** — and every phase ends on a
**gate**: a statement that is true or false, so "done" is observable. The usual
causes of re-done work here are a skipped recon, a skipped overlay twin, and a
verification that was claimed instead of run.

## Operating principles

- **The overlay is the deliverable.** This repo is a patch layer over
  `raindropio/android`. A change lands in the working tree *and* in its `overrides/`
  twin, byte-identical and at the same relative path; a deletion lands in
  `overrides/DELETE.txt`. A change that exists only in the working tree is erased by
  the next upstream refresh.
- **Adopt, don't just edit.** Any upstream-owned file you touch is adopted into
  `overrides/` as part of the change. `overrides/` holds every Boond-modified file,
  including config (`package.json`, `eslint.config.js`, workflows, `android/`), not
  only `src/`.
- **Smallest diff that satisfies the task.** Formatting, renames and unrelated
  cleanups stay out; they make review and upstream merges harder.
- **Behaviour is a contract.** Audit, refactor and optimisation tasks preserve
  behaviour exactly. A behaviour change is a separate, explicitly requested task.
- **Evidence over confidence.** Each claim in the report is backed by a command and
  its output, or by `file:line`.
- **One writer per file.** Parallel agents get disjoint scopes; the lead integrates.

## Shaping the workforce

| Task shape | Team | Rules |
| --- | --- | --- |
| one file, one concern | 1 agent | work inline, verify, report |
| multi-file, one subsystem | 1 implementer + 1 reviewer | reviewer read-only; findings resolved before commit |
| audit, migration, cross-cutting | lead + up to 8 subagents | disjoint write scopes, shared task board, dependencies for ordered work |

- The lead decomposes, assigns write scopes, integrates and owns the final report.
  Write scopes are advisory, so schedule disjoint files rather than relying on locks.
- Reviewers are read-only and told to find defects, not to agree. Verifiers run the
  commands themselves rather than trusting a summary.
- Scale down as readily as up: one or two delegations use a plain subagent; a
  scripted workflow only for wide fan-out.
- A teammate's result is collected before the final answer. Unfinished or unverified
  work is never reported as done.

## The loop

### 1. Recon

Read the pointers before touching code: `README.md`, `START_HERE.md`,
`docs/upstream-maintenance.md`, plus the matching skill if the task names one.

Map the change: `git status`, `git log --oneline -5`, then `git grep -n` for the
symbol or string. For each file you intend to touch, check for an overlay twin
(`overrides/<path>`). Record the baseline: lint, tests and overlay parity.

**Gate:** you can name every file you will touch, say whether each is overlay-owned,
and the baseline is green (or its redness is the first reported item).

### 2. Plan

State the intended behaviour and how you will prove it unchanged. Choose the
verification set, the team shape, and (if parallel) the write scopes and
dependencies. Reserve expensive steps — Gradle builds, device testing — for where
they actually pay.

**Gate:** the plan names files, order, verification commands and the behaviour claim;
no product decision is left open.

### 3. Change

Edit the working tree and the `overrides/` twin in the same step. A new file is
created in both places; a deleted file is removed *and* listed in
`overrides/DELETE.txt`. Touch only the files the plan names, and keep the repo's
cross-file invariants in step: the `NetworkGuard.kt` user agent with the WebView
`applicationNameForUserAgent`, every endpoint through `configureServer`, and visible
strings Boond-branded.

**Gate:** `git status` matches the plan, and every changed tree file has an updated
or newly adopted overlay twin.

> Parity check catches a *stale* twin, not a *missing* one. The gate that catches a
> missing adoption is `git diff --name-only` read against the `overrides/` listing.

### 4. Verify

Cheap to expensive; stop at the first red.

| Gate | Command | Pass condition |
| --- | --- | --- |
| Lint | `npm run lint` | exit 0; no new warnings (a warning baseline already exists) |
| Unit tests | `npm test` | `0 failed` |
| Overlay parity | `bash scripts/check-overrides.sh`, on Windows `pwsh -NoProfile -File scripts/check-overrides.ps1` | `overrides/ matches the working tree` |
| Branding | `git grep -in raindrop` | every hit is an internal key, not user-visible |
| Smoke | manual, on the touched screens | list below walked |
| Native build | only when the change needs it | build succeeds |

Smoke list (from the repo's working agreements): first-launch server setup,
Settings → Server, sign-in, bookmark listing, upload — plus whichever screen the task
touched. Extend `tests/run.mjs` when you add or change a pure helper in
`src/data/modules/`: it copies those modules to `.mjs` and exercises them without a
bundler.

**Gate:** lint and tests green, overlay parity confirmed, smoke walked or explicitly
deferred with the reason stated.

### 5. Review

Read the diff as a reviewer before committing, hunting the failure classes this code
has already hit: silent failures (dropped callback, unhandled promise), listeners and
timers without cleanup, state mutated outside a reducer, work moved onto the JS thread
per event, and duplication of an existing helper. Risky areas get a second pair of
eyes: the data layer (sagas/reducers), auth and session, server switching,
persistence, native modules, and build/release config. Check the behaviour claim
against the diff, not against the intent.

**Gate:** no unresolved high-severity finding; each finding is fixed or recorded as a
follow-up.

### 6. Report

Commit with a Conventional Commits message (`feat`, `fix`, `chore`, `docs`, `ci`,
`test`, optional scope), one theme per commit, subject describing behaviour rather
than files. Then report:

- **Outcome** — one line.
- **Changed** — grouped by theme, with file paths.
- **Evidence** — the commands run and their actual results.
- **Overlay** — updated, adopted, or deletions listed.
- **Risks and follow-ups.**
- **Not done** — and why.

**Gate:** the commit exists under the theme, and the report quotes verbatim
verification output.

## Guardrails

- Secrets stay out of git: `.env`, keystores, `google-services.json` and signing
  passwords. Commit `.env.example`, and keep the values in CI secrets. A working
  `.env` is required before `npm ci`, because `postinstall` runs `sync-dotenv`.
- History and remote are the human's call: commit locally; push, rewrite history,
  `reset --hard`, `clean` and branch deletion happen only on an explicit request.
- The app version equals the release tag, and `versionCode` derives from it (base
  `8700000`, never lowered). Version bumps belong to a release, not to a fix.
- Release builds and signing are verified by CI or the human. An agent asks before
  running a release build.
- Dependencies are added only when the task needs them, in the repo's pinned style.
- Scope honesty: an audit reports what it verified; anything unverified is labelled.

## Stop and ask

- The task would change user-visible behaviour and nobody asked for that.
- A product or UX decision is genuinely open.
- Secrets, credentials, signing or a store submission are involved.
- Git history or the remote has to change.
- An upstream file needs a change that would fight the next overlay refresh.
- Two instructions conflict.

## Definition of done

- Overlay parity green; every adopted file present; deletions listed.
- `npm run lint` and `npm test` green, or their pre-existing redness reported.
- Behaviour claim holds against the diff; tests extended for new pure logic.
- Smoke list walked for touched screens, or the deferral stated.
- No secret, no version bump, no unrelated edit in the diff.
- Themed commit made; report includes evidence and follow-ups.

## Pointers

| Document | Reach for it when |
| --- | --- |
| `README.md` | building, installing, signing, releasing |
| `START_HERE.md` | repo layout, working agreements, first steps |
| `docs/upstream-maintenance.md` | applying or refreshing the overlay, adopting files, branding checklist |
| `docs/play-store/` | store listing, data safety, screenshots |
| `skills/release-notes/SKILL.md` | cutting a tag or writing release notes |

## Agent skills

### Issue tracker

Issues live in GitHub Issues on `Boond-Dev/android`; use the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical roles map 1:1 to `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` at the repo root plus ADRs under `docs/adr/`. See `docs/agents/domain.md`.
