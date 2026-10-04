# EDHREC cluster 347 — Hands, boards and graveyards

Spells and a trigger aimed at one player that did nothing:
- Duress: "Target opponent reveals their hand. You choose a noncreature,
  nonland card from it. That player discards that card.";
- Thoughtseize: the same at "target player", "a nonland card", then "You
  lose 2 life." (and Inquisition of Kozilek's "with mana value 3 or less",
  Despise's "creature or planeswalker card");
- River's Rebuke: "Return all nonland permanents target player controls to
  their owner's hand.";
- Crypt Incursion: "Exile all creature cards from target player's graveyard.
  You gain 3 life for each card exiled this way.";
- Canoptek Scarab Swarm: "When this creature enters, exile target player's
  graveyard. For each artifact or land card exiled this way, create a 1/1
  colorless Insect artifact creature token with flying.";
- Blessed Respite: "Target player shuffles their graveyard into their
  library. Prevent all combat damage that would be dealt this turn."

**Reads.** A hand pick names the card types it admits ("noncreature,
nonland", "nonland", "creature or planeswalker") and may cap the mana value.
The player is the one the spell is cast at: a human chooses as they cast,
and an engine seat aims at the fullest opposing hand, holding the spell
while every opposing hand is empty. The hand is revealed to the table, so
the log lists it. The caster then chooses among the cards the pick admits:
a human through the card picker, an engine seat the costliest. That player
discards it, and with no such card nothing is discarded. River's Rebuke's
board and Blessed Respite's graveyard are the target player's. The
graveyard exiles count what went, either the creature cards for life or the
artifacts and lands for Insects. The plain fog is read as one sentence of
several.

**Validation.** 24 focused tests, most at three engine seats:
- the reads and the pick's type filter;
- Duress planned by an engine seat at the fullest opposing hand, taking
  Divination over Lightning Bolt while Hill Giant and the land stay;
- Thoughtseize taking Hill Giant for 2 life, and Inquisition of Kozilek
  taking Grizzly Bears over it;
- Duress finding nothing to take;
- River's Rebuke leaving a Forest and a token gone;
- Crypt Incursion's 6 life;
- Canoptek Scarab Swarm's Insects;
- Blessed Respite's shuffle and fog;
- a human choosing Despise's Liliana of the Veil from a revealed hand, and
  losing their Divination to an engine seat's Thoughtseize.

The browser drive `scripts/drive-keywords-344-348.mjs` adds two flows:
- the human casts Duress at the AI and takes Divination from its revealed
  hand (the only card offered);
- the human casts River's Rebuke at AI2, whose Grizzly Bears and Sol Ring
  return to its hand while its Forest stays.

The full suite passes 15,801 tests plus one expected failure across 904 files.
A fresh four-seat Practice game finishes in 123 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,295 to 4,299
executable buckets and from 8,665 to 8,671 served rows.

Not yet served: the effects that lose all abilities until end of turn
(Sudden Spoiling, Polymorphist's Jest, Turn to Frog), Pact of the
Serpent's chosen creature type and Mathemagics' 2ˣ cards.

This is the fourth cluster toward 0.73.0. Arbitrary valid Commander deck
support remains in progress.
