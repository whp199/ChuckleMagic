# 0.7.18 — "What It Covers"

**Tagged 2026-08-31.** No engine changes. This release is about the things a
project needs before other people can have it: a licence that says what it
grants, a bug report that arrives with evidence, and a leak that had been in
every installer ever built.

---

## ZS — a licence, scoped to the code and not to the cards

The project had **no licence at all**: no LICENSE file in any commit of its
history, no `license` field, `"private": true`. That is not a neutral state once
binaries exist. A recipient of an unlicensed AppImage receives no right to use
or redistribute it, so the releases page was offering something it could not
give.

Now **AGPL-3.0-or-later**.

**Why AGPL rather than GPL.** For the AppImage the two are identical — nobody
interacts with a desktop binary over a network, and §13 is dormant. The
difference is that this is a web app wearing an Electron shell. `vite.config.js`
sets `base: './'` and every native call is optional-chained (`debugLog.js:150`,
`deckLibrary.js:21`, `matchPersistence.js:28`), so `npm run build && serve dist`
is a working public instance today. The fork worth thinking about is "play
against our LLM, we hold the key": the engine moves server-side, no binary is
ever conveyed, and GPLv3 never triggers. §13 is the only clause that reaches it.
That is a narrow case, but it is the *only* case, so GPLv3 would have cost
almost the same and bought strictly less.

**The scope clause is load-bearing, not boilerplate.** An unscoped grant would
purport to license Wizards of the Coast's text on the same page where the README
concedes it is theirs — a licence that contradicts its own project is worse than
none. `NOTICE` names the material file by file:

| Material | Where | Ships in the binary? |
|---|---|---|
| Oracle text, 56 cards | `src/services/cardDatabase.js` | **yes** — `lathril` appears twice in the bundle |
| Oracle text, fixtures | `src/engine/__tests__/real-cards.js` etc. | no — `build.files` is `dist/**`, `electron/**` |
| Official precon decklists | `src/services/presetDecks.js` (those with a `set`) | yes |
| Planeswalker names and personas | `src/services/opponents.js` | yes |

Card art is never redistributed — fetched from Scryfall at runtime, cached on
the user's own machine, no image committed or packed.

**Deliberately not invoked: the Fan Content Policy.** It is non-commercial and
revocable; the AGPL forbids a non-commercial field-of-use restriction; citing it
would purport to pass through a permission the author does not hold. `NOTICE`
says the assessment is the forker's to make, which is the posture Forge, XMage
and Cockatrice all take. Recorded as PROJECT_STATE §4 rule 13 so it is not
"helpfully" added later.

The AGPL body in `LICENSE` is byte-identical to gnu.org's copy (`cmp`); the
scope note sits above it and never inside it. GitLab detects the repo as
`agpl-3.0`, so the preamble did not break licence detection.

### The decklists went with it

`docs/precon-candidates/` held ten official precons transcribed from MTGJSON —
15,871 bytes of third-party content nothing in the app read. Deleted. Its README
was **not** that: 4,812 bytes of this project's own analysis, which moved into
`PROJECT_STATE.md`. The finding worth keeping is that the three *highest*-coverage
decks in the field were all rejected for a silent commander — the result, not an
oversight.

`NOTICE` names only what remains. Middle-earth Enterprises and Bethesda came out
with the decks that implicated them; **Games Workshop stays**, because Forces of
the Imperium is a Warhammer 40,000 deck and it ships.

---

## ZT — the anonymity audit reads the tree, and the leak was in the build

**Every `.deb` this project ever produced, 0.1.0 through the v0.7.17 tag, carried
`Homepage: https://github.com/<oldaccount>/ChuckleMagic`.** The 0.1.0 and 0.2.0
builds also carried the old email as Maintainer and Vendor. Nothing had been
published from the new host, so none of it reached anyone — the trap was armed,
not sprung.

**§0a could never have caught it.** That audit runs `git archive HEAD` over
tracked bytes and this string is in none of them: `package.json` had no
`homepage`, so electron-builder fell back to `[remote "origin"]` in
`.git/config` — untracked, and still pointing at the old host.

The same missing field is why CI would have failed even with a runner and a
token. `hosted-git-info` does not recognise `gitgud.io` (`fromUrl()` returns
undefined, measured), so `computePackageUrl` returns null and fpm aborts with
"Please specify project homepage". **The local build only ever worked by reading
the stale remote.** A clean checkout has no such remote, so `package:linux`
would have died inside fpm — a failure that reads as a packaging bug rather than
a missing field.

Fixed by setting `homepage`, `repository` and `bugs`. §0a now says to audit the
**artifact**, not only the tree, with the command.

---

## ZU — the bug report arrives with the log, or it does not arrive

Most rules bugs here are decided by something with no visual trace: a trigger
never put on the stack, a priority window that opened and closed, the JSON the
model actually returned. A screenshot cannot show any of it.

So the debug log is the **first** section of `.gitlab/issue_templates/Bug.md` —
which GitLab offers in the issue form itself — and of a new README section. Both
name the affordances as they are actually labelled (**Judge & Rules Office** →
**Debug capture** → **Save Debug Log**) rather than describing them.

**The paths are lowercase `chucklemagic`.** `build.productName` is
"ChuckleMagic", but Electron's `getName()` returns package.json `name`, and both
the packaged 0.7.14 user-agent and the only directory that exists on a real
install agree.

**One thing in the reporter's favour, found by reading the code.**
`capturedLogLenRef` (`Tabletop.jsx:231`) is never reset and only advances inside
`if (isDebugCapture())`, so it is still `0` on the first state tick after capture
is switched on — and the entire game log backfills from turn one. Structured
detail starts at the toggle; the human-readable log does not. That turns "you
needed capture on before it happened" into "turn it on now and still send
something useful".

**The privacy note is measured, not assumed.** Against a real 1.7 MB capture: no
API key, no `sk-`/Bearer/`api_key`, no filesystem path, and no username — the
117 apparent hits for one were every occurrence of two ordinary words in card
text, checked with a word-boundary match that returned zero. No localhost or
port either. What *is* in there and flagged before a stranger posts one publicly: both
decklists by card name, and the full text of every prompt and response exchanged
with the model. Logs run 1–4 MB and gzip by 89%, so the template says to
compress.

---

## Third-party notices

MIT and ISC both require their notice to travel with every copy, and
minification strips them: the 932 KB bundle contains zero `@license` and zero
`Copyright (c)`. The raw `node_modules` LICENSE files were in fact already inside
`app.asar` — electron-builder packs production dependencies — so this was a
**discoverability gap rather than a bare breach**, but "buried under
node_modules in an archive" is not the notice those licences ask for.

A vite plugin now emits `dist/THIRD-PARTY-NOTICES.txt` from the **lockfile**, so
a new runtime dependency is covered without anyone remembering to come back to
it. Deduplicated: two blocks, four packages — react, react-dom and scheduler
share one byte-identical Meta notice, lucide-react has its own ISC.

`LICENSE` and `NOTICE` also ship in the binary via `extraResources`, beside
`LICENSE.electron.txt` and `LICENSES.chromium.html`.

The home screen's disclaimer strip now carries a **source link**. That is §13's
requirement, not decoration — anyone running a modified version as a service
must prominently offer Corresponding Source, and that strip is the surface every
user already sees. The URL is single-sourced from `package.json` through a vite
define so it cannot drift from the one electron-builder ships. Scryfall got a
credit line there too, which was overdue and unrelated.

---

## CI, honestly

`.gitlab-ci.yml` has a `package:linux` job on `v*` tags, and it has never run.
**gitgud.io provides no working shared runners**: its sole instance runner is
`id=1`, status `stale`, last contacted **2016-05-11**. Every working pipeline on
that host is served by a project- or group-registered runner. Queued jobs expire
with `failure_reason: stuck_pending_no_matching_runners`, which is what the
v0.7.17 tag pipeline did — three check jobs failed that way and `package:linux`
was skipped. No build ever ran.

Releases are therefore **built locally and uploaded**, which is what this one is.
The pipeline config is left in place: it is correct, and it will work the day a
runner is registered.

---

## Measurements

| | |
|---|---|
| Suite | 2752 passed + 1 expected fail, 196 files |
| Lint | 0 errors, 2 standing warnings |
| Coverage | **unchanged** — the only non-doc source touched outside the build config is `appInfo.js`, a build-metadata constant. No rules code changed, so coverage cannot have moved. |
| Windows builds | possible again on this machine: wine 11.0, Gentoo `wine-vanilla` with `wow64` and `ABI_X86="64 -32"` — no 32-bit multilib needed. electron-builder needs wine only for `signtool.exe`; NSIS ships a native Linux `makensis`. |
