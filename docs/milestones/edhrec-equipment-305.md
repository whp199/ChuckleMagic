# EDHREC cluster 305 — Equipment bonuses

An Equipment's or Aura's bonus was served for flat amounts, base sets,
counts of the board and of what is attached, its own counters by the
words "this Equipment", and the conditions on the creature (clusters 138,
247 and earlier); these were dead:
- Excalibur II: "Equipped creature gets +1/+1 for each charge counter on
  Excalibur II.";
- Chainsaw: "Equipped creature gets +X/+0, where X is the number of rev
  counters on this Equipment.";
- Luxior, Giada's Gift: "Equipped creature gets +1/+1 for each counter on
  it.";
- Staff of Titania: "Equipped creature gets +X/+X, where X is the number of
  Forests you control.";
- Machinist's Arsenal: "Equipped creature gets +2/+2 for each artifact you
  control and is an Artificer in addition to its other types.";
- Stoneforge Masterwork: "… for each other creature you control that shares
  a creature type with it.";
- Sword of the Squeak: "… for each creature you control with base power or
  toughness 1.";
- Bilbo's Ring: "During your turn, equipped creature has hexproof and can't
  be blocked.";
- Prowler's Helm: "Equipped creature can't be blocked except by Walls.";
- Merry, Esquire of Rohan: "Merry has first strike as long as it's
  equipped."

**Reads.** A count may name the Equipment itself, every counter on the
creature, the creatures sharing a type with it, or a base power or
toughness; "+X/+0, where X is …" reads the same counts. "During your turn"
is its controller's turn. "Can't be blocked except by Walls" admits only
creatures of that type as blockers. "As long as it's equipped" holds while
an Equipment is attached.

**Validation.** 9 focused tests at three engine seats:
- the counted pumps: Excalibur II, Chainsaw and Luxior;
- the board counts: Staff of Titania's Forests (the controller's only),
  Machinist's Arsenal and its Artificer type, Stoneforge Masterwork and the
  Sword of the Squeak;
- the conditions: Bilbo's Ring on its controller's turn only, Merry while
  equipped, and Prowler's Helm refusing a Grizzly Bears blocker but not a
  Wall of Omens.

The browser drive `scripts/drive-keywords-304-308.mjs` adds two flows:
- Chainsaw with two rev counters: the human's Grizzly Bears hit the AI for
  4;
- Excalibur II with two charge counters: the Bears hit for 4.

The full suite passes 14,938 tests plus one expected failure across 862 files.
A fresh four-seat Practice game finishes in 114 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 8,355 to 8,365
served rows; its 4,134 executable buckets are unchanged.

Not yet served: Caduceus's quoted prevention, Wizard's Staff's granted
prowess, The Masamune's "must be blocked if able", Sting's first strike
against Goblins and Orcs, Mjölnir's and Inquisitor's Flail's doubled damage,
and Blacksmith's Talent's grant to every equipped creature.

This is the second cluster toward 0.65.0. Arbitrary valid Commander deck
support remains in progress.
