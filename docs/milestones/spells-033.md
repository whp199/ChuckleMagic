# 0.3.3 — "Spells"

**Planned 2026-08-10 · from `main` at v0.3.2**

0.3.2 built a rung and left it empty. This release fills it.

---

## The measurement that scopes this

0.3.2 T3 added the missing compiled-**spell** rung to `resolution.js`: an
instant or sorcery whose every clause the compiler reads now resolves
deterministically, no LLM. Audited across the user's two playtest decks
(171 unique cards) immediately after shipping:

| | count |
|---|---|
| registry-covered (exact overrides) | 38 |
| permanents with compiled abilities | 111 |
| permanents fully silent | 5 |
| **instants/sorceries that execute through the new rung** | **0** |
| instants/sorceries that parse but emit no mutations | 2 |
| instants/sorceries the compiler refuses outright | 15 |

**Zero.** The rung is correct, tested, and load-bearing for Act of Treason —
and in these two decks it currently carries nothing. That is the whole argument
for this release: the expensive structural half is done, so widening the
effect-atom vocabulary now converts directly into cards that work, which was
never true before 0.3.2.

The 17 non-registry instants and sorceries in the decks:

```
parse, emit nothing   Buried Alive · Entomb
refused outright      Chaos Warp · Dispatch · Displace · Ember Island Production
                      Ghostly Flicker · Negate · Organic Extinction · Rise and Shine
                      Spirit Water Revival · Big Score · Breach the Multiverse
                      Faithless Looting · Ruinous Ultimatum · Thrilling Discovery
                      Unexpected Windfall
```

**Target: 10 or more of those 17 executing, measured the same way.** Not
"readable" — executing. The audit script becomes a permanent `npm run` target
in U1 so this number can never drift back into meaning what the parser thinks.

---

## Why this and not 0.4.0 "Priority"

Priority is still the headline gap and still the 0.4.0 headline. But it is a
large structural release, and it will be easier to build on a resolution path
that actually resolves things: every priority round has to decide *what
happens when a spell resolves*, and today that answer is "ask the LLM" for
every instant in the deck. Doing Spells first makes Priority smaller.

---

## U1 — The number becomes a gate ✅ SHIPPED

`npm run coverage-report` buckets every card by which rung claims it *and
whether that rung emits anything*. Runs weekly in CI on `--presets`, uploads
`coverage.json`. `docs/DECK_REPORT.md` explains readable ≠ executable.

Three corrections it forced immediately, all of them the same shape:

1. **It got its own first run wrong.** Sol Ring, Command Tower and every basic
   land came back as "nothing at all", and `Flying` was listed as a blocking
   phrasing. `rules.js` `getManaProduction` and `hasKeyword` are rungs too.
   Executable went 64.4%/59.0% → **80.5%/74.0%** once it knew that. The low
   numbers were the report's fault.
2. **CI had no decks.** The plan said "runs against the same two decks" — those
   are gitignored personal lists. It scores `--presets` instead, and `PRESETS`
   moved to `services/presetDecks.js` so a script need not load a React
   component to read a decklist.
3. **The 0.3.2 deck-report row in PROJECT_STATE was stale.** Measured before
   the `wipe` tightening; really 20/21 silent, not 19/20. Refusing to
   over-claim scores as a *loss* in that table, which is the argument for this
   script in one line.

**The headline number is not zero everywhere.** The preset decks resolve **5**
spells off compiled text (4 + 1), so the rung is wired up correctly end to end.
The playtest decks' 0-of-17 means those decks run harder spells. U2–U4 target
the playtest decks; the presets are the regression floor.

## U2 — Discard, draw-and-discard, and rummage ✅ SHIPPED (scope changed)

**What it actually was.** The plan named four rummage cards. Three of them turn
out to be blocked by *additional costs*, which this release explicitly defers —
so the card-count target was not reachable as written. What the milestone found
instead was bigger: most templates are anchored at the start of a sentence and
not the end, so **a template matched a prefix and the rest of the sentence
vanished**. Twenty-odd cards across the four measured decks; Cloudblazer and
Archon of Cruelty were doing half their ETB in real games, and Sign in Blood
drew two cards while nobody paid the life.

Shipped: the remainder rule (`whole: true` opt-out, plus subject inheritance
for "Each player draws a card, then discards a card"), the `discard` atom, the
`DISCARD` mutation with an AI heuristic and a player picker, the enactor verb,
and flashback tolerance on the spell rung.

Landed of the four: **Faithless Looting only.** The other three need U-next.

| card | status |
|---|---|
| Faithless Looting | ✅ executes off its own text |
| Thrilling Discovery | ✗ needs "You may X. If you do, Y" |
| Big Score, Unexpected Windfall | ✗ need additional costs |

## U2b — Additional cast costs ✅ SHIPPED

Taken immediately after U2 rather than deferred, because U2 proved three of its
four target cards were blocked on it and DISCARD had already paid most of the
cost.

`additionalCost` is a new clause kind carrying cost **atoms** from the existing
`parseCostAtoms` vocabulary, so `validateCosts` / `costNeeds` /
`payNonManaCosts` service it unchanged — one place charges a cost, still.

The permissive failure here is uniquely bad: compile the effect, skip the cost,
and the player holds a strictly better card than the one printed. Three guards:

1. **Only `discard` and `life` are chargeable.** Anything needing a selection
   UI we don't have leaves the clause unparsed and the whole card goes to the
   enactor.
2. **The spell cannot pay for itself** — excluded from the picker's candidates
   and from the AI's affordability check.
3. **Sandbox forgives mana, not the printed cost.** Cost gathering sits ahead
   of the sandbox shortcut in both cast paths.

Predefined artifact tokens (Treasure/Clue/Food) came along, since
`parseTokenSpec` demanded a power/toughness. They carry real rules text, which
is what lets a Treasure tap for mana.

| card | status |
|---|---|
| Faithless Looting | ✅ (U2) |
| Big Score, Unexpected Windfall | ✅ |
| Tormenting Voice, Cathartic Reunion | ✅ where they appear |
| Thrilling Discovery | ✗ still needs "You may X. If you do, Y" |

deck-b: executable **74 → 76**, instants/sorceries executing **1 → 3**.

### Original plan, for reference

Four of the 17 are the same shape, and it is the most common spell shape in
the decks not yet covered:

```
Faithless Looting   Draw two cards, then discard two cards.
Thrilling Discovery You may discard two cards. If you do, draw three cards.
Big Score           Draw two cards, then discard a card. Create a Treasure token.
Unexpected Windfall Draw two cards, then discard a card. Create a Treasure token.
```

- `discard` effect atom + a `DISCARD` mutation (the vocabulary has none — the
  AI executor's `MOVE_ZONE` is the only way a card reaches a graveyard from
  hand today, and the player has no path at all).
- "then" sequencing between atoms in one sentence.
- "You may X. If you do, Y." — a conditional pair. **The player needs a choice
  UI for this**; the AI can decide heuristically. If the UI turns out to be
  more than a small modal, cut the conditional form and take the other three.
- Treasure tokens, which `CREATE_TOKEN` can already make.

## U3 — Counters and targeted exile ✅ SHIPPED (counters only)

**The plan was wrong about the hard part.** It said stack-item targeting was
"the real work in U3". It isn't work at all: `castWithPayment` already defaults
a non-commander spell's target to the top of the stack, and by the time
mutations apply the counterspell has been popped — so "top of stack" *is* the
spell beneath it. Confirmed in a real game, not from reading the code.

Shipped: a general `counterSpell` template with a **closed list** of printed
restrictions, checked at apply time where the stack is visible;
`COUNTER_STACK_ITEM` that refuses rather than guesses and honours "can't be
countered" (which it previously ignored outright); and a `property` clause kind
so "This spell can't be countered" stops disqualifying its own card.

Unblocked: **Negate, Dispel, Dovin's Veto**, and every other plainly-worded
counter — the registry's four named entries were the only ones working before.

Still refused, deliberately: `unless its controller pays` (intervention UI),
Swan Song (its rider names the *countered* spell's controller, which
toMutations cannot express), **Dispatch** (metalcraft condition) and **Chaos
Warp** (reveal-then-maybe-play chain). Those last two were U3 targets; both
need conditionals, which is the same gap as Thrilling Discovery.

**The pattern across U2, U2b and U3:** every remaining card in this release is
blocked by *conditionals* — "Metalcraft — if you control three or more…", "If
it's a permanent card…", "You may X. If you do, Y." That is one feature, not
three, and it is what a U4 should be.

### Original plan, for reference

```
Negate              Counter target noncreature spell.
Dispatch            Tap target creature. Metalcraft — … exile it.
Chaos Warp          The owner of target permanent shuffles it into their library…
```

- `counterSpell` atom → the existing `COUNTER_STACK_ITEM` mutation. The
  registry already has Counterspell as an exact entry; this is the general
  form, and per the standing rule the registry entry keeps winning.
- Targeting a **stack item** rather than a permanent — the click-to-target
  flow has no stack mode. This is the real work in U3.
- Chaos Warp is the first card that needs T1's owner split at the *targeting*
  layer ("the **owner** of target permanent"). Nice proof the split was worth
  it; take it if it falls out, drop it if it does not.

## U4 — Conditionals ✅ SHIPPED (replaced the planned blink milestone)

U3 showed that every card still refused in this release was blocked by
conditionals, not by four separate gaps — so U4 became that instead of blink.
Scoped from a survey of all four decks:

| shape | clauses | outcome |
|---|---|---|
| `you may <effect>` | 54 | ✅ taken when pure upside, refused when it costs |
| `if you control <X>, <effect>` | 21 | ✅ evaluated at resolution |
| `This land enters tapped unless…` | ~12 | **false positive** — `landEntry.js` already owns these |
| `if it's a <type>` (reveal chains) | 4 | ✗ deferred |

**The subtle part, found by driving a game rather than by tests:** a condition
that is *known false* must not look the same as text we could not read.
Emitting nothing leaves the ability with zero mutations, which every rung reads
as "fall through to the enactor" — and the enactor, not knowing the condition
failed, would create the token anyway. A false condition now logs explicitly.

Dispatch (a U3 leftover) resolves both ways. Thrilling Discovery is still
refused, correctly: its "you may discard two cards" is a real decision.

### Remaining, for a future milestone

Reveal-and-maybe-play chains (Chaos Warp, Coiling Oracle), copy effects (Scute
Swarm, Brudiclad), and `you may X. If you do, Y.` where X is a cost — all need
either a choice UI or the copy machinery, neither of which is a template.

## Cut from 0.3.3 — Blink, generalised

```
Displace            Exile two target creatures you control, then return them…
Ghostly Flicker     Exile two target creatures, lands, and/or artifacts you control…
```

`effects.js` already has a blink entry — it covers Felidar Guardian and
Flickerwisp, both *permanents* with an ETB. The instant form with **two**
targets is not covered, and multi-target selection does not exist in the
targeting flow.

Take this only if U2 and U3 land comfortably. Two-target selection is the same
UI problem as Fabricate and Overload, both cut from 0.3.1 for exactly this
reason — and if it is built here, say so and close those out too.

## U5 — Release

Re-run `coverage-report`. Update the snapshot, README, roadmap.

---

## Explicitly not in 0.3.3

- **Priority.** 0.4.0.
- **Modal spells** ("choose one" — Ember Island Production, Austere Command).
  These need a choice UI *and* a way to represent alternatives in the IR.
  0.4.0, with the rest of the choice work.
- **Additional costs** ("as an additional cost to cast this spell…", 3 cards).
  Same reason — the cast flow has no hook for a non-mana cost today.
- **Replacement effects, CR 613 layers, copy effects.** Unchanged: 0.4.0.

## The rule that governs every milestone here

Unchanged from 0.3.0 and reinforced twice in 0.3.2: **a template must not
claim a clause it cannot execute.** The `wipe` filter did, and turned Ruinous
Ultimatum into a confident no-op that reported success. When adding an atom,
the test is not "does it parse" — it is "does `toMutations` emit something the
applier will actually do". U1 exists to make that testable in bulk.

---

*© 2026 ChuckleCorp*
