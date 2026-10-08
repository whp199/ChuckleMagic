# EDHREC cluster 391 — Attack and block restrictions

Who can attack whom, what a block costs, and who must block:
- Combat Calligrapher: "Inklings can't attack you or planeswalkers you
  control." and "Whenever a player attacks one of your opponents, that
  attacking player creates a tapped 2/1 white and black Inkling creature
  token with flying that's attacking that opponent.";
- Rite of the Raging Storm: "Creatures named Lightning Rager can't attack you
  or planeswalkers you control." and "At the beginning of each player's
  upkeep, that player creates a 5/1 red Elemental creature token named
  Lightning Rager. It has trample, haste, and "At the beginning of the end
  step, sacrifice this token."";
- Eriette of the Charmed Apple: "Each creature that's enchanted by an Aura
  you control can't attack you or planeswalkers you control.";
- Archangel of Tithes: "As long as this creature is attacking, creatures
  can't block unless their controller pays {1} for each of those
  creatures.";
- Culling Mark: "Target creature blocks this turn if able.";
- Oviya, Automech Artisan: "Each creature that's attacking one of your
  opponents has trample." and "{G}, {T}: You may put a creature or Vehicle
  card from your hand onto the battlefield. If you put an artifact onto the
  battlefield this way, put two +1/+1 counters on it.".

**Reads.** A restriction on attacking a player can name a creature type, a
creature's name, or the creatures a player's Auras enchant. A block tax can
hold only while its source attacks, and an engine seat pays it per blocker or
blocks with nothing. "Blocks this turn if able" is one more requirement on
the target. A player who attacks one of the controller's opponents gets a
tapped Inkling attacking that opponent, once for each opponent attacked. A
token's keywords and quoted line can follow it in their own sentence ("It
has …"). A quoted end-step line is the token's trigger, never one of the
permanent that prints it. Every creature attacking one of a player's
opponents can have trample, whoever controls it, and a put from hand can
give an artifact two +1/+1 counters.

**Validation.** 18 focused tests at three engine seats:
- Combat Calligrapher refusing an Inkling's attack on its controller while
  allowing it on another player, and giving an Inkling to a player who
  attacks another of its controller's opponents, but none to an attack on its
  controller;
- Rite of the Raging Storm giving the upkeep player a 5/1 trample, haste
  Lightning Rager that can't attack the Rite's controller and is sacrificed
  at the end step;
- Eriette keeping a Grizzly Bears enchanted by its controller's Holy
  Strength from attacking them;
- Archangel of Tithes taxing attacks while untapped and blocks while it
  attacks: a paid {1} lets a Grizzly Bears block, and no mana means no block;
- Culling Mark's Grizzly Bears assigned to block a Hill Giant;
- Oviya giving trample to creatures attacking its controller's opponents but
  not to one attacking its controller, and putting an Ornithopter with two
  +1/+1 counters but a Grizzly Bears with none.

The browser drive `scripts/drive-keywords-389-398.mjs` adds two flows:
- the human's Culling Mark making the AI's Grizzly Bears block this turn;
- the human's Oviya putting an Ornithopter from their hand with two +1/+1
  counters.

The full suite passes 16,699 tests plus one expected failure across 948 files.
A fresh four-seat Practice game finishes in 106 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,553 to 5,554 served
rows (Archangel of Tithes); the fixed top 1,000, the presets and the supplied
corpus are unchanged. The top 5,000 goes from 4,449 to 4,452 executable
buckets and from 8,998 to 9,006 served rows.

Not yet served: Norn's Annex's attack tax paid in Phyrexian mana, and Brave
the Sands' "can block an additional creature each combat".

This is the third of ten clusters toward 0.80.0. Arbitrary valid Commander
deck support remains in progress.
