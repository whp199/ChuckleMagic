# EDHREC cluster 321 — X spells

Spells sized by an X did nothing:
- Banefire's "If X is 5 or more, this spell can't be countered and the
  damage can't be prevented." (an unread paragraph kept its damage from
  resolving at all);
- Jaya's Immolating Inferno: "deals X damage to each of up to three
  targets";
- Hell to Pay: X damage to target creature, and "Create a number of tapped
  Treasure tokens equal to the amount of excess damage dealt to that
  creature this way.";
- Damnable Pact: "Target player draws X cards and loses X life.";
- Stinging Study: "You draw X cards and you lose X life, where X is the
  mana value of a commander you own on the battlefield or in the command
  zone.";
- Champion of Dusk: the same draw and loss for each Vampire its controller
  controls;
- Dread Summons: "Each player mills X cards. For each creature card put
  into a graveyard this way, you create a tapped 2/2 black Zombie creature
  token."

**Reads.** Banefire's X threshold is a property of the spell read as it is
countered and as its damage is dealt: from X=5 a counter does nothing and no
prevention applies to its damage. "Each of up to three targets" is the
fixed-target session's, players included; a human picks them in the target
picker, which offers each player's face as well as permanents (the
board-click session could not pick a player). Excess damage is what the
creature is dealt beyond lethal, read before the damage lands. Sign in
Blood's shape takes the spell's X. A commander's mana value is the greatest
among those its controller owns in the command zone or on the battlefield.
Dread Summons counts the creature cards among the cards each player mills.

**Validation.** 23 focused tests, most at three engine seats:
- the reads, and Banefire's shield only from X=5;
- Banefire for 5 through a prevention shield and a counter, and for 4 both
  prevented and countered;
- Jaya's Immolating Inferno killing two creatures and burning a player;
- Hell to Pay's three tapped Treasures from X=5 on Grizzly Bears;
- Damnable Pact's draw and loss for its target;
- Stinging Study for a commander in the command zone, and for a greater
  one on the battlefield;
- Champion of Dusk counting itself among three Vampires;
- Dread Summons' three tapped Zombies for three creature cards milled;
- a human's Damnable Pact aimed at themselves.

The browser drive `scripts/drive-keywords-319-323.mjs` adds two flows:
- the human's Hell to Pay for X=5 kills the AI's Grizzly Bears and makes
  three tapped Treasures;
- the human's Jaya's Immolating Inferno for X=3 kills the AI's Hill Giant
  and deals 3 to AI2.

The full suite passes 15,239 tests plus one expected failure across 878 files.
A fresh four-seat Practice game finishes in 173 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,766 to 2,768 executable
buckets and from 5,451 to 5,453 served rows (Jaya's Immolating Inferno, Hell
to Pay); the fixed top 1,000, the presets and the supplied corpus are
unchanged. The top 5,000 goes from 4,205 to 4,212 executable buckets and from
8,478 to 8,485 served rows.

Not yet served: Comet Storm's targets per kick, divided X damage (Fire
Covenant, Shatterskull Smashing), Worldsoul's Rage's lands, and a
planeswalker's −X to several targets (Chandra, Hope's Beacon; Jeska,
Thrice Reborn). The practice opponent still casts X spells only of the
shapes it plans for.

This is the third cluster toward 0.68.0. Arbitrary valid Commander deck
support remains in progress.
