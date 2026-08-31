# 0.4.0 — "Priority"

**W1–W5 complete · from `main` at v0.3.4 · milestone prefix `W`**

The releases from 0.3.0 to 0.3.4 taught the engine to *read* cards. This one
gives the second player a chance to *use* them.

---

## The number this release is scoped from

**40 of the 111 non-land cards in the EDHREC top 200 are instants — 36%.**

Swords to Plowshares, Path to Exile, Counterspell, Cyclonic Rift, Force of
Will, Heroic Intervention, Lightning Bolt, Deadly Rollick, Teferi's Protection,
Beast Within, Negate, Arcane Denial, Swan Song, Abrade, Boros Charm, Flawless
Maneuver, Deflecting Swat, Fierce Guardianship, Akroma's Will…

`coverage-report --top 200` already scores most of them **executable**. The
engine resolves their text correctly. They are unreachable anyway:

- `triggerAiDecision` has exactly two call sites — the phase automation effect
  (`Tabletop.jsx:431`, gated on `activePlayer === 'ai'`) and the **"Ask AI to
  Respond"** button (`Tabletop.jsx:3660`). On the player's turn the AI does
  nothing unless the human clicks a button asking to be blown out.
- `dummyAi.js:100` returns `'Not my turn.'` → `PASS_PHASE` whenever it is not
  the active player. **Practice Mode's opponent has never cast an instant on
  the player's turn — not even when asked.**
- `rules.js:557` says it outright: *"We don't model full priority — instants/
  flash are allowed any time."* One-sided permission is not interaction.

### This is deliberately NOT a coverage release

Per `docs/PROJECT_STATE.md` §1a, a milestone that does not move the coverage
table is mis-scoped **unless it is structural and says so up front**. This says
so up front. `coverage-report` is expected to come out roughly flat; the
release is measured by a different question — *can the card ever be cast by
the side holding it?* — and the answer for 40 top-200 instants is currently
"only on its controller's own turn, by the human, or by a button click."

**Pass condition:** the AI casts a counterspell, a removal instant and a combat
trick in a driven real game, with no "Ask AI to Respond" button on screen, and
without an LLM round-trip in windows where it holds nothing castable.

### Met, in W4 and again in W5

```
AI taps "Island" and floats {U}
PLAYER casts "Brainstorm" onto the Stack.
AI responds!
AI casts "Counterspell" onto the Stack. (Targeting spell ID: stack_…)
"Brainstorm" is countered! It will not resolve.
AI passes priority.
```

In W5 the same game had the AI cast a six-mana Shipbreaker Kraken on its own
turn **and** still counter on the player's — developing and holding up at once,
which is the whole point of the reservation heuristic.

Not demonstrated in a driven game: instant-speed **removal** and a **combat
trick**. Both paths exist and are unit-tested (`generateDummyResponse` aims
removal at the biggest attacker; the declare-blockers window is a stop), but
the practice decks used for verification had no removal in them. Carried to
0.4.1 as a verification gap, not a code gap.

### The measurement, as predicted

Flat, and that was the stated pass condition for a structural release:

| | v0.3.4 | v0.4.0 |
|---|---|---|
| non-land executable (top 200) | 83/111 (74.8%) | **83/111 (74.8%)** |
| all 200 | 162/200 (81.0%) | **162/200 (81.0%)** |
| rank 1–50 / 51–100 / 101–200 | 94 / 88 / 71% | **94 / 88 / 71%** |
| preset Elvish / Simic | 66 / 56 | **66 / 56** |

0.4.0 did not teach the engine a single new card. It made 40 cards it already
understood reachable by the side holding them.

---

## Scope

**0.4.0 is priority only.** Save/resume moves to 0.4.1 — it then serialises one
state shape that already includes priority, instead of being written twice.
The scenario sandbox editor moves to 0.4.2.

---

## Milestones

| | What it does |
|---|---|
| **W1** | Real combat steps — the phase model gains somewhere to hold a window |
| **W2** | `engine/priority.js` — the pure priority state machine, plus `canRespond` |
| **W3** | Arena-style stops and auto-pass for the player |
| **W4** | The AI holds priority; "Ask AI to Respond" is retired |
| **W5** | The AI holds up mana on its own initiative; real-game verification |

### W1 — Steps

`combat` becomes five steps:

```
untap upkeep draw main1
  beginCombat declareAttackers declareBlockers combatDamage endCombat
main2 end
```

Defined in only three places today — `gameEngine.js:186`, `Tabletop.jsx:923`
(`PHASE_ORDER`) and `PhaseTracker.jsx:5` — and the existing buttons map onto
the new steps nearly 1:1: "Declare All Attackers" belongs to
`declareAttackers`, the shield buttons to `declareBlockers`, and "Resolve
Damage & Clash" becomes the transition out of `declareBlockers`.

**No `cleanup` step.** End-of-turn cleanup stays exactly where it is, in the
`end → untap` wrap in `progressPhase`. It is correct for two players, and that
block is load-bearing — it carries the 0.3.2 fix where the combat-reset branch
read `state` instead of `updatedState` and until-end-of-turn buffs never wore
off. Moving it buys nothing and risks that.

**Back-compat:** `currentPhase: 'combat'` must keep working. Undo snapshots,
every fixture written before today, and the two playtest decks' saved states
all carry it. A normalizer maps the legacy value to `declareAttackers`.

The phase ribbon stays **seven** chips. Combat is one chip that names its
current sub-step — which is exactly how Arena presents it, and 11 chips in a
ribbon is noise.

### W2 — The priority machine

`src/engine/priority.js`, pure, no React:

- State gains `priorityPlayer` and `passedInSuccession`.
- `passPriority(state)` returns one of `RESOLVE` (both passed, stack non-empty
  — resolve the top object, then priority returns to the active player),
  `ADVANCE_STEP` (both passed, stack empty), or `HAND_OVER`.
- Putting an object on the stack resets the pass count and returns priority to
  its controller (CR 117.3c) — this is what makes counter-wars work.
- The active player receives priority first in every step that has one.
- `untap` grants no priority.

And the load-bearing efficiency primitive:

- **`canRespond(state, side)`** — a pure predicate answering "does this side
  have any legal instant-speed play right now?" (an instant or flash card in
  hand it can actually pay for, or an activatable ability that isn't
  sorcery-speed). Both auto-pass and the AI gate on it. Without it, real
  priority means an LLM round-trip at every window, which is unplayable and
  expensive. Reuses the existing cost solver — it must not become a second
  affordability path (architecture rule 2).

### W3 — Stops and auto-pass

The player auto-passes any window where `canRespond` is false. Stop settings
choose which of the remaining windows actually stop: per-step toggles, "stop
only when I can respond" as the default, a full-control modifier that forces
every window, and **hold priority** after casting so a second spell can go on
top of the first.

### W4 — The AI holds priority

"Ask AI to Respond" comes off the board. The AI is consulted at each priority
it holds **and only when `canRespond(state, 'ai')` is true** — otherwise it
passes with no model call at all. Needs a `PASS_PRIORITY` verb distinct from
`PASS_PHASE`, and validation for it (architecture rule 4: the AI chooses, it
does not describe).

`dummyAi` gets a real response policy so Practice Mode plays the same game:
counter what it can counter, remove the biggest threat, save a creature that
is about to die.

**Two things W3 deliberately left here**, both harmless while the AI passes
instantly and both rules holes the moment it does not:

- **"Resolve All"** still resolves the stack directly, skipping the opponent's
  window entirely. It has to become "auto-pass until the stack is empty".
- **The AI's `PASS_PHASE`** is still a phase advance rather than a priority
  pass. W3 stopped it ending a step with a non-empty stack (see below), but
  under a responding AI it should go through `passPriority` like everything
  else.

### W5 — Holding up mana

The AI stops tapping out in main1 when its hand holds instants worth
representing — a pure heuristic reserving mana against what it can actually
cast, not a prompt asking the model to be clever. Then the habit that has
caught something in every single milestone since R2: **drive a real game.**

---

## Risks, named up front

1. **The automation effects in `Tabletop.jsx` are load-bearing** (architecture
   rule 3). Priority is inserted *around* them — a pure engine module the
   component drives — never by rewriting the state model or the ref mirrors.
2. **Priority multiplies AI round-trips.** `canRespond` is the answer and it
   ships in W2, before anything depends on it.
3. **Auto-resolve already exists** (`Tabletop.jsx:562`) and overlaps what
   priority does. It becomes a *stop setting*, not a second resolution path.
4. **The AI turn loop assumes `PASS_PHASE` ends its involvement.** Under
   priority it does not. The `executeAiActionList` queue and the
   `isAiExecuting` flag need to survive a priority round; the comment at
   `Tabletop.jsx:558` about the queue looking idle while a spell sits on the
   stack is the exact hazard.
5. **`canCastNow` gets stricter.** It currently permits an instant at any time,
   which was a lie in the player's favour. Under priority it needs an actual
   window — and the sandbox-mode escape hatch must still bypass it.

---

*© 2026 ChuckleCorp*
