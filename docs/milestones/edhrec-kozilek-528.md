# EDHREC cluster 528 — Like for like

Kozilek, the Great Distortion: "Discard a card with mana value X: Counter
target spell with mana value X."

**Reads.** The ability is activated any time Kozilek is on the battlefield,
and its target is chosen before its cost is paid: a spell on the stack (never
an ability) whose mana value matches a card in its controller's hand, a
spell's {X} counted. X is then that spell's mana value, the discard must be a
card of exactly that mana value, and the counter checks it again as it
resolves. The human picks the spell, then is offered only the cards of that
mana value. An engine seat counters an opponent's spell whenever it holds a
card of exactly that mana value, ahead of its counterspells, and discards the
one it values least, in the order its forced discards shed; a spell that
can't be countered it leaves alone. With the cast trigger and menace already
working, every line of Kozilek is served.

**Validation.** 12 focused tests at the three engine seats and the human's:
- the discard and the counter read, aimed at the stack; Spell Burst's {X}
  counter stays refused;
- an engine seat discards its Hill Giant to counter an opponent's, keeping
  its Counterspell and its mana, and lets its own spell resolve;
- holding no card of a Craw Wurm's mana value, it casts Counterspell instead;
- a Blaze with X=3 is countered with a Hill Giant, not a Llanowar Elves;
- of two cards of mana value 0 it gives up a surplus land, else the spell;
- the human is offered only the spell their hand can match (not a Craw Wurm
  or an ability), then only the cards of its mana value; another card is
  refused;
- Carnage Tyrant is a legal target that is not countered; a target gone
  from the stack fizzles the ability; an unbound discard cannot be paid.

The browser drive `scripts/drive-keywords-519-528.mjs` (scenario
`keywords-519-528`) adds one flow: with AI's Hill Giant under its Craw Wurm
on the stack, the human is offered only the Giant, discards their own Hill
Giant (the only card offered) and counters it, and the Wurm resolves;
against the Wurm alone the activation is refused.

The full suite passes 17,867 tests plus one expected failure across 1,085
files. A fresh four-seat Practice game finishes in 170 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,653 to 5,654 served
rows (Kozilek, the Great Distortion); the fixed top 1,000, the presets and the
supplied corpus are unchanged. The top 5,000 goes from 9,249 to 9,250 served
rows; its 4,574 executable buckets are unchanged.

This is the last of ten clusters toward 0.93.0. Arbitrary valid Commander
deck support remains in progress.
