# 0.7.1 — "Copies"

**Milestone prefix `Q`. SHIPPED 2026-08-26 as v0.7.1, against `v0.7.0`.**

CR 707 token copies, scoped from the 0.7.0 measurement pass. The headline is
**Esix, Fractal Bloom — the only dead commander of the four decks** — but the
cluster around it is worth more than the commander, and it landed first.

---

## Where it stands

| | merged cards | merged abilities |
|---|---|---|
| v0.7.0 | 247/310 (79.7%) | 434/581 (74.7%) |
| **v0.7.1** | **250/310 (80.6%)** | **438/580 (75.5%)** |

**The preset decks moved more than the corpus did, because that is where the
live reports came from.** Mind Flayarrrs **47 → 50** cards and **86 → 90**
abilities; Draconic Rage 42 → **43**; Imperium 53. Nothing anywhere fell.

| deck | cards | abilities | at v0.7.0 |
|---|---|---|---|
| deck C | 80/90 (88.9%) | 131/162 (80.9%) | 80/90 · 131/162 |
| deck A | 68/88 (77.3%) | 127/171 (74.3%) | 68/88 · 127/171 |
| **Esix, Fractal Bloom** | **60/74 (81.1%)** | **96/124 (77.4%)** | 57/74 · 92/125 |
| deck B | 84/100 (84.0%) | 137/177 (77.4%) | 84/100 · 137/177 |

| preset | cards | abilities | at v0.7.0 |
|---|---|---|---|
| Golgari Elves | 67/78 | 97/117 | 67 · 97 |
| Simic Ramp | 63/78 | 97/132 | 63 · 98/133 |
| Planar Portal | 40/75 | 74/147 | 40 · 74 |
| **Draconic Rage** | **43/75** | 94/156 | 42 · 94 |
| Lorehold Legacies | 50/82 | 94/153 | 50 · 94 |
| **Mind Flayarrrs** | **50/82** | **90/158** | 47 · 86 |
| Forces of the Imperium | 53/83 | 106/161 | 53 · 106 |

Simic Ramp's 98/133 → 97/132 is Grow from the Ashes' Kicker line leaving both
halves of the fraction — the same correction Q4 makes to Rite of Replication,
and net-neutral.

**deck D is up 3 cards and 4 abilities before its commander does anything**,
and **Mind Flayarrrs is up 3 cards and 4 abilities entirely from bug reports.**

---

## Q1 — one minter, where there were three

"What does a token copy of this permanent look like?" was answered by hand at
three call sites, each rebuilding the same six-field literal:
`abilities.js`'s `tokenCopyOfSubject` (0.6.0 E8), the Squad ETB in
`mutations.js` (0.6.2 G5), and Scute Swarm's registry entry.

`src/engine/tokens.js` is one definition. It imports **nothing**, deliberately:
both `abilities.js` and `mutations.js` need it and neither imports the other, so
routing through `mutations.js` would have closed the loop
`abilities → mutations → events → abilityTriggers → abilities`.

It states what a copy carries and separates the two kinds of dropping. Counters,
`tempPower`/`tempToughness`, granted flags and control are dropped **correctly**
— they are separate fields and `getStats` keeps `card.power` printed — so
lifting `source.power` is CR 707-faithful. The `keywords` array, as-enters
choices (CR 707.2 says those **are** copiable) and the copy's own ETB are **real
gaps**, named as gaps.

> **0.9.2 corrects the middle one, and this record keeps the mistake visible.**
> CR 707.2 does *not* say an as-enters choice is copiable. Its clause covers
> "as … enters" abilities **that set power and toughness**, and "choose a
> creature type" sets neither; CR 614.12's worked example has a token copy of
> Voice of All choose its own colour as it is created. So a token copy makes
> its OWN choice and inherits nothing — which is exactly the bug a player hit
> on the tagged 0.9.1 build. The rule is stated in full in `tokens.js`.


Scute Swarm's registry entry is left alone on purpose: it is an exact NAMED
override with hardcoded text, and it has no card object to copy from.

## Q2 — Second Harvest

A pure board read over the controller's own battlefield: no target, no choice,
no rider. Two Elf Warrior tokens beside a real Llanowar Elves produce two
copies and leave the Elves alone; a board with no tokens emits nothing.

The template sits **above** the generic token template, and has to:
`TOKEN_RIDERS` refuses `copy of` for `parseTokenSpec`.

## Q3 — copy-of-self, and the intervening-if

Gruff Triplets and Vaultborn Tyrant. **The intervening-if is not decoration:**
without it a token copy makes its own copies and one Gruff Triplets fills the
battlefield — the same runaway Squad prevents by stripping `squadCount`.

Vaultborn Tyrant's `except it's an artifact in addition to its other types` **is**
served here, where 0.7.0 P6 refused the same phrase on an Aura. The difference
is real: a minted token's type line is written once, at creation, and every
consumer reads it as printed. There is no layer to thread and nothing to restore.

## Q4 — Rite of Replication

Three blockers in one clause chain. The bare `Kicker {5}` line compiled as
unparsed spell text and rule 9 refused the whole card for it — the cast flow
already charges the kicker off the rules text, so the line is an
`additionalCost` with **no cost atoms** and leaves the denominator, mirroring
the 0.6.2 Squad audit fix.

`"If this spell was kicked, create five of those tokens INSTEAD"` is folded into
the same atom at **parse** time, beside E9b's route normalisation and for its
reason: as a second atom the rider makes **six** tokens, and an orphaned rider
would leak past every acceptor keyed on `unparsed`.

**The report was taught twice, both times because the probe board could not
present what the emitter needed.** Q2 added a token (Second Harvest is sized by
tokens); Q4 added the card `PROBE_TARGET` actually names — harmless for every
emitter that puts the id straight into a mutation and never looks it up, fatal
for one that must READ the target to copy it. Each change moved exactly one card.

---

## Q6–Q10 — nine fixes, every one scoped from live play

None of these were on the plan. All of them came from the user playing v0.7.0
and saying what happened, which is the same way 0.6.8 was scoped and remains the
most productive instrument this project has.

### Q6 — evasion at block declaration

> *"I clicked 'let AI declare blocks' and it chose to block my Wharf Infiltrator
> with Inquisitor Greyfax."*

Wharf Infiltrator is a 1/1 with **skulk**; Greyfax is a 3/3. `blockPairError`
checked unblockable, flying/reach and 0.7.0 P6's `blockExcept`, and stopped. §3
of the snapshot has said *"blocking restrictions generally are not checked at
all"* since 0.4.3; this is that sentence coming due.

Vocabulary MEASURED across the 710-card cache first: skulk 2, shadow 1, fear 2,
landwalk 1, protection 4 — **intimidate 0, horsemanship 0, and both deliberately
absent**, because a restriction nobody can test is one that will be wrong when
someone finally does.

- **Shadow cuts BOTH ways** (CR 702.28) — a shadow creature cannot block a
  normal attacker either, the half usually missed.
- **Landwalk is why `blockPairError` takes the defending FIELD**, which is the
  0.7.0 P6 follow-up arriving. Absent the board it is not checked at all: an
  unwired caller under-enforces rather than inventing an answer.
- The AI's assignment path reads the same predicate the player's declaration and
  the damage step read — it was a third reader with the same blind spot.

### Q6b — "If you do" was dropped, and the "you may" taken anyway

> *"It's a 'may' trigger so I wasn't asked to decide whether or not I wanted to
> draw and discard."*

Worse than not being asked. The trigger compiled correctly —
`[draw{optional:true}, ifYouDo{then:[discard]}]` — and `toMutations` emitted
**only the draw**. A FREE CARD every time it connected: strictly better than
printed.

`RUNG_ONLY_EFFECT_KINDS` exists so a generic emitter refuses kinds only a
decision rung may serve. Its own sibling `whenYouDo` was on the list, five shape
helpers already treated `ifYouDo` as undeliverable, and it was not on the list.

Adding it broke the pay-gate rung, and **only its test said so**: the spell
escape had been *leaning* on the omission, declining to refuse a gate shape but
never returning it. It is explicit now.

**Still open, measured and named:** 14 other cards emit a "you may" effect
unconditionally, because the emitter never reads `optional` at all (Frilled
Mystic auto-counters; Vrondiss auto-damages its own creature). None drops a
rider, so none is strictly better than printed — but none can be declined
either. A may-gate rung, the payGate sibling, is its own milestone.

### Q7 / Q7b — an observed event, and the effect behind it

> *"I had Captain N'ghathrod out, did combat damage with Phyrexian Revoker and
> did not get the combat damage trigger."* … *"I also did combat damage with
> N'ghathrod himself and no mill trigger."*

Two different failures reading identically from the player's seat.

`combatDamageToPlayer` was `mode: 'subject'`, so the only card consulted was the
one that dealt the damage. **The same bug 0.6.0 E7b fixed for `etb`** — its
comment still sits at the top of EVENT_CATALOG — left behind while `dies`,
`cast`, `attack` and `leavesBattlefield` all moved over. Four observer-shaped
combat-damage triggers in the corpus had never fired for anybody, ever.

**ONE predicate answers both halves**, and that is the point: "a Horror you
control" INCLUDES the Captain, so a separate self-test got its own swing wrong —
a second bug wearing the first one's clothes, caught by its own test.

Two things the mode change broke, both caught by EXISTING tests: the observed
branch passed `payload` where subject mode passed `damage`, starving every
registry entry that counts it (**Lathril made zero Elf Warriors**); and
`fallbackRules` assumed the listener was the dealer, which is not cosmetic —
the enactor reads it verbatim.

Q7b then made the effect real. "That player mills that many cards" takes BOTH
halves from the event and neither from the card, so `compiledTriggerMutations`
had to carry `damage` and `subject` — it passed neither.

### Q8 — a mill aimed at players

> *"I played a Fractured Sanity and nothing got milled."*

Three things had to be wrong, and all three were: the mill template is anchored
`^mill N cards` (the "you mill" form); `NUMBER_WORDS` **stopped at twelve**, so
FOURTEEN could not parse however good the template was; and its `Cycling {1}{U}`
line plus its cycle trigger refused the whole card, because
`compiledSpellEffects` requires every ability to be a spell clause.

The narrowing that makes the cycling fix safe: the companion trigger is skipped
only when anchored on the keyword's own event, **not for triggered abilities on
spells generally**. A DELAYED trigger genuinely is part of what a spell does —
"Exile target creature. At the beginning of the next end step, return it" would
exile PERMANENTLY. It has its own test.

Also freed **Decree of Savagery**, which was not in the report and was found by
measuring: same three lines, same refusal, its one real clause dead all along.

### Q9 — the reveal lands

> *"I played a Foreboding Ruins on turn 1."*

Wizards INVERTED this cycle's wording. There is no "unless" in the new form, so
`isRevealLand` said false and `entersTappedAlways` matched the TRAILING "enters
tapped" — nothing after it to trip the negative lookahead. All five always
entered tapped and never asked.

**Architecture rule 12 paid for a second time on this one file**: 0.3.1 S1 was
the rename, this is the inversion.

**The reported graveyard move was NOT reproduced, and is not claimed as fixed.**
Driven on v0.7.0 and on main, in both templatings, through `enterBattlefield`
and a full state-based-actions pass; every graveyard push in the tree read. A
debug log from that game would settle it.

### Q10 — Syphon Mind

> *"The opponent played Syphon Mind and I was not asked to pick a discard nor
> did the game pick for me."*

The template read `each (opponent|player) discards N`; the card says "Each
**OTHER** player discards a card". One word, and rule 9 refused the whole spell.

Its payoff needed its own atom, placed ABOVE the generic draw template — that
one is unanchored at the end and matches the "you draw a card" prefix,
swallowing the remainder (the 0.3.3 U2 class).

---

## Q5 — Esix, and the decision it needs

> The first time you would create one or more tokens during each of your turns,
> you may instead choose a creature other than Esix and create that many tokens
> that are copies of that creature.

**Not built.** It is the structural piece, and the honest reason it is not a
rider on Q1–Q4 is that it needs a CR 614 replacement that **asks**, which this
engine has exactly one precedent for and no general machinery.

`replaceMutation(state, mut, controller, replacements)` is **pure** — it returns
`{ mutation, notes }` and no state. Every family in it is ARITHMETIC:
`{mode:'multiply', factor}` / `{mode:'add', amount}`, editing `mut.amount`.
Esix needs four things that shape cannot express:

| | why the current shape cannot |
|---|---|
| **substitution** of the whole token spec, not the count | easy — return `tokenCopySpec(chosen, { controller, amount: before })` instead of `{...mut, amount}` |
| **once per turn** ("the first time … during each of your turns") | `replaceMutation` returns no state, so it cannot record its own consumption |
| **"you may"** — declinable | nothing in the layer is optional |
| **"choose a creature"** — a pick BEFORE the tokens exist | `applyMutations` is synchronous and cannot ask |

**The precedent to follow is `asEnters.js`, not the arithmetic families.**
As-enters choices are CR 614 replacements that ask: a request rides GAME state,
`Tabletop` services it, `defaultAsEntersAnswer` answers for the AI, and the
entry path resumes. Esix is the same shape one layer out.

**Two things to settle before writing any regex**, and the second is the one
that bit the 0.7.0 scoping pass:

1. **The once-per-turn flag needs a writer.** The contained option is for
   `replaceMutation` to report consumption (a third field on its return) and for
   `applyMutations` — the funnel — to record it on state. The pure function
   reports; the funnel writes. That keeps rule 2 intact.
2. **The two 0.7.0 probes proposed INCOMPATIBLE channels for the pick** —
   `pendingCardPick` (0.6.0 E8c) versus `chooseOne` (0.4.3 Z5). Settle which,
   once, before either is wired. Esix's oracle says *choose*, not *target*, so
   CR 115.10c applies: it is a resolution-time pick with no `canTarget`, no ward
   and no hexproof — which points at `pendingCardPick`.

**The trap, stated because the 0.7.0 pass found it:** the moment
`collectReplacements`/`hasReplacementEffect` learn Esix's line, `classify` files
the card `replacementExecutes` and `classifyPerAbility` marks it `wholeCard` →
2/2. **The substitution must be wired, with its request and its AI heuristic,
BEFORE the regex is added**, or the report will claim the commander works while
it does nothing. That is §1a's trap aimed at the one card the release is named
for.

**The soft-lock to design against:** a deferred token creation that nobody
answers must still create the ORIGINAL tokens. Silence here is not "no tokens",
it is "the tokens the effect asked for".

---

## Also known, and not addressed

- **`sba.js` has no legend rule.** Five kicked copies of a legendary creature
  all survive. Recorded before the copies work began; Q4 makes it reachable.
- **Myriad (Cybermen Squadron)** stays refused and must not be scored as
  coverage: a faithful myriad reads "for each opponent *other than* defending
  player", and this engine is two-player, so a correct implementation creates
  **zero tokens, always**.
- A token copy does not carry the `keywords` array or as-enters choices, and
  does not fire its own ETB. All three are named in `tokens.js`.
