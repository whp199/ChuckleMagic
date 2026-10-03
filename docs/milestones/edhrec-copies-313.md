# EDHREC cluster 313 — Spell copies

Copies of spells were served for the targeted and the cast-trigger forms
(clusters 163, 272 and earlier); these did nothing:
- Expansion (Expansion // Explosion): "Copy target instant or sorcery spell
  with mana value 4 or less.";
- Storm of Saruman: "Whenever you cast your second spell each turn, copy
  it, except the copy isn't legendary.";
- Double Major: "Copy target creature spell you control, except it isn't
  legendary if the spell is legendary.";
- Tataru Taru: "you draw a card and target opponent may draw a card."

**Reads.** A copy's target may carry a mana value cap. "Your second spell
each turn" is the cast's ordinal, as "their second spell" already was. A
copy that "isn't legendary" loses the supertype, so a permanent spell's
copy becomes a token the legend rule leaves alone. A creature spell is a
target of its own for a copy. An offered draw is the offered player's
choice: a human is asked, and an engine seat draws unless its library would
run out. The offer has a target, so Tataru Taru's entry trigger always goes
on the stack.

**Validation.** 12 focused tests, most at three engine seats:
- the reads, and Expansion's cap admitting Lightning Bolt and refusing a
  six-mana sorcery;
- Storm of Saruman's copy of the second spell, Thalia, as a token that
  isn't legendary, and Double Major's of its controller's Thalia;
- Tataru Taru's draw, the opponent's accepted draw and the Treasure it
  makes off that opponent's turn; a human controller choosing the opponent,
  and a human declining the offer.

The browser drive `scripts/drive-keywords-309-313.mjs` adds two flows:
- the human's second spell, Thalia, copied by Storm of Saruman into a
  token that isn't legendary;
- the human's Tataru Taru offering the AI a card, the AI drawing, and the
  human's tapped Treasure.

The full suite passes 15,074 tests plus one expected failure across 870 files.
A fresh four-seat Practice game finishes in 144 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,431 to 5,432 served
rows (Tataru Taru); the fixed top 1,000, the presets and the supplied corpus
are unchanged. The top 5,000 goes from 4,167 to 4,169 executable buckets and
from 8,426 to 8,430 served rows.

Not yet served: Increasing Vengeance's two copies after a graveyard cast,
Taigam's suspended original, Wild Ricochet's retarget, See Double's
choose-both, and Unbound Flourishing's doubled X.

This is the fifth cluster toward 0.66.0. Arbitrary valid Commander deck
support remains in progress.
