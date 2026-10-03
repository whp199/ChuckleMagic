# EDHREC cluster 294 — reflexive triggers after a sacrifice or a discard

A reflexive ability ("When you do, …", CR 603.12) triggers once an action
printed before it in the same ability is done. Only Kroxa's and Kunoros's
graveyard gate was served, so these were dead:
- Grist, the Hunger Tide: "−2: You may sacrifice a creature. When you do,
  destroy target creature or planeswalker.";
- Sorin, Imperious Bloodlord: "+1: You may sacrifice a Vampire. When you
  do, Sorin deals 3 damage to any target and you gain 3 life.";
- Ziatora, the Incinerator: "At the beginning of your end step, you may
  sacrifice another creature. When you do, Ziatora deals damage equal to
  that creature's power to any target and you create three Treasure
  tokens.";
- Minsc & Boo, Timeless Heroes: "−2: Sacrifice a creature. When you do,
  Minsc & Boo deals X damage to any target, where X is that creature's
  power. If the sacrificed creature was a Hamster, draw X cards.";
- Eden, Seat of the Sanctum: "{5}, {T}: Mill two cards. Then you may
  sacrifice this land. When you do, return another target permanent card
  from your graveyard to your hand.";
- Inti, Seneschal of the Sun: "Whenever you attack, you may discard a card.
  When you do, put a +1/+1 counter on target attacking creature. It gains
  trample until end of turn.";
- The Restoration of Eiganjo: "II — You may discard a card. When you do,
  return target permanent card with mana value 2 or less from your
  graveyard to the battlefield tapped."

**The reflexive ability.** Everything after "When you do," is the reflexive
ability: Inti's "It gains trample until end of turn" is its second sentence.
Once the action is done (the creature sacrificed, the card discarded), the
ability triggers with the same source and controller. It goes on the stack
with the triggers that resolution caused and is aimed there: an engine seat
by policy, a human with the click-to-target or the graveyard question.
Declining the action triggers nothing. "That creature" is the sacrificed
creature as it last existed, and "If the sacrificed creature was a Hamster"
reads the same record.

**The gates.** The sacrifice gate now asks on an activation as on a trigger
(Grist's −2, Sorin's +1, Minsc & Boo's −2, Eden). It names any type ("a
Vampire") or its own permanent ("this land"), and an instruction printed
first happens before the choice (Eden's mill). A discard gate's payoff may be
reflexive. An engine seat sacrifices or discards only when the payoff would
find something to aim at:
- an opponent's creature or planeswalker worth more than what it gives up;
- a nonland permanent card worth returning;
- a card in its graveyard, or the one it discards;
- a creature of its own that is attacking.

Two reads came with them: "return another target … card from your graveyard
to your hand" never returns the ability's own card, and a graveyard return
may put the card onto the battlefield tapped.

**Validation.** 24 focused tests:
- the reads;
- at three engine seats: Grist's −2 sacrificing the Elves to destroy the
  foe's Hill Giant, and keeping them with nothing to destroy; Sorin's
  Vampire for 3 damage and 3 life; Ziatora's Hill Giant for 3 damage and
  three Treasures; Minsc & Boo's Boo for 4 damage and 4 cards; Eden's mill,
  sacrifice and return;
- at three engine seats: Inti's discard for a counter and trample; The
  Restoration of Eiganjo's chapter II returning the discarded Plains
  tapped;
- the human asked which creature Grist's −2 sacrifices, then aiming the
  destroy; and declining, which triggers nothing.

The new browser drive `scripts/drive-keywords-294-298.mjs` (scenario
`keywords-294-298`) plays two flows:
- the human activates Grist's −2, sacrifices the Llanowar Elves in the
  gate's question and aims the reflexive destroy at the AI's Hill Giant;
- the human activates Eden: two cards are milled, the human sacrifices Eden,
  and the reflexive ability returns the Hill Giant card to hand.

The new STACK_REFLEXIVE verb is listed among the appliers the
language-model enactor may not use (a reflexive ability exists only once
its action was done).

The full suite passes 14,757 tests plus one expected failure across
851 files. A fresh four-seat Practice game finishes in 138
seconds with zero stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,735 to 2,736 executable
buckets and from 5,389 to 5,391 served rows (Inti, Seneschal of the Sun and
Grist, the Hunger Tide); the fixed top 1,000, the presets and the supplied
corpus are unchanged. The top 5,000 goes from 4,088 to 4,092 executable
buckets and from 8,261 to 8,269 served rows across the seven cards above and
Helping Hand, whose "to the battlefield tapped" now reads.

Not yet served:
- Inti's "Whenever you discard one or more cards" (a discard batch) and its
  "until your next end step" window, the next cluster;
- reflexive abilities after a payment of mana or energy (Electro, Leyline
  Tyrant, Guide of Souls) or an optional instruction (Generous Plunderer,
  The Balrog of Moria);
- Caesar, Legion's Emperor's reflexive modes, and Swashbuckler
  Extraordinaire's "one or more Treasures".

This is the first cluster toward 0.63.0. Arbitrary valid Commander deck
support remains in progress.
