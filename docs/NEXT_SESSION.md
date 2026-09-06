# Next session — start here

**Active Commander deck support work (2026-09-06):** Full printed behavior
for the five official included precons is the acceptance target. The user
also requests broad support for ordinary Commander decks and has authorized
commit, push, tag, and release at a suitable tested milestone. Work remains
in progress; do not describe these decks as fully supported. The current
audit reports 37 cards with classified gaps, and legacy classifications still
need behavioral scrutiny. See [PRECON_SUPPORT.md](PRECON_SUPPORT.md) for the
implemented mechanics and 145 completed browser scenarios. The latest suite
passes 6,129 tests plus one existing expected failure. Mana Drain now counters
immediately and grants delayed mana, and shared ward, target events, choices,
mana restrictions, copying, graveyard effects, and combat have expanded since
the original incident. [COMMANDER_SUPPORT.md](COMMANDER_SUPPORT.md) retains
the original incident and corpus snapshot. Leyline, Arcane Denial, Deny the Witch, Herald's Horn, Primaris Eliminator,
and Angel of the Ruins now have behavioral and human browser coverage.
You Find Some Prisoners, Orazca Relic/ascend, and Fact or Fiction now also
have behavioral and browser coverage. The shared pendingResolutionChoice
channel persists successive decisions by different players. Reconstruct History
now has separate optional category targets, correct self-exile, and human
browser checks. Hellkite Tyrant, Grey Knight Paragon, and Key to the City
now have stack timing, announced target, and human choice coverage. Untap-step
triggers persist until upkeep; their event capture stays in a leaf module to
avoid a gameEngine/event/dice import cycle. Bucknard’s Purse, Hunted Horror,
and Cybernetica Datasmith now have four-seat and browser coverage; the latter
adds distinct player targets and protection from creature types. Audacious
Reshapers now resolves reveal/entry/copy choices/self-damage; Steel Hellkite
uses per-source combat history, paid X, and once-per-turn activation limits.
Human X activation and scenario history remapping have browser checks.
Duplicant now has optional exile, linked characteristics, and browser save/reload
coverage. Departure cleanup now removes counters and temporary animation in the
destination while retaining last known values for death triggers.
Opportunistic Dragon now has announced targets, ordered source-bound control
effects, separate ability/combat restrictions, and browser save/reload checks.
Daretti now has all three loyalty abilities, a persistent visible emblem,
counterable death and delayed-return triggers, and browser save/reload checks.
Both activation paths remove planeswalkers at zero loyalty before priority.
Bracers now copies nonmana activations after an optional payment, preserving
cost choices and paid X while allowing new announced targets. Demonstrate
creates the caster's copy followed by the chosen opponent's copy; both players
choose targets. Five human browser scenarios cover these additions. Lorehold's
text audit is 150/150, but its legacy behavior still needs review before full
deck support can be claimed. The other four decks retain classified gaps.
Bosh now announces its damage target before costs and priority, including
Bracers retargeting and cancellation in the browser. Supported activated damage
uses the damage-target picker; response detection now handles player and
graveyard targets too. Fizzled abilities no longer append a contradictory
successful-resolution log. Battles remain outside the damage-target support.
Extract from Darkness now mills all live players before its untargeted
creature choice across graveyards, with ownership and copy behavior covered.
Its two browser scenarios choose existing and newly milled opposing creatures.
Danse Macabre now collects all sacrifices before rolling, applies simultaneous
deaths and returns, and waits through human and clone choices. Four browser
scenarios cover low/high results, declining returns, and stealing a sacrificed
commander. Commander recovery now covers every AI seat and waits for pending
resolution choices; returning cards clear earlier command-zone decline stamps.
A full four-seat practice pod passed in 61 seconds with no stalls or validator
refusals. Public corpus reports were refreshed: top 1000 has 766/1000 cards
and 1374/1780 rows classified as served; these are not full-card guarantees.
The next work includes remaining
modal/linked-exile cards, alternate
and additional costs, and legacy classifications that still need behavioral
review. The 0.10.1 history below is older.

**Written 2026-09-05 at v0.10.1 "Table Manners" — the wave-6 merge
`1b2872b` plus the `chore: 0.10.1` commit that bumped the version and
brought these documents current.**

This is a handoff, not a roadmap. `docs/PROJECT_STATE.md` is the standing
snapshot and §5 the roadmap. Delete or rewrite this at the next release.

---

## 0aa. START HERE: the four-seat series is SHIPPED — 0.10.1 "Table Manners" is the last tag of it

**The series is over.** Six waves, five tags (0.8.5 carried waves 0–1;
0.9.0, 0.9.1, 0.9.2, 0.10.0; now 0.10.1), one record —
`docs/milestones/pods-0100.md`. Wave 6 was two sequential steps on one
tree: **6A** (`62b475f`, merged `1b2872b`) folded a round of no-response
AI passes into ONE commit through a pure `foldPasses` that keeps the
capture and the trace whole, drew every unfocused pod lane as `LiteCard`s
until the pointer reaches it, measured the three budgets, and closed four
player-lens items from PROJECT_STATE §3 (the game-over portrait, "Waiting
for your blocks", keys 1–4 under a modal, the top row on a short window) —
plus one thing it found on the way: an AI-resolved library search pushed a
second copy of the whole game log. **6B** (this commit) drove the pod
against a LIVE model for the first time, counted the model calls per turn
against the plan's ceiling, filed what the drive found (below — nothing was
fixed in this step, by design), re-measured every number in these
documents, and bumped the version. Nothing is half-merged, no branch is
orphaned, no worktree survives.

**Measured on this tree, not recalled** — suite **4779 passed + 1 expected fail, 293 files**; lint 0 errors
and the 2 standing `exhaustive-deps` warnings, now at `Tabletop.jsx:1066`
and `:1909` (6A's inserts moved them from 1017/1848); `npx vite build`
clean; coverage **0 regressions and 0 gains** on all three corpora against
the wave-6 baseline taken on the 0.10.0 tree (presets 427/553 · 766/1015,
top-1000 736/1000 · 1319/1781, merged 270/310 · 471/577 — the series
added seats, not card text); the seven deterministic two-seat scenarios 7/7 with every `.log` byte-identical to the wave-6 baseline and every `.dom.html` differing in exactly one hunk, the footer's build stamp (`v0.10.0 · 2026-09-05` → `v0.10.1 · 2026-09-05`); the two-AI practice drive GAME OVER `player:life` in 21 s, 0 stalls, 0 refusals; two of two four-seat practice pods to GAME OVER — 65 s (`ai2:life`) and 76 s (`ai3:life`), all twelve §11.4 criteria and the chat audit under its caps in both (10 rounds, max 1/1 reply per seat, 1/2 reactive; 12 rounds, 1/1, 2/2), 0 stalls, 0 refusals; the home-screen E2E to turn 2 in 8 s — all on the bumped tree, dev build, run serially by the 6B fix pass and watched to their RESULT lines.

**The live-model pod, driven once (6B; the plan's §11.4 item 5) — run
`2026-09-05T14-35-35Z`, `--provider openrouter` against the app's default
model `google/gemini-3.8-flash` (the plan named 3.7-flash; the default has
moved), jace / liliana / chandra with nissa in the human chair, capture and
chat audit on, `MAX_MS=1800000`.** GAME OVER `ai:life` after **1409 s**
(23.5 min): AI (jace) took the table at 37 life; AI2 (liliana) left at turn
ordinal 28, PLAYER (nissa) and AI3 (chandra) together at ordinal 33 in the
same combat-damage step (the ordinals are positional, not rounds); 29 turns
over 8 rounds; 0 stalls, 0 `ai-error`, 0 `ai-retry`. **The driver's
verdict was FAIL**: eleven of the twelve §11.4 criteria and the chat
audit's four caps held (8 rounds, max 1/1 reply per seat per round, 2/2
reactive per round), and the one that failed is "no validator refusal but
the known one" — ten `[Validator] Rejected` lines, none the known one, all
the model's: seven summoning-sick `DECLARE_ATTACK`s (the actor prompt's
battlefield lines carry `(TAPPED)` and no mark for "entered this turn"),
two `TAP_CARD`s on a Forest the same batch's `CAST_SPELL` had already
tapped, one more summoning-sick attacker — the list with capture entry
indices is in the record's W6 section and in PROJECT_STATE §3 item 33; the
criterion was written for the practice actor, and the table carried on
after every refusal. **The plan's per-turn call ceiling (≤ 1 actor +
1 enactor + 1 response + 1 chat) is NOT met** (§3 item 34): the `session`
entry counts **114 model calls for 29 turns** — actor 95, chat 16, enactor
3, response 0 (`practice-for-responses`) — 14 / 15 / 14 / 16 / 15 / 18 / 14
/ 8 per round; in the capture's 4000-entry window (rounds 2–8, 94
requests) every complete AI turn made at least **3 actor calls** (one per
decision cycle — main 1, declare attackers, main 2 — plus one re-query
after each executed batch), at most 5, and three turns made **6** (round
6 `ai2`: 5 actor + 1 enactor; the AI-played human chair in rounds 7 and
8: 4 actor + 2 chat); that chair's turn carried 2 `chat` calls every
round. What holds is §8.5's "one call per
decision cycle", not §11.4's "per turn". Latency: actor median 11.4 s,
mean 15.3 s, max 44.4 s (n = 79); chat median 4.4 s; enactor median
15.4 s. Prompts: actor 15.9k–25.6k chars (mean 21.1k), enactor
21.6k–25.9k, chat 2.2k–2.6k. The three `enactor` requests carry
`seat: null, persona: null` (§3 item 35 — `Tabletop.jsx`'s one
`queryAiEnactor` call passes no options; rule 8 holds for the actor, the
response and the chat, not for the enactor). The spot-read held: the first
actor prompt per seat (jace 15,929 chars, liliana 16,626, chandra 16,605,
nissa 16,830) names the three opponents' battlefield sections by persona
with the relabelled seat ids, lists exactly three opponent one-liners
under LIFE TOTALS and carries the `Suggested target this turn:` line. The
capture (git-ignored under `tmp/drives/`) says `version: 0.10.0` — the
tree was unbumped when it was driven — and the key scan on it printed 0
for the prefix, for `"apiKey"`, for `Authorization` and for the key's own
first characters. Nothing was fixed in 6B, by design.

**The wave-6 baselines for the next session** are the captures the 6A
integrator diffed against and 6B re-diffed: the seven scenarios' `.log` and
`.dom.html` taken on the 0.10.0 tree and the three coverage JSONs from the
same tree, kept in the session's untracked working area (never a path in a
tracked file). On this tree the seven logs are byte-identical to that
capture and the seven DOM files differ only in the footer's build stamp
(`v0.10.0 · …` → `v0.10.1 · …`) — 6A changed no two-seat DOM node and 6B
changed no source but the driver.

**What 6A's budgets said** (the four-AI driver, dev build, StrictMode,
1512×900 unless stated; the whole account is in the record's W6 section):

1. A pass-priority commit with ~100 permanents: **met** — mean 5.5–6.0 ms,
   max 11–14 ms across three probes (budget 16 ms). In ordinary driven
   games `perf.passCommitMs.max` reached 22–27 ms (means 8.4–9.8): the
   TAIL crosses the budget in play, the probe's board does not.
2. A full round of four seats under 1 s of main-thread time: **MISSED** —
   `TaskDuration` per round 1.0 / 2.3 / 3.9 s min / mean / max over eleven
   rounds of an instant game, script ≈ 60 % of it; React commit time alone
   ≈ 1.15 s per round. Measured on the dev build; the production bundle
   has no `__chuckle` and is unmeasured.
3. A round of three AI turns not involving the human at 'brisk' ≤ 30 s:
   **met** — 13.8 / 19.2 / 25.2 s min / mean / max over six complete
   rounds; the rounds lengthen ~2 s each as the boards fill, so a long
   game approaches the cap by round 8–9.

**Two sentences in these documents were wrong about folding and are
corrected here.** The plan's 6A acceptance ("the trace line count equals
the pass count in the four-seat drive") and the old §0aa's "the trace line
count must equal the pass count" cannot be met on ANY tree: the loop's
auto-pass has never written a `passes priority` log line (only a response
window's decline and the queue's `PASS_PHASE` do), so the trace outnumbers
that log line about 14 to 1 with or without folding. What holds, and what
the next gate should assert, is the invariant 6A's integrator checked on
two whole-game traces: every `<seat> auto-pass armed` line is immediately
preceded by its own `loop for <seat>` line at the same phase, holder and
count (0 unpaired of 1240 and of 884), and the capture's `priority`
entries are a contiguous 1:1 tail of the trace (2136/2136 and 2281/2281).
§0.4 M25 as BUILT: two trace lines and no log line per folded seat, so
`latest.json` and the trace cannot tell a folded round from an unfolded
one, and the deterministic logs are byte-identical.

**Carried out of the series — open, in the order a player would notice
(PROJECT_STATE §3 has the reasons; the number is its item):**

- **The pod against a live model is road-tested once** (this tag's drive,
  above). One game, one model. What it found is filed, not fixed.
- **A model failure in a pod blames the wrong seat** (§3 item 37): the
  AI-offline chip renders only on seat `ai` (`offline: seatId === 'ai' ?
  aiOffline : null`) and the log says "The opponent will pass every turn";
  a failed actor call on `ai2`/`ai3` falls back to PASS_PHASE (no stall)
  but marks Jace's plate. Make `aiOffline` per seat and name the persona.
  Untested against a live model (0 errors in the one game).
- **No in-game watchdog or cancel for a slow model** (item 38): the only
  bound is the fetch layer — a single attempt is cut off at 60 s (a
  timeout is not retried), a failed attempt is retried once and an empty
  reply re-sends the request once more; HOLD and the speed control never
  touch an in-flight call, and 'instant' removes only the animation
  beats. Against three live seats a human waits two to four minutes per
  round (124–204 s of model time on the opponents' turns of the one
  game's complete rounds). A cancel on the thinking seat, or a shorter
  timeout in a pod, is the first thing a human will ask for.
- **Cost in the provider's terms is unmeasured** (item 39): `ai-response`
  entries carry no token usage; the one game sent ~14–18 requests per round, the actor's
  ~21k characters each. Record `usage` from the response in the capture,
  then price a round. And the drive's key lives in the throwaway Chrome
  profile until it is deleted — the recipe says so now.
- **The response windows never see the model** (item 15): under
  `practice-for-responses` the built-in actor answers every response
  window, so a live-model opponent never counters a human's spell with the
  model's judgment. True of turns only when the notes say "every
  opponent's turn is played by the model".
- **The fold invariant has no automated pin** (item 36): "every
  `auto-pass armed` line immediately preceded by its own `loop for` line,
  and the capture's `priority` entries a contiguous 1:1 tail of the trace"
  was measured 0 unpaired on four whole-game traces by scratch scripts
  only. Teach `drive-aivai.mjs --capture` to assert it over `latest.json`.
- **Hover on an unfocused lane remounts every card** (item 40): LiteCard
  and CardWidget are different component types under the same key, so the
  ability compile LiteCard avoids runs for the whole lane on each
  hover-in, and a CardWidget's local state drops on hover-out. Unmeasured.
- **The two-player AI library-search fix** (`resolution.js`, 6A's declared
  extra: no second copy of the game log after Farseek or a fetch) is
  reachable by no deterministic scenario; add one (an AI seat with Farseek
  in hand and the mana) to `drive-scenario.list` so the log baseline pins
  it.
- **Budget 2 is missed on the dev build** and unmeasured on the production
  bundle; `passCommitMs.max` crosses 16 ms in ordinary games. The next perf
  slot starts from `__chuckle.perf.commitMs` / `passCommitMs`, and from the
  fact that React commit time alone is more than the budget.
- **Phantom folded lines.** `noteFoldedPasses` writes the folded seats'
  trace and capture lines BEFORE the commit, so a fold the rule-11 guard
  then drops (the table moved under it) leaves `loop for` / `auto-pass
  armed` lines for passes that never applied, and `perf.passes` is bumped
  before the guard too; the stale line follows and names the holder, so
  no driver misreads it (130 and 81 such pairs in the two hooked games).
  Write the lines after the updater confirms, or tag them.
- **The human's own elimination is undriven** and **a resumed pod is
  code-read only** (§3 items 21 and 29) — two human-seat E2Es, each an
  afternoon.
- **The game log names pod seats by id** (`--- Turn 1: AI2's Turn ---`)
  while every other surface says the persona (item 30).
- **The chat caps bind per ROUND, not per turn** (item 23); **a pod's
  trigger noise is uncapped** (N7, §3a); **the scoop confirm** keys its pod
  wording on the live count (item 21); **the "new" ring** ignores
  controller changes (item 25); the home screen's localStorage keys are
  listed only in item 27; the greeting beat, the portrait-less pod banner
  and the fixed matrix (item 28).
- **The two-seat "target player" prompt changed shape in 0.10.0** (a modal
  → the nameplate prompt with keys 1/2) and no deterministic scenario
  carries such a card — play one in a duel before calling it settled.
- The DEV `load()` mid-AI-turn raises one spurious digest toast; the
  `ToastHost` setState-in-render warning during driven games is
  pre-existing; the tax/ward lens is still refused (`LENS_REFUSED_SLOTS`,
  item 16); the pod fixtures are not in `drive-scenario.list`; the
  DOM-driven three-seat E2E lives only in a scratch file.
- Monarch, goad, initiative and poison, with the shape each needs (item 12).

**Closed by 6A, so do not go looking:** the game-over card wears the
winning seat's persona in a pod (item 31); the ribbon says "Waiting for
your blocks" while your blockers window is the open one (item 32); keys
1–4 ignore a keypress under any component prompt, the zone browser, the
token creator, the judge modal or the settings pop-out (item 26); on a
window 900 px tall or shorter a pod's top row takes `minmax(300px, 1.5fr)`
so the focused lane shows a full card row and its lands (item 24 — the
WIDTH floor, two 64 px rails below 1724 px, stands). All four kept in §3
with the history.

**What is next is NOT another wave.** The seat series is done; nothing
runs without the owner's go-ahead, and the pacing rule stands (one wave, a
pause, the owner launches the next). PROJECT_STATE §5's open clusters are
the roadmap again — §2 below lists them in order — with the pod's two
human-seat E2Es and the live-model findings as the first non-coverage
slot, if the owner wants one.

---

## 0. Before anything else

```bash
# deck-playtest.txt is gitignored and MISSING on a clean checkout. Recreate it
# as four decklist text exports separated by blank lines, commander first.
node scripts/coverage-report.mjs deck-playtest.txt --merge --json /tmp/merged.json
node scripts/coverage-report.mjs --presets --json /tmp/presets.json
node scripts/coverage-report.mjs --top 1000 --json /tmp/top.json
npm test && npm run lint && npm run build
```

**Baseline to beat:** merged **270**/310 cards (87.1%) · **471**/577 abilities
(81.6%); presets **427**/553 cards · **766**/1015 abilities (Golgari 71/78,
Simic 71/78, Planar Portal 52/75, Draconic Rage 53/75, Lorehold 65/82, Mind
Flayarrrs 56/82, Forces 59/83); top-1000 **736**/1000 cards · **1319**/1781
abilities — unchanged since 0.9.1 (the seat series added seats, not card
text), re-measured on the 0.10.1 tree and diffed 0 regressions / 0 gains
against the 0.10.0 capture. Suite: **4779 + 1, 293 files** on the 0.10.1 tree
(4755 + 1 at 0.10.0, 4747 + 1 on the wave-5 prelude, 4652 + 1 at the 0.9.2
tag) — but see the cache note below. Lint: 0 errors, 2 standing warnings
(`Tabletop.jsx:1066` and `:1909` at 0.10.1). `npx vite build` clean.
**Measured on this tree by the 6B step, not recalled.** The driven gates on
the same tree: scenarios 7/7 (logs identical, DOM = the stamp only), duel 21 s, pods 65 and 76 s (12/12 + audit, 0 refusals), home E2E 8 s. **Diff per card** with
`scripts/coverage-diff.mjs` against the JSON you saved before touching
anything.

> **The suite baseline assumes `.scryfall-cache/` is present.** It is
> gitignored, like `deck-playtest.txt`, so on a clean checkout **15 of the
> passes become SKIPPED** (the same file count and the same total). Every one
> of the 15 is `zg-compound-self-dies > ZG — real-cards.js matches live
> Scryfall > <card> is verbatim`, which reads the cache at run time and skips
> without it (`SCRYFALL_CACHE_ABSENT=1 npm test` forces that path
> deliberately). **A 15-test shortfall against the baseline is the missing
> cache, not a regression** — check for the skips before hunting one.

> **The merged corpus is `deck-playtest.txt --merge`, NOT `--presets --merge`.**
> Run the wrong one and `coverage-diff.mjs` reports ~239 "cards only in
> before" and ~400 "only in after" **and still exits 0** — a headline that
> looks catastrophic and means nothing. A verifier lost a run to this.

**What 0.10.1 shipped:** seat-model wave 6, the series' last tag — the pod
made cheap and road-tested. **6A:** a round of no-response AI passes is ONE
commit (`foldPasses`, `engine/priority.js` — never past a settle, a human, a
responder or a held priority; a departed seat stepped past uncounted; at
two seats exactly one `passPriority`), with two trace lines and a capture
entry per folded seat so `latest.json` and the trace are whole; unfocused
pod lanes draw `LiteCard`s (art lazy, tapped / attacking / blocking / token
/ loyalty / counters) until hovered or focused, the `[data-cm-card]` wrapper
kept for the crosshair and the block lines; `window.__chuckle.perf` gains
`commitMs`, `passCommitMs` and `passes` (applied / folded / chains); the
three budgets measured (§0aa); the game-over portrait, "Waiting for your
blocks", keys 1–4 under a modal and the short-window top row; and the
AI library-search rung no longer appends a second copy of the game log.
**6B:** `scripts/drive-aivai.mjs --provider openrouter [--model <id>]` seats
the live model at every AI chair (the key from the environment, never
printed or written); one four-seat game against the app's default model to
GAME OVER with the per-turn model-call table and the ceiling verdict in the
record; these documents. What 0.10.1 does NOT do: fix anything the live
drive found (filed in the record and in PROJECT_STATE §3), meet budget 2,
drive the human's own elimination, or resume a saved pod.

**What 0.10.0 shipped:** seat-model wave 5 — the pod is a product. The home
screen seats 2–4 (a pod-size control, seat cards in turn order with a
persona picker, a deck slot and a starting life each, remove/add, drag to
reorder, "Roll for first", four presets, the footer naming every commander,
the resume banner counting live seats); the table draws a lane per opponent
in turn order after you with focus weights and rails, the nameplate's
priority ring and hand chip, the `PodScoreboard` commander-damage matrix,
the pass-order strip, the TABLE SPEED control (1× / 3× / instant) and HOLD
with every delay routed through `services/pacing.js`, the end-of-AI-turn
digest, "target player" prompts answered on nameplates and scoreboard rows
with keys 1–4, and `TableTalkPanel` — one conversation with four voices
through `services/tableTalk.js` (at most one responder per line, one
unprompted reply per seat per ROUND, two reactive lines per round); the
driver's `--chat-audit` and `--e2e-home`; the documents.

**What 0.9.2, 0.9.1, 0.9.0 and 0.8.5 shipped** is in the record
(`docs/milestones/pods-0100.md`, one section per wave) and in PROJECT_STATE
§2ar–§2ao; the per-tag records `every-seat-0902.md`, `every-seat-0901.md`,
`around-the-table-0900.md` and `legends-0805.md` say more about each wave
than this file should. Before the series: 0.8.4 "Ceases to Exist" (token
copies sacrificed at the next end step, a permanent that becomes a copy,
copying a spell, winning the game / protection from everything / phasing —
`ceases-to-exist-0804.md`), 0.8.3 "Copies", 0.8.2 "Riders", 0.8.1 "Pain",
0.8.0 "Seats" (the AI-in-the-human-seat harness, personas, table talk —
`seats-0800.md`, PROJECT_STATE §2aj).

**How to drive** (the automated playtester — three scripts under `scripts/`,
committed in 0.9.0 W0 0C; each prints a one-line `RESULT` and exits non-zero
on failure). Pick a FREE port pair from `ss -ltnp`, start the dev server
(`npm run dev -- --port <P> --strictPort`) and Chrome
(`google-chrome-stable --headless=new --remote-debugging-port=<C>
--user-data-dir=<a fresh temporary directory> --no-first-run --disable-gpu
about:blank`), prefix every drive with `APP_URL="http://localhost:<P>/"
CDP_PORT=<C>`, and kill both BY PID from `ss -ltnp` when you finish (never
`pkill -f` a pattern your own shell carries — it has cost this project two
sessions). Then:

- `MAX_MS=600000 node scripts/drive-aivai.mjs [--capture] [--dom <file>] [--chat-audit]` —
  the two-AI practice game through the real home screen to GAME OVER, one
  line per state change, the trace and the blocking prompt on a stall;
  `--capture` writes `window.__chuckle.debug.snapshot()` to
  `tmp/drives/<stamp>/latest.json` (git-ignored). Under a minute at Table
  Speed instant (the driver sets it).
- `node scripts/drive-scenario.mjs --all --dom --out <dir> [--speed normal|instant]`
  — the seven scenarios in `scripts/drive-scenario.list`, both seats practice
  AIs, each run until the turn advanced by 2 (or the game ended, 300 loop
  decisions, 120 s), written as `<scenario>.log` (game log, then
  `--- trace ---`) and `<scenario>.dom.html`. The default speed is `normal`
  since 0.9.1 (the baselines are captured at today's timings; `instant` is
  for the pod fixtures). Two runs `diff -r` EMPTY; a change's diff against
  the wave baseline must be empty in the logs and, in the DOM, exactly the
  footer's build stamp plus the additive attributes its record enumerates
  by hunk — an unexplained line is a misroute, a changed class, a
  reordered node or a wrapper is a regression. Single fixtures by path:
  `node scripts/drive-scenario.mjs scenarios/pod-three-seats.json --out <dir>`.
- `MAX_MS=900000 node scripts/drive-aivai.mjs --seats 4 --personas jace,liliana,chandra --my-seat-persona nissa --chat-audit`
  — THE GATE: the four-seat practice pod through the DEV-only
  `window.__chuckleSeatPod` (0.9.1 3F): seats four presets, polls every seat
  from `turnOrder`, prints standings at GAME OVER, and asserts the series
  plan's twelve §11.4 criteria plus the chat audit's caps (every seat kept
  and took a turn, an AI attacked an AI, a departed seat's zones empty at
  every poll, no pass count above the live count, no refusal but the known
  one, no deadlock run; max 1 reply per seat per round, max 2 reactive per
  round). 50–100 s at instant. It shuffles real preset decks, so the
  winner, the wall time and the departure order differ every run, and it
  must be run SERIALLY — two pods at once fail inside `__chuckleSeatPod` on
  concurrent Scryfall resolution, which is not a product defect. Since the
  wave-5 prelude it has passed every run (five of five at 0.10.0, three of
  three at the 6A merge, two of two by the 6B fix pass on the 0.10.1 tree — 65 and 76 s); **a failure there is a regression
  you introduced, never noise** — re-run once to see whether it reproduces,
  then treat it as real and say which run you are quoting.
- `node scripts/drive-aivai.mjs --e2e-home --my-seat-persona nissa` — the
  home screen's real controls once (Seats "4", two persona picks, Start),
  to turn 2; the click path's only exercise.
- `MAX_MS=2700000 node scripts/drive-aivai.mjs --seats 4 --personas jace,liliana,chandra --my-seat-persona nissa --provider openrouter [--model <id>] --capture --chat-audit`
  — **the live-model pod** (6B; the plan's §11.4 item 5): the same drive
  with `ai_config = {provider: 'openrouter', apiKey: <env>, baseUrl,
  model}` at every AI chair — the model plays each seat's own turn, the
  built-in actor answers the other seats' response windows
  (`practice-for-responses`, the pod default) — the app's default model
  unless `--model` says otherwise. **The key is read from the
  `OPENROUTER_API_KEY` environment variable at run time and goes nowhere
  else but the page's localStorage, which Chrome persists under the drive's
  `--user-data-dir` — DELETE that profile directory after every live
  drive:** put it in the environment of the shell that runs the drive with
  `set -a; . ./or-key; set +a` (`or-key` is a git-ignored file at the
  repository root that defines the variable; never `cat` it, never echo the
  variable, never copy it anywhere), and an empty variable is a usage error
  (exit 2), never a silent practice game. The driver prints the provider
  and the model only. Read `tmp/drives/<stamp>/latest.json` afterwards —
  but FIRST grep it for the key's prefix (`sk-or` and a hyphen — written
  as two literals joined at run time, like the tripwire in §0a, so no
  document ever matches its own recipe) and for the key's first characters
  (compared in a shell variable, never printed): the `ai-request` entries
  carry provider, model and the prompt, with seat and persona on the actor,
  response and chat calls (the enactor's carry `null` for both —
  PROJECT_STATE §3 item 35), never the key, and if the key is in the
  capture that is a finding. Then count the
  `ai-request` entries per turn (walk the entries in order and take the
  turn from the last `state` entry seen — the requests carry no turn
  field), read the `session` entry `llm calls by turn` (per ROUND, by
  kind, the whole game — the capture is a 4000-entry window and a long
  game outgrows it), spot-read three prompts, and read the chat audit.
  The one measured game took **1409 s (23.5 min)** at instant under
  `MAX_MS=1800000` — 6.5 min of headroom, which is why the line above says
  2700000; the model's latency is the pace (actor median 11.4 s, max
  44.4 s). **Expect the driver's verdict to be FAIL** on "no validator
  refusal but the known one": that criterion was written for the practice
  actor, and a live model proposes plays the validator refuses (ten in the
  one game — §0). Read the refusal list and the other twelve lines, not the
  exit code, until the next session decides what the gate asserts against
  a model (§3 item 33).
- `node scripts/coverage-diff.mjs before.json after.json` — per-card and
  per-ability regressions and gains between two `coverage-report --json`
  files; exits 1 on any regression.

**The drivers verify the DEV build**: `window.__chuckle`, `__chuckleTrace`,
`__chuckleFlags` and `__chuckleSeatPod` exist only under
`import.meta.env.DEV`. The owner's tagged AppImage is verified by the
release recipe's CDP checks, never by these scripts.

**Do NOT widen `KNOWN_REJECTION_RE` in `scripts/drive-aivai.mjs` for an
Aura-branch `CAST_SPELL` refusal** (`"<host>" can't be targeted by the AI's
"<Aura>"`). Twice in 0.9.2 that line was the practice actor proposing a host
the validator was right to refuse, and allowlisting it would blind the gate to
the genuine `computeStatics` misattribution it exists to catch. The allowlist
is a seat-agnostic backstop for the actor's one known `ACTIVATE_ABILITY`
refusal and should never fire; the diagnosis of both 0.9.2 failure modes is
in PROJECT_STATE §5 and `docs/milestones/every-seat-0902.md`.

---

## 0a. THIS PROJECT IS DEVELOPED ANONYMOUSLY. READ THIS BEFORE COMMITTING.

Development is on `gitgud.io/PunishedChuckle/ChuckleMagic`, public, with a
flattened history. **The following must never appear in any tracked file,
commit message, or commit identity:** the owner's real name, email or old
account name; absolute paths under a home directory, and the flattened form
of one that tool-generated directory names carry; the word for the
session's untracked working area; an API key, or any line of a debug
capture that could carry one; anything tying the corpus decks to a real
person (the four playtest decks are **decks A–D**, the 0.3.2 convention — do
not re-letter); hardware or local-tooling fingerprints; links back to the
old repository (pre-flatten SHAs, its tag inventory, agent branch names,
GitHub Actions references).

A card NAME is not a fingerprint. "Kefka enters or attacks" is a rules fact and
stays; "the Kefka deck" was provenance and went.

**Commit identity** is the local `user.name`/`user.email` — check
`git config --local -l` before the first commit and do not override it.

**Commit in UTC, every commit.** git has no setting for it:

```bash
D="$(date -u +%Y-%m-%dT%H:%M:%S+0000)"; GIT_COMMITTER_DATE="$D" TZ=UTC git commit --date="$D" -m "…"
git log --format=%ci | awk '{print $3}' | sort -u     # must print only +0000
```

**Push explicit refspecs only.** `git push <remote> gitgud-main:main` and
`git push <remote> refs/tags/vX.Y.Z`. Never `--all`, `--tags` or `--mirror`:
the pre-flatten branch and its 42 tags are still in the local clone, five tags
carry the real name in the tagger field, and they have COME BACK after being
deleted (a detached `gc --auto` rewrites `packed-refs` from a stale snapshot).
Before any push, and before every commit, over the ARCHIVE of `HEAD` rather
than the working tree (untracked symlinks and caches must not count):

```bash
git for-each-ref refs/heads --format='%(refname:short)' | while read -r b; do
  git merge-base --is-ancestor "$b" gitgud-main 2>/dev/null || echo "OFF-LINE: $b"; done
git for-each-ref refs/tags --format='%(refname:short) %(taggername)' | grep -v 'PunishedChuckle$'
# The widened tripwire (the series plan's §0.4 M24; PROJECT_STATE §6). The
# pattern is two literals joined at run time so this recipe never matches
# itself: a home path, its flattened form, and the word for the session's
# untracked working area.
P='/home/[a-z]|-home-[a-z]|scratch'; P="$P"'pad'
git archive HEAD | strings -n 3 | grep -icE "$P"                        # must print 0
git archive HEAD | strings -n 3 | grep -icE '<name>|<email>|<oldaccount>'  # 0 with the REAL values substituted
#   (run verbatim it counts the placeholder words themselves — this line, two older
#    records, three code comments: 6 at 0.10.1 — and that is not a leak)
git log -1 --format=%B | grep -icE "$P"                                 # must print 0
K='sk-or'; K="$K"'-v1-'
git archive HEAD | strings -n 3 | grep -cE "$K[0-9a-f]{8}"              # must print 0
```

Anything the first two print is pre-flatten history; push only what you just
created, by name. The last line is the OpenRouter key's real prefix followed
by eight hex characters — a key is that prefix and 64 hex — because the bare
prefix IS in the tree on purpose: `SetupWizard.jsx`'s key-field placeholder
is the prefix and an ellipsis (not hex), which a grep for the prefix alone
counts as 1 — and this paragraph does not spell it, for the same reason. The 0.7.16 health test's fixture in `zo-ai-health.test.js` and
the onboarding test's carry the prefix without the `v1`; neither matches.
6B and the release gate ran all four lines on the archive of `77728ef`: 0, 6 (the placeholder words themselves — 0 once the real values are substituted), 0, 0. **Audit the artifact too**, not only the tree — every
`.deb` through 0.7.17 carried the old host's URL from the untracked
`.git/config`: `dpkg-deb -I release/*_amd64.deb | grep -iE
'Homepage|Maintainer|Vendor'`. Do not "clean" other people's names out of a
built artifact: six matches on the first name are upstream authors whose
licences require the attribution.

---

## 1. The release process

`npm run build` is VITE; nothing electron-builder reads has a local gate. gitgud
has no working CI runner, so releases are built locally and uploaded:

```bash
npx electron-builder --linux AppImage deb --win nsis --publish never
```

Then rename the NSIS installer (and its `.blockmap`) to hyphens and `sed` the
two `latest.yml` references — the registry rejects filenames with spaces —
upload each of SIX assets (AppImage, deb, exe, exe.blockmap, `latest-linux.yml`,
`latest.yml`) to the generic package registry under `chucklemagic/<version>/`
with `--http1.1`, POST the release with `assets.links`, and verify every link
anonymously with `curl -r 0-0` and NO token. The registry caps assets at 100
MiB; 0.7.19's were 90.5–91.7 MiB, so ~9 MiB of headroom remains. Windows builds
need wine on PATH (`/etc/eselect/wine/bin`).

---

## 2. What to do next, in order

**The two long-term goals of PROJECT_STATE §5a are both SHIPPED** — an AI
in the human seat (0.8.0) and four-player pods (0.10.0, hardened in 0.10.1).
What follows is the roadmap PROJECT_STATE §5 kept while the series ran,
in the order it names, plus what the series itself left for a later slot.
None of it is a wave; each is a milestone of the old shape — one cluster,
one adversarial verifier, a driven game before the tag.

**(a) The coverage clusters PROJECT_STATE §5 names**, from the top-1000
blocking list, unchanged since 0.7.23 because the series added seats and
not card text: Phyrexian mana as a real payment option (6 — the colour or 2
life is 0.8.2's, the full option is not), equipment with protection riders
(4 — the Swords' granted protection is 0.8.2's, Commander's Plate's
"protection from each colour that isn't among colours of commanders you
own" is not), Auras granting quoted TRIGGERS (Bear Umbra, Combat Research,
Security Bypass — a pseudo-listener per host on the bus; the statics record
from ZH is the model), copy-with-new-targets (4), and the still-dead
most-played: Deflecting Swat, Teferi's Protection's counter-and-exile half,
Mana Drain, Black Market Connections, Chrome Mox, Rhythm of the Wild,
Sensei's Divining Top, The One Ring's protection line. **Measure each
before building** (`--json`, diff `perCard` rows against a clean worktree at
the parent commit — the recipe in §5 below).

**(b) The three `resolution.js` sites that hand-roll an opponent-side picker**
(`:558-563`, `:1758/1772`, `:1805`, `:2075-2087` at 0.7.15; the anchors have
moved, the shapes have not). The Thirteenth Doctor is a live gift to the
player there. `polarity.js` exists; UNKNOWN must stay opponent-only at those
sites.

**(c) Make `triggerScopeOf` the single source for "is this a self trigger?"**
`observesDies` re-derives it from oracle text and has been patched six times
over six wordings.

**(d) The alternate-zone activation surface** and **(e) Adventure** —
unchanged from 0.7.14; ask before building Adventure.

**(f) The pod's own leftovers, if the owner wants a pod slot before the
clusters** — in the order they would pay: the two human-seat E2Es (your own
elimination: "Watch the rest / End now", the spectate banner, "Leave the
table"; resuming a saved pod with its chat, mutes and address chip); what
the live drive found (§0aa, the record's W6 section — read it before
deciding whether any of it is a defect or a model's habit); the game log
naming pod seats by id (§3 item 30); the phantom folded trace lines and
budget 2 (§0aa); N7's trigger-noise knob; re-keying the chat caps per turn
or keeping the rule.

**(g) `stops.js` has zero driven coverage** of any kind — every driver
seats an AI in every chair, so `shouldStop` is never called by a drive. A
gate that seats a real human needs a driver that answers prompts; there is
none. The two human-seat E2Es in (f) are where that driver would be born.

---

## 3. Open and evidenced

1. **A resolved trigger never names its victim** (Ashen Rider's exile read as
   "X moves to exile").
2. ~~**AI attackers are declared one at a time.**~~ DONE in 0.7.20 ZC — the
   queue folds consecutive DECLARE_ATTACKs into one declaration through
   `engine/attackers.js`.
3. **"Sacrifice" is resolved as "destroy"** by the enactor's choice vocabulary.
4. **The AI's declare-attackers window is asymmetric on purpose** — its queue
   owns the whole step, so its own casts in that step are effectively
   beginning-of-combat casts. Documented in `stops.js`; not a bug.

---

## 3a. Carried out of the 0.9.2 hardening run

Found by the wave-4 completeness critic and two adversarial reviews, then
triaged against the question **"can a two-player game in the packaged build
reach it?"** Everything a two-seat game reached was FIXED before 0.9.2 was
tagged. What is left is here. **Nothing below is a promise to the player** —
most of it needs three or more seats, which every tagged build since 0.10.0
ships; none of it was reached by the practice drives or the 0.10.1 live
drive.

**Closed by the 0.9.2 fix pass, so do not go looking:** the keep-sacrifice
Cancel (it sliced `keep`, which is `null` on the sacrifice printing, so Cancel
skipped a mandatory sacrifice); the legacy AND non-legacy `swapLogLine`
branches; a falsy model action reaching the shared queue untagged; the token
entry funnel (`stampEntering`); the auto-answer's third copy of the
keep-sacrifice policy; the as-enters drop line's under-count; the unpinned
scenario persona. **And by the third pass:** the entry dice roll's two "nothing
happened" log lines, which the shared entry chain handed to every token copy of
an entry-roll card (two-seat reachable, cosmetic, now silent); plus the rule
CITATIONS in `tokens.js`, `sagas.js`, `mutations.js`, `events.js`,
`Tabletop.jsx` and two test files, which were wrong or invented — the Adaptive
Automaton rulings cited for the copy split say nothing about copies, CR 707.2's
gate is power and toughness rather than characteristics in general, and the
Saga counters are 714.3a/714.3c rather than 714.2/714.3. No behaviour depended
on any of them; a wrong rule number in a comment is still a wrong rule.

### N1 · A trigger's resolve rung re-reads the WHOLE printing — LATENT, not live
`src/engine/effects.js:1340` and its siblings read
`item.card?.originalCard || item.card`, so a rung MATCHED against one stamped
ability is RESOLVED against the whole card's text. The match is narrow
(`registryTextOf` prefers `card.ability`); the resolve is wide.

**Read this before acting on it.** An earlier draft of this note claimed
Sheoldred, Whispering One resolves its opponent-upkeep sacrifice as its own
upkeep reanimation "at two seats, in the shipped build". **That is wrong, and
it was checked twice.** Driving the REAL emission path at two seats:
`emitEvent(state, { type: 'upkeep', controller: 'player' }, {})` with
Sheoldred on the AI's battlefield pushes exactly ONE item, its `card.ability`
IS stamped with *"At the beginning of each opponent's upkeep, that player
sacrifices a creature of their choice"*, and `resolveScriptedItem` returns a
`keepSacrifice` request addressed to the human. On the AI's own upkeep it
reanimates. Both directions are correct, and `events.js`'s own header records
Sheoldred as one of the cards the 0.7.6 `ability` stamp FIXED. The failing
repro used a HAND-BUILT stack item carrying the clause in `rulesText` with no
`ability` stamp — a shape `buildStackItem` does not produce for this card,
because exactly one ability matches each direction.

So the CLASS is real in the source and the named instance is not. The stamp is
`null` only when zero or two abilities match one event, and there
`registryTextOf` falls back to the whole card. **Reachability is unproven:** a
contrived two-reanimate-clause card, printed worst-order, still resolved
correctly in both scoping directions. Before spending a wave here, find a
corpus card where the asymmetry actually changes an outcome. If one exists the
fix is to take the TEXT from `registryTextOf(item.card)` while keeping
`source` as the whole card for its NAME — `source` is what the log lines quote.

### N2 · A completion exit leaving another seat's parked queue arms no resume
`src/components/Tabletop.jsx` — `setIsAiExecuting(parkQueueFor(seat, [], owned).length > 0)`
leaves `isAiExecuting` true, and `resumeAiQueue` runs exactly ONE seat, armed
only from a stack resolution. A nearby comment claims the remainder "is
resumed on its own turn round the loop"; nothing does that.
**Repro (pure):** park two tagged lists for two seats, run one to completion —
the other's entries remain, `isAiExecuting` stays true, no resume is armed.
**Two-seat status, measured:** zero `yields the queue` entries in a full
two-AI game to GAME OVER and none in the seven scenario traces; the shape
needs two seats holding entries at once. Fix: arm the resume at the exit that
leaves a foreign remainder, and correct the comment.

### N3 · `passIsStale` compares the stack's LENGTH, never its identity
`src/services/tableSeats.js`. A window in which the object the pass was
decided on resolved and a different one was pushed reads as "the table did not
move", and the RESOLVE branch then resolves an object nobody passed on. Add
`(prev.stack||[]).at(-1)?.instanceId !== (live.stack||[]).at(-1)?.instanceId`.
Pod-only in practice: at two seats the object cannot resolve while the pass
that would resolve it is in flight.

### N4 · Chaos Defiler's chained picks settle for a controller that has LEFT — CLOSED
**FIXED** in the fix pass of `fe34490` (verifier P4). `registerResumer(DEFILER_KEY, …)`
now refuses for a controller whose seat `isEliminated`: nothing more is chosen,
nothing already chosen is destroyed (CR 800.4a — the ability ceased to exist
with its controller), and the log says so instead of printing
`choose a nonland permanent AI3 controls…` after the departure line. Pinned at
four seats through both `dropRequestsFor` and `eliminateSeat`, with the
two-seat shape (one `cardPick`, `action: 'destroy'`, no `resumeKey`, so no
chain and no resumer) pinned unchanged beside it.

### N5 · `state.spellStopsThisTurn` is one scalar read seat-generically
`src/engine/stops.js`. Documented as "how many times THIS TURN THE HUMAN
stopped"; the read is seat-generic, so an AI seat can be auto-passed by a
budget the human spent. Unreachable today (one caller, on the human seat).
**Key it per seat FIRST** if any wave consults stops for an AI seat.

### N6 · `noteSpellStopSeen`'s "counts but is not recorded" half is unimplemented
`src/services/tableSeats.js` returns `{counted: true, instanceId: null}` for a
stack top with no `instanceId`, and its only caller gates the increment on an
equality that `null` can never satisfy (`prev.stack.at(-1)?.instanceId ===
instanceId` is `undefined === null`) — so the counter never moves. Unreachable
while every stack item is minted with an id. **The write ordering is NOT part
of this**: an earlier draft of this note added "while the ref is written before
the guard", which is not true of the tree — `Tabletop.jsx`'s `noteSpellStop`
returns on `!counted` first and writes the ref after. Trimmed in the third
0.9.2 fix pass so nobody goes hunting for a bug that is already right.

### N7 · A pod's trigger noise is uncapped and the knob has no owner
The opponent-spell cap was narrowed twice against §5's "an opponent's OBJECT":
an ability is outside it, and so is a counter-war over your own spell.
Upkeep/ETB trigger noise — half of the "too eager" failure §5 exists to
prevent — now has no budget and no owner. **Note the cap binds only while
`opponentSpellCapPerTurn` is `'auto'` or a number** (`stops.js`: `capOf`).
Nothing writes a non-auto value today — there is no settings surface for it —
so two seats are safe, but "capOf returns Infinity" is not the whole reason
and should not be reused as one.

**Fourth 0.9.2 fix pass**, three corrections to the paragraph above:
* "a counter-war over your own spell" was the ARGUMENT; the code tested the
  controller alone, so any object of the human's anywhere beneath — a trigger
  or an activated ability included — exempted the whole stack above it, and
  the cap governed nothing for the height of any stack with one at its bottom.
  A routine pod state. `isBudgetedSpellStop` now requires a SPELL of yours
  beneath, which is what every comment already claimed.
* **`stops.js` has ZERO driven coverage of any kind.** All seven deterministic
  scenarios and both AI drives (`--seats 4` included) seat an AI in every
  chair, so the priority loop takes the `seatIsAi` branch and `shouldStop` is
  never called — `grep -c stops <baseline>/*.log` is 0 for all seven, and no
  `player stops: …` line can ever appear in one. `seats-stops.test.js` and
  `w3-stops.test.js` are the ONLY guard on this module, at two seats as much
  as at four. A gate that seats a real human would need a driver that answers
  prompts; there is none.
* `opponentSpellCapPerTurn` now takes **`'unlimited'`** (`SPELL_CAP_UNLIMITED`)
  as well as `'auto'` and a non-negative integer. Above two live seats there
  was previously no value meaning "no cap" at all: `Infinity` is not an
  integer, so `normalizeStops` rejected it and fell back to `'auto'`, which is
  1 there. `Infinity` is now accepted and rewritten to the string sentinel,
  because `JSON.stringify(Infinity)` is `null` and the stored blob has to
  survive the round trip. 5A's control needs this option.

Also corrected in the tree: a comment beside the cap-of-0 reason string
claimed the old wording "reached the table's auto-pass trace". No `stop: false`
reason reaches anything — `Tabletop.jsx` renders `s.reason` in one place,
inside `if (s.stop)`, and `playerStoppedIn` reads `.stop` and drops the object.
The reason strings are written for 5A and for the reader of the file.

### N8 · The 1-in-8 pod stall
`MAX_MS=900000 drive-aivai.mjs --seats 4 …` failed once in eight runs at an
earlier wave-4 commit: `{"phase":"untap","active":"player","prio":null,"stack":1}`
after a seat was eliminated — a stack object surviving into `untap` with
nobody holding priority. Not reproduced since: every four-seat run from the
wave-5 prelude through 0.10.1 (13 practice runs and the
one live-model game) reached GAME OVER with zero stalls. Its likely home
was the queue nobody was scheduled to run, which the prelude fixed
(`fa13085`); the evidence is the runs, not a proof.

### N9 · The villainous walk's parked prompt is invisible to `dropRequestsFor`
It rides the `choicePrompt` in component state, not a `PENDING_REQUEST_SLOTS`
slot, so a departure cannot prune it — and a `closePromptsFor` that closed it
would strand the stack item with `isBrainstorming: true`.

### N10 · `theSeat` mixes prose and labels, and the mirror cannot swap it back
**New in the fix pass.** `theSeat` (`src/engine/resolution.js`) gives `player`
and `ai` a PROSE form (`the player`, `the AI`) and every other seat a LABEL
(`AI2`). The fix pass made `swapLogLine` relabel `the AI` correctly for any
pair naming `ai`, which is every pod AI decision. **The `the player` half is
still wrong**: `\bPLAYER\b` is case-SENSITIVE, so under a pair like
(ai2, player) — the pair the auto-answer builds via
`chairView(real, seat, 'player')` — the lower-case prose survives and names
the human seat, which did not act.
It is **not fixable in `swapLogLine`**: a pair where one seat has two surface
forms and the other has one admits NO involution, whichever way it is mapped.
The fix is to make `theSeat` emit labels in a pod. That moves pod log strings
broadly and wants its own step. A KNOWN-WRONG negative control is asserted in
`engine/__tests__/mirror-legacy-prose.test.js`, so the day it is fixed the
test fails and says so.

### N11 · Smaller, all pod-only or latent
* `attackDefault.sticky` has no per-creature override — once the tick is on,
  the next Swords click silently takes the remembered defender. Two seats
  never reach it (`rows.length` is 1).
* `GameOverScreen`'s `mySeat` prop exists but Tabletop never passes it, so the
  highlighted row is still effectively `'player'`.
* The keep-sacrifice log line has two formats: `PLAYER sacrifices 1
  creature(s).` at two seats vs `PLAYER sacrifices "Wall of Blossoms".` in a
  pod.
* `dropRequestsFor`'s docstring promises a drop it does not deliver to a
  caller that has not stamped the elimination: the request is RE-PARKED. Fix
  the docstring or filter the seat by name.
* `CHOOSE_PLAYER`'s two arms default `rest`'s controller differently (batch
  controller vs the chooser). They agree only because the emitter sets them
  equal (`abilities.js` sets `mut.controller` to the batch controller); pick
  one and say which. **The consequence, measured in the second fix pass of
  `fe34490` (verifier P6b):** the resumer's departed-chooser arm keys on the
  CHOOSER, so a hand-written batch whose chooser has left but whose batch
  controller is a live OTHER seat drops that live seat's own tail. Not
  production-reachable (the emitter's equality, plus `CHOOSE_PLAYER` sitting
  on `aiValidation.js`'s model deny list). Pick one when this is picked up;
  the DISCARD itself is deliberate and is recorded in §7.
* `chosenSeatFor`'s STAMPED arm refuses on `isEliminated`, so a stamp naming a
  seat the state does not seat AT ALL (`'ai2'` on the seatless two-key
  fixture) is now honoured and the caller reads zones that do not exist —
  where before the second fix pass of `fe34490` it refused with the false line
  `AI2 has left the game`. Both readings are wrong for that shape; the arm
  keeps the rule the other five arms use rather than growing a sixth. No
  shipped path reaches it: a production state always carries `turnOrder` and
  always seats a stamped seat. Recorded in the wave-5 verification of
  `93440fc` (P3), which corrected that commit's claim that the change "can
  only ever make a seatless fixture read as it did BEFORE `fe34490`" — for
  this arm it does not; it moves the shape to a state it was never in.
* `aimSeats` (`polarity.js`) never checks the CONTROLLER's own liveness,
  though its docstring says "the LIVE seats".
* The scoop confirm still reads "Scoop — concede this game to `<persona>`?"
  at any table size.
* `stampEntering`'s `asEntersAnswer` parameter has **no production caller** —
  only a test sets it. Kept because it is the second conjunct of the gate that
  keeps `pendingAsEntersChoice` from parking for a non-human seat. Do not
  read it as a live path; the docstring now says so.

### N12 · A Saga's recurring lore counter goes on one step early
**Two-seat reachable, cosmetic, and deliberately NOT fixed in 0.9.2.** CR 714.3c
puts it on "as a player's precombat main phase begins"; this engine's sweep
(`Tabletop.jsx`, the `normalizeStep(...) === 'draw'` latch) runs as the DRAW
step ends. Visible in the pinned `saga-chapters` capture: the lore line and the
chapter's whole resolution sit between `entering DRAW Phase` and `entering
MAIN1 Phase`. Found in the third 0.9.2 fix pass while correcting the Saga rule
citations, which were wrong in eight places (714.2 is the chapter SYMBOL
keyword; the first counter is 714.3a and the recurring one 714.3c). **Moving it
moves that scenario baseline**, which is why it is carried rather than fixed on
the way to a tag: it is a one-line condition plus a re-baseline of seven logs,
and it wants its own change. Harmless in this engine's step model — nothing is
castable in the window it moves through — but it is a deviation, and the call
site now says so instead of citing the wrong rule at it.

### N13 · `d7e01cd`'s P1 is a guard over an UNREACHABLE branch — the record, corrected
**Written by the wave-5 verification of `d7e01cd` (item 1 of the list above).**
The commit is behaviourally right and its guard stays; what was wrong is the
story told about it, and this project reads commit records as fact.

`d7e01cd` justified the empty-batch guard in `keepSacrificeSettle`
(`src/engine/resolution.js`) with an elimination sequence: four seats, the walk
parks on the human with `remainingSeats: ['ai','ai2']`, ai and ai2 leave, then
the human leaves, and `dropRequestsFor` → `continuePast` settles nothing and
logs a line ending at the colon. **The engine cannot perform that last step.**
`dropRequestsFor` is reached only through `settleDepartedSeat`
(`elimination.js`), whose callers are `eliminateSeat` and
`sweepEliminatedSeats`, and every route in refuses to take the table below two
live seats (`live.length - losers.length < 2`; `concedeSeat`'s and LOSE_GAME's
`others.length >= 2`). For the "each opponent" arm the audience IS the
controller's live opponents, so losing the whole audience leaves one seat —
the game-over path, which never calls `dropRequestsFor`. Measured at HEAD:
eliminating ai then ai2 off the parked walk leaves the request alive with
`remainingSeats: []`; `sweepEliminatedSeats` on `playerLife: 0` returns
`changed: false`; `concedeSeat(s, 'player')` returns `gameOver` with
`pendingKeepSacrifice` still set and **zero** Birth trigger lines. The walk in
that configuration settles never — not once with a colon line.

**The surface the guard actually stands over** takes no elimination at all: the
rung filters its audience on `isSeatId && !isEliminated`, while `apnapSort`
filters on `apnapOrder`, i.e. on `turnOrder`. A `subjectController` stamp — read
unvalidated — naming a seat id that is not at this table passes the first
filter (`seatOf` falls back to a default record for an unknown id) and is
dropped by the second, so the walk settles an empty batch INLINE, at any table
size. Now pinned at two and four seats, and both pins fail if the guard is
reverted to `clauses.join(' ')`. Unreachable in the shipped build too —
events.js stamps `event.controller`, always a seat in `turnOrder` — so nothing
was changed; the comment at the call site and the test block now say which
shape is which.

**The empty-batch guard's unreachability rests on caller discipline**, which
round 3 left implicit and the fourth round measured. `eliminateSeat` is
EXPORTED and carries no live-seat-count guard of its own; only its two
non-test callers do (`concedeSeat`, `resolveGameEffect`, both on
`others.length >= 2`) plus `sweepEliminatedSeats`. Calling `eliminateSeat`
directly on a parked four-seat walk — ai, then ai2, then the human — DOES
reach the empty batch and logs `[Trigger] "Birth of the Imperium": there is no
player to sacrifice anything.` The conclusion above holds today; a third caller
that forgets the count is what the guard covers. Recorded beside the guard,
no code change.

#### N13a · …but P2's story was wrong too, and P2 is a LIVE fix (fix round 4)
Round 3's whole thesis was "the guard was right, the story about it was not",
and it then shipped a second wrong story about the OTHER half of the same
function. Four places asserted that the settle's departed-seat filter is
exercised only by hand-stamped states — `resolution.js`'s "which is why
nothing was observed" and its "this line is also PLAN-MANDATED",
`seats-multi-audience.test.js`'s "UNIT pins … not reproductions of a reachable
pod", and this entry's own "plan-mandated, not a courtesy". **All four were
false: a four-seat MULTI-LOSER SWEEP builds that state through the shipped
API.**

`sweepEliminatedSeats` (`elimination.js`) stamps EVERY loser, departs them all,
announces, and only THEN runs `settleDepartedSeat` per loser — so when the
parked human and an already-answered seat lose in the SAME sweep, the first
`settleDepartedSeat` → `dropRequestsFor` → `continuePast` settles the batch
while the CO-LOSER is stamped eliminated and STILL PRESENT in `answers`
(`continuePast` prunes only the departing seat's own entry).

Repro, measured at `842b8fd`: four seats, `activePlayer: 'ai2'`, Birth of the
Imperium chapter II controlled by ai3 → audience `['ai2','player','ai']`; ai2
answers by policy, the human parks with `answers: [{ seat: 'ai2', answer:
['ai2_b1'] }]` and `remainingSeats: ['ai']`; then
`sweepEliminatedSeats({ ...parked, playerLife: 0, ai2Life: 0 })` is ALLOWED
(live 4 − losers 2 = 2) and departs `['player','ai2']`. With the filter the log
reads `[Trigger] "Birth of the Imperium": AI sacrifices "AI Beast 1".`; delete
`if (isEliminated(state, seat)) continue;` and the same call reads
`[Trigger] "Birth of the Imperium": AI2 controls 0 creature(s) — nothing is
sacrificed. AI sacrifices "AI Beast 1".` — a seat that has left the game named
in a log line, against CR 800.4a.

So `d7e01cd`'s P2 was a **live defect fix on a reachable four-seat path**, not
a courtesy and not merely a plan mandate (it is that as well). The
reproduction is now the first test of the fix-round-4 block in
`seats-multi-audience.test.js`, driven end to end through the elimination API
with nothing hand-stamped, and it fails if the filter is reverted. The plan
mandate stands unchanged: the 4B test list asks for "an eliminated seat
mid-walk is skipped by `dropRequestsFor` and the settle excludes it", the step
shipped the first half only, and `d7e01cd` closed the second.

### N14 · `resumeRequest` is re-entrant — it settles twice, and the second settle CAN sacrifice a second permanent
**Found by the same verification; `src/engine/requests.js` with its call site in
`Tabletop.jsx`, NOT `d7e01cd`'s file, and pre-existing.** Calling
`resumeRequest` twice with the SAME parked request object settles the batch
twice: `releaseSlot` clears the slot, but nothing marks the request itself
spent, so the second call writes a SECOND `[Trigger]` event and runs a second
`applyMutations`.

**Corrected in fix round 4 — the first write-up of this entry undersold it.**
It said "in both boards tried (two and three creatures a seat) the second event
moved no card … not (in these shapes) a double sacrifice", blaming board depth.
**Board depth is not the variable; the ANSWER is.** The parked seat's answer is
supplied fresh by the caller on every `resumeRequest` call, so two calls
carrying DIFFERENT answers sacrifice twice. Measured on the exact
two-creatures-a-seat board this entry named (four seats, Birth chapter II
controlled by ai3, `activePlayer: 'ai'`):

    resumeRequest(parked, req, ['player_b1'])  → playerGraveyard ['PLAYER Beast 1']
    resumeRequest(that,   req, ['player_b2'])  → playerGraveyard ['PLAYER Beast 1','PLAYER Beast 2']
                                                 playerBattlefield []

— the human's whole board gone to a single "sacrifices a creature" trigger, and
the second log line reads `… PLAYER sacrifices "PLAYER Beast 2".`, not the
harmless "nothing is sacrificed" the old text promised. Only the SAME answer
twice moves no card, which is the case the fix agent happened to measure. Read
this as a **double sacrifice**, not as a duplicated false event.

It belongs to whoever owns the call site — `Tabletop.jsx` — and the 0.9.2
triage already paid for one StrictMode double-fire elsewhere (`c41bef5`),
so it is a real candidate rather than a theoretical one; neither 5A nor 6A
took it, so it is open at 0.10.1.
Both halves (different answer, same answer) are now pinned as a **defect**
characterisation in the fix-round-4 block of `seats-multi-audience.test.js`;
whoever fixes `resumeRequest` deletes that pin and says so.

---

## 4. Traps — the standing set, plus 0.7.20's

The standing set all held: memory-claims are not facts; run the FULL suite
after touching a shared list; build-measure-claim; teach the report in the
same commit (**at card AND ability level** — ZG moved the card count and not
the ability rows until the per-ability arm was taught too); gate on lint's full
output; anything electron-builder reads has no local gate; the suite is green
against a broken app, so load the page; `git add -A` is not review; never read
`.scryfall-cache` at run time in a test — `real-cards.js` is for that (Kefka
was added from the app's own captured card data because the deck loader
resolves it by flavor name and the cache never held it); a fixture that is not
verbatim proves nothing.

New in 0.7.20, each earned:

- **A STOP THE LOOP ANNOUNCES CAN STILL BE WALKED OVER BY A TIMER.** The combat
  auto-advance effect ticked past beginning of combat 350ms after «player
  stops» was traced. Every step-walking timer must ask `shouldStop`. Found only
  by driving; the suite cannot see an effect.
- **`toCount('X')` IS THE STRING 'X'.** `-(toCount(m[1]) ?? 1)` is NaN, and the
  emitter's finite guard turns NaN into silence — the whole clause vanishes
  and the card reports success. Carry 'X' and let the pre-scan refuse.
- **THE MAY-HANDLER RUNS BEFORE THE TEMPLATES.** A template anchored on
  `^you may …` never sees the sentence; write `^(?:you may )?…` and decide
  whether the atom is a real decision (most are) or permission (Explore).
- **A STOP SETTING IS A PREFERENCE ABOUT EMPTY WINDOWS.** With the main-phase
  toggles off the loop passed the player's own main phase away. Any new
  turn-based window must ask `turnActionAvailable` before the toggle.
- **A COLON INSIDE QUOTES IS NOT A COST COLON.** Both clause splitters refused
  Imprisoned in the Moon's and Chromatic Lantern's sentences as activated
  abilities for years; they mask quoted text now. Any new splitter must too.
- **NEVER `pkill -f` OR `pgrep -f` A PATTERN IN YOUR OWN COMMAND LINE.** It
  matches the shell running it and kills it (exit 144) — twice this session,
  once mid-commit. Kill by pid from `ss -ltnp` (the listening port).
- **A COMPILED TRIGGER RESOLVES INLINE, NOT ON THE STACK.** A test asserting
  "the trigger is on the stack after declaration" was wrong for a readable
  trigger; assert the effect's ORDER against the declaration instead.
- **THE PER-CARD JSON DIFF IS THE INSTRUMENT, NOT THE HEADLINE.** `perCard`
  rows carry `served/total/by` per ability. Diffing them against a worktree at
  the parent commit takes one command and names every regression.

New with wave 0's integration, each earned:

- **`coverage-diff` JUDGES EACH ROW BY WHAT THAT FILE CARRIES.** `perCard[].bucket`
  exists only in JSON written by the post-wave-0 `coverage-report`; a row
  without it is judged "any ability served", so a pre-wave-0 `before.json`
  against a post-wave-0 `after.json` reports dozens of card "regressions" on
  identical totals. Regenerate both files on trees that carry the bucket, or
  strip it from both (the wave-0 control: 0 regressions on all three corpora).
- **THE TREE MUST NOT MOVE DURING A CAPTURE.** A commit landing in the
  checkout mid-run makes vite reload with `main.jsx?t=<stamp>` on the script
  tag, which `normalizeDom` keeps — one DOM dump of the wave-0 baseline
  differed by that token alone (the `.log` files were unaffected). Start the
  server on the commit being measured and let nothing write into the checkout
  until the run ends.

---

## 5. The sweeps

**Per-card coverage diff** — any change to a template, a shared filter, a
registry `match` or the report itself:

```bash
git worktree add /tmp/wt-prev HEAD~1
ln -sfn "$PWD/node_modules" /tmp/wt-prev/node_modules; ln -sfn "$PWD/.scryfall-cache" /tmp/wt-prev/.scryfall-cache
cp deck-playtest.txt /tmp/wt-prev/
(cd /tmp/wt-prev && node scripts/coverage-report.mjs --top 2000 --json /tmp/base.json)
node scripts/coverage-report.mjs --top 2000 --json /tmp/new.json
# then diff perCard rows by (deck, name): served up / down / `by` changed
```

**Routing / compile sweep** and **behaviour sweep** — unchanged from 0.7.15
(compile all cached cards before and after; drive the chooser over fixture
boards and diff).

---

## 6. You can play the game yourself. Use it.

**Without the browser extension:** launch `google-chrome-stable --headless=new
--remote-debugging-port=9222 --user-data-dir=<scratch> http://localhost:5173/`
against `npm run dev`, and drive it with a 25-line Node script over the
DevTools WebSocket (`Runtime.evaluate` with `awaitPromise`). Seed
`localStorage.ai_config` with `{provider:'practice'}` and the two deck keys,
click "Start match" and "Keep Hand", then `await window.__chuckle.do.load(spec)`
for any board. That is how every drive this release was done; the extension is
optional.

**The harness.** `window.__chuckle.do` is DEV-only: `playLand`, `cast`, `pass`,
`nextStep`, `activate`, `payCost`, `choose`, `mark` (the Swords button),
`confirmAttackers`, `attack(...names)` (marks and declares in one action),
`prompt()`, `load`. `window.__chuckle.state` is live; `window.__chuckleTrace`
is the priority loop's last 60 decisions and is the only way to tell a stop
from a hang.

**Combat now:** step into `beginCombat` (it holds when you can crew or
animate), then `declareAttackers` owes its declaration first — `cast` and
`activate` are refused with the CR 508.1 rule until `confirmAttackers()` or
`nextStep()`. After the declaration the step is an ordinary priority window.
Then "AI Declare Blockers" and "Resolve Damage & Clash" as before.

**Four things that will bite you:** the tool timeout is shorter than an AI
turn (fire-and-forget and poll); a mana-payment modal blocks everything
silently; a `pendingDiscardRequest` is a BrainstormModal (click the card, then
the "Discard (n / n)" button); restart the dev server before any UI A/B.

---

## 7. Known-and-deliberate, so nobody "fixes" them

- **A compiled batch's `payload.rest` is DROPPED when the seat that must
  CHOOSE has left the game**, with the line `… has left the game — no player
  is chosen; the rest of the effect goes with it.` Decided in the fix pass of
  `fe34490` (verifier P2) and pinned at four seats and at two. `fe34490`
  applied the tail, which re-entered `applyMutations` with a corpse as its
  controller: a `CHANGE_LIFE {target:'player',-50}` tail took a departed
  seat's life 40 → -10 AFTER its `=== PLAYER leaves the game (life) ===` line
  (and `standingsFor` reads life LIVE at game-over time, so the final
  standings — and wave 5's scoreboard matrix — printed a total that seat never
  had), and a `DRAW_CARDS {controller:'player'}` tail stamped
  `playerDeckedOut` and logged a game-loss line on a seat already stamped
  `eliminated`. It is ONE effect with ONE controller and that controller is
  gone; "apply the parts that do not name the corpse" is the per-mutation
  seat-guessing that produced the bug. The same rule holds at all four
  departure arms. Not a lost mutation to go hunting for.
- **A transformed permanent keeps its printed image and menu**; only the engine
  knows it is a land now. The fan's red badge is the cue. A "transformed" chip
  on the card is a reasonable next UI touch.
- **The AI's declare-attackers window stays turn-based for the whole step**
  (`hasTurnBasedAction`, `side === 'ai'`). Its queue owns it; flipping it
  mid-queue would let the loop pass for the AI while it is still deciding.
- **"Whenever one or more creatures die" fires per death** — every corpus card
  printing it carries "triggers only once each turn", which makes that exact.
- **Scan-mode stacked triggers are not once-per-turn stamped**; no printed card
  pairs the rider with an upkeep or end-step trigger.
- **The AI's any-target spell goes face** (the E7b policy), including Lightning
  Bolt. A smarter policy is a ranking problem, §2(b)'s.
- **Serra's Emissary** refuses its as-enters choice on purpose (0.7.9 X2).
- **Transform does not exist.** Kefka's `{8}` ability stays partial.
- **Colour is dropped from animation** (manlands).
- **`unblockable` is granted by the compiled rung but is NOT in
  `GRANTABLE_KEYWORDS`.**
- **Mass bounce is unshipped on purpose**, behind ranking.
- **The provider reasoning parameter is deliberately unset.**
- **The first mulligan is free** — a Commander house rule, symmetric.
- **Cascade, Demonstrate and Replicate have no server.**
