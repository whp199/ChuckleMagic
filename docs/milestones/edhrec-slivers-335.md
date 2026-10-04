# EDHREC cluster 335 — Slivers

Sliver lords that did nothing:
- Crystalline Sliver: "All Slivers have shroud.";
- Gemhide Sliver: "All Slivers have "{T}: Add one mana of any color."";
- Manaweft Sliver: "Sliver creatures you control have "{T}: Add one mana
  of any color."";
- Sliver Legion: "All Sliver creatures get +1/+1 for each other Sliver on
  the battlefield.";
- Quick Sliver: "Any player may cast Sliver spells as though they had
  flash.";
- The First Sliver: "Sliver spells you cast have cascade.";
- Diffusion Sliver: "Whenever a Sliver creature you control becomes the
  target of a spell or ability an opponent controls, counter that spell or
  ability unless its controller pays {2}.";
- Thrumming Hivepool: "Affinity for Slivers".

The same readers serve two more cards: Katilda, Dawnhart Prime's "Human
creatures you control have "{T}: Add one mana of any of this creature's
colors."" and Marrow-Gnawer's "All Rats have fear."

**Reads.** "All Slivers have …" reaches every player's Slivers, and "Sliver
creatures you control have …" its controller's; a quoted mana ability rides
the same grant as Cryptolith Rite's, and a quoted activated ability the
class grant. Sliver Legion counts every other Sliver on the battlefield for
each Sliver creature. Quick Sliver's permission is read off any battlefield
for every player. A cascade grant may name a creature type. Diffusion
Sliver's trigger is a ward {2} on its controller's Slivers. Affinity counts
Slivers, a changeling among them. A granted mana ability may add one mana of
any of the creature's own colours.

**Validation.** 25 focused tests, most at three engine seats:
- Crystalline Sliver's shroud on every Sliver and no targeting through it;
- Gemhide Sliver's mana on every Sliver, Manaweft Sliver's on its
  controller's only;
- Sliver Legion's +2/+2 with three Slivers among two players;
- Quick Sliver's flash for its controller and an opponent, not for a Bear;
- The First Sliver's cascade for a Sliver spell and none for a Bear;
- Diffusion Sliver's ward {2} on its controller's Slivers only;
- Thrumming Hivepool's {3} discount from three Slivers and a changeling;
- Katilda's red-green Human tapping for {R} or {G}, and Marrow-Gnawer's fear
  on an opponent's Rat;
- a human casting a Sliver at instant speed beside an engine seat's Quick
  Sliver.

The browser drive `scripts/drive-keywords-334-338.mjs` adds two flows:
- the human casts Muscle Sliver during the AI's turn beside its Quick
  Sliver;
- the human's Lightning Bolt may not target the AI's Muscle Sliver beside
  Crystalline Sliver, and kills its Grizzly Bears.

The full suite passes 15,597 tests plus one expected failure across 892 files.
A fresh four-seat Practice game finishes in 105 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,258 to 4,264
executable buckets and from 8,597 to 8,605 served rows.

Not yet served: Spiteful Sliver's granted damage trigger, The First
Sliver's own printed cascade line as a row of its own, and Slivers whose
grants are triggered abilities.

This is the second cluster toward 0.71.0. Arbitrary valid Commander deck
support remains in progress.
