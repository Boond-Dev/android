---
name: release-notes
description: Use when cutting a Boond Android release (a vX.Y.Z tag), when the user asks for release notes or "what's new", or when Play Store copy needs updating. Derives user-facing notes from the commits in the tag, writes them to docs/play-store/listing/en-US/release-notes.md and the fastlane changelog.
---

# Boond release notes

Every tag gets a notes entry. Do this before pushing the tag, so the store copy
and the build never disagree.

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

2. **Translate to what the user sees.** One line per change, newest first, no
   version numbers inside the text. Keep: visible features, removals, behaviour
   changes, crash/bug fixes a user could have noticed. Drop: refactors, docs,
   CI, dependency bumps, "fix stuff".

   Bad: `fix bugs` / `refactor header component` / `bump gradle`
   Good: `Backups: tap an entry to download it, push it to S3 or delete the remote copy`

3. **Write it in two places**

   - `docs/play-store/listing/en-US/release-notes.md` - prepend a
     `## <version>` section under the `---` divider.
   - `fastlane/metadata/android/en-US/changelogs/<versionCode>.txt` - the same
     text, trimmed to 500 characters. The version code is the GitHub Actions
     run number from the AAB build (`code = github.run_number`), not the tag.

4. **Check the constraints**

   - Changelog file: <= 500 characters, plain text, no markdown headings.
   - No "beta", no internal names, no upstream branding (Raindrop), no promises
     the build does not keep.
   - If the release changes the listing itself (features, permissions, data
     safety), update `docs/play-store/README.md` in the same commit.

5. **Commit** with `docs(release-notes): v<version>`, then tag and push.

## Do not

- Do not copy the git log into the notes.
- Do not invent features; every line must trace to a commit in the range.
- Do not skip a version because it was "small" - Play shows the latest entry and
  an empty diff looks like an abandoned app.