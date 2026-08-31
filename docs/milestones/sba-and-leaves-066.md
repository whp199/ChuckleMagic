# 0.6.6 — "Priority and Departure" (milestone prefix L)

The two follow-ups 0.6.5 left, taken in the order the measurement argued for
rather than the order they were written down.

---

## What was measured first

**K5's scope collapsed under measurement.** It was carried as "`leavesBattlefield`
as a real event". Sweeping the seven presets for cards that TRIGGER on a
permanent leaving the battlefield found **exactly one**:

| card | deck | clause |
|---|---|---|
| Outpost Siege | Draconic Rage | `• Dragons — Whenever a creature you control leaves the battlefield, this enchantment deals 1 damage to any target.` |

Thirteen other cards matched a "return to hand" pattern and every one is an
EFFECT that returns something, not a trigger on leaving — Eternal Witness,
Golgari Findbroker, the karoo lands. They need no event.

So K5 is a new bus event with seven emission points to unlock one card, and K6 is
a correctness fix that lets a workaround be deleted. **K6 first.**

---

## L1 — state-based actions where a player receives priority (was K6)

CR 704.3: SBAs are checked whenever a player would receive priority. This engine
checked them at the end of `applyMutations` and **nowhere else**.

For every SBA that existed before 0.6.5 the difference was unobservable, because
whatever makes a creature die is itself a mutation — the check and its cause
arrived together. A Saga is the first whose CONDITION arrives without one: the
final chapter resolves, the stack empties, and nothing else happens. 0.6.5 K4
measured a finished Saga sitting on the battlefield through a full turn cycle and
patched it with a narrow Saga-only sweep. That workaround is now deleted.

### The cycle that had to be broken first

`priority.js` needed `runStateBasedActions`, and:

    priority.js → sba.js → events.js → priority.js

`events.js` imports `afterStackPush` to hand priority back after it stacks a
trigger. The two pure grant primitives moved to a new leaf, `engine/priorityCore.js`,
which imports nothing; `priority.js` re-exports them, so **no existing import
path changed**. This is 0.6.3 H1's move one module over — `hasKeywordWithStatics`
went from statics.js to rules.js for the identical reason, and is re-exported
from its old path.

`afterStackPush` deliberately does NOT check. A stack push is always the tail of
a mutation that just ran, and `applyMutations` already ends in the sweep.

### One place it could not reach, and why

`beginStepPriority` now checks — and the app never calls it. `progressPhase`
(services/gameEngine.js:383) re-implements the grant inline:

```js
priorityPlayer: stepGrantsPriority(nextPhaseName) ? nextActivePlayer : null,
```

That is a one-funnel violation older than this milestone, and it cannot be fixed
from here: `gameEngine` cannot import `sba.js`, because `sba → events →
gameEngine` is another cycle. The step boundary is covered from the Tabletop
funnel instead, and the duplication is carried as **L3**.

### L1b — a bug this milestone's own drive found in 0.6.4's fix

Driving L1 with a 0-loyalty planeswalker on the board, the walker was not swept.
The scenario loader had **re-stamped him from 0 back to his printed 3**.

`withStartingLoyalty` guarded with `if (counters.loyalty) return card;` — and
zero is falsy, so a walker legitimately AT zero was reset to printed loyalty and
made immortal. That is exactly the failure `planeswalkers.js`'s own header warns
about one function over, and exactly the distinction `hasKnownLoyalty` exists to
draw. 0.6.4 J2b put that guard into `damagePlaneswalker` and did not put it here;
the same commit then called this function from the scenario loader, which is what
made a latent bug reachable.

Consequence while it lasted: a scenario board could not express a dying
planeswalker at all. Scenarios are how this project reproduces bugs, so a
scenario that silently rewrites the board it was written to state is worse than
its own bug.

**Rule this earns, and it is the third time: `X || default` and `if (x)` are the
wrong shape for any value whose ZERO is meaningful.** Loyalty has now been
mis-read this way in `damagePlaneswalker` (0.6.4 J2b), in this function (L1b),
and the same class produced 0.6.2's NaN-amount bug.

---

## L2 — `leavesBattlefield` as a real event (was K5)

One card, and the reason it took a milestone is not the card.

**Every departure now goes through ONE funnel, `emitPermanentLeft` in
`events.js`.** It asks both questions — `dies` (only into a graveyard, CR 700.4;
Blood Artist must not see an exile) and `leavesBattlefield` (always) — so the two
can never disagree about whether something left.

That shape was chosen because the alternative was measured. `dies` alone is
emitted from **six** places: `MOVE_CARD`, `DESTROY_ALL`, the casualty applier,
the SBA sweep, combat, and the vanishing counter. A departure event needs all six
PLUS the exits that are not deaths. Six sibling additions is six chances to miss
one, and a trigger that fires in some of those places and not others is the
under-fire shape 0.4.4 warns hardest about — invisible, and indistinguishable
from the card simply not working. This session had already been bitten twice by
its cousin: a rule fixed at one call site and left at its siblings (0.4.2 Y1b at
one of three, 0.6.3 H3 on statics but not triggers).

`MOVE_CARD` is the site that made the two questions genuinely different: it is
the only departure whose destination is not always a graveyard. Exiled, bounced
and shuffled-away permanents left too, and only it could say so.

**Draconic Rage abilities 92 → 93.** One ability, exactly the one card the scan
named; no card count moved, because Outpost Siege was already executable on its
Khans chapter.

### What this closed, and it took three milestones

| | |
|---|---|
| 0.6.4 J3 | built the any-target damage rung — and could not reach this chapter |
| 0.6.5 K2 | made the chapter a real triggered ability, gated on the chosen mode |
| 0.6.6 L2 | gave the bus the event to deliver it |

Driven on the natural path: a blocked Grizzly Bears dies in combat, the log reads
`"Grizzly Bears" leaves the battlefield — "Outpost Siege" trigger(s) go on the
Stack`, and the damage choice offers the AI, the Wurmcoil Engine that killed it,
or yourself.

**Two tests that asserted a REFUSAL failed when this landed, and that is the
property they were written for.** 0.6.4 and 0.6.5 both pinned "Outpost Siege
cannot fire" with the reason in the comment. A refusal pinned by a test announces
itself the moment something starts serving it, instead of quietly becoming a lie.

---

## Where this stands

Gates: `npm test` 1844 passed + 1 expected-fail across 119 files, `npm run lint`
0 errors / 2 intended warnings, `npm run build` clean.

## Follow-ups leaving 0.6.6

- **L3** — `progressPhase` (services/gameEngine.js) re-implements the priority
  grant inline instead of calling `beginStepPriority`. Unfixable from inside this
  release: `gameEngine` cannot import `sba.js`, because `sba → events →
  gameEngine` is a cycle. The step boundary is covered from the Tabletop funnel
  meanwhile.
- **J3d** (0.6.4) — an `attackBatch` event off the declare-attackers funnel, for
  Alibou. Still the same shape as L2 and still unmeasured beyond one card.
- Both Classes and both Sagas remain HALF-WORKING; their band and chapter EFFECTS
  are parser work, not more staging.
