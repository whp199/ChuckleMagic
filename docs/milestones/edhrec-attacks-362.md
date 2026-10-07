# EDHREC cluster 362 — Attack payoffs

"Whenever you attack" lines that did nothing:
- Hermes, Overseer of Elpis: "Whenever you attack with one or more Birds,
  scry 2.";
- Merry, Esquire of Rohan: "Whenever you attack with Merry and another
  legendary creature, draw a card.";
- Bitter Work: "Whenever you attack a player with one or more creatures with
  power 4 or greater, draw a card.";
- Within Range: "Whenever you attack, each opponent loses life equal to the
  number of creatures attacking them.";
- Paladin Class (level 3): "Whenever you attack, until end of turn, target
  attacking creature gets +1/+1 for each other attacking creature and gains
  double strike.";
- Seasoned Dungeoneer: "Whenever you attack, target attacking Cleric, Rogue,
  Warrior, or Wizard gains protection from creatures until end of turn. It
  explores.".

**Reads.** An attack declaration now records whether each attacker is
legendary, and each attacked player's event carries the attacks on that
player. Hermes fires when at least one Bird attacks. Merry fires when it
attacks beside another legendary creature. Bitter Work fires once for each
player attacked by a creature with power 4 or greater. Within Range counts
the creatures attacking each opponent; one attacking a planeswalker doesn't
count. Paladin Class's creature gets +1/+1 for each attacker other than
itself. "Protection from creatures" (and the other card types) can now be
granted until end of turn. A target named by a list of creature types
("Cleric, Rogue, Warrior, or Wizard") must have one of them. Before, any
creature was legal for such a list. The Dungeoneer's target is the creature
that explores.

**Validation.** 19 focused tests, most at three engine seats:
- the reads, and the Dungeoneer's target refusing an attacking Llanowar
  Elves and a Prodigal Sorcerer that isn't attacking;
- Hermes with and without a Bird among the attackers;
- Merry beside Isamaru, Hound of Konda, beside Grizzly Bears, and Isamaru
  attacking without Merry;
- Bitter Work with a Craw Wurm and with a Hill Giant;
- Within Range with two creatures attacking one opponent, one attacking
  another, and none attacking the third;
- Paladin Class at level 3 with three attackers, and at level 1;
- Seasoned Dungeoneer protecting one of two attackers from a creature (not
  from a land) and exploring a land into its controller's hand, and nothing
  for an attacking Llanowar Elves.

The browser drive `scripts/drive-keywords-359-363.mjs` adds two flows:
- the human attacks the AI with Grizzly Bears and Hill Giant beside Within
  Range: the AI loses 2 as they attack, then 5 in combat;
- Paladin Class at level 3: the human aims the trigger at their attacking
  Hill Giant, which deals 5 twice, and the AI takes 13.

The full suite passes 16,097 tests plus one expected failure across 919 files.
A fresh four-seat Practice game finishes in 130 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,348 to 4,350
executable buckets and from 8,780 to 8,786 served rows.

Not yet served: Bonny Pall's land from the hand or graveyard, Raffine's
connive X, Swashbuckler Extraordinaire's Treasure sacrifice, Doors of
Durin, and Seasoned Dungeoneer's initiative.

This is the fourth cluster toward 0.76.0. Arbitrary valid Commander deck
support remains in progress.
