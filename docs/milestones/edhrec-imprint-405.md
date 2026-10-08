# EDHREC cluster 405 — Imprint

What a card exiled from the hand gives:
- Semblance Anvil: "Imprint — When this artifact enters, you may exile a
  nonland card from your hand." and "Spells you cast that share a card type
  with the exiled card cost {2} less to cast.";
- Ugin's Labyrinth: "Imprint — When this land enters, you may exile a
  colorless card with mana value 7 or greater from your hand.", "{T}: Add
  {C}. If a card is exiled with this land, add {C}{C} instead." and "{T}:
  Return the exiled card to its owner's hand.".

**Reads.** The imprint from hand takes a nonland card, or a colorless card of
a least mana value (a devoid card is colorless whatever its cost). The
imprinted card's types are stamped on its artifact beside its colours and
name, so a spell sharing one costs less, and a land with a card exiled with
it adds more. The exiled card returns to its owner's hand, and leaving exile
clears every stamp. An engine seat gives Semblance Anvil the card whose types
the rest of its hand shares most.

**Validation.** 7 focused tests at three engine seats and the human's:
- Semblance Anvil exiling Grizzly Bears over Hill Giant, Lightning Bolt and
  an Island, then taking {2} off Hill Giant and nothing off Lightning Bolt,
  and a human offered only the nonland card;
- Ugin's Labyrinth exiling Ulamog's Crusher but not Serra Angel, adding
  {C}{C} for the engine and the mana solver alike, and returning the
  Crusher, after which it adds {C} again.

The browser drive `scripts/drive-keywords-399-408.mjs` (scenario
`keywords-399-408`) adds two flows:
- the human's Semblance Anvil imprints their Grizzly Bears and their Hill
  Giant costs {2} less, five red mana paying for both;
- the human's Ugin's Labyrinth is offered only Ulamog's Crusher, imprints it
  and returns it to their hand.

The full suite passes 16,930 tests plus one expected failure across 962 files.
A fresh four-seat Practice game finishes in 141 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,821 to 2,822 executable
buckets and from 5,568 to 5,572 served rows (Semblance Anvil and Ugin's
Labyrinth); the fixed top 1,000, the presets and the supplied corpus are
unchanged. The top 5,000 goes from 4,486 to 4,487 executable buckets and from
9,060 to 9,065 served rows.

Not yet served: Champions of the Perfect's and Bag of Holding's returns of
the cards exiled with them, and Pit of Offerings' mana of the exiled cards'
colours.

This is the seventh of ten clusters toward 0.81.0. Arbitrary valid Commander
deck support remains in progress.
