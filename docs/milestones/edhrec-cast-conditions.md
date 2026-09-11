# EDHREC gaps through the "whenever you cast" conditions

The fourteenth pass over the cached top 1,000's unserved rows, chosen by
measuring the remaining rows by shared mechanism: the cast triggers whose
clause carries a condition the bus could not read, and the equipped
creature's combat-damage trigger the bus refused outright. Six cards, six
rows, two of them in the top 500.

- **Aetherflux Reservoir** — "Whenever you cast a spell, you gain 1 life for
  each spell you've cast this turn." The count is the per-turn tally the cast
  funnel already keeps for Esper Sentinel (`spellsCastThisTurn`), read for
  the listener's own seat; the funnel counts the spell BEFORE the cast event
  fires, so the first spell gains 1 and the second 2. A board without the
  tally refuses rather than guessing zero.
- **Sram, Senior Edificer** — "Whenever you cast an Aura, Equipment, or
  Vehicle spell, draw a card." The list's commas were read as the clause
  boundary (the trigger ended at "an Aura"), and its members are subtypes,
  not card types, so neither the bus nor the matcher could see them. The
  clause splitter masks a subtype list, the event table admits it, the cast
  observer treats a capitalised word in the qualifier as a subtype the
  spell's type line must carry (any of a list), and the compiled ability
  carries `castSubtypes` for the matcher. A listener naming a subtype
  observed every spell before this; now it observes only those.
- **Boromir, Warden of the Tower** — "Whenever an opponent casts a spell, if
  no mana was spent to cast it, counter that spell." Both cast paths stamp
  `manaSpent` on the stack item (a source tapped for mana or a pool payment;
  a free cast, a convoke-only tap and life paid for a Phyrexian pip are not
  mana; sandbox mode is unknown) and the cast event carries it. The
  intervening if reads it — unknown refuses — at trigger time, on the
  stacked item's re-match, and on the resolution re-check, which could not
  see the payload before. "Counter that spell" is the event's stack id
  through `COUNTER_STACK_ITEM`; the trigger resolves from the stack, above
  the spell it points at. A {0} creature and a spell cast for an alternative
  cost are countered; a paid one is not.
- **Valley Floodcaller** — "Whenever you cast a noncreature spell, Birds,
  Frogs, Otters, and Rats you control get +1/+1 until end of turn. Untap
  them." A subtype list in place of the creature noun (each plural read as
  its type word), and "Untap them" is the permanents the pump just addressed,
  read off its own `GRANT_TEMP` the way "untap it" reads its gain-control.
- **Ledger Shredder** — "Whenever a player casts their second spell each
  turn, this creature connives." The cast event now carries the caster's
  ordinal for the turn (already counting the spell being cast), so a
  stacked trigger re-matching at resolution sees the number the cast had;
  the matcher falls back to the live tally when a bare event carried none.
  Connive is a rung of its own (`engine/connive.js`): draw, then the discard
  — an AI seat sheds inline, a human is asked through the discard picker and
  the `conniveDiscard` resumer settles — and a nonland discard puts a +1/+1
  counter on the source while it is still the same object on the
  battlefield.
- **Mask of Memory** — "Whenever equipped creature deals combat damage to a
  player, you may draw two cards. If you do, discard a card." The
  combat-damage bus refused every "whenever equipped/enchanted creature"
  clause outright; it now watches the host `attachedTo` names, and an
  unattached listener watches nothing. The loot shape accepts a draw larger
  than one and the hand-renewal rung draws that many.
- **Underneath.** The cast observer asks the matcher, payload and all, for a
  listener whose clause carries a qualifier only the matcher can read (the
  opponent-draw lesson: an observer that said yes on the text alone stacked
  a phantom trigger for the enactor on every unqualified cast).

The implementation follows [CR 603.4, 701.50a and 702.51a](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Validation:

- **16 new behavioral tests** cover Aetherflux's tally (and refusal without
  one), Sram's list as one clause with the subtype gate, Boromir's
  intervening if reading `manaSpent` (unknown refuses) and the counter
  aimed by the event's stack id, `manaSpentFor`'s six answers, Floodcaller's
  list pump and untap rider addressing the same creatures, Ledger Shredder's
  ordinal off the event and off the live tally, Mask of Memory's loot shape
  and host watch; through the cast funnel, the first and second spell
  gaining 1 and 2, the Equipment spell drawing while a creature spell and an
  opponent's Equipment do not, a free opponent's spell countered from the
  stack while a paid one, a silent one and the controller's own are left
  alone, the noncreature spell pumping and untapping the Otters and Rats, an
  AI seat's Shredder conniving on the opponent's second spell (a nonland
  discard grows it, a land does not), the human's discard asked and settled
  either way, the Mask trigger asking the human and drawing two then
  discarding one while an AI seat takes it; and at four seats Boromir
  hearing every opponent's free cast and never his controller's, Ledger
  Shredder counting each seat's own spells and Aetherflux only its
  controller's.
- **Seven real-browser cases** (`scripts/drive-cast-conditions.mjs`,
  `scenarios/cast-conditions.json`): the human's Aetherflux Reservoir gains
  1 then 2; its Sram draws on Lightning Greaves and not on Ornithopter; its
  Valley Floodcaller pumps and untaps its tapped Ledger Shredder (a Bird) on
  Sol Ring; the practice opponent's Boromir counters the human's Ornithopter
  (no mana spent) and lets the paid Sol Ring through; the opponent's Ledger
  Shredder connives on the human's second spell and grows; the human's own
  Shredder opens the discard picker and grows on a nonland pick; and, at two
  seats, the human's Mask of Memory host connects through "Resolve Damage &
  Clash", the loot dialog draws two and the picker discards one.
- The full suite passes **9,163 tests plus one expected failure across 480 files**. Lint and the production build
  pass with their standing warnings; `precon-support --check` reports zero gaps.
- A fresh four-seat Practice pod with deck D in the player's chair completes
  in **111 seconds** with zero stalls or validator refusals, every game and
  chat-audit criterion, and two fallbacks in its 1,160-line log, both on a precon seat's Arixmethes cast trigger, a shape untouched here.
- The cached top 1,000 is **822/1000 executable card buckets** (from 818) and **1466/1773 served effect rows** (from 1460), 259 cards with unserved rows (from 264): Sram, Valley Floodcaller, Ledger Shredder and Boromir became executable, and Aetherflux Reservoir's and Mask of Memory's trigger rows are served. The seven presets are unchanged; in the merged corpus Security Bypass's card bucket moved from staticPartial to abilityExecutes on the enchanted-host watch while its two rows stay refused. No card or ability regressed.

Known limitations, recorded rather than claimed:

- Boromir's "The Ring tempts you" line keeps his sacrifice ability refused;
  the Ring is not modelled.
- A cast the harness pushes without a payment record, and any cast in
  sandbox mode, carries no `manaSpent`; Boromir reads that as unknown and
  does nothing rather than counter.
- Connive on a seat whose hand is empty after the draw discards nothing and
  adds no counter, as the rules say; the AI's discard is the shed heuristic,
  not a choice made for the counter.
- The practice defender with no creatures holds priority in the declare
  blockers step after the human's declaration (the stall filed at the
  "activate only if" checkpoint); the Mask browser case is seeded past it
  and resolves damage through the human's own button.
