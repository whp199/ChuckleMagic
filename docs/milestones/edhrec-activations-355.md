# EDHREC cluster 355 — Activations and blows

Triggers on an activated ability, and combat-damage triggers whose effects
did nothing:
- Runic Armasaur: "Whenever an opponent activates an ability of a creature
  or land that isn't a mana ability, you may draw a card.";
- Harsh Mentor: "Whenever an opponent activates an ability of an artifact,
  creature, or land on the battlefield, if it isn't a mana ability, this
  creature deals 2 damage to that player.";
- Satoru Umezawa: "Whenever you activate a ninjutsu ability, look at the top
  three cards of your library. Put one of them into your hand and the rest
  on the bottom of your library in any order. This ability triggers only
  once each turn.";
- The Cabbage Merchant: "Whenever a creature deals combat damage to you,
  sacrifice a Food token.";
- Gix, Yawgmoth Praetor: "Whenever a creature deals combat damage to one of
  your opponents, its controller may pay 1 life. If they do, they draw a
  card.";
- Vincent, Vengeful Atoner: "Chaos — Whenever Vincent deals combat damage
  to an opponent, it deals that much damage to each other opponent if
  Vincent's power is 7 or greater."

**Reads.** Activating an ability that isn't a mana ability is now an event,
from any zone. It carries whose activation it was, the source, the zone it
was activated from and the ability's keyword. "An ability of a creature or
land" means a permanent on the battlefield, read as it was when activated:
a sacrificed Mind Stone still counts as an artifact. "A ninjutsu ability"
is that keyword's activation from the hand. Mana abilities never raise the
event. "That player" is the player who activated. Rings of Brighthearth's
"whenever you activate an ability" stays with its own copy rule. The
Cabbage Merchant's controller sacrifices one of their Food tokens. Gix
offers the damaging creature's controller a card for 1 life. A human is
asked; an engine seat pays while it keeps 10 or more life. A player who
can't pay the life isn't offered the card. Vincent's Chaos damage happens
only while its power is 7 or greater.

**Validation.** 19 focused tests, most at three engine seats:
- the reads;
- Harsh Mentor's 2 damage to an opponent who activates Mind Stone's draw,
  and none for its mana ability or its own controller's activation;
- Runic Armasaur's draw for an opponent's creature ability, and none for an
  artifact's;
- Satoru Umezawa's dig for its controller's ninjutsu, once each turn, and
  none for an opponent's;
- The Cabbage Merchant's controller losing one of two Food tokens to a
  Grizzly Bears' hit;
- Gix's offer to its own controller and to another opponent whose creature
  connected, none when its controller is hit, and a decline at 10 life;
- Vincent at power 7 dealing its 7 to each other opponent, and nothing more
  at power 3.

The browser drive `scripts/drive-keywords-354-358.mjs` adds two flows:
- the human activates Mind Stone's draw and takes 2 damage from the AI's
  Harsh Mentor;
- the human's Grizzly Bears connects with Gix on the battlefield, and the
  human pays 1 life to draw a card.

The full suite passes 15,975 tests plus one expected failure across 912 files.
A fresh four-seat Practice game finishes in 105 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,796 to 2,799 executable
buckets and from 5,518 to 5,522 served rows (Gix); the fixed top 1,000, the
presets and the supplied corpus are unchanged. The top 5,000 goes from 4,326
to 4,330 executable buckets and from 8,723 to 8,729 served rows.

Not yet served: Satoru Umezawa's ninjutsu for each creature card in your
hand, Gix's exile of the top X cards, and Norn's Decree's poison and draw.

This is the second cluster toward 0.75.0. Arbitrary valid Commander deck
support remains in progress.
