# EDHREC cluster 365 — Backgrounds

"Commander creatures you own have "…"" lines that did nothing:
- Inspiring Leader: "Creature tokens you control get +2/+2.";
- Agent of the Iron Throne: "Whenever an artifact or creature you control is
  put into a graveyard from the battlefield, each opponent loses 1 life.";
- Guild Artisan: "Whenever this creature attacks a player, if no opponent
  has more life than that player, you create two Treasure tokens.";
- Folk Hero: "Whenever you cast a spell that shares a creature type with this
  creature, draw a card. This ability triggers only once each turn.";
- Passionate Archaeologist: "Whenever you cast a spell from exile, this
  creature deals damage equal to that spell's mana value to target
  opponent.".

**Reads.** Each commander creature a Background's controller owns and
controls has the quoted abilities while both are on the battlefield. A quoted
trigger is compiled onto the Background and matched against those
commanders, and "this creature" is the commander: Guild Artisan's attacker,
Folk Hero's creature types, and the source of Passionate Archaeologist's
damage. Any other quote is read as a line of the commander, so Inspiring
Leader's anthem works like a printed one. A commander that left the
battlefield or that an opponent controls grants nothing. Haunted One keeps its
own reader.

Two older gaps closed with this cluster:
- "if no opponent has more life than that player" compares the attacked
  player with the attacker's opponents only;
- "Whenever you cast a spell that shares a creature type with this creature"
  fired for any spell; it now needs a creature type in common.

**Validation.** 16 focused tests, most at three engine seats:
- the reads of all five Backgrounds, the derived triggers, and Haunted One
  unchanged;
- Inspiring Leader's tokens with the commander out, without it, and with an
  opponent controlling it, and an opponent's token unchanged;
- Agent of the Iron Throne with and without a commander out;
- Guild Artisan at three life totals, and a creature that isn't a commander
  attacking;
- Folk Hero drawing once for two Elf spells and not for a Goblin;
- Passionate Archaeologist's damage from the lifelinking commander for a
  spell cast from exile, and nothing for one cast from the hand.

The browser drive `scripts/drive-keywords-364-368.mjs` adds two flows:
- the human's commander Hill Giant attacks the AI beside Guild Artisan, and
  the human gets two Treasures;
- the human casts Elvish Mystic beside Folk Hero with Llanowar Elves as
  their commander, and draws a card.

The full suite passes 16,150 tests plus one expected failure across 922 files.
A fresh four-seat Practice game finishes in 88 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,803 to 2,806 executable
buckets and from 5,531 to 5,534 served rows; the fixed top 1,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,358 to 4,363
executable buckets and from 8,802 to 8,807 served rows.

Not yet served: Far Traveler's blink, Tavern Brawler's upkeep exile and
Noble Heritage's protection, and a second partner commander firing a granted
trigger again.

This is the second cluster toward 0.77.0. Arbitrary valid Commander deck
support remains in progress.
