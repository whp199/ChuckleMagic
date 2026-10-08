# EDHREC cluster 403 — Deaths at a price

What a death costs or offers:
- Athreos, God of Passage: "Whenever another creature you own dies, return
  it to your hand unless target opponent pays 3 life.";
- Meathook Massacre II: "Whenever a creature you control dies, you may pay 3
  life. If you do, return that card under your control with a finality
  counter on it." and "Whenever a creature an opponent controls dies, they
  may pay 3 life. If they don't, return that card under your control with a
  finality counter on it.";
- Nim Deathmantle: "Whenever a nontoken creature is put into your graveyard
  from the battlefield, you may pay {4}. If you do, return that card to the
  battlefield and attach this Equipment to it.";
- Nether Traitor: "Whenever another creature is put into your graveyard from
  the battlefield, you may pay {B}. If you do, return this card from your
  graveyard to the battlefield.".

**Reads.** A death trigger can return the card that died from its graveyard:
under the ability's controller with a finality counter, or under its owner
with the source Equipment attached. The punisher walk's reward for a
declining player can be that card: to its owner's hand, or under the
controller with its counters. "They" is the player the event named (the
dying creature's controller). "Is put into your graveyard from the
battlefield" is the death of a card its listener owns, so it wakes a card
that returns itself from that graveyard; and "another creature you own"
watches only its controller's own cards.

**Validation.** 18 focused tests at three engine seats:
- Athreos's Hill Giant staying dead when the target opponent pays 3 life,
  returning to hand when it won't at 12, and an opponent's creature waking
  nothing;
- Meathook Massacre II returning its controller's Hill Giant with a finality
  counter for 3 life, and taking an opponent's Serra Angel only when its
  controller at 12 life won't pay;
- Nim Deathmantle returning a Hill Giant for {4} with itself attached, and
  waking for neither a token nor an opponent's creature;
- Nether Traitor returning from its graveyard for {B} when Grizzly Bears die.

The browser drive `scripts/drive-keywords-399-408.mjs` (scenario
`keywords-399-408`) adds two flows:
- the human Bolts their own Grizzly Bears with Athreos out, targets AI, who
  at 12 life won't pay, and the Bears return to their hand;
- the human Bolts AI's Grizzly Bears with Meathook Massacre II out, and the
  Bears return under the human's control with a finality counter.

The full suite passes 16,908 tests plus one expected failure across 960 files.
A fresh four-seat Practice game finishes in 138 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,818 to 2,820 executable
buckets and from 5,565 to 5,567 served rows (Nether Traitor and Athreos, God
of Passage); the fixed top 1,000, the presets and the supplied corpus are
unchanged. The top 5,000 goes from 4,481 to 4,483 executable buckets and from
9,051 to 9,056 served rows.

Not yet served: Kazuul, Tyrant of the Cliffs' Ogre unless the attacker pays
{3}, and Elesh Norn's 2 life unless a source's controller pays {1}.

This is the fifth of ten clusters toward 0.81.0. Arbitrary valid Commander
deck support remains in progress.
