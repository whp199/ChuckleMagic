# Building and releasing ChuckleMagic

Development and desktop updates use [GitHub](https://github.com/whp199/ChuckleMagic).
The public repository must serve releases anonymously. Never put a token in the app.

## Local checks

Use Node.js 24 and a clean checkout. Run each command to completion.

```sh
npm ci
npm run lint
npm test
npm run build
```

`npm test` lets most test files share one loaded rules engine per worker, which
keeps it light on a desktop. GitHub runs `npm test -- --isolate`, where every
file starts fresh. That is slower and stricter, and its result is the one that
counts: sharing can hide a fault in the order modules load. Wait for GitHub's
result before tagging, or run `npm test -- --isolate` yourself.

The tests use checked-in fixtures. Keep private decks, debug captures and local
caches out of the repository. The optional Scryfall comparison runs separately
each week. Run it manually with `npm run verify-oracle`.

For a desktop build, run the commands for your platform.

| Platform | Build | Check packaged updater and installer hashes |
| --- | --- | --- |
| Linux x64 | `npm run dist:linux` | `node scripts/verify-release.mjs linux` |
| Windows x64 | `npm run dist:win` | `node scripts/verify-release.mjs win` |

The output goes into `release/`. Local builds never publish. For a Linux
cross-build with Wine, run `npm run build` and then
`npx electron-builder --linux AppImage deb --win nsis --publish never`.
Run both package checks afterward.

The AppImage is packed with gzip on purpose. The `maximum` setting would pack it
with xz, which is about 27 MB smaller but took 46 seconds to open instead of 2.
Time a normal start of the packaged AppImage before a release. Starting it with
`APPIMAGE_EXTRACT_AND_RUN=1` hides this kind of delay.

## GitHub Actions

[CI and desktop builds](../.github/workflows/ci.yml) runs lint, the web build,
and four test shards on pushes and pull requests. Pushes to main, version tags,
and manual runs also build native Windows and Linux installers. Manual runs
only produce workflow artifacts, even when run on a tag.

1. Update the version in `package.json` and `package-lock.json`. Record player
   changes in `docs/releases/vX.Y.Z.md` or let GitHub generate release notes.
   Refresh the support index when changing the engine. Check the working tree,
   run the local checks, and smoke-test the packaged app.
2. Push only the reviewed branch to `origin`. Check CI and inspect both builds.
   Keep local branches, old tags, and private diagnostics out of the push.
3. Tag the verified commit with its stable version, for example
   `TZ=UTC git tag -a vX.Y.Z -m "X.Y.Z"`. Push just that tag with
   `git push origin refs/tags/vX.Y.Z`. This publishes a release once all jobs pass.
4. Open the release signed out. Check the AppImage, Debian package, Windows
   installer, its blockmap, `latest-linux.yml`, and `latest.yml`. Confirm the
   home-screen version button finds the published version.

Only the publish job gets write access. It uses GitHub’s short-lived workflow
token. The installed app reads the GitHub provider from `app-update.yml`,
generated from `build.publish`. Keep the tag, package version, installer names
and manifest entries in sync. Change the repository metadata and publish
settings together if moving the project.

Version 0.100.2 is the one-time GitGud mirror for installations that still
check the old feed. All subsequent releases use GitHub only.
