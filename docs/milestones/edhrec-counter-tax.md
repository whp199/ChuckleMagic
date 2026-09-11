# EDHREC gaps through the counter-unless-pay tax

The seventh pass over the cached top 1,000's unserved rows: "Counter target
<spell> unless its controller pays {N}" (Spell Pierce; Flusterstorm's
counter; Mana Leak, Miscalculation and Daze print the same shape), with two
counter vocabulary gaps beside it — "spell with mana value 1" (Mental
Misstep) and Force of Negation's "exile it instead" rider.

- **The tax is the TARGET controller's decision**, so the compiled atom is
  rung-only (`counterUnlessPay`, never an inline counter) and its rung
  (`engine/counterTax.js`) asks that seat: a human through the pay-gate the
  table already runs — pay from their own pool and lands, or decline, and on
  decline (or when they cannot pay) the counter lands, the counterspell
  filed as the gate is taken up; an AI seat pays when its untapped sources
  can, tapping them with a log line, and lets the counter land when they
  cannot. Whoever cast the counter, the payer is the spell's controller.
- **What the tax asks nothing of**: a target the filter does not admit, a
  target that can't be countered (the shield reader from the previous
  checkpoint), and a target that has left the stack — each resolves the
  counter as nothing, with the line.
- **The spec.** The tax aims at the stack exactly as a counterspell does,
  through the same filter and picker, on every surface.
- **Mental Misstep** reads "spell with mana value N" as an exact mana value
  in the counter filter; **Force of Negation**'s rider is folded onto its
  counter atom at the end of the effect splitter (so the ability keeps ONE
  effect and the stack spec still sees it), and the applier exiles the
  countered spell instead of filing it.

The implementation follows [CR 601.2h, 608.2b, 701.5a and 702.100](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Validation:

- **11 new behavioral tests** cover the compiled shapes (the tax atom with
  its filter and cost, never emitting inline; Mental Misstep's filter; Force
  of Negation as one counter with the rider), the stack spec, the AI payer
  paying from lands and from a floating pool and failing to pay, the three
  nothings (filter, shield, gone), the human payer's pay-gate with the
  counter as its decline, Mental Misstep hitting a one-drop and missing a
  three, Force of Negation exiling, and at four seats the payer being the
  target's controller and never an ability. Two standing tests that pinned
  the old refusals (the tax wording; Force of Negation's rider) are repinned
  to the served shapes.
- **Three real-browser cases** (`scripts/drive-counter-tax.mjs`,
  `scenarios/counter-tax.json`): the practice opponent answers the human's
  Giant Growth with Spell Pierce; the human pays {2} through the pay-gate
  from two lands and the spell resolves; a second run declines and the
  spell is countered; then the human's Mana Leak taxes the opponent's
  creature spell on its own turn and the opponent pays {3} from its lands.
- The full suite passes **9,081 tests plus one expected failure across 473 files**. Lint and the production build
  pass with their standing warnings; `precon-support --check` reports zero gaps.
- A fresh four-seat Practice pod with deck D in the player's chair completes
  in **126 seconds** with zero stalls or validator refusals, every game and
  chat-audit criterion, and 68 fallbacks in its 1,302-line log, every one on a precon seat's Plaxcaster Frogling enters-the-battlefield trigger (its graft clause), a shape untouched here.
- The cached top 1,000 is **803/1000 executable card buckets** (from 800) and **1433/1774 served effect rows** (from 1430), 288 cards with unserved rows (from 291): Spell Pierce, Mental Misstep and
  Force of Negation became executable. The seven presets and the merged
  corpus are unchanged; no card or ability regressed.

Known limitations, recorded rather than claimed:

- Flusterstorm's counter row reads, but its storm line is another shape and
  refuses the card whole for now.
- An AI payer always pays when it can; it does not weigh the spell against
  the mana.
- The tax reads the printed mana value of an X spell as its stack item
  carries it.
