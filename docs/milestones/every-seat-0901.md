# 0.9.1 — "Every Seat"

**Tagged 2026-09-03.** Seat-model wave 3: every AI seat is served by one code
path, the compiler knows four audiences, the practice actor picks whom to
attack, the prompt seats every opponent, the table routes every seat through
the transposition, and a pod can be seated programmatically. Still a
two-player product on the home screen — but the four-seat practice pod
already plays headless to a result through the dev entry, a wave earlier
than the plan expected. One visible two-player rules fix: **"each player"
now includes you.**

## What the wave built

**3A — the table routes every seat.** `Tabletop.jsx` reads and writes any
seat through `viewFor`/`fromView`/`swapLogLine` (the identity for `ai`, the
0.8.0 mirror for `player`, a two-label swap for `ai2`/`ai3`). The priority
loop has two branches keyed on the seat's KIND: any AI chair takes the 0.4.0
loop on its view, the one human chair takes today's. Phase automation,
blocks (per attacked seat, APNAP order), the mulligan (one effect over the
AI seats in turn order; the phase ends when every live seat has kept), the
auto-answer (the prompt's ADDRESSEE answers, any AI seat through a lens that
transposes the human chair's handlers) and the game-over watcher all walk
`seatsOf`. The AI queue is TAGGED with the seat it plays for and resumes
through one path — before this, a tutor's search or a Brainstorm-shaped
prompt resumed the rest of an AI-played player's queue on the wrong view,
since 0.8.0. Every fixed AI delay reads through `delayFor(kind)` from one
table (`services/tableSeats.js`), and the stored Table Speed `instant` is
live. A pass is decided on the state its timer saw and DROPPED when the
table has moved (rule 11 for pods): driving the three-seat round showed a
round of passes outlasting the 800 ms step beat, so a pass armed for the
previous step ate the active seat's main phase — systematic, not a race.

**3B — the executor and the validator see every opponent.** The mana
solver reads every opponent's board; the castable search covers own
exile, own graveyard and every opponent's exile; `DECLARE_ATTACK` carries
`{defender, walkerId}` resolved by the validator (a seat id, a walker on
any live opponent's field, or the policy's pick); `CHANGE_LIFE` addresses
any seat by id and emits only lowercase; a Curse cast by an AI stamps its
player at cast time so the resolution rung never asks an AI.

**3C — the practice actor chooses whom to attack; the prompts seat every
opponent.** Per creature, `chooseOpponent(purpose: 'attack')`; the actor
prompt opens with one section per live opponent (persona, seat id, life,
commander damage from you, hand count), the life-totals block per live
seat, the walker list over every opponent, and a `Suggested target this
turn` line; the enactor schema lists the view's seat ids. Every query takes
an `options` argument `{seat, persona, responsePolicy}` and every
`ai-request` record carries the seat and the persona. The two-seat prompts
were captured BEFORE the change and pinned byte-identical.

**3D — four audiences, not one.** `who: 'opponent'` was one value for four
sentences. Every template stamps a `scope` (`each` / `target` / `defending`
/ `damaged`); "each player" is `who: 'each', scope: 'all'` — the caster
included (CR 102.1: a player is one of the people in the game); every
emitter loops the LIST of live seats `audiencesFor` returns. A human with
two or more live candidates for "target opponent" gets a `CHOOSE_PLAYER`
pseudo-mutation that parks the batch's remainder and resumes it in one
batch; an AI decides by policy. The two gain shapes: "each opponent loses N
and you gain N" is N losses and ONE gain; "gain life equal to the life lost
this way" is ONE gain of the SUM as recorded through the replacement layer.
`scenarios/each-player-damage.json` (Plague Spitter) is the seventh
deterministic scenario so the fix is a named line in the wave gate.

**3E — resolution asks or decides per seat.** "The opponent" in the
resolution rungs is a set (`opponentsOf`), a choice (`choosePlayer` for the
human, `chooseOpponent` for an AI, skipped at one candidate), or the
defender off the combat payload; a stored seat that has left the game makes
the rung refuse with a log line, never default. Chaos Defiler chains one
pick per live opponent's field and destroys exactly one; Demonic Junker
chains one "up to one" pick per seat; Sign in Blood and Bloodgift Demon ask
among every live seat including self; a Curse hops to a random OTHER live
opponent; an Aura that enchants a player asks the human which; Zulaport
drains every opponent and gains once; Blood Artist logs its policy only in
a pod. `aimSeats` is the shared contract 3C's fixture pins. The
`CHOOSE_PLAYER` applier parks `pendingPlayerChoice` with the rest of the
batch for a human and decides inline for an AI; a stale answer naming a
departed seat re-opens the choice over the live list.

**3F — the programmatic seat entry.** The home screen's deck resolution is
keyed by seat id (no visible change); under `import.meta.env.DEV`,
`window.__chuckleSeatPod({seats, firstSeat})` seats three or four (presets
by key), waits until every seat is ready, and starts the match with a `pod`
payload that `initializeGameFromSeats` consumes. `scripts/drive-aivai.mjs
--seats 4 --personas jace,liliana,chandra --my-seat-persona nissa` drives it
and asserts the plan's §11.4 criteria.

## The named two-player rules fix, and the other lines that changed

- **"Each player" reaches the caster.** The damage emitter's face phrase had
  sent "each player" to the one opponent and never hit the caster. "Each
  creature and each player" (Plague Spitter, the Mind Flayarrrs precon) is
  served whole — one hit per creature on every field, then every face —
  and the caster's life drops. Presets 426 → 427 cards, 764 → 766
  abilities (Plague Spitter: silent → executes, both triggers).
- "Each player" draws, discards and mills are emitted in APNAP order from
  the active player (CR 101.4) instead of caster-first.
- "Defending player" outside combat refuses with the reason instead of
  milling the opponent; "defending player loses N life" now parses.
- With the human chair AI-played, a Burning-Rune-style search split decides
  inline by the AI's policy (the lower mana value to its hand) where the
  auto-answer used to take option 0 — the plan's "kind picks the arm" rule;
  a human decider is asked exactly as before.
- **(Added 2026-09-04, the wave-4 verification of `98a8816`: this list said
  the search split was the one such change and it was not.)** Combustible
  Gearhulk's punisher moved the same way and in the same one configuration.
  The rung forks on the FACING seat's kind (`seatIsHuman`) where 0.9.0 read
  `opponent === 'player'`, so with the chair AI-played the `chooseOne` no
  longer opens for it and the auto-answer no longer takes option 0 ("let the
  controller draw"); the chair now applies the rung's own policy, which
  declines the draw above 9 life. A human chair is asked exactly as before,
  Combustible lives only in the `osgir` preset, and the two-AI drive plays
  elves and lands — so no driven log moves. Pinned in
  `seats-resolution-opponents.test.js`.

None of these touch the six existing deterministic scenarios: their logs
are byte-identical to the 0.9.0 baseline, and the DOM captures differ only
in the footer's version string.

## What the verifiers caught

- The two wave-2 fix passes (`9fa0c1d`, `dd9078d`) that merged without an
  adversarial pass were verified first: both hold, with notes only — the
  `pinned` helper in the turn-order test mocks the random stream to a
  constant (re-pinned by the verifier with a seeded sequence, byte-identical),
  and the departed-seat disposal in mutations.js strips fewer stamps than
  elimination's own `asExiled` (inert: an exiled card is not re-cast without
  a fresh permission).
- 3A's first pass had NOTHING committed — the work sat uncommitted in a
  worktree while its draft commit message asserted gates that its own gate
  log showed had not finished. The verifier re-ran the gates on a snapshot,
  found them green, and refused the step until it was committed with its
  deviations enumerated. Its second pass added the queue tag, the model-call
  count at all six query sites, the lens refusal for the tax and the ward,
  and two funnel misroutes (a chosen item's graveyard and a looked-at
  library keyed by seat).
- 3E's `aimSeats` ranked opponents by the threat policy and broke 3C's
  fixture from the other end; a stale `choosePlayer` answer naming a
  departed seat voided the whole ability; the cross-seat pick lookup changed
  a two-seat corner it claimed never to enter. All three fixed and pinned.
- 3F's seat entry did not wait on its own deck runs, and a rejected pod left
  the home screen unusable.
- 3C's verifier: the practice actor's `ATTACK_TOKEN` keeps `'Player'` for
  the human chair in a pod (3B maps it; carried).

## Deliberate deviations from the plan (written into PROJECT_STATE §3)

- `INSTANT_MS` is 50 ms, not 0: the loop's pass, the queue's resume and the
  auto-answer read refs synced after a commit; at 0 ms three of six
  scenarios stalled per run. 6A's folded passes are the road to 0.
- The first mulligan is free at EVERY table size (`count − 1` bottomed):
  the plan's `count − (N > 2 ? 1 : 0)` would have changed the two-player
  game, which has bottomed `count − 1` since 0.1. A CR-exact two-player
  rule must gate on `seatsOf(state).length === 2` at game start.
- `scripts/drive-scenario.mjs` gained `--speed normal|instant` and defaults
  to `normal`: the byte-identity gate is against a baseline captured at
  today's timings.
- `stops.js` took its one carried line (`seatIsAi(state, side)`) in 3A,
  though 4D owns the file.

## Measured

| corpus | 0.9.0 | 0.9.1 |
|---|---|---|
| EDHREC top 1000, cards · abilities | 736 · 1319/1781 | 736 · 1319/1781 |
| merged playtest corpus | 270/310 · 471/577 | 270/310 · 471/577 |
| presets | 426/553 · 764/1015 | **427**/553 · **766**/1015 |
| suite | 4041 + 1 xfail, 267 files | **4358** + 1 xfail, 275 files |
| seat-ternary allowlist | 118 (3 capitalised) | **47** (0 capitalised) |
| two-seat practice drive | GAME OVER 404 s | GAME OVER 31 s (Table Speed instant) |
| four-seat practice pod (dev entry) | not seatable | **GAME OVER, every §11.4 criterion, 77 s and 73 s** |

The plan expected the four-seat drive to stall before wave 4 at the first
multi-defender combat in the UI or the first walking rung. It did not: two
AIs were eliminated in order and the pod continued to the last seat
standing, with 0 stalls and 0 validator refusals. From wave 4 it is a gate.

## Carried into wave 4

- The last fix passes of 3A (`d9f862d`) and 3E (`98a8816`) merged on the
  integrator's review without a third adversarial check — wave 4 verifies
  them first, as this wave did for 2A and 2D.
- Tabletop's remaining 26 two-seat collapses are the combat UI, the
  sandbox and the dev verbs (4A/5A). `handleTaxChoice`/`handleWardChoice`
  solve on the real table before their functional update, so the
  auto-answer lens is refused for those slots (unreachable until a pod;
  5A makes them lens-safe).
- The GAME OVER `record('session', …)` summary is not in either drive
  capture (practice mode makes no model calls) — 4C/6B check it lands
  before the driver snapshots.
- `requests.js:76` still says `pendingPlayerChoice` is "unused until then";
  the parked request's `resumeKey` is `'choosePlayerBatch'` with the
  compiler's key riding `payload.innerResumeKey: 'compiledAudience'`
  (Appendix C amended).
- The pod fixtures are not in `drive-scenario.list`; `vraska` is not a
  persona (the plan's §11.4 command uses `nissa`).

## The rules this release adds

- "The opponent" is never a value: a set of live seats, a choice, or the stored defender — and a chosen seat that has left makes the effect refuse.
- "Each player" includes the caster; "each opponent loses N and you gain N" is N losses and one gain; "life lost this way" is one gain of the sum as recorded.
- A multi-seat question for the human parks the batch's remainder and resumes it in one batch; an AI seat decides inline.
- Every AI request records its seat and persona; every fixed table delay comes from one table.
- The AI queue is tagged with the seat it plays for and resumes through one path.
- A pass is decided on the state its timer saw and dropped when the table has moved.
