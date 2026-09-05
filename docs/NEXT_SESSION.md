# Next session — start here

**Written 2026-09-04 at v0.9.2 "Pods (practice)", and amended the same day
when wave 5 was STOPPED after its prelude.**

This is a handoff, not a roadmap. `docs/PROJECT_STATE.md` is the standing
snapshot and §5 the roadmap. Delete or rewrite this at the next release.

---

## 0aa. START HERE: wave 5 is MERGED — 0.10.0 "The Pod" is at HEAD; wave 6 is next

**The pod is a product.** Wave 5's three steps (5A the table, 5B the home
screen, 5C the documents) merged on 2026-09-05 with `--no-ff`, every gate
green on the merged tree, and the integrator's `chore: 0.10.0` commit bumped
the version. Nothing is half-merged, no branch is orphaned, no worktree
survives. The owner tags THIS commit as v0.10.0 (the gitgud release memory:
build locally, explicit refspecs only).

**Measured on the merged tree, not recalled** — suite **4755 passed + 1
expected fail, 291 files** (4747 + 1 on the prelude; 15 skip without
`.scryfall-cache/`); lint 0 errors and the 2 standing `exhaustive-deps`
warnings, now at `Tabletop.jsx:1017` and `:1848`; `vite build` clean; the
seat-ternary allowlist 36 → **33** (Tabletop 23 → 20), capitalised 0; the
seven deterministic scenario logs **byte-identical** to the prelude's
`fixpass-0902-base` capture and the seven DOM captures differing in exactly
two ADDITIVE hunks each (the speed control's `data-cm-speed` root with its
three `data-cm-speed-option` buttons, and the footer's build-date text);
coverage **0 regressions and 0 gains** on all three corpora (presets
427/553 · 766/1015, top-1000 736/1000 · 1319/1781, merged 270/310 ·
471/577); the two-AI drive GAME OVER in 30 s and 40 s (0 stalls, 0
refusals); **the four-seat pod GAME OVER twice** — 90 s (`player:life`, AI3
and AI left) and 62 s (`ai2:life`, AI and PLAYER left), every §11.4
criterion, 0 refusals, the chat audit under the §10.4 caps in both (max 1
reply per seat per round, max 2 reactive per round); the home-screen E2E
(`--e2e-home`) to turn 2 in 9 s; the three pod fixtures driven at 'instant'.

**The baselines for wave 6** are the captures the integrator took on the
`chore: 0.10.0` tree: the seven scenarios' `.log` and `.dom.html` in the
`<0.10.0 sha>-wave6-base` directory and the three coverage JSONs
`<0.10.0 sha>-{presets,top,merged}.json`, both in the session's untracked
working area (never a path in a tracked file). The DOM half is
byte-stable across sessions except the footer's build-date text.

**What the merge found.** One step came in with an unresolved verdict: 5B's
`--chat-audit` asserted the §10.4 caps over `chatAudit.turns[t][seat]`, the
count of EVERY line kind, so a compliant four-seat game failed on its
greetings and play lines. Fixed in two driver commits (`4051782`,
`6a1406f`): the caps are read from `kinds[t][seat].reply` and
`reactive[t]`, the per-round table is printed, and the table cap is
asserted only above two seats — `talkAllowance` switches it off at a duel
(one reply each plus the once-per-turn taunt is the 0.2.2 game). Note for
anyone reading the audit: a `turn` there is the engine's `turnNumber`, the
ROUND, so the caps bind per round.

**Carried into wave 6**, in the order a player would notice:

- **6A's budgets are unmeasured.** `window.__chuckle.perf` reports renders
  per lane and `perf.commits`; the four-seat drive at GAME OVER showed
  ~35 % of commits skipped per lane by the memo. The two render budgets
  (a pass-priority commit under 16 ms with 100 permanents at 1512×900; a
  round of four seats under 1 s of main-thread time) and the pacing budget
  (a round of three AI turns not involving the human ≤ 30 s at 'brisk')
  are 6A's to measure, with folded no-response passes (`foldPasses`) as the
  road to `INSTANT_MS = 0`.
- **A pod's upkeep/ETB trigger noise is still uncapped** (N7 below); the
  knob has no owner.
- **The scoop confirm** keys its pod wording on `liveSeats(...).length > 2`
  rather than the seated table, so a four-seat pod worn down to two live
  seats gets the duel's "concede to <persona>" text (5A verifier, cosmetic).
- **The pass-order strip renders a departed seat as a greyed dot**
  (`.pass-order-dot.is-out`, opacity 0.2) where §10.2 said one dot per LIVE
  seat — accepted at the merge as not a lie; change it or document it.
- **The DEV `load()` mid-AI-turn** raises one spurious digest toast (the
  digest effect keys on `activePlayer` changing while the previous seat was
  an AI). DEV-only; a resume mounts Tabletop fresh.
- **`Cannot update a component (ToastHost) while rendering a different
  component (Tabletop)`** is logged during driven games — on the prelude
  too, so pre-existing; a standing setState-in-render worth a ticket.
- **The two-seat HOME SCREEN is not pixel-identical**: the seats/presets
  strip (`data-cm-pod-strip`, 44 px) is one additive root that moves the
  two panels down 56 px. §10.5 mandates the control on the two-seat screen;
  recorded as a design consequence, not a defect.
- **The live-model pod** (§11.4 item 5, `--capture`, the call ceiling per
  turn) is 6B's, untouched by wave 5.

**Launching wave 6.** 6A then 6B, SEQUENTIAL (both touch Tabletop; 6B
rewrites this file). The gates are the standing ones plus the drives; the
deterministic log diff must stay EMPTY against the wave-6 baseline and the
trace line count must equal the pass count in the four-seat drive (folding
keeps the capture — §0.4 M25). `git update-ref refs/remotes/origin/main
HEAD` before launching anything that uses a worktree. Re-measure the suite
first.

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
(81.6%); presets **427**/553 cards · **766**/1015 abilities; top-1000
**736**/1000 cards · **1319**/1781 abilities. Suite: **4755 + 1 expected
fail, 291 files** on the 0.10.0 tree (the wave-5 merge; 4747 + 1 on the
prelude `8f8750e`, 4652 + 1 at the 0.9.2 tag) — but see the cache note
below. Lint: 0 errors, 2 standing warnings (`Tabletop.jsx:1017` and
`:1848` at 0.10.0; 875/1633 on the prelude, 843/1560 at 0.9.2). `npx vite build` clean. **Measured
on the 0.9.2 tag tree `462dad1` by the tag-readiness pass, not recalled**, and
all three coverage corpora diffed 0 regressions / 0 gains against the wave-4
merge. The four driven gates on the same tree: all seven deterministic
scenarios byte-identical in BOTH `.log` and `.dom.html`; the two-AI drive
`GAME OVER player:life` in 49 s with 0 stalls and 0 refusals; the four-seat
pod `GAME OVER ai3:life` in 77 s with all 12 §11.4 criteria `[ok]` (ONE run —
the drive shuffles real decks and HAS been seen to fail; see below), 2 seats
leaving mid-game and 0 stalls. **Diff per card** with
`scripts/coverage-diff.mjs` against the JSON you saved before touching
anything.

> **The suite baseline assumes `.scryfall-cache/` is present.** It is
> gitignored, like `deck-playtest.txt`, so on a clean checkout **15 of the
> passes become SKIPPED** (4740 + 1 + 15 at 0.10.0; 4637 + 1 + 15 at 0.9.2),
> still 291 files. Every one
> of the 15 is `zg-compound-self-dies > ZG — real-cards.js matches live
> Scryfall > <card> is verbatim`, which reads the cache at run time and skips
> without it (`SCRYFALL_CACHE_ABSENT=1 npm test` forces that path
> deliberately). Both numbers were measured in the same session, on the tag
> tree. **A 15-test shortfall against 4652 is the missing cache, not a
> regression** — check for the skips before hunting one.

> **The merged corpus is `deck-playtest.txt --merge`, NOT `--presets --merge`.**
> Run the wrong one and `coverage-diff.mjs` reports ~239 "cards only in
> before" and ~400 "only in after" **and still exits 0** — a headline that
> looks catastrophic and means nothing. A verifier lost a run to this.

**What 0.9.2 shipped:** seat-model wave 4 — the four-seat practice pod plays
at the TABLE. Combat per defender and per step in the UI (the attack modal
lists every legal defender and stamps it; each attacked seat blocks in its
own APNAP window; an illegal block is refused with the CR in the log and on
screen; damage applies one step at a time against the post-SBA state), the
seat that leaves including the human's (spectate or end, one prompt-closing
list, standings on the game-over screen), the rungs that WALK collecting in
APNAP order and settling once, table talk and pacing as pure modules
(`services/pacing.js`, `services/tableTalk.js`), and the human's stops on
three opponents' turns. Plus the owner's own reported bug from a live 0.9.1
game: the token mint never went through the battlefield-entry funnel, so a
token copy of Roaming Throne was never asked which creature type it is — and
four more entry duties a token silently skipped went with it (`stampEntering`
is now the one chain both paths call). 
**The four-seat drive is NON-DETERMINISTIC.** It shuffles real preset decks,
so its winner, its wall time and which seats leave differ every run — the
figures recorded here are one run, not a pin. Do NOT parallelise it: two pods
driven side by side fail inside `__chuckleSeatPod` with "Some card names
could not be matched", which is concurrent Scryfall resolution losing, not a
product defect. Serialised, nine consecutive runs passed 9/9 — **but that
sweep was taken before the second failure mode below was known, and an
independent five-run sweep on the first fix pass's tree failed 1 in 5.**
Treat any run count here as evidence about the tree it was measured on and
nothing more.

**The failure this paragraph used to call undiagnosed is DIAGNOSED AND
FIXED** — the 0.9.2 fix pass, in `services/dummyAi.js`. On the 0.9.2 release
tree the drive broke twice on "no validator refusal but the known one",
refusing `CAST_SPELL: "Dwynen's Elite" can't be targeted by the AI's "Shiny
Impetus"` (the Aura branch of `aiValidation.js`, `ai2` acting at T4 main2).
Two horns were offered and the second was labelled "(harmless)". **The first
horn is refuted and the second was not harmless.** `computeStatics` is
seat-transposition-safe: it scopes every anthem to its own seat's field and
writes an attach grant onto the HOST's record keyed by `instanceId`, which
`swapSeats` never rewrites — `computeStatics(viewFor(state, s))` serialises
identically to `computeStatics(state)` at every seat. The cause was
`bestAuraHost`, which filtered candidate hosts by `canEnchant` alone.
`canEnchant` answers "is this a legal HOST for this enchant scope?" and says
nothing about TARGETING, so the actor proposed a shrouded host the validator
was guaranteed to refuse — and a refused cast costs the seat its WHOLE
decision cycle, because one spell is planned per cycle and the
activated-ability rung is gated on nothing having been cast. The Aura stayed
in hand, stayed the cheapest affordable candidate, and was re-proposed every
main phase for the rest of the game: the "buried card" defect 0.7.14 fixed
for instants and 0.7.15 ZL fixed for the modal rung and the removal
responder. It was never pod-only — it reproduces with `player`/`ai` alone,
and 3C widening `theirs` from one opponent's field to three is only what made
a pod reach it. `bestAuraHost` asks `canTarget` now, and
`seats-dummy-ai.test.js` pins it at two seats and at four.

**Do NOT widen `KNOWN_REJECTION_RE` in `scripts/drive-aivai.mjs` for that
Aura-branch `CAST_SPELL` refusal.** The validator was working correctly;
allowlisting it would blind the gate to the genuine Aura-branch
misattribution it exists to catch. "Roughly one run in two" was never the
rate either — it was two observations, and the nine-run sweep above was taken
on the UNFIXED tree. That is exactly why this had to be pinned at the unit
level rather than chased through the gate. Re-run the drive before treating a
single failure as a regression, and record which run you are quoting.

**THE SECOND FAILURE MODE OF THE SAME CRITERION — found by the adversarial
verifier of that fix pass, closed by the 0.9.2 SECOND fix pass.** Five serial
runs of the gate on the first pass's tree: four passed 12/12, one failed
11/12 on "no validator refusal but the known one" — and the offending lines
were the practice actor's *known* `ACTIVATE_ABILITY` refusal
(`"Chittering Witch"'s ability targets creature, and no target was named.`),
which the driver deliberately allowlists. It failed on the SEAT LABEL alone.
Three legs, all fixed: (1) `dummyAi`'s `pickAbility` proposed every
single-target activated ability with no target — an activation
`aiValidation` is guaranteed to refuse (CR 601.2c), the same "the actor
proposes what the validator must refuse" class as the Aura branch, for
activations rather than casts. `engine/sequencedTargets.js`'s
`aiSingleTargetFor` now aims it (harm at the opponents, a gift at its own
board, a printed restriction outranking both, ward withheld) or HOLDS it.
Exactly four abilities in the 765-card corpus can reach that rung, and none
is in any of the seven scenarios. (2) `Tabletop.jsx` hard-coded `AI` into the
refusal line for every seat — and because that write went through the
auto-answer's LENS, an `ai2` refusal could arrive in the log as
`Rejected PLAYER action`. It is written through the acting seat's own
transposition now (`noteRejection`). (3) `KNOWN_REJECTION_RE` matched only
the literal `AI`; it is seat-agnostic now, because whether that refusal is
benign has nothing to do with which seat proposed it — and with (1) closed it
is a backstop that should never fire. Pinned in `seats-dummy-ai.test.js` (two
seats and four) and `tabletop-seats-source.test.js` (both ends of the
component/driver contract).

**The four-seat drive is a GATE from
this release on** and passed twice at the merge (65 s and 67 s, every §11.4
criterion), as did the DOM-driven three-seat E2E with a human in the chair.

> **SAY THIS BEFORE ANYTHING ELSE ABOUT 0.9.2: the tagged build cannot seat
> a pod.** `window.__chuckleSeatPod` lives behind
> `if (!import.meta.env.DEV) return undefined;` and there are no home-screen
> pod controls until 0.10.0, so in a packaged AppImage a four-seat game is
> unreachable — no error, no hint. And even on a dev server the table renders
> only TWO lanes (`<SeatLane seatId="ai">` is hardcoded in `Tabletop.jsx`), so
> a human in a four-seat pod never sees `ai2` or `ai3`: they play, block,
> attack and lose in the log and the combat banner with no board, no
> nameplate and no life total. 0.9.2 is an under-the-hood release for a
> two-player player plus a pod a developer can drive. Do not describe it to
> the owner as "you can play a four-player game now".

**What wave 5 must do FIRST, before it builds anything.** *(DONE — the
prelude `8f8750e` verified the six commits and fixed what it found, and
wave 5 itself has merged; kept as history.)*

*(1) Adversarially verify six commits.* The verify/fix loop always leaves its
LAST fix unverified — the fix lands, the verifier that would have caught it
has already run. Four of these merged on a reviewer's word alone and two have
a verifier verdict of `ok: false` with problems still open:

| commit | what it touched |
|---|---|
| `cff821e` | 4A — a refused block reaching the screen; `d.block` picking two seats |
| ~~`d7e01cd`~~ | 4B — a settle with nothing to settle; never naming a departed seat. **VERIFIED TWICE**: the code is right both times, the record was wrong both times — the empty-batch guard is not reachable the way it said (N13) and the departed-seat filter is reachable, through a multi-loser sweep, which two rounds said it was not (N13a). See §3a N13/N13a/N14 |
| `6b56a14` | 4C — the table size never guessed in silence; a ragged row saying "undefined" |
| `bf667e2` | 4D — a cap of 0 meaning what it says; a counter-war never capped away |
| `5bb24cc` | wave-3 prelude — a run owning its own LIST, not its tag; flushing a departed seat's queue. **`ok: false`, problems open** |
| `fe34490` | 3E — nobody who has left the game chooses; a Curse never enchanting a corpse. **`ok: false`, problems open** |

Wave 3 and wave 4 each began this way and each found something. Budget for it.

*(2) Read §3a below in full.* N1–N12, the carried list from the 0.9.2
hardening run, with what is proven live, what is latent and what was
retracted. N5 in particular is a precondition, not a nice-to-have: **key
`state.spellStopsThisTurn` per seat BEFORE any wave consults stops for an AI
seat**, or one seat is auto-passed by a budget another seat spent.

*(3) Then the wave-4 carried list*, roughly in the order a player would
notice:

- **Three lanes**, and the home screen's seat cards — the two items in the
  box above. `AttackLines` draws nothing for a defender with no seat anchor,
  so aiming at `ai2` gives no per-creature feedback either.
- **Wire `services/pacing.js` and `services/tableTalk.js` into Tabletop
  (5A).** `delayFor`'s `involvesHuman`/`liveSeats` are never read — the shim
  in `services/tableSeats.js` passes `involvesHuman: true` for every
  transition and exports only `['normal','instant']`, so 'brisk' is dead code
  and a pod's three AI turns run at full 'normal' timings. `tableTalk.js`'s
  resolver, caps, cooldown and `witnessFor` have NO call site at all, so
  `ai2` and `ai3` are silent; only `practicePick` is wired. `talkAllowance`
  now REQUIRES `liveSeats` and warns once if a caller omits it — pass it
  everywhere. The practice chat POOLS are still not routed through the
  resolver.
- **A settings surface for the human's pod stops (5A).**
  `endStepStopPolicy` (`'last'`) and `opponentSpellCapPerTurn` (`'auto'` = 1
  per opponent's turn above two live seats) are honoured by `engine/stops.js`
  and unreachable from the UI: a pod player gets one response window per
  opponent's turn and no way to ask for more.
- **Commit the DOM-driven three-seat E2E** (plan §11.4 item 6). It ran green
  at the wave-4 merge but only from a scratch file, so `scripts/` still holds
  drive-scenario, drive-aivai and coverage-diff and no pod E2E. It must load
  `scenarios/pod-three-seats-combat.json` in a HUMAN-seat game and assert
  through the real buttons: the attack modal lists two opponents, an attack
  is aimed at `ai2`, a block of an `ai2`-aimed attacker is refused AND the
  refusal reaches the ToastHost exactly once, both attacked seats declare in
  their own windows, damage lands per seat.
- **Add the pod fixtures** (`pod-three-seats.json`,
  `pod-three-seats-combat.json`, `pod-four-seats.json`) to
  `scripts/drive-scenario.list` so `--all` drives them.
- **Test the human-elimination path.** `seats.player.spectating` appears in
  exactly one test and `closePromptsFor` in two source pins; every driver
  seats an AI in the human's chair, which takes the `humanLeftPlaying ===
  false` branch and skips the "Watch the rest / End now" prompt, the
  eight-second default, the spectate banner and "Leave the table" entirely.
  The prompt LIST is structurally complete and pinned (the component's 24
  prompt states are exactly the 24 in `COMPONENT_PROMPTS`); the BEHAVIOUR
  has no proof. Also undriven: the human's cleanup discard, the attack
  modal's Cancel, and resuming a saved pod (sound by inspection — personas
  live in `state.seats` — but untested).
- **Six cast-time modals joined `COMPONENT_PROMPTS` carrying no `gates`
  flag**; the plan's §7 list is 24 entries now, not 18.
- **A pod's upkeep/ETB trigger noise is uncapped** and the ability knob has
  no owner.
- **The scoop confirm** still reads "Scoop — concede this game to &lt;one
  persona&gt;?" at any table size. In a pod you concede to the table, and the
  seat then leaves while the game plays on.
- **`scripts/drive-scenario.mjs` does not pin the opponent PERSONA**, so the
  seven `.dom.html` captures are byte-stable within one dev-server session
  and change wholesale — nameplate and every chat bubble — when it re-rolls
  across sessions. **Check the nameplate before investigating any DOM diff.**
- **PROJECT_STATE §3 now records wave 4's limits**, including the one place
  the villainous walk bends CR 701.55d (a pod walk that has already applied
  an earlier opponent's option and must then ask the human is re-run in
  `simultaneous` mode). The code comment used to cite a document that did
  not contain the claim; it does now.

**What 0.9.1 shipped:** seat-model wave 3 — every AI seat served by one code
path (the table routes every seat through the transposition, a seat-tagged
AI queue, every fixed delay from one table, Table Speed `instant` live), the
executor and validator addressing seats by id, the practice actor picking
whom to attack and the prompts seating every opponent, the compiler's four
audiences ("each player" includes the caster — the one visible two-player
fix, Plague Spitter), resolution asking or deciding per seat, and the
DEV-only `window.__chuckleSeatPod` entry through which the four-seat
practice pod already plays headless to GAME OVER (every §11.4 criterion, a
wave before the plan expected it) — `docs/milestones/every-seat-0901.md`.
**Wave 4 is next** (PROJECT_STATE §5): it starts by adversarially verifying
wave 3's last two fix passes (`d9f862d` 3A — the queue tag, the model-call
count, the lens refusal, the funnel keys; `98a8816` 3E — `aimSeats` as the
shared contract, a stale answer naming a departed seat, the pod-only
cross-seat pick lookup, the Burning-Rune harness case), which merged on the
integrator's review alone, and the four-seat drive is a GATE from wave 4.
Wave 3's carried items: Tabletop's remaining 26 two-seat collapses are the
combat UI, the sandbox and the dev verbs (4A/5A); `handleTaxChoice`/
`handleWardChoice` are not lens-safe (5A; the lens refuses those slots);
the GAME OVER `record('session', …)` summary is missing from both drive
captures (4C/6B); `requests.js:76`'s "unused until then" comment is stale;
the parked choice's `resumeKey` is `'choosePlayerBatch'` with
`payload.innerResumeKey: 'compiledAudience'` (Appendix C amended); the
practice actor's `ATTACK_TOKEN` keeps `'Player'` for the human chair in a
pod (3B maps it); the pod fixtures are not in `drive-scenario.list`;
`vraska` is not a persona (use `nissa`). The plan's §14.2 limits 3A
declared are in PROJECT_STATE §3 (instant = 50 ms; the free first
mulligan at every N; `drive-scenario.mjs --speed` defaults to `normal`).

**From the wave-4 verification of `98a8816` (3E's last fix pass), carried:**
(a) 3E changed TWO two-seat behaviours in the AI-vs-AI harness, not one —
Burning-Rune's split search and **Combustible Gearhulk's punisher** (the
facing seat's kind picks its arm); both are now recorded in the 0.9.1
milestone and pinned. (b) Dropping the threat ranking from `aimSeats` also
dropped the only pin on it, and the shared fixture cannot replace it: its
expected lists ARE turn order. `dummyAi` (`services/dummyAi.js`, the modal
aim) flatMaps every seat in `aimSeats` order and takes the first legal
candidate, sorting by power WITHIN a seat — so a pod practice AI aims modal
removal at the biggest creature of the seat NEXT IN TURN ORDER, not at the
biggest board at the table. That is deliberate, agreed with 3C through the
fixture and documented in `polarity.js`'s header, but **nothing asserts that
the modal aim prefers a threat**; 4C/5A should not rediscover it as a bug,
and whoever wants the threat ranking back adds it in `dummyAi`, not in
`aimSeats`. (c) `requests.js`'s "elimination.js calls this before the seat's
record is stamped" comment was the OPPOSITE of the truth and is corrected —
`stampEliminated` runs first, which is what makes the resumers' live-candidate
reads agree with the `among` prune.

**What 0.9.0 shipped:** seat-model waves 0–2 — the engine plays N seats
(priority and the turn pass around the table, APNAP walks on the event bus,
each attacker attacks one player, elimination in CR 800.4a order) while the
two-player game stays byte-identical — `docs/milestones/around-the-table-0900.md`.
The pod is not yet reachable from the home screen. **Wave 3 is next**
(PROJECT_STATE §5): it starts by adversarially verifying wave 2's last two
fix passes (`9fa0c1d` the two-seat `opponentId` fallback and the stamp
spelling, `dd9078d` a departing seat's resolving spell and the departure
order), which merged on the integrator's review alone. Wave 2's carried
items: the "attacks you" arms never fire for a mixed-defender batch (carry
`batchDefenders`); stale `attackingPlayer`/`proposedDefender` marks left by
the other combat-clearing writers (3A/4A clear them); `stops.js`'s
declare-attackers branch is still a two-seat collapse (3A); `audiencesFor`
does not `asSeat`-normalise its controller (3D/3E); the Curse/cross passes
still address a departed step owner (the rung refuses, 4B); mutations.js
carries the WIN/LOSE case body and the resolving-card disposal guard (3E
inherits); `eliminateSeat` ends in `runStateBasedActions`; the pod
fixtures are not in `drive-scenario.list`.

**What 0.8.5 shipped:** the legend rule, mana multipliers and land echoes,
Oko's +1 and −5 (the first two-spec target session), a fetched land's
triggers surviving the search completion, and the shared identity fields
the gate forced — `docs/milestones/legends-0805.md`. The tag also carries
seat-model waves 0 and 1.

**What 0.8.4 shipped:** four adversarially verified clusters — token copies
sacrificed at the next end step (The Fire Crystal, Cursed Mirror), a
permanent that becomes a copy (Thespian's Stage, The Mycosynth Gardens,
Shifting Woodland), copying a spell on the stack (Dualcaster Mage,
Reflections of Littjara, Twincast, Narset's Reversal), and winning the game,
a player's protection from everything and phasing (Mechanized Production,
Biovisionary, Teferi's Protection, The One Ring, Slip Out the Back, Talon
Gates of Madara) — `docs/milestones/ceases-to-exist-0804.md`. Each cluster
was built by one agent, refuted by another, and repaired before it landed;
the milestone doc lists what the verifiers caught.

**What 0.8.3 shipped:** clones that enter as a copy (through the entry funnel,
the player asked before the card arrives), the Enduring cycle, the beginning
of combat as a phase event — `docs/milestones/copies-0803.md`. A reported
Esix/ward interaction was a ruling: a choice is not a target.

**What 0.8.2 shipped:** board-sized mana (Nykthos, Three Tree City, Faeburrow),
tap riders (City of Brass, Forbidden Orchard), the Wild Growth bonus, the
Swords' granted protection, quoted-trigger Auras as derived host abilities,
and Phyrexian mana as the colour or 2 life — `docs/milestones/riders-0802.md`.
Next: token copies of a target / the enchanted creature, enter-as-a-copy, the
Enduring cycle, then the seat model.

**What 0.8.1 shipped:** the three reports from the first 0.8-era game (pain mana on Talismans and pain lands, Koma's modal activated ability, Curse of the Swine's X-target session) and proliferate — `docs/milestones/pain-0801.md`.

**What 0.8.0 shipped:** the AI-in-the-human-seat harness (S1–S4: seats, the
state mirror, the driver, persona character cards with SillyTavern import,
table talk between two AIs) and seven coverage clusters (S5–S11). Read
`docs/milestones/seats-0800.md` first; §2aj of PROJECT_STATE is the short
form.

**How to drive** (the automated playtester — three scripts under `scripts/`,
committed in 0.9.0 W0 0C; each prints a one-line `RESULT` and exits non-zero
on failure). Start the dev server (`npm run dev -- --port 5173 --strictPort`)
and `google-chrome-stable --headless=new --remote-debugging-port=9222
--user-data-dir=<a fresh scratch dir> --no-first-run --disable-gpu about:blank`
(`CDP_PORT`/`APP_URL` override the defaults), then:

- `MAX_MS=600000 node scripts/drive-aivai.mjs [--capture] [--dom <file>]` —
  the two-AI practice game through the real home screen to GAME OVER, one
  line per state change, the trace and the blocking prompt on a stall;
  `--capture` writes `window.__chuckle.debug.snapshot()` to
  `tmp/drives/<stamp>/latest.json` (git-ignored). About five minutes.
- `node scripts/drive-scenario.mjs --all --out <dir> [--dom] [--speed normal|instant]`
  — the seven scenarios in `scripts/drive-scenario.list`, both seats practice
  AIs, each run until the turn advanced by 2 (or the game ended, 300 loop
  decisions, 120 s), written as `<scenario>.log` (game log, then
  `--- trace ---`). The default speed is `normal` since 0.9.1 (the wave
  baselines are captured at today's timings; `instant` is for the pod
  fixtures). Two runs `diff -r` EMPTY; a step's diff against the wave
  baseline must be empty or exactly the lines its record enumerates — an
  unexplained line is a misroute. Single fixtures by path:
  `node scripts/drive-scenario.mjs scenarios/pod-three-seats.json --out <dir>`.
- `MAX_MS=900000 node scripts/drive-aivai.mjs --seats 4 --personas jace,liliana,chandra --my-seat-persona nissa`
  — the four-seat practice pod through the DEV-only `window.__chuckleSeatPod`
  (0.9.1 3F): seats four presets, polls every seat from `turnOrder`, prints
  standings at GAME OVER, and asserts the series plan's §11.4 criteria
  (every seat kept and took a turn, an AI attacked an AI, a departed seat's
  zones empty within one transition, no pass count above the live count, no
  chat line for `ai2`/`ai3`). About 75 s at Table Speed instant.
- `node scripts/coverage-diff.mjs before.json after.json` — per-card and
  per-ability regressions and gains between two `coverage-report --json`
  files; exits 1 on any regression.

**The drivers verify the DEV build**: `window.__chuckle`, `__chuckleTrace` and
`__chuckleFlags` exist only under `import.meta.env.DEV`. The owner's tagged
AppImage is verified by the release recipe's CDP checks, never by these
scripts. Never `pkill -f` a pattern your own shell carries; kill the dev server
and Chrome by pid from `ss -ltnp`.

**Wave 0 has landed** (three `merge:` commits on the 0.8.4 tree, untagged —
the series tags after wave 2): `src/engine/seats.js` is the seat vocabulary
every leaf may import (`seatsOf`, `liveSeats`, `opponentsOf`, `nextSeatAfter`,
`apnapOrder`, `zoneKey`/`parseZoneKey`, the four seatless defaults pinned
once), `src/engine/mirror.js` is a transposition (`swapSeats`/`viewFor`/
`swapLogLine` for any pair of seats; `mirrorState` is the (player, ai)
alias), the three drivers above are in `scripts/`, and the tripwires exist:
the seat-ternary allowlist (`src/engine/__tests__/seat-ternaries.allowlist.json`
— counts may only shrink; regenerate with `SEAT_TERNARIES_WRITE=1`), the
scenario-boot round-trip over all 59 specs, and the coverage snapshot. It
changed no behaviour: the six deterministic scenario logs diff EMPTY against
the pre-wave tree and two two-AI drives reached GAME OVER with zero stalls.

**Next, in order (PROJECT_STATE §5):** the seat model. The four-seat
migration is planned in waves, each wave a set of disjoint work packages
with an adversarial verifier per package and one integrator; wave 0 — the
seat vocabulary in `src/engine/seats.js`, the mirror as a transposition
(`swapSeats`/`viewFor`), and the headless drivers moved into `scripts/` —
has landed (above). **Wave 1 has landed too** (merge `6d8d94b`): every
`side === 'player' ? 'playerX' : 'aiX'` in the engine is `zoneKey`, every
`['player','ai']` loop is `seatsOf`, every capitalised `CHANGE_LIFE` target
written by an engine file is the lowercase seat id (allowlist 364 → 152
ternaries, 21 → 3 capitalised, every engine file at 0); scenarios load
`seats`/`turnOrder` and three pod fixtures exist; `threat.js`,
`requests.js` and `resumers.js` are new leaves; the two table rows are one
memoised `SeatLane`. Gates: suite 3770 + 1 + 2 skipped, 257 files; coverage
0 regressions / 0 gains; the two-AI drive GAME OVER in 342 s; five of the
six scenario logs byte-identical. **One accepted diff:** `windfall-symmetry`
line 51 — the AI-played human chair now takes the AI's card-by-card discard
arm (`AI discards 3 card(s): …` instead of `AI discards their hand (3
cards).`; same cards, graveyard order differs) — the consequence of the
plan's own "fork on seatIsAi" rule, re-captured as the wave-2 baseline.
**Carried into wave 2** (from the integrator): the 1A fix pass `d36bded`
(phasing.js/playerProtection.js generalised) had no adversarial verifier —
verify it first; `attachedToName` is spelled `PLAYER` by auras.js and
`Player` by mutations.js (3E aligns); `defaultPickLabel` is still called
without `{state, viewer}` in mutations.js; `checkLandSatisfied` passes the
raw controller; `dropRequestsFor` keeps a walk whose controller left (2D);
the pod fixtures are not in `drive-scenario.list`; Appendix A anchors are
re-derived per step. **Before wave 2, a reported-bug cluster** (from two
0.8.4 games; the log paths are in the session, the cards below): the
legend rule (CR 704.5j — the engine has none; two token copies of a
legendary commander coexisted), a mana-multiplier static ("produces three
times as much of that mana instead" — Nyxbloom Ancient; Mana Reflection is
the same shape), and Oko, Thief of Crowns' +1 (a permanent "loses all
abilities, becomes a green 3/3 Elk" stamp) and −5 (a two-target
exchange-control session). The fetched-land trigger wipe (Tireless
Provisioner after Sakura-Tribe Elder) is already fixed on main (`77c9355`).
Tag 0.8.5 after that cluster. Then 0.9.0
"Around the Table" (turn order and priority around N seats), 0.9.1 "Every
Seat", 0.9.2 "Pods (practice)", 0.10.0 "The Pod" (an LLM in every AI seat,
table talk across the table), 0.10.1 "Table Manners". The two-player game
must keep working at every step: the suite stays green, the deterministic
scenario logs stay identical, and the two-AI drive reaches GAME OVER.

---

## 0a. THIS PROJECT IS DEVELOPED ANONYMOUSLY. READ THIS BEFORE COMMITTING.

Development is on `gitgud.io/PunishedChuckle/ChuckleMagic`, public, with a
flattened history. **The following must never appear in any tracked file,
commit message, or commit identity:** the owner's real name, email or old
account name; absolute paths under a home directory; anything tying the corpus
decks to a real person (the four playtest decks are **decks A–D**, the 0.3.2
convention — do not re-letter); hardware or local-tooling fingerprints; links
back to the old repository (pre-flatten SHAs, its tag inventory, agent branch
names, GitHub Actions references).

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
Before any push:

```bash
git for-each-ref refs/heads --format='%(refname:short)' | while read -r b; do
  git merge-base --is-ancestor "$b" gitgud-main 2>/dev/null || echo "OFF-LINE: $b"; done
git for-each-ref refs/tags --format='%(refname:short) %(taggername)' | grep -v 'PunishedChuckle$'
git archive HEAD | strings -n 3 | grep -icE '<name>|<email>|<oldaccount>|/home/[a-z]'
```

Anything the first two print is pre-flatten history; push only what you just
created, by name. **Audit the artifact too**, not only the tree — every `.deb`
through 0.7.17 carried the old host's URL from the untracked `.git/config`:
`dpkg-deb -I release/*_amd64.deb | grep -iE 'Homepage|Maintainer|Vendor'`. Do not
"clean" other people's names out of a built artifact: six matches on the first
name are upstream authors whose licences require the attribution.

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

**Two long-term goals are now fixed (PROJECT_STATE §5a): four-player pods
(one human vs three AIs) and an AI in the human seat (AI-vs-AI deck testing).
The second comes first — it is the harness the first needs — and both are
sized there from the code. Coverage continues throughout.**


**(a) The coverage clusters PROJECT_STATE §5 names**, from the top-1000
blocking list: Phyrexian mana (6), lands from the graveyard (4), equipment with
protection riders (4), Auras granting quoted TRIGGERS (Bear Umbra, Combat
Research — a pseudo-listener per host on the bus; the statics record from ZH
is the model), copy-with-new-targets (4), enter-as-a-copy (3), the Enduring
cycle (3), Wild Growth's mana trigger, Bloom Tender's colour count. **Measure each before building** (`--json`,
diff `perCard` rows against a clean worktree at the parent commit — the recipe
in §5 below found 17 gains and 0 losses this release, in one command).

**(b) The three `resolution.js` sites that hand-roll an opponent-side picker**
(`:558-563`, `:1758/1772`, `:1805`, `:2075-2087`). The Thirteenth Doctor is a
live gift to the player there. `polarity.js` exists; UNKNOWN must stay
opponent-only at those sites. Unchanged from 0.7.15.

**(c) Make `triggerScopeOf` the single source for "is this a self trigger?"**
`observesDies` re-derives it from oracle text and has been patched six times
over six wordings (the plural "die" was the sixth, this release).

**(d) The alternate-zone activation surface** and **(e) Adventure** — unchanged
from 0.7.14; ask before building Adventure.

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
most of it needs three or more seats, which no tagged build has shipped.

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
nobody holding priority. Not reproduced since (passed 1/1 at every commit of
the hardening run). Its likely home is the priority/step timers in `Tabletop.jsx`.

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

It belongs to whoever owns the call site — `Tabletop.jsx`, 4A/5A's file — and
the 0.9.2 triage already paid for one StrictMode double-fire elsewhere
(`c41bef5`), so it is a real candidate for 5A rather than a theoretical one.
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
