# 0.9.2 — "Pods (practice)"

**Tagged 2026-09-04.** Seat-model wave 4: the four-seat practice pod plays at
the TABLE, not only through the engine. Combat per defender and per step in
the real attack and block UI, the seat that leaves including the human's, the
rungs that walk collecting in APNAP order and settle once, pacing and table
talk as pure modules, and the human's stops on three opponents' turns.

**And the honest headline, which the release notes say too.** For anyone
playing the shipped build this is an **under-the-hood** release. A pod is
still seated only through the DEV-only `window.__chuckleSeatPod`, so a
packaged build cannot start a four-seat game at all — no error, no hint,
nothing on screen that says a pod exists. And even on a dev server the table
draws **two lanes**: `<SeatLane seatId="ai">` and `<SeatLane seatId="player">`
are hardcoded, so a human sitting in a four-seat pod sees one opponent's
board for the whole game. Both are wave 5's first job. What 0.9.2 gives a
two-player player is a short list of fixes, and what it gives the project is
a pod a developer can drive end to end.

## What the wave built

**4A — combat and elimination at the table.** The attack modal lists every
seat a creature may legally attack (one row per live opponent, keyed
`btn-attack-target-<seat id>` — the 0.3.0 id `btn-attack-target-player` is
gone) and stamps the chosen defender on the card and on the attack event.
Blocks are declared per attacked seat in APNAP order: each attacked seat gets
its own window, `blockWindowOf` names whose window is open, and the human's
seat writes its own `blocksDeclaredBy` entry — without which the pod
deadlocked the moment anything attacked the human, which is exactly what the
first verifier found. A block of a creature that is attacking somebody else
is refused with CR 509.1a, a block declared out of turn with CR 101.4b, and
the refusal reaches the log **and the screen**. Combat damage applies one
batch per STEP against the post-SBA state, so a seat that dies to first
strike is out of the game before the regular step is computed. The seat that
leaves — including the human's — is offered "Watch the rest? / End now",
defaults to spectating, has every open prompt closed through one list
(`COMPONENT_PROMPTS`, now 24 entries), and the game-over screen shows the
whole finishing order instead of one winner.

**4B — the rungs that WALK.** "Each opponent sacrifices a creature of their
choice" is a walk that COLLECTS: every live opponent is asked, nothing is
applied until all have answered, and then one batch makes one dies sweep and
one log event (CR 101.4). The villainous choice walks sequentially per
CR 701.55d. A step-owner trigger (Archfiend of Depravity) stays ONE audience
and is deliberately not a walk. Nobody who has left the game chooses, is
named, or is acted on — in the rung's entry, in its settle, and in the
resumer that rebuilds the walk from state alone.

**4C — pacing and table talk as pure modules.** `services/pacing.js` is the
one delay table: three speeds (`normal`, `brisk` ×0.35, `instant`), the
`involvesHuman` rule, and 3A's measured `INSTANT_MS = 50` floor carried
across intact with its reason. `services/tableTalk.js` resolves who is being
addressed among N voices, with the per-turn caps, the cooldown and the
witness selection as pure functions. `services/tableSeats.js` keeps a shim
over both so no call site had to move in this wave.

**4D — the human's stops on three opponents' turns.** `endStepStopPolicy`
(`'last'` by default — the opponent whose next live seat is you, so at two
seats it answers exactly what shipped, and at four it is one wait per round
immediately before your untap) and `opponentSpellCapPerTurn` (`'auto'`:
`Infinity` at two live seats, **1** above two). A stop budget is spent only
by what the budget could have taken away — an opponent's SPELL, on an
opponent's turn, with nothing of yours beneath it on the stack. `stops.js`
reaches zero seat-ternaries.

## What a two-player player actually gets

- **A modal question can no longer be resolved out from under.** The loop's
  `pendingDecisionOf` now reads `PENDING_REQUEST_SLOTS` — the one list — so
  it also gates on the tax, ward and as-enters slots. Before, an AI's spell
  could resolve while a Rhystic Study tax modal was open. This is a
  two-player behaviour change wave 3 made and never declared; wave 4 found
  it, kept it (the one list is the plan's own rule) and pinned it at two
  seats and at four.
- **An illegal block is refused once, not twice.** The refusal toast fired
  twice in dev under StrictMode because `toast()` was called from inside a
  `setGameState` updater. It now fires once, from outside.
- **A token no longer narrates a non-event.** A token copy of a card with an
  entry roll wrote `[Dice] AI rolls no dice for "…"` and `"…": the results
  total 0`, on every mint. Zero dice logs nothing now, on the card path too
  (a cast with X = 0 wrote the same pair).
- **With "Let an AI play my seat" on**, a keep-sacrifice trigger is answered
  by the same policy every other AI seat uses instead of through the
  auto-answered modal. That mode has shipped since 0.8.0, so it is
  two-player reachable; it is why the `archfiend-keep-sacrifice` scenario log
  moves 46 lines. A human in the chair is unaffected — the parked request is
  byte-identical to 0.9.1's, checked by running the same resolution with a
  human seat on both trees.

## What the verifiers caught

Every step was implemented, then verified adversarially, then fixed, then
verified again. Not one first pass came back clean.

- **4A shipped a pod deadlock.** `disabled={podTable && !!combatWindow.pendingSeat}`
  went onto "Resolve Damage & Clash", and nothing in the tree ever wrote
  `blocksDeclaredBy[<the human seat>]` — the plan assigned that write to the
  human's confirmation and it was never implemented. Both verifiers
  reproduced it live: seat a three-seat pod with a human, pass until an AI
  attacks you, and the Resolve button is disabled forever.
- **4A's block refusals never reached a toast.** `let refusal = null` was
  assigned inside the `setGameState` updater and read outside it, so the CR
  509.1a and 101.4b refusals went to the log only. The second verifier found
  it after the first fix round claimed it fixed.
- **4B named the wrong seat** in the villainous log line whenever the rung
  resolved on a mirrored seat view, and **two committed scenarios diverged
  beyond the one the report enumerated** — the verifier drove all seven
  rather than taking the count on the report's word.
- **4B's keep-sacrifice settle did not skip a departed seat**, while the
  villainous settle had just been given exactly that filter — an undeclared
  asymmetry between two walks in the same file.
- **4C's addressee resolver matched the common English noun "player"** as the
  human seat's short name, so any line containing the word would have been
  addressed to the human once 5A wired it. And `talkAllowance`'s
  `liveSeats = 4` default gave an ABSENT key the same pod treatment as an
  explicit unknown — a latent two-seat regression trap. It now REQUIRES
  `liveSeats` and warns once if a caller omits it.
- **4D's own fix commit wrote a falsehood into `stops.js`** two lines below
  the code that contradicted it, and the cap was spent by the first opponent
  OBJECT of the turn rather than the first opponent SPELL — narrowed twice,
  and declared both times.
- **Commit messages kept declaring fewer deviations than their own reports
  enumerated** — on three of the four steps, and on 4A twice in a row (six in
  the report, none in the message). The discipline is that the message
  enumerates every deliberate deviation, because the message is what survives.
  The verifiers caught it every time, which is the argument for having them.

## Three fix passes after the merge, and what they were for

The wave merged at `cb8145e`; three further passes ran before the tag, and
the third is the reason the second's rules claims can be trusted at all.

- **Round 1** re-read the merge for two-seat reachability and found the
  paperwork wrong rather than the rules.
- **Round 2** found the mirror's second half, a third copy of a policy, and
  a gate that could not tell a re-roll from a regression.
- **Round 3 refused to take a rules review on faith and was right to.** Its
  first attempt to check the citations used a summarising fetch of the rules
  page, which returned confidently-worded text that was **not** those rules
  (CR 707.2 came back as 706.1's text, 613.2a as 613.7's). It threw that away,
  downloaded the rules page raw and grepped the numbers out. Five citations in
  the tree were wrong, including one in the very paragraph an earlier pass had
  rewritten "to state the rule precisely", and a cited Adaptive Automaton
  precedent that **does not exist** (the card has exactly three rulings, none
  about copies or tokens; CR 614.12's own worked example, which is about a
  token, replaced it). The Saga chapter counters are CR 714.3a and 714.3c, not
  714.2/714.3, in eight places.

## The owner's own reported bug

A live 0.9.1 game reported that Roaming Throne entered the battlefield four
times and no creature type was ever chosen, for either side — 2139 log
entries with zero `[As enters]` lines. The two token copies were inert as
Thrones for the rest of that game: with no chosen type the doubling clause
reads an empty string and doubles nothing.

It is not the card and not the regex. It is a CLASS, and the class is the
funnel. `enterBattlefield`'s own docstring calls it "THE single
battlefield-entry path"; the token applier never called it and appended
straight to the battlefield array. So every duty of ENTERING had been
re-implemented inside the token block **one at a time, each after its own
live bug report** — entry counters in 0.7.23, the token event in 0.6.2, the
per-token ETB in 0.7.6, the entry ordinal in 0.8.5, the delayed sacrifice
stamp in 0.8.4. Four patches over four releases, and the fifth arrived from
a player. The project's own rule applies: **a funnel must own its invariant,
not delegate it to call sites**, and that record is the evidence that
delegation does not hold.

`stampEntering` is now that one chain and both paths call it. Fixing the
reported bug fixed four more that nobody had hit yet, each measured against
the pre-fix tree before it was claimed: a token copy of a planeswalker
entered at **0 loyalty** and then never died, because `hasKnownLoyalty` reads
a walker with no loyalty counters as "we never learned its loyalty" and the
SBA sweep leaves it alone; a token copy of a Saga entered with **no lore
counter**; `seedEnterCountersX` put on nothing; and counters a token entered
with were **never offered to the replacement layer at all**, so Doubling
Season doubled the mint but not the +1/+1 counters.

Two more things the report asked for and got. A mint is a BATCH — two Esix
copies in one turn are two CR 614.12 questions — and the request slot holds
one, so the choices now queue instead of overwriting each other. And an AI
seat's stamped answer is **logged**, which it never was:
`[As enters] "Roaming Throne": Elf — AI chooses.` It names the seat, because
in a pod there are three of them. That absence is half of why the report read
as "no trigger at all for either side".

## Deliberate deviations from the plan

- **4B's acceptance clause was NOT met and was downgraded, not dropped.**
  The plan said "the `archfiend-keep-sacrifice` scenario still drives
  identically". It moves 46 lines, because the walk forks on the seat's KIND
  and the AI-vs-AI driver seats the `player` chair as a practice AI. The
  integrator declared it loudly, verified a human chair is untouched by
  driving both trees, and re-captured the baseline.
- **The villainous walk bends CR 701.55d in one pod case.** A rung returns
  either a resolved state or a question, never both. When the walk has
  already applied an earlier opponent's option and then has to ask the human,
  it is re-run in `simultaneous` mode: the same answers are recorded, nothing
  is applied until the resumer settles them all in APNAP order, and the board
  ends where 701.55d puts it. What is lost is only what a LATER chooser could
  see. Recorded in `docs/PROJECT_STATE.md` §3 — the code comment had cited a
  document that did not contain the claim.
- **4D narrowed the plan's "opponent's OBJECT" to "opponent's SPELL"** twice,
  declared both times: a budget should be spent only by what the budget could
  have taken away.
- **4C's seeded practice picker changed which canned line each persona says**,
  so the chat panel moved in all seven scenario DOM captures. Logs are
  unaffected — chat lines never enter `logHistory`, which is why 4C's own
  log-only diff could not see it.
- **A Saga's recurring lore counter goes on one step early.** CR 714.3c puts
  it on as the controller's precombat main phase begins; this engine's sweep
  runs as the DRAW step ends. Two-seat reachable, cosmetic (nothing is
  castable in the window it moves through), found while correcting the
  citations, and deliberately **not** fixed at a tagging pass because moving
  it moves a pinned baseline. The call site names the deviation; carried as
  N12.
- **`docs/milestones/copies-071.md` keeps its original wrong sentence** and
  gains a correction beside it. A milestone record is a record; overwriting
  it would erase the mistake the correction exists to make visible.
- **The `chore: 0.9.2` commit was made by the integrator** although the
  hand-off list did not name it, because without it the tag would carry a
  `package.json` saying 0.9.1. It wrote §2ar and the version bump — and left
  §1's health-check table reading the 0.9.1 numbers, which a completeness
  critic caught before the tag. §1 now carries that as its fourth recorded
  instance of the same failure.

## Measured

| corpus | 0.9.1 | 0.9.2 |
|---|---|---|
| EDHREC top 1000, cards · abilities | 736/1000 · 1319/1781 | 736/1000 · 1319/1781 |
| merged playtest corpus | 270/310 · 471/577 | 270/310 · 471/577 |
| presets | 427/553 · 766/1015 | 427/553 · 766/1015 |
| suite | 4358 + 1 xfail, 275 files | **4652** + 1 xfail, 291 files |
| suite, no `.scryfall-cache/` | — | 4637 + 1 xfail + 15 skipped, 291 files |
| lint | 0 errors, 2 standing warnings | 0 errors, 2 standing (`Tabletop.jsx:843`, `:1560`) |
| seat-ternary allowlist | 47 (0 capitalised) | **36** (0 capitalised), 7 files |
| deterministic scenarios | 7 pinned | **7/7 logs AND 7/7 DOM captures byte-identical** |
| two-seat practice drive | GAME OVER 31 s | GAME OVER `player:life` in 49 s · 0 stalls · 0 refusals |
| four-seat practice pod | GAME OVER, 77 s and 73 s | GAME OVER `ai3:life` in 77 s · **12/12 §11.4 criteria `[ok]`** (one run; shuffle-dependent — see the note below) · 2 seats left mid-game, 3 out at the end · 0 stalls |

> **The four-seat drive is NON-DETERMINISTIC.** It shuffles real preset
> decks, so its winner, its wall time and which seats leave differ every run —
> the figures recorded here are one run, not a pin. It also must not be
> parallelised: two pods driven side by side fail inside `__chuckleSeatPod`
> with "Some card names could not be matched" (concurrent Scryfall
> resolution, not a product defect).
>
> **CORRECTED AFTER THE TAG — this release's own failure was diagnosed and
> fixed by the 0.9.2 fix pass, in `services/dummyAi.js`.** On the release tree
> the drive broke twice on "no validator refusal but the known one", refusing
> `CAST_SPELL: "Dwynen's Elite" can't be targeted by the AI's "Shiny
> Impetus"` (the Aura branch of `aiValidation.js`, `ai2` acting at T4 main2).
> This paragraph originally offered two horns and called the second
> "(harmless)". The first horn is REFUTED — `computeStatics` is
> seat-transposition-safe, and `computeStatics(viewFor(state, s))` serialises
> identically to `computeStatics(state)` at every seat — and the second was
> NOT harmless. `bestAuraHost` filtered candidate hosts by `canEnchant` alone;
> `canEnchant` answers only "is this a legal HOST for this enchant scope?"
> and says nothing about TARGETING, so the actor proposed a shrouded host the
> validator was bound to refuse, and a refused cast costs the seat its whole
> decision cycle (one spell per cycle, the activated-ability rung gated on
> nothing having been cast) every main phase for the rest of the game. Not a
> pod bug: it reproduces at two seats. `bestAuraHost` asks `canTarget` now,
> and the failure is pinned in `seats-dummy-ai.test.js` at both seat counts.
> Do NOT widen `KNOWN_REJECTION_RE` for that Aura-branch `CAST_SPELL`
> refusal — the validator was right, and allowlisting it blinds the gate.
> Re-run the drive before treating a single failure as a regression, and
> record which run you are quoting.
>
> **AND A SECOND FAILURE MODE OF THE SAME CRITERION, closed by the 0.9.2
> SECOND fix pass.** That first pass did not settle the gate: five serial
> runs on its tree gave 4 × 12/12 and one 11/12, failing "no validator
> refusal but the known one" on the practice actor's *known*
> `ACTIVATE_ABILITY` refusal — the one the driver allowlists — because the
> log labelled it with a seat other than `AI`. Three legs: `pickAbility`
> proposed every single-target activated ability with NO target (an
> activation the validator must refuse, CR 601.2c — the activation half of
> the Aura class above); `Tabletop.jsx` hard-coded the token `AI` into the
> refusal line for every seat, and the auto-answer's lens could then rewrite
> it to `PLAYER`; and `KNOWN_REJECTION_RE` matched only the literal `AI`.
> Fixed respectively by `aiSingleTargetFor` (aim it or hold it),
> `noteRejection` (the acting seat's own transposition, not the lens's) and a
> seat-agnostic allowlist that with the first fix in place should never fire.
> Pinned in `seats-dummy-ai.test.js` and `tabletop-seats-source.test.js`.


Coverage is unchanged by design: the series adds seats, not card text. Every
number above was measured on `462dad1` by the tag-readiness pass (the
`v0.9.2` tag was then cut three document commits above it, on `da699a4`),
not carried forward from a report — which is the rule §1 of
`docs/PROJECT_STATE.md` exists to enforce, and which this tag came within one
commit of breaking for the fourth time.

## Carried into wave 5

**Wave 5 starts by adversarially verifying six commits**, because the
verify/fix loop always leaves its LAST fix unverified: `cff821e`, `d7e01cd`,
`6b56a14` and `bf667e2` merged on a reviewer's word alone, and `5bb24cc` and
`fe34490` have a verifier verdict of `ok: false` with problems still open.
`docs/NEXT_SESSION.md` §0 carries the full list with what each one touched.

Then, in rough order of what a player would notice:

- **Three lanes.** `<SeatLane seatId="ai">` is hardcoded; a pod's third and
  fourth seats are invisible. `AttackLines` draws nothing for a defender with
  no anchor.
- **The home screen seats a pod.** Until it does, `window.__chuckleSeatPod`
  is DEV-only and a packaged build cannot reach a four-seat game.
- **Wire `services/pacing.js` and `services/tableTalk.js` into Tabletop.**
  `delayFor`'s `involvesHuman`/`liveSeats` are never read — the shim passes
  `involvesHuman: true` for every transition, so 'brisk' is dead code and a
  pod's three AI turns run at full 'normal' timings. `tableTalk`'s resolver,
  caps, cooldown and `witnessFor` have no call site at all, so `ai2` and
  `ai3` are silent. `talkAllowance` REQUIRES `liveSeats` at every call site.
- **A settings surface for the human's pod stops.** `endStepStopPolicy` and
  `opponentSpellCapPerTurn` are honoured and unreachable; a pod player gets
  one response window per opponent's turn and no way to ask for more.
- **`state.spellStopsThisTurn` is one scalar** meaning "how many times THIS
  TURN THE HUMAN stopped". Key it per seat FIRST if any wave consults stops
  for an AI seat, or one seat will be auto-passed by a budget another spent.
- **Commit the DOM-driven three-seat E2E** and add the pod fixtures to
  `scripts/drive-scenario.list`. The E2E ran green at the merge but only from
  a scratch file, so `scripts/` still holds three drivers and no pod E2E.
- **The human's elimination path is undriven.** Every driver seats an AI in
  the human's chair, which takes the `humanLeftPlaying === false` branch and
  skips the "Watch the rest / End now" prompt, the spectate banner and
  "Leave the table" entirely. The prompt LIST is structurally complete and
  pinned; the behaviour is not.
- **The scoop confirm names one opponent at any table size.** In a pod you
  concede to the table, and the seat then leaves while the game plays on.
- **A pod's upkeep/ETB trigger noise is uncapped** and the ability knob has
  no owner.
- **`drive-scenario.mjs` does not pin the opponent PERSONA**, so the DOM
  captures are byte-stable within a dev-server session and change wholesale
  across sessions. Check the nameplate before investigating any DOM diff.

## The rules this release adds

- Each attacking creature attacks one player, chosen at declaration and stored; only the attacked player's creatures may block it, and each attacked seat declares in its own window in APNAP order.
- Combat damage is one batch per STEP: the first-strike step is applied, state-based actions run, and the regular step is computed against what is left.
- A multi-audience question is a walk that COLLECTS, not a broadcast that applies — the choices happen in APNAP order, the actions happen once, and a step-owner trigger has one audience and is never a walk.
- Nobody who has left the game chooses, is named, or is acted on — in a rung's entry, in its settle, and in the resumer that rebuilds it.
- Every fixed table delay comes from `services/pacing.js`; a sleep written inline in a component is a bug.
- A stop budget is spent only by what the budget could have taken away: an opponent's spell, on an opponent's turn, with nothing of yours beneath it.
- A refusal the player needs to see is raised OUTSIDE the state updater; a `toast()` inside one fires twice in dev and is a bug.
- A rule quoted in a comment is quoted from the printed rules, read at the time of writing. A summarised fetch is not a citation, and a precedent nobody has opened is not a precedent.
