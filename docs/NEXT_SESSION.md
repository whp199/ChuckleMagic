# Next session — start here

**Written 2026-08-31 at v0.7.18 "What It Covers".**

This is a handoff, not a roadmap. `docs/PROJECT_STATE.md` is the standing
snapshot and §5 the roadmap. Delete or rewrite this at the next release.

---

## 0. Before anything else

```bash
# deck-playtest.txt is gitignored and MISSING on a clean checkout. Recreate it
# as four decklist text exports separated by blank lines, commander first.
npm run coverage-report -- deck-playtest.txt --merge
npm test && npm run lint && npm run build
```

**Baseline to beat:** merged **253**/310 cards (81.6%) · **440**/580 abilities
(75.9%). Suite: **2752 + 1 expected fail, 196 files** (2737 + 15 skipped
without `.scryfall-cache`, which is what CI runs). Lint: 0 errors, 2
standing warnings. Measured after ZR, not recalled.

---

## 0a. THIS PROJECT IS DEVELOPED ANONYMOUSLY. READ THIS BEFORE COMMITTING.

Development moved to `gitgud.io/PunishedChuckle/ChuckleMagic` on 2026-08-31 and
the history was flattened to one commit to shed the old authorship. **The
following must never appear in any tracked file, commit message, or commit
identity:**

- the owner's real name, their email address, or their old GitHub account name
- absolute paths under a home directory (`/home/<user>/…`, `~/bin/…`)
- anything tying the corpus decks to a real person: the commanders they play,
  a Moxfield/Archidekt profile, a playgroup, "the user's own deck". The four
  playtest decks are **decks A–D** and nothing else. `deck A` is the 87/88-card
  attach list, `B` the 100-card graveyard list, `C` the 90-card artifact list,
  `D` the 74-card token-copy list — a convention `docs/DECK_REPORT.md` set in
  0.3.2, so do not re-letter them.
- hardware or local-tooling fingerprints (image-generation rigs, model names,
  seeds, GPU, distro)
- links back to the old repository: commit SHAs from before the flatten, its
  release/tag inventory, agent branch names, GitHub Actions references

A card NAME is not a fingerprint — these are real Magic cards and they appear
in `cardDatabase.js` and the fixtures regardless. "Kroxa and Kunoros enters or
attacks" is a rules fact and stays. "the Kroxa deck" was provenance and went.
The line is: does the sentence say the card is in **someone's** deck?

**Commit identity.** The repository is configured with a local `user.name` /
`user.email` — check `git config --local -l` before your first commit and do
not override it.

**Commit TIMEZONE leaks too, and git has no setting for it.** A local-time
offset on every commit reveals a region, and the hour-of-day distribution over
many commits reveals a working rhythm — the pre-flatten history was 417 commits
of `-0500`. Both commits here are `+0000` and the next one should be:

```bash
TZ=UTC git commit --date="$(date -u +%Y-%m-%dT%H:%M:%S%z)" -m "…"
```

Or fix a stray one before pushing:
`GIT_COMMITTER_DATE=… TZ=UTC git commit --amend --no-edit --date=…`.
Check with `git log --format=%ci | awk '{print $3}' | sort -u` — it should
print `+0000` and nothing else. I got this wrong on my first commit here and
the pre-push audit caught it, which is the argument for running that audit.

**Verify before pushing**, over text and raw bytes, not just tracked text:

```bash
git archive HEAD | strings -n 3 | grep -icE '<name>|<email>|<oldaccount>|/home/[a-z]'
```

Two non-obvious carriers found the last time this was audited: **C2PA
provenance** inside generated JPEGs (stripped with `jpegtran -copy none`), and
**scratch scripts** committed past a `.gitignore` rule that was added after
they were already tracked.

**That command cannot see the thing that leaked longest.** It reads tracked
files; it does not read what the BUILD writes. Every `.deb` from 0.1.0 to
0.7.17 carried `Homepage: https://github.com/<oldaccount>/ChuckleMagic`, and
the earliest ones carried `<email>` as Maintainer and Vendor. None of that
appears in any tracked file. electron-builder has no `homepage`, so it falls
back to reading `[remote "origin"]` out of `.git/config` — which still points
at the old host, and is untracked, so no audit over the repo could ever have
found it. Fixed by setting `homepage`/`repository`/`bugs` in `package.json`,
which overrides the fallback. **Audit the artifact, not just the tree:**

```bash
npx electron-builder --linux deb --publish never
dpkg-deb -I release/*_amd64.deb | grep -iE 'Homepage|Maintainer|Vendor'
```

That `homepage` field is also load-bearing for CI, not cosmetic. `hosted-git-info`
does not recognise `gitgud.io` (verified: `fromUrl(...)` returns `undefined`), so
with no `homepage` electron-builder's `computePackageUrl` returns null and fpm
aborts with "Please specify project homepage" — the `.deb` build fails outright
on any clone that lacks the stale GitHub remote, which is every CI checkout.

### THE PRE-FLATTEN BRANCHES ARE STILL IN THE LOCAL CLONE. NEVER PUSH THEM.

The flatten did not delete the old history; it started a new line beside it. The
gitgud line and the old line share **no common ancestor**, and two local
branches still carry the old one:

| Branch | Commits | Carries |
|---|---|---|
| `archive/github-preflatten` | 423 | the old GitHub line. Its tree is clean, but commit `868bb51`'s *message* enumerates the identifiers it was removing |
| `claude/reverent-easley-596301` | 200 | a stale agent worktree branch off the old line. Its **TREE** carries `<email>` in `package.json`, `scripts/lib/deck-source.mjs`, `scripts/verify-oracle.mjs` and `src/services/appInfo.js` |

Neither has ever reached gitgud — verified: gitgud's `main` contains exactly the
flattened line and none of the 423. `archive/github-preflatten` was renamed from
`main` in 0.7.18 precisely because it sat one tab-completion away from
`gitgud-main`.

**The pre-flatten TAGS are the same trap, and easier to spring.** The clone
holds 44 tags; the host has 2. The other 42 are the old line's releases, and
**five of them carry the author's real name in the tag object's `tagger`
field** — v0.6.1, v0.6.2, v0.7.12, v0.7.13, v0.7.14 — with a sixth naming an
identifier in its message. A tag object records its tagger independently of the
commit it points at, so scrubbing commits does nothing for them.

`git push --tags` sends all 44.

**One command undoes the entire anonymisation.** `git push --all`, `git push
--tags`, `git push --mirror`, or a careless `git push gitgud main` publishes a
branch whose tree contains the email or a tag signed with the real name.
**Always push explicit refspecs** — `git push gitgud gitgud-main:main` and
`git push gitgud v0.7.19` — and never `--all`, `--tags` or `--mirror`.

Before any push, list anything that is not on the gitgud line:

```bash
git for-each-ref refs/heads --format='%(refname:short)' | while read -r b; do
  git merge-base --is-ancestor "$b" gitgud-main 2>/dev/null || echo "OFF-LINE: $b"
done
```

Anything that prints is pre-flatten history and must not be pushed. A new agent
worktree will create another such branch, so this check does not go stale.

And for the tags, which the branch check does not see:

```bash
git for-each-ref refs/tags --format='%(refname:short) %(taggername)' \
  | grep -v 'PunishedChuckle$'
```

Anything that prints has a tagger that is not the project identity. Only tags
you have just created should ever be pushed, by name.

### The audit must not "clean" other people's names

`strings` over a built artifact finds the first name six times, and **all six
must stay.** One is the `"author"` field of `lucide-react`'s package metadata,
inside `app.asar` — the creator of Lucide Icons happens to share the name. The
other five are in `LICENSES.chromium.html`: two more upstream authors, of libpng
and of several GNU tools, credited in Chromium's bundled licence text.

That is attribution which MIT, ISC and Chromium's licences *require* be
preserved. Removing it would be a real licence breach committed to fix a
non-problem. **Grep for the identifiers that are actually yours** — the email
and the old account handle are unambiguous, the bare first name is not — and
treat a match on the first name alone as a false positive until proven
otherwise. The tracked source tree is the thing that must be zero, and it is.

Compression manufactures matches too: the 0.7.18 AppImage built at maximum
compression contained a mixed-case spelling of the name in its xz output that
the same source at normal compression did not.

---

## 1. The release process, which has not changed

**`npm run build` is VITE, not electron-builder, so anything electron-builder
reads (`author`, `build.*`, `productName`) has NO local gate.** Before tagging:

```bash
npx electron-builder --linux deb --publish never
```

Bump `package.json` in the same commit as the tag.

**`.gitlab-ci.yml` HAS a `package:linux` job on `v*` tags, and it has never
run.** gitgud.io provides no working shared runners: its sole instance runner is
`id=1`, status `stale`, last contacted **2016-05-11**, and every working pipeline
on that host is served by a project- or group-registered runner. Queued jobs
expire with `failure_reason: stuck_pending_no_matching_runners` — which is what
the v0.7.17 tag pipeline did, three check jobs failing that way with
`package:linux` skipped. Enabling `shared_runners_enabled` changes nothing.

So **releases are built locally and uploaded**, and the job stays because it is
correct and will work the day a runner is registered. Publishing needs a
`GITLAB_TOKEN` CI/CD variable; if it is marked *protected*, `v*` must also be
added under Protected tags or it will not reach the tag pipeline.

**The package registry caps assets at 100 MiB (104,857,600 bytes), and all
three installers were within half a percent of it.** `build.compression:
"maximum"` and `build.electronLanguages: ["en-US"]` are what buy the room, and
only the second one matters much:

| | normal, all locales | maximum + en-US |
|---|---|---|
| AppImage | 133,411,758 | 95,090,654 |
| deb | 104,388,656 | 94,941,888 |
| exe | 104,642,528 | 96,154,792 |

`compression: maximum` alone moved the AppImage 22% and the deb by 908 bytes and
the exe by **nothing** — it recompresses the squashfs, and the other two were
already LZMA. The saving that reaches all three is dropping 54 unused Chromium
locale `.pak` files: 47 MB down to 544 KB, for an app whose every string is
English. Verified safe under a non-English system locale — a 20-second run with
`LC_ALL=de_DE.UTF-8` produced no locale or pak diagnostics at all, Chromium
falling back to en-US as designed. Non-English users see Chromium's own menus in
English, which they already did.

Headroom is now 8-9 MB per artifact rather than 210-458 KB. When it runs out
again, the next cut is the same kind: measure `du -ah release/win-unpacked | sort -rh`
and look at what is shipped but unused.

**Windows builds work on Linux, with wine.** electron-builder needs it only for
`signtool.exe` — NSIS ships a native Linux `makensis`. On Gentoo,
`app-emulation/wine-vanilla` resolves with `wow64` and `ABI_X86="64 -32"`, so no
32-bit multilib rebuild is required, and trimming USE
(`-gstreamer -gecko -mono -X …`) takes it from 25 packages to 4. After emerging,
`/etc/eselect/wine/bin` must be on PATH (`. /etc/profile`) or `wine` is not
found and electron-builder dies with `spawn wine ENOENT`.

**Whatever pipeline replaces it, COUNT THE ASSETS — SIX**: AppImage, exe,
exe.blockmap, deb, `latest-linux.yml`, `latest.yml`. The two ymls are
electron-builder's auto-update manifests, and a release missing them is as
incomplete as one missing the deb. (The docs said FOUR until a release
measured it.) A packager that leaves the release as a DRAFT is normal — check
before announcing.

---

## 2. What to do next, in order

**(a) The three `resolution.js` sites that hand-roll their own opponent-side
picker.** `:558-563` builds `oppField` from `state.playerBattlefield` and
ignores `spec.ownSideOnly`/`opponentOnly`; `:1758/1772`, `:1805` and
`:2075-2087` take `legalTargetsForSpec(...)[0]`. **The Thirteenth Doctor is a
LIVE gift to the player there** — an unrestricted +1/+1 counter on "target
creature", aimed at the opponent. `src/engine/polarity.js` already exists and
`aimOrder` is safe to share.

**THE SAFE DEFAULT DIFFERS AT THOSE SITES and this is the whole reason they are
separate work.** They have NO veto behind them, so UNKNOWN must stay
opponent-ONLY there — widening it to a fallback would have Sludge Monster slime
its own creature, and `modeVeto` is structurally blind to a debuff on your own
board (it neither removes a permanent nor leaves `mine.buffed` at zero). Only
GIFT should flip the side. Do **not** push `aimOrder` down into
`legalTargetsForSpec`: that is the LEGALITY answer, shared with the human's
click-to-target UI, and `p4-target-kinds` + `g4-modal-abilities` both pin
both-sides behaviour there.

**(b) Make `triggerScopeOf` the single source for "is this a self trigger?"**
`observesDies` re-derives that answer from raw oracle text and has now been
patched FIVE times over five wordings (0.6.0 E11b, 0.7.4 T4, 0.7.6 V2, and twice
in ZG). The compiled answer is already correct for every printed-text card.
Skip a listener in the observer loop when its compiled abilities for that event
are non-empty and ALL scope 'self'. It cannot be the whole fix — the
reminder-text cards compile no dies-ability at all, so the reminder strip stays
load-bearing — but it ends the treadmill.

**(c) The alternate-zone activation surface** — cycling from hand, flashback and
unearth from the graveyard. 15 compiled-but-unreachable abilities across 15
cards, 13 scoring DEAD, and the largest dead-clause cluster in the EDHREC top
1000. Highest structural cost on the list. Unchanged from 0.7.14.

**(d) Adventure**, scoped in `docs/milestones/stacked-0713.md`. **Ask first:**
zero adventure, split or modal-DFC cards in any measured deck.

---

## 3. THREE DEFECTS ARE OPEN AND EVIDENCED, none of them reported by a player

All from an independent sweep of `debug-2026-08-31T03-05-02-158Z.json`. Full
detail in `docs/milestones/read-the-log-0715.md` §7. Ranked:

> **The sweep that found #2, and is worth re-running after any state change.**
> Replay every `state` entry's `life` pair across every log in
> `~/.config/chucklemagic/debug/` and flag each change with no explanatory log
> line between it and the previous entry. It is ~20 lines of python and it turned
> one reported gain into six across five games. Filter for INCREASES: a decrease
> is nearly always an explained cost or damage, and a loose "is there any
> life-ish line nearby" filter masks the real ones — "Player takes 11 total
> damage (Player life: 26)" hid the reported lifelink gain from my first pass.
> The same shape works for any silently-applied number.

1. ~~**An AI backend outage is invisible.**~~ DONE in 0.7.16 — see
   `docs/milestones/say-when-it-breaks-0716.md`. Toast + persistent nameplate
   chip + game log, once per OUTAGE not per failure, plus an offer to finish the
   match against the built-in opponent.
2. ~~**Lifelink life gain is applied and never logged.**~~ DONE — combat now
   names the creature and the amount on both sides, and fires independently of
   `damageToDefender` so a BLOCKED lifelinker is explained too. A sweep of every
   saved log found this in FIVE games, not one, and four of the six gains went
   to the PLAYER.
3. ~~**Combat damage does not count toward `lifeLostThisTurn`.**~~ DONE —
   reproduced in a driven game first (a 3/3 connected, AI 40 → 37, tracker
   `{player:0, ai:0}`, Davros made no Dalek and offered no choice), then fixed
   and re-driven (tracker `{player:0, ai:3}`, Dalek Token created, AI faced the
   choice). The false comment in `mutations.js` that started it is corrected.

4. **A resolved trigger never names its victim.** This is what made Ashen
   Rider's ETB look like it had not fired: the exile happened, and the only
   trace was a generic "X moves to PLAYER's exile" line.
5. **AI attackers are declared one at a time, with triggers resolving in
   between** (CR 508.1). `aiExecutor` emits the `attack` event inside each
   DECLARE_ATTACK.
6. **"Sacrifice" is resolved as "destroy".** The enactor's choice vocabulary has
   no sacrifice verb, so Archon of Cruelty's sacrifice was emitted as `destroy`.
   Indestructible dodges it.

---

## 4. Traps — the standing set, plus 0.7.15's

The standing set all held. Do not relitigate: memory-claims are not facts; run
the FULL suite after touching a shared list; build-measure-claim; teach the
report in the same commit; **gate on lint's FULL output, never its tail** (it
caught a `no-undef` on `process` in a test this release); **anything
electron-builder reads has NO local gate**; a population claim in a comment is a
time bomb; a deferral outlives what it waited for; a toy measurement does not
transfer; a legal answer is not a good answer; **a compile sweep cannot see a
choice**; a veto beats a ranking when the weights would rot; a body count is not
a valuation; `gameState` in a handler is that render's snapshot.

New in 0.7.15, each earned:

- **THE SUITE IS GREEN AGAINST A COMPLETELY BROKEN APP.** `npm test`, `npm run
  lint` and `npm run build` do not load `index.html` and never mount
  Tabletop.jsx. 0.7.16 shipped a commit that replaced the dev entry point with
  hashed build output — the app rendered BLANK on `npm run dev` — with all three
  gates green. **Load the page before you believe a UI change.**

- **`git add -A` IS NOT REVIEW.** That same commit swept a stray built
  `index.html` from the repo root. Neither `npm run build` nor `electron-builder`
  produces it (both verified). Read the staged diff, especially the files you did
  not mean to touch.

- **NEVER READ `.scryfall-cache` AT RUN TIME IN A TEST. IT IS GITIGNORED.**
  Green locally, ENOENT in CI, and the TAG BUILD is where you find out — twice
  now, 0.7.9 and 0.7.15. `src/engine/__tests__/real-cards.js` exists for this;
  put the card there (copied from the cache by script, never typed) and key into
  it. A cache read is only ever allowed as a check ON `real-cards.js`.

- **AN UNTESTED SKIP PATH IS NOT A PATH.** `describe.skipIf` still EXECUTES the
  describe callback to collect its tests — it only marks the RESULTS skipped —
  so setup in the callback body runs regardless of the condition. That is how
  the guard above took CI down. Exercise the skip: move the directory away and
  re-run all three gates, or use the `SCRYFALL_CACHE_ABSENT=1` escape hatch that
  now exists for exactly this.

- **A TEST FIXTURE THAT IS NOT VERBATIM IS A TEST THAT PROVES NOTHING.** ZG's
  first commit shipped a fix, a green test, and five cards still broken — one of
  which its own test scored green, because the fixture dropped the "Battle
  Cannon —" ability word that was the entire reason the card was still broken.
  Three more fixtures asserted wrapper shapes the app does not build. There is
  now a guard: `zg-compound-self-dies.test.js` asserts every fixture string
  equals `.scryfall-cache`'s (skipped when the cache is absent, since it is
  gitignored). **It rejected a card on its first run.** Copy that pattern.

- **A GUARD THAT RE-DERIVES SOMEBODY ELSE'S ANSWER IS PATCHED ONCE PER WORDING,
  FOREVER.** See §2(b).

- **REFUSING WHOLE IS THE FALLBACK, NOT THE GOAL.** 0.6.2 G8's rule is "do not
  run half of it", and reading the other half satisfies it better. The
  discriminator is whether the remainder PARSES.

- **A PREFERENCE MUST NOT BE PUSHED INTO A LEGALITY ANSWER.** See §2(a).

- **ENUMERATE THE VOCABULARY BEFORE WRITING THE CLASSIFIER.** The measurement
  contradicted the polarity design twice: `tapTarget` carries an `untap`
  boolean, and `pump` carries the sign. Two counter types in the proposed gift
  set occur on no card at all.

- **A DOC TABLE IS WRONG UNTIL RE-MEASURED — now four times.** This file's own
  "Both logs were clean: zero `[Not applied]`" was false; the attached log has
  three.

---

## 5. The sweeps

Two kinds, and 0.7.15 needed both.

**Routing / compile sweep** — any change to a registry `match`, a shared filter,
`EFFECT_TEMPLATES`, or a parser. Compile all ~760 cached cards before and after
and diff.

**BEHAVIOUR sweep** — any change to a CHOICE. Drive the real chooser over
fixture boards and diff. ZL's ran `generateDummyActions` / `generateDummyResponse`
over every cached card on five boards (both sides populated, AI-only,
player-only, hexproof, attacking) for 3819 decision rows. That is the sweep that
found the 22 real changes and proved the polarity guard changes nothing yet.

```bash
git worktree add /tmp/wt-prev v0.7.14
# throwaway zz-*.test.js in both trees; delete the probe and the worktree after
```

---

## 6. You can play the game yourself. Use it.

Unchanged from 0.7.14, and it was used again this release to verify ZN (all four
mulligan pill states observed, the mulligan branch forced by temporarily
inverting the keep predicate).

**The key.** `or-key` in the repo root holds the user's OpenRouter key.
Gitignored. **Never echo it, never put it in a tool call, never write it into a
file.**

**The decks.** `decks/` holds committed fixtures; its README covers loading a
pair through `localStorage`. Standing permission to add more, NOT gitignored.

**The harness.** `window.__chuckle.do` is DEV-only — `playLand`, `cast`, `pass`,
`attack`, `until`, `board`, `log`, `load`. `window.__chuckle.state` is live.
**Note:** `do.attack` now refuses outside declare attackers (ZK), so a driving
script must step to combat first.

**Four things that will bite you:** the 45s tool timeout is shorter than an AI
turn (fire-and-forget into `window.__run` and poll); a mana-payment modal blocks
everything silently; combat needs driving; restart the dev server before any UI
A/B.

---

## 7. Known-and-deliberate, so nobody "fixes" them

- **Serra's Emissary** refuses its as-enters choice on purpose (0.7.9 X2).
- **Transform does not exist.**
- **Colour is dropped from animation** (manlands).
- **`unblockable` is granted by the compiled rung but is NOT in
  `GRANTABLE_KEYWORDS`.**
- **Mass bounce is unshipped on purpose**, behind ranking (§2a).
- **Five X-cost instants** the practice AI cannot cast.
- **The provider reasoning parameter is deliberately unset.**
- **The first mulligan is free** — a Commander house rule, applied symmetrically
  to both sides. Not the London mulligan, and not a bug.
- **Cascade, Demonstrate and Replicate have no server**, so ZH deliberately
  strips reminder text rather than waking them at the enactor.
- **`crewedThisTurn` is written and never read.** Harmless, but it is why the
  crew bolt looks like the fix when an attack is refused.
