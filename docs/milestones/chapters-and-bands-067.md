# 0.6.7 — "Chapters and Bands" (milestone prefix M)

0.6.5 and 0.6.6 made the Classes and Sagas *reachable*: their levels and chapters
now exist, arrive on time, and gate correctly. All four cards then sat at
HALF-WORKING, because reaching an ability is not the same as being able to run
it. This is the parser work that was deferred, scoped the usual way.

---

## M1 — reminder text is not an ability

The first dead row on **all four** cards was the same thing: parenthesised
reminder text, minted into an ability by the compiler.

A line that is entirely parenthesised gets UNWRAPPED rather than dropped, and it
has to be — that is how Scryfall prints a land's real mana ability, `({T}: Add
{B} or {G}.)`. Measured across the seven presets there are **thirteen** distinct
wholly-parenthesised lines and the split is total:

| | |
|---|---|
| eleven | `{T}: Add {B} or {G}.` — real mana abilities, every basic and dual |
| two | `Gain the next level as a sorcery to add its ability.` (Class) and `As this Saga enters and after your draw step, add a lore counter. Sacrifice after III.` (Saga) |

The discriminator is what a parenthesised ABILITY always has and reminder text
never does: a cost separator or a mana symbol. Deliberately the conservative
test — anything ability-shaped is kept — because the error directions are not
equal. A reminder wrongly kept is one dead row in a measure; a real ability
wrongly dropped is a card that silently does less.

CR 207.2 says reminder text has no rules meaning. Since 0.6.5 it was doubly
wrong: both sentences describe machinery the engine now IMPLEMENTS (K3's levels,
K4's lore counters), so they were counted as abilities the card fails to execute
— and the enactor was being handed "Gain the next level as a sorcery" as
something to resolve.

**Result:** four denominators drop by exactly one each — Simic Ramp 134 → 133,
Planar Portal 148 → 147, Draconic Rage 157 → 156, Forces of the Imperium 162 →
161. The three decks with no Class or Saga do not move. Card counts and every
numerator are unchanged.

---

## What is left, and how shared each shape is

The four cards' remaining unparsed clauses, swept across the whole corpus so the
milestone is scoped by reach rather than by which card prompted it:

| shape | cards | where |
|---|---|---|
| **"Each opponent sacrifices a creature of their choice"** | **3** | Birth of the Imperium, Dusk Mangler, Earth-Cult Elemental — three different decks |
| **life lost this turn** | **3** | Warlock Class, Light Up the Stage, Theater of Horrors |
| **"don't untap during their controller's next untap step"** | **2** | Kiora Bests the Sea God, Shipbreaker Kraken |
| a creature died this turn | 1 | Warlock Class |
| "when this Class becomes level N" | 1 | Warlock Class |
| dice-roll replacement | 1 | Barbarian Class |
| "for each opponent who controls fewer…" | 1 | Birth of the Imperium |

The top three reach **eight card-slots across four decks**; the other four are
one card each. So:

- **M2** — each opponent sacrifices a creature of their choice
- **M3** — a life-lost-this-turn tracker (0.6.3 already named this as Davros's
  enabler, so it is the fourth card that shape unlocks)
- **M4** — "they don't untap during their controller's next untap step"

The four singletons are recorded as follow-ups rather than built. Two of them are
genuinely bigger than they look: the dice-roll clause is a **CR 614 replacement
effect**, and "when this Class becomes level 2" is a **new trigger event** —
neither is parser work at all.

## Pass conditions

1. `coverage-report --presets` moves only decks holding one of the targeted
   cards, and by the number of clauses actually served.
2. Every card the shape reaches moves, not just the one that prompted the work —
   that is the whole reason for scoping by sweep.
3. Gates green, and each milestone driven on the natural path.

---

## M2 — "Each opponent sacrifices a creature of their choice"

The same decision Archfiend of Depravity already had a rung and a picker for,
printed from the other end: how many GO rather than how many stay. Reusing that
rung is the whole design — a second opponent-sacrifice channel would be two UIs
and two policies for one rules concept.

**Result: Forces of the Imperium 99 → 100 abilities** (Birth of the Imperium's
chapter II). Every other deck byte-flat.

### One answer for the pool

The filter is not always `creature` — Earth-Cult Elemental says `permanent` — and
that exposed the real problem. "What may be picked" was computed in **four**
places: the rung that decides whether anything happens, the AI's policy pick, the
modal's candidate list, and the completion handler that works out what was left
behind. Three of them hardcoded `creature`. Right while Archfiend was the only
card with the shape; silently wrong the moment a second printing arrived.
`sacrificePool` is now that one answer.

The completion handler is where getting it wrong would have hurt most: the
selection MEANS opposite things in the two printings — Archfiend's picks what
stays, this one picks what goes — and reading one as the other sacrifices the
board.

### The shape reached one of its three cards, and the other two are not parser gaps

| card | outcome |
|---|---|
| Birth of the Imperium | **executes** |
| Dusk Mangler | refuses — its clause is a COMPOUND: "sacrifices a creature of their choice, **discards a card, and loses 4 life**". 0.6.0 E1's rule is that a sentence whose remainder cannot be delivered refuses whole. |
| Earth-Cult Elemental | refuses — and this one is the interesting failure. |

**Earth-Cult is a structural limit, not a missing template.** Its rows sit in a
d20 table, and rows resolve as PLAIN MUTATIONS. A rung-only atom emits nothing
inline — that is what makes it rung-only — so a row carrying one would parse
perfectly, emit an empty list, and the card would roll its die and do nothing
while reporting executable.

0.6.2 G3 had pinned Earth-Cult as refused with exactly that reasoning in its
comment, and **that test is what caught this**: teaching the parser the sacrifice
rows made them parse, and the refusal it was protecting evaporated. `diceTable`
now refuses a row carrying any RUNG_ONLY kind — checked against the shared list,
so a future rung cannot quietly become servable in a row it was never written for.

### Support for "each player" was built and then removed

Earth-Cult's 1–9 row is "Each **player** sacrifices…", which also takes the
card's own controller. That was implemented — atom, rung, and the controller's
half riding on the request — and then reverted, because the row refuses anyway
and no other corpus card prints the wording. Machinery whose only consumer cannot
reach it reads as coverage that does not exist; 0.6.4 already reverted a scry
rider on the same grounds.

Worth recording from the attempt: the first version returned the controller's
half as an extra field beside `requests`, and **the caller reads `requests` and
nothing else** — so it was silently dropped and the AI simply never sacrificed.
Anything a rung needs applied has to ride the request itself.

---

## M3 — an amount that is a property of the TURN

"Each opponent loses life equal to the life they lost this turn" (Warlock Class,
level 3). The number is not on the card and not on the board.

`lifeLostThisTurn` is tracked in `CHANGE_LIFE` — the one applier every life
change goes through, combat damage included, since the damage step emits it —
counted per side and cleared with the turn, exactly like `spellsCastThisTurn`
which 0.4.2 Y5 added for the same reason.

**Only LOSS counts, and a life gain does not cancel it.** "The life they lost
this turn" is a running total of losses, not a net change: a player who loses 3
and gains 3 has still lost 3, and Warlock Class drains for 3.

**Result: Planar Portal 74 → 75 abilities.**

### The report had to be taught, again

The first measurement moved nothing. `coverage-report` probes with a synthetic
state, that state had no tracker, and the atom correctly refuses at zero — 0.6.2's
rule that an amount nobody can compute must not become a mutation. So every card
of this shape scored dead and the rung serving them measured as having done
nothing. `PROBE_STATE` now supplies the turn trackers, for the same reason it
already supplies `probeTargetFor`: the question this script asks is "would this
emit once the GAME hands it what it needs".

## M4 — two printed sentences, one action

"Tap all nonland permanents target opponent controls. **They** don't untap during
their controller's next untap step." (Kiora Bests the Sea God, chapter II.)

The second sentence says "they", meaning the ones just tapped, so it folds into
the first — the pattern Act of Treason's "Untap it." already uses. The rider
rides the SAME mutation, so the two halves cannot be applied separately: emitting
the tap without it would be a half-resolution that logs success, which is what
0.6.0 E1 exists to prevent.

The flag is consumed AND cleared in the same untap pass, which is what makes it
"next" rather than "every".

**Result: Simic Ramp 96 → 97 abilities.**

The possessive was the fiddly part and cost a measurement round: Scryfall prints
"their controller**'s**" with the `s` AFTER a curly apostrophe, and the first
regex looked for it before. Shipbreaker Kraken's variant — "during their
controllers' untap steps **for as long as you control this creature**" — is a
different mechanic (an ongoing conditional, not a one-shot) and is deliberately
not matched.

---

## Where 0.6.7 stands

| card | before | after |
|---|---|---|
| Kiora Bests the Sea God | 2/3 | **3/3, fully served** |
| Warlock Class | 2/5 | 3/5 |
| Birth of the Imperium | 1/3 | 2/3 |
| Barbarian Class | 2/5 | unchanged |

Deck totals: Simic Ramp 96 → 97, Planar Portal 74 → 75, Forces of the Imperium
99 → 100 abilities, and four denominators down one each from M1. Golgari Elves,
Lorehold Legacies and Mind Flayarrrs never move — none holds a Class or a Saga.

Gates: 1876 tests across 122 files, 0 lint errors, clean build.

**A correction worth recording.** Reading "not listed in the half-working
section" as "fully served" was wrong — that list TRUNCATES. Only Kiora actually
became fully served, which the half-working COUNT shows (Simic 9 → 8, while
Planar Portal and Forces held at 21 and 28). The right instrument was the count,
not the presence of a row.

## Where this stands

**0.6.7 SHIPPED 2026-08-24 (v0.6.7).** Gates: 1876 tests + 1 expected-fail across
122 files, 0 lint errors / 2 intended warnings, clean build.

## Follow-ups leaving 0.6.7

- **Barbarian Class L1** — "If you would roll one or more dice, instead roll that
  many dice plus one and ignore the lowest roll" is a **CR 614 replacement
  effect**, not parser work.
- **Warlock Class L2** — "When this Class becomes level 2…" is a **new trigger
  event**, not parser work either.
- **Birth of the Imperium III** — "Draw two cards for each opponent who controls
  fewer creatures than you", a conditional count.
- **Dusk Mangler** — a compound the sacrifice shape correctly refuses whole.
- **Earth-Cult Elemental** — structural: dice rows cannot carry a rung-only shape.
- **Light Up the Stage / Theater of Horrors** — now that `lifeLostThisTurn`
  exists, both are reachable: Spectacle is an alternative cast cost, and Theater
  is a conditional play-permission.
