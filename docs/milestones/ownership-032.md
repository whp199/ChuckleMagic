# 0.3.2 — "Ownership"

**Planned 2026-08-10 · from `main` at v0.3.1 · the two milestones deferred twice**

R6 (owner/controller split) and R7 (extract the AI executor) were scoped for
0.3.0, deferred to 0.3.1, and deferred again. They are the whole of this
release. Nothing else gets added to it.

---

## Why this is not a coverage release

0.3.1 was scoped from `deck-report` and steered by the silent-card count. 0.3.2
is not: it is structural. The yardstick here is *"is a thing that was
unimplementable now implementable"*, and the coverage number's job is only to
prove nothing regressed.

**Baseline recorded 2026-08-10, before any 0.3.2 work:**

| | deck A | deck B |
|---|---|---|
| fully readable | 66 (62.3%) | 75 (64.7%) |
| **silent** | **19** | **20** |
| abilities compiled | 106 (+12 statics) | 116 (+3 statics) |

T3 should move these by a card or two. T1, T2 and T4 should not move them at
all — if they do, something got broken.

---

## The actual defect being fixed

A card's owner is currently *inferred from which array it is sitting in*.
`mutations.js:244` is the whole of the ownership model:

```js
const destController = destControllerOverride ||
  (cardId.startsWith('player') || (foundZone && foundZone.startsWith('player')) ? 'player' : 'ai');
```

Consequences, all live in 0.3.1:

- A creature that changes control and then dies goes to the **wrong
  graveyard** — permanently stolen, out of its owner's deck.
- "Return to its **owner's** hand" is written into `abilities.js:169`,
  `abilities.js:339` and `landEntry.js:67`, and every one of them means
  *controller's* hand today. It coincides with owner only because control never
  changes.
- Mind control and Act of Treason cannot be implemented at all, which is why
  both have sat in the backlog since 0.2.2.

CR 400.3: an object that moves to a hand, library, graveyard or command zone
goes to its **owner's** copy of that zone. Only the battlefield and the stack
have a controller. That sentence is the entire design.

---

## T1 — Every card knows its owner

New `src/engine/ownership.js`:

- `ownerOf(card, fallback)` — reads `card.owner`; falls back to the
  `instanceId` prefix (`player_*`, `player_cmd_*`, `ai_*`, `ai_cmd_*`); then to
  the supplied default. **The fallback chain is the point of the module** —
  undo snapshots, `stateHistory` clones and every existing test fixture predate
  the field, and all of them must keep working.
- `stampOwner(card, side)`.

Stamp `owner` at the only four sites that mint a card instance:

| Site | What it mints |
|---|---|
| `gameEngine.js:50` | library cards (already takes `ownerPrefix`) |
| `gameEngine.js:75` | player commander |
| `gameEngine.js:84` | AI commander |
| `mutations.js:320` | tokens (`CREATE_TOKEN`) |

Everything else in the tree that calls `generateInstanceId` mints a *stack
item, trigger or ability* — not a card — and is deliberately left alone.

A token's owner is its creator. A token that leaves the battlefield still
ceases to exist; owner matters only for the `dies` event's controller.

**Gate:** existing 572 stay green; new tests cover the fallback chain against a
fixture with no `owner` field.

## T2 — Zones return to the owner

One rule, applied at every site that puts a card into a side's zone:
**battlefield destination honors the explicit `controller`; every other
destination routes to `ownerOf(card)`.**

Sites:

- `mutations.js` `MOVE_CARD` — the `destController` line above splits in two.
- `sba.js` `sbaPass` — `graveKeyFor(side)` where `side` is the battlefield it
  was on.
- `planeswalkers.js` `sweepDeadPlaneswalkers`, `auras.js` `sweepOrphanedAuras`,
  `equipment.js` `sweepOrphanedEquipment` — same shape.
- `combat.js` — deaths from damage.
- `resolution.js` — the "spell goes to its controller's graveyard" fallback.
  A cast spell's controller *is* its owner here (you cannot yet cast another
  player's card), but it routes through `ownerOf` so it stays true when 0.4.0
  adds cast-from-exile.
- `gameEngine.js` `moveCardBetweenZones` — the parameter is already *named*
  `ownerSide` and is passed the controller by every caller. Fix the meaning,
  not just the name.

A stolen commander goes to its **owner's** command zone, so the commander-death
prompt in `Tabletop.jsx` reads owner too.

**Gate:** a test that steals a creature, kills it, and asserts the card is in
its owner's graveyard — the exact case that is wrong today.

## T3 — Control change is real

Without this, T1 and T2 are invisible plumbing.

- New `GAIN_CONTROL` mutation: moves a card between the battlefield arrays.
  Optional `untap`, optional `haste`, optional `duration: 'endOfTurn'`,
  optional `sourceId` for aura-granted control.
- Reversion has two triggers, both already-existing sweeps:
  - `progressPhase`'s end-of-turn cleanup returns anything marked
    `controlUntilEndOfTurn` (it already strips `tempPower` in the same pass).
  - SBA returns anything whose `controlSourceId` has left the battlefield —
    that is Mind Control's aura dying.
- Compiler templates in `abilities.js` for the two printed shapes:
  - `Gain control of target creature` (permanent, aura-anchored)
  - `Gain control of target creature until end of turn. Untap it. It gains haste until end of turn.`

**Silence stays the safe answer.** Anything that does not match these two
shapes exactly compiles to nothing and falls to the enactor, per the standing
rule. No leniency here — a half-read control effect strands a card on the wrong
side of the board permanently, which is worse than any other mis-parse in the
engine.

**Gate:** Act of Treason takes a creature and gives it back at end of turn;
Mind Control keeps it until the aura dies; a stolen creature that dies in
between lands in its owner's graveyard (T2 and T3 meeting).

## T4 — Extract the AI executor (R7)

`Tabletop.jsx` is 5853 lines and is the main drag on everything after it.
`executeAiActionList` spans 936–1345; the `setGameState(prev => …)` switch
inside it is already a pure `(state, action, ctx) → state` — it just cannot be
reached from a test.

- New `src/engine/aiExecutor.js`: `applyAiAction(state, action, ctx) →
  { state, shouldPause }`. `ctx` carries `{ tokensData, sandboxMode }`, the
  only two closure reads in the switch body.
- `Tabletop.jsx` keeps the async queue, the timers, the undo grouping and the
  `setIsAiExecuting` flags — **per architecture rule 3, the state model and
  automation effects are extracted *around*, not rewritten.** The component
  loses ~330 lines and gains a one-line call.
- The `PASS_PHASE` branch stays in the component: it is control flow over the
  queue, not a state mutation.

**Gate:** each action type gets a direct unit test — `TAP_CARD`, `CAST_SPELL`,
`PLAY_LAND`, `DECLARE_ATTACK`, `CHANGE_LIFE`, `ADD_COUNTER`,
`ACTIVATE_ABILITY`, `MOVE_ZONE`. None of them has one today.

## T5 — Release

Re-measure `deck-report` against the T-series baseline above. Update
`docs/PROJECT_STATE.md`, README, roadmap. `npm version 0.3.2`.

---

## Housekeeping folded in

- A stray agent worktree under `.claude/worktrees/` produces 2 of
  the 4 lint warnings. It has **no commits ahead of `main` but does carry an
  uncommitted `Tabletop.jsx` modification**, so it is *not* being removed —
  `.claude/` gets an eslint ignore instead. Deleting it is the user's call.
- `framer-motion` is in `dependencies` and imported nowhere in `src/`. Drop it.

## Explicitly not in 0.3.2

Priority, replacement effects, CR 613 layers, modal spells, save/resume. All
0.4.0. The temptation during T3 will be to reach for a layer system because
control-changing is a layer-2 effect; do not. A control-change that moves the
card between two arrays is the model this engine already has, and it is correct
for every card that only changes control.

---

*© 2026 ChuckleCorp*
