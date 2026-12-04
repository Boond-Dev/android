---
name: release-notes
description: Use when cutting a Boond Android release (a vX.Y.Z tag), when the user asks for release notes, "what's new" or to fix the notes on an existing GitHub release, or when Play Store copy needs updating. Derives user-facing notes from the commits in the tag and publishes them to the GitHub Release, then to the Play listing.
---

# Boond release notes

Every tag has a **GitHub Release** whose body is what people read on the releases
page, in Obtainium and in the update dialog. It must describe what changed, not
just link a compare diff. Do this before (or immediately after) pushing the tag.

## Procedure

1. **Collect the change set**

   ```powershell
   $tag = 'v0.8.9'                        # the tag being cut
   $prev = git describe --tags --abbrev=0 "$tag^"
   git log --oneline "$prev..$tag"
   git diff --stat "$prev..$tag"
   ```

   Read the diffs for anything not obvious from the subject line. Files under
   `overrides/` and their working-tree twins are the same change; count it once.

2. **Translate to what the user sees.** One line per change, no version numbers
   inside the text. Keep: visible features, removals, behaviour changes, crash
   and bug fixes a user could have noticed. Drop: refactors, docs, CI,
   dependency bumps, and messages like `fix bugs`, `fix settings ui`, `fixes` -
   read the diff and say what actually changed.

   Bad: `fix bugs` / `refactor header component` / `bump gradle`
   Good: `Backups: tap an entry to download it, push it to S3 or delete the remote copy`

3. **Publish to the GitHub Release** (primary output)

   There is no `gh` on this machine; use the REST API with the credential Git
   already has:

   ```powershell
   $pw = ((("protocol=https`nhost=github.com`n`n" | git credential fill) 2>$null) |
       Select-String '^password=') -replace '^password=',''
   $h = @{ Authorization = "Bearer $pw"; 'User-Agent' = 'boond-agent'
           Accept = 'application/vnd.github+json' }

   # find the release id for the tag, then patch its body
   $rel = (Invoke-RestMethod "https://api.github.com/repos/Boond-Dev/android/releases?per_page=30" -Headers $h) |
       Where-Object tag_name -eq $tag
   $body = $notes + "`n`n**Full Changelog**: https://github.com/Boond-Dev/android/compare/$prev...$tag"
   Invoke-RestMethod -Method PATCH `
       -Uri "https://api.github.com/repos/Boond-Dev/android/releases/$($rel.id)" `
       -Headers $h -ContentType 'application/json' `
       -Body (@{ body = $body; name = "Boond Android $tag" } | ConvertTo-Json) | Out-Null
   ```

   Keep the `**Full Changelog**` line at the bottom - it is the one thing the
   auto-generated body got right. For the first release, link
   `https://github.com/Boond-Dev/android/commits/<tag>` instead of a compare.

   The workflow creates the release automatically on the tag push, as a pre-release
   by default (test builds should not become "latest"); pass `prerelease=false` on a
   manual dispatch when you mean to promote one. A tag push followed by this patch is
   the normal order. If the release does not exist yet,
   wait for the workflow or create it with `POST /releases` (`tag_name`, `name`,
   `body`).

4. **Mirror to the Play listing** (secondary)

   - Prepend a `## <version>` section to
     `docs/play-store/listing/en-US/release-notes.md`.
   - Copy the same text, trimmed to 500 characters, into
     `docs/play-store/fastlane/metadata/android/en-US/changelogs/<versionCode>.txt`. The version
     code is the GitHub Actions run number from the AAB build
     (`code = github.run_number`), not the tag.

5. **Check the constraints**

   - Play changelog: <= 500 characters, plain text, no markdown headings.
   - No "beta", no internal names, no upstream branding (Raindrop), no promises
     the build does not keep.
   - If the release changes the listing itself (features, permissions, data
     safety), update `docs/play-store/README.md` in the same commit.

6. **Commit** with `docs(release-notes): v<version>`, then tag and push - or, when
   fixing notes after the fact, just commit the repo copy and mention the
   published URL in the reply.

## Fixing notes that are already published

Re-run steps 1-3 for the tag and PATCH the existing release. Confirm by fetching
the release back and printing the body; never report success from the PATCH
response alone.

## Do not

- Do not copy the git log into the notes.
- Do not invent features; every line must trace to a commit in the range.
- Do not leave a release with only the auto-generated compare link.
- Do not skip a version because it was "small" - the newest release is what
  everyone sees, and an empty body looks abandoned.
