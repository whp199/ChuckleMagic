# 0.4.4 — "The Table"

**SHIPPED as v0.4.4 · from `main` at v0.4.3 · milestone prefix `A`**

Scoped entirely from one live testing session, not from the corpus. Six items
reported, two with debug logs. **This is not a coverage release** — it is
expected to move the non-land number by roughly nothing, and says so up front
(§1a permits that only when declared in advance).

What it is scoped from instead: *does the table work like a table?* Three rules
the engine never had, and three places where the player cannot take over when
it gets something wrong.

---

## What the logs actually found

### A1 — upkeep triggers fire only if a timer wins a race

Reported as "my Cemetery Tampering did not do my upkeep trigger". The card
parses correctly and correctly wants to go on the stack — probing
`emitEvent(state, {type:'upkeep'})` in isolation pushes it. It was never asked.

**There are two code paths out of the upkeep step and only one fires triggers:**

| | fires upkeep triggers? |
|---|---|
| passive-phase automation, `Tabletop.jsx:549` — an **800ms timer** | yes |
| the priority loop's `ADVANCE_STEP`, `Tabletop.jsx:1202` | **no** |

From the reported log, with timestamps:

```
1509 LOG   PLAYER entering UPKEEP Phase.
1511 priority upkeep/player/0  loop for player        t=…853796
1513 priority upkeep/ai/1      loop for ai
1514 priority upkeep/ai/1      ai auto-pass armed
1515 LOG   PLAYER entering DRAW Phase.                 t=…854321   ← ~525ms
```

The loop got there first, `progressPhase` ran, and upkeep was over. Cemetery
Tampering sat on the battlefield throughout.

This is architecture rule 10's corollary in a new place — *two lists that mean
the same thing will drift* — and it has been live since 0.4.0 introduced the
loop. §3 already recorded half of it ("the passive-phase automation still walks
untap/upkeep/draw on its own timer") without noticing that the two paths
disagree about triggers.

**The fix is one funnel, not two.** A single `advanceStepFrom(state)` that
fires the leaving step's triggers and then calls `progressPhase`, used by both
call sites. Not "add the call to the loop as well" — that is a third list.

### A2 — there is no maximum hand size

Not a bug, an absence: `phases.js:58` says "there is no cleanup step,
deliberately". CR 514.1 discards down to seven at the cleanup step, and nothing
in this engine has ever done it, for either side.

### A3 — affinity, and self-referential cost reduction

Reported as "the AI tried casting Emry and it did not enter the battlefield".
The validator blocked it four times:

```
[Validator] Blocked AI casting "Emry, Lurker of the Loch": Not enough mana for {2}{U}.
   ai board: ["Vault of Whispers (T)", "Island (T)"]
```

Vault of Whispers is an **artifact** land. Emry has *Affinity for artifacts* —
"this spell costs {1} less to cast for each artifact you control" — so it cost
`{1}{U}`, and the AI had exactly two mana. `Affinity for artifacts` compiles as
`spell/unparsed` and produces no cost modifier.

`statics.js` has owned cost modifiers since 0.3.1 S4, but only the form printed
on **another** permanent ("Artifact spells you cast cost {1} less"). A
reduction printed on the spell **itself**, scaling with a board count, is a
different shape and has no owner.

---

## Scope

| | What it does | Kind | Status |
|---|---|---|---|
| **A1** | One funnel out of a step, so upkeep/end-step triggers cannot be raced away | rules bug | **done** |
| **A2** | Maximum hand size and the cleanup discard (CR 514.1), both sides | rules gap | **done** |
| **A3** | Affinity / "costs {1} less to cast for each …" | rules gap | **done** |
| **A4** | The player can resolve their own trigger, and scry/surveil/mill by hand | escape hatch | **done** |
| **A5** | Judge & Rules Office moves to a pop-out panel | UI | **done** |
| **A6** | Card preview follows the cursor instead of a fixed slot | UI | **done** |
| **A7** | Debug capture records mana, hands, graveyards and the decklists | tooling | **done** |

### Result

Coverage held **exactly flat**, which was the declared pass condition:
98/111 non-land (88.3%), 178/200, rank bands 96 / 92 / 84%, presets Elvish 67
and Simic 58. Tests 1092 → 1118.

**A7 was added mid-release**, from a direct question — "is the entire decklist
in the debug btw?" It was not, and its absence had constrained both of this
release's diagnoses: Emry's floating mana had to be inferred from a "taps X and
floats" line, and Cemetery Tampering's "twenty or more cards in your graveyard"
condition was uncheckable against `pGrave: 0`.

### What the release found that nobody reported

- **Player end-step triggers never fired at all, ever.** A1's funnel closed it:
  end-step triggers were only fired on the branch that handles the AI's turn.
- **The AI's discard order was board-only**, which A2 promoted from a
  rarely-hit path to something that runs every turn it floods — an AI with one
  land in play, seven in hand and three spells pitched all three spells.

**Order is by blast radius.** A1 affects every game and every triggered
ability of its class; A2 affects every game; A3 is a keyword. A4–A6 are the
half the user can see, and A4 is the one that makes the other two rules gaps
survivable when the next one turns up.

### A4 — the escape hatch, stated as a principle

The user's own framing: *"I think it's ok to let the human user resolve their
own triggers if they need to."* That is the existing sandbox-mode philosophy
(rules enforced, with a persistent manual override) applied to the one place it
was missing. A trigger the engine cannot read currently goes to the enactor or
nowhere; the player should be able to say "I'll do it" and have the tools to.

Which is what makes the library tools part of the same milestone rather than a
separate nicety: **`ZoneBrowserModal` can already let the player draw at any
time, and that is the only verb it has.** Scry, surveil and mill are the same
interaction against the same zone, and without them "let me resolve it myself"
is not actually possible for most of the cards that need it.

### A6 — why the preview moves

Locked to a fixed panel slot, the large readable card is unreachable while any
other zone is open — exactly when it is most needed (browsing a graveyard,
picking from a tutor). Following the cursor keeps it available everywhere, and
matters more on a hi-res display where the board-sized art is unreadable.

---

## Verification

Gates green at every milestone, a real commit per milestone. Coverage
re-measured **once at the end** rather than per milestone: no milestone here
targets a card, and a flat non-land number is the expected result.

The regression floor still applies: Elvish 67/78, Simic 58/78 must not fall.

`scenarios/` gains one per rules milestone — an upkeep trigger that must fire
through the priority loop (A1), a hand of nine at end of turn (A2), and Emry
with an artifact land (A3). A1's is the important one: it is a **race**, so the
scenario has to drive the path that lost, not the one that won.
