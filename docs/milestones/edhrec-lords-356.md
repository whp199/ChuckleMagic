# EDHREC cluster 356 — Lords

Lord lines that did nothing:
- Silver-Fur Master: "Other Ninja and Rogue creatures you control get
  +1/+1.";
- Empyrean Eagle: "Other creatures you control with flying get +1/+1.";
- Favorable Winds: "Creatures you control with flying get +1/+1.";
- Elvish Champion: "Other Elf creatures get +1/+1 and have forestwalk.";
- Goblin King: "Other Goblins get +1/+1 and have mountainwalk.";
- Lord of Atlantis: "Other Merfolk get +1/+1 and have islandwalk.";
- Lord of the Undead: "Other Zombie creatures get +1/+1.";
- On Wings of Gold: "Creatures you control that are Zombies and/or tokens
  get +1/+1 and have flying."

**Reads.** "Ninja and Rogue creatures" are the creatures of either type. "With
flying" counts flying from any source, an anthem's included. A lord that does
not say "you control" pumps every player's creatures of its type, and
"Goblins" or "Merfolk" names the type. "Zombies and/or tokens" is a creature
of that type or a token. "Other" leaves out the lord itself. A changeling is
every creature type to every lord: "Other Elves you control get +1/+1"
(Elvish Archdruid) now pumps Changeling Outcast too, which no lord did
before.

**Validation.** 16 focused tests, most at three engine seats:
- the reads, and each line served;
- Silver-Fur Master pumping a Ninja of the Deep Hours and a Changeling
  Outcast, but not itself, a Bear or an opponent's Ninja;
- Empyrean Eagle and Favorable Winds together on a Serra Angel (6/6), the
  Eagle itself (3/4), and an opponent's Angel unpumped;
- Elvish Champion, Goblin King, Lord of Atlantis and Lord of the Undead
  pumping both players' Elves, Goblins, Merfolk and Zombies, with
  forestwalk keeping a Bear from blocking the opposing Elves;
- Elvish Archdruid and Silver-Fur Master on a Changeling Outcast (3/3);
- On Wings of Gold on its controller's Zombie and token, and not on a Bear
  or an opponent's Zombie.

The browser drive `scripts/drive-keywords-354-358.mjs` adds two flows:
- the human's Llanowar Elves, 2/2 with forestwalk from Elvish Champion,
  connects with the AI, which controls a Forest, for 2;
- the human's Changeling Outcast, a Ninja and a Rogue to Silver-Fur Master,
  connects for 2.

The full suite passes 15,991 tests plus one expected failure across 913 files.
A fresh four-seat Practice game finishes in 192 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,522 to 5,523 served
rows; the presets goes from 546 to 547 executable buckets and from 987 to 988
served rows; the fixed top 1,000 and the supplied corpus are unchanged. The
top 5,000 goes from 4,330 to 4,335 executable buckets and from 8,729 to 8,737
served rows.

Not yet served: Kellan, the Fae-Blooded's +1/+0 for each Aura and Equipment
attached to it, and Scion of Draco's keywords by colour.

This is the third cluster toward 0.75.0. Arbitrary valid Commander deck
support remains in progress.
