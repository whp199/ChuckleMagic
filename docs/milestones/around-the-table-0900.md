# 0.9.0 — "Around the Table"

**Tagged 2026-09-03.** The first tag of the four-seat series with engine
behaviour that only a pod can reach: priority and the turn pass around N
seats, the event bus walks every live seat in APNAP order, each attacker
attacks one player, and a seat that loses leaves the game in order. For the
two-player game this build is byte-identical to 0.8.5 in every deterministic
scenario log and DOM capture; the pod itself is not yet playable from the
home screen (waves 3 and 4). Seat-model waves 0, 1 and 2.

## What the waves built

**Wave 0 — the vocabulary.** One import-free leaf every module reads seats
from (`seatsOf`, `liveSeats`, `opponentsOf`, `nextSeatAfter`, `apnapOrder`,
`zoneKey`, `labelFor`); the state mirror generalised to a transposition
between any two seats; the headless drivers moved into `scripts/`; and the
tripwire that fails the suite when a file's count of two-player assumptions
rises (364 at the start of the series, 118 now).

**Wave 1 — every module speaks seats.** Mutations, state-based actions,
statics, replacements, the effects registry, the resolution rungs, the
scenario loader (with pod fixtures), target lists and pick zones, the debug
capture; three new leaves — `threat.js` (whom to attack or drain, by purpose
and persona knobs), `requests.js` (an APNAP walk that collects every seat's
answer and settles once) and `resumers.js`; and the table's two rows as one
memoised `SeatLane`.

**Wave 2 — the game around the table.**
- *Priority.* A pass round settles when every live seat has passed in
  succession; an eliminated seat is skipped by the pass, the grant and the
  turn wrap; the turn continues without an active player when that player
  leaves mid-turn. The turn clock is positional (round × seats + index), so
  "until your next turn" windows close at the right ordinal after a seat
  between has left. `initializeGameFromSeats` seats a pod from a list of
  seats and a first seat; the two-seat `initializeGame` is a pinned adapter
  over it.
- *The event bus.* The observed walk and the "each opponent's upkeep / end
  step" passes visit every live seat in APNAP order from the active seat; a
  listener controlled by an eliminated seat never fires; leaving the game is
  not dying (CR 700.4); an intervention (Rhystic Study) forks on the seat's
  kind. Audiences are lists.
- *Combat.* Every attacker attacks one player, stored on the card and in
  the attack event; attack taxes are charged per defender group; blocks are
  per attacked seat; the combat damage step left the table component
  verbatim into `services/combatResolve.js` (pinned by a golden test of
  twelve hand-built combats against the old inline formula) and runs per
  pair and per step, with a state-based-action pass between a first-strike
  step and the regular one.
- *Elimination.* Loss is a state-based action; a losing seat leaves in CR
  800.4a's printed order — its owned objects from every zone first, control
  effects ending, its spells off the stack, the objects it still controls
  exiled to their owners — every loser of one check departs in one sweep,
  the game continues to the last seat standing with standings, and "you
  lose the game" is a departure in a pod.

## The one accepted two-player difference

An AI playing the human's chair now takes the AI arm wherever the engine
forks on the seat's kind: in the windfall scenario it discards its hand card
by card through its own policy (same cards, same draws, graveyard order
differs), and meeting a Rhystic Study it pays from floating mana or declines
where the table used to auto-pay by tapping lands. A human in the chair sees
no change.

## Measured

| corpus | 0.8.5 | 0.9.0 |
|---|---|---|
| EDHREC top 1000, cards · abilities | 736 · 1319/1781 | 736 · 1319/1781 |
| merged playtest corpus | 270/310 · 471/577 | 270/310 · 471/577 |
| presets | 426/553 · 764/1015 | 426/553 · 764/1015 |
| suite | 3868 + 1 xfail, 260 files | **4041** + 1 xfail, 267 files |

Coverage is unchanged by design: the series adds no card text, only seats.

## Carried into wave 3

The last fix passes of steps 2A and 2D (`9fa0c1d`, `dd9078d`) merged on
the integrator's review without a third adversarial check — wave 3 verifies
them first. Turn-scoped stamp keys are positional only when the state
carries its seating (a seatless two-seat state keeps the old spelling,
because its mirror cannot rotate a seating it does not have). The
"attacks you" arms never fire for a mixed-defender batch (no corpus card;
carry the batch's defenders). Stale `attackingPlayer` marks left by the
other combat-clearing writers are inert until wave 3 clears them. The
declare-attackers stop still collapses to two seats.

## The rules this release adds

- A pass round settles when every live seat has passed in succession; the count survives a departure.
- The turn continues without an active player.
- Turn-scoped stamp keys are positional when the state carries its seating.
- Every attacker attacks one player; the tax is per defender.
- Leaving the game is not dying, and every loser of one check leaves in one sweep.
