# EDHREC cluster 263 — attachments and Yawgmoth's Will

Four top-3,000 cards from the dead-row survey:
- Codsworth, Handy Helper: "{T}: Attach target Aura or Equipment you
  control to target creature you control. Activate only as a sorcery.";
- Brass Squire: "{T}: Attach target Equipment you control to target
  creature you control.";
- Silver Shroud Costume: "When this Equipment enters, attach it to target
  creature you control. That creature gains shroud until end of turn.";
- Yawgmoth's Will: "Until end of turn, you may play lands and cast spells
  from your graveyard. If a card would be put into your graveyard from
  anywhere this turn, exile that card instead."

**The two-target attach** is one ability with two targets in printed order:
the Aura or Equipment, then the creature. It uses the sequenced-target
session that Oko's exchange uses, so each target is asked for and checked
against its own filter. As it resolves, both must still be the activator's:
- an Equipment moves through the equip path's own legality;
- an Aura moves only to a creature it can enchant.

**Silver Shroud Costume**'s entry trigger names itself "this Equipment".
That entry attach is now read with its second sentence: the creature it
attaches to gains shroud until end of turn.

**Yawgmoth's Will** grants two things for the turn:
- a graveyard permission for every spell and for lands
  (`engine/graveyardPermissions.js`; the land drops still count the lands);
- an exile replacement for its caster's own graveyard. The graveyard
  replacement core (graveyardReplacementCore.js) reads the turn's entry
  beside Rest in Peace's lines.

The Will itself is exiled as it finishes resolving, and so is every spell
recast with it.

**Validation.** 9 focused tests:
- the reads;
- Brass Squire at three engine seats, and its refusal of an opponent's
  creature;
- Codsworth moving Rancor;
- Silver Shroud Costume's attach and shroud;
- Yawgmoth's Will at three engine seats: Lightning Bolt recast from the
  graveyard and exiled, a land played from there, and nothing the next
  turn.

The browser drive casts Yawgmoth's Will, then recasts Lightning Bolt from
the graveyard at a Grizzly Bears; the Bolt is exiled afterwards.

The full suite passes 14,282 tests plus one expected failure across 820
files. A fresh four-seat Practice game finishes in 145 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,681 to 2,683
executable buckets and from 5,276 to 5,281 served rows: Codsworth, Silver
Shroud Costume, Yawgmoth's Will and Brass Squire.

Not yet served: Halvar's beginning-of-combat move (a trigger with two
targets), The Aetherspark's attach and loyalty, and Ardenn's "any number of
Auras and Equipment".

This is the fifth cluster toward 0.56.0. Arbitrary valid Commander deck
support remains in progress.
