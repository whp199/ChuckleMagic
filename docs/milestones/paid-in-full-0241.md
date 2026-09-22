# 0.24.1 — Paid in Full

A patch release for five failures reported from a four-seat game on 0.24.0
against model seats ([cluster 116](play-report-0240.md)). Every one was
reproduced from the game's debug log before it was fixed.

## Fixes

- **Paying a tax.** The "Pay {1}" button for an opponent's Rhystic Study did
  nothing, so the only working answer was Decline. The same held for every
  "unless that player pays" tax a human is asked about — Mystic Remora,
  Smothering Tithe and the taxes read from a card's own text, such as Esper
  Sentinel's, whose answer (Pay or Decline) was dropped entirely. Both
  answers now work.
- **Reanimation spells cast by an AI seat.** Zombify and Unburial Rites
  resolved "with no legal targets" while creature cards sat in the graveyard:
  a graveyard target was looked for on the battlefield, so every one read as
  gone. The spell now returns the creature the seat named, a named card that
  has left the graveyard fizzles the spell as the rules say, and the AI's
  view lists every graveyard card with the id it names.
- **Priest of Fell Rites.** An AI seat's reanimation ability was refused for
  the same missing ids and the creature attacked instead; the refusal now
  lists the cards it would accept.
- **Threefold Thunderhulk.** "Create a number of 1/1 colorless Gnome artifact
  creature tokens equal to its power" now makes its Gnomes on entry and on
  attack, token replacements such as Esix's included.
- **Deflecting Swat.** An AI seat that swatted an Archon of Cruelty trigger
  aimed at itself left the target where it was; "target opponent sacrifices,
  discards and loses life" is now read as harm, and the trigger moves to
  another opponent. The practice seats now use Deflecting Swat this way on
  their own.

The AI's view of the stack also marks only its top item as the top, and a
player target reads as that seat — "YOU" for the seat reading it.

## Validation

11,529 passing tests plus one expected failure across 635 files; lint and the
vite build pass with the standing warnings. The fixed top-1,000 audit and the
seven presets are unchanged (973 executable buckets, 1,772/1,825 served rows,
41 gap cards); the supplied corpus gains Threefold Thunderhulk's trigger
(289/310 cards, 521/586 rows), with no regressions. The five fixes were driven
in the dev browser through the real controls three times, and a fresh
four-seat Practice pod passed in 86 s with zero stalls or validator refusals.
