# EDHREC cluster 279 — prevention with a payoff

Damage prevention that pays off did nothing:
- Vigor: "If damage would be dealt to another creature you control, prevent
  that damage. Put a +1/+1 counter on that creature for each 1 damage
  prevented this way.";
- The Mindskinner: "If a source you control would deal damage to an
  opponent, prevent that damage and each opponent mills that many cards.";
- Comeuppance: "Prevent all damage that would be dealt to you and
  planeswalkers you control this turn by sources you don't control. If
  damage from a creature source is prevented this way, Comeuppance deals that
  much damage to that creature. If damage from a noncreature source is
  prevented this way, Comeuppance deals that much damage to the source's
  controller.";
- Deflecting Palm: "The next time a source of your choice would deal damage
  to you this turn, prevent that damage. If damage is prevented this way,
  Deflecting Palm deals that much damage to that source's controller.";
- Mutational Advantage: "Permanents you control with counters on them gain
  hexproof and indestructible until end of turn. Prevent all damage that
  would be dealt to those permanents this turn. Proliferate.";
- Selfless Squire: "Whenever damage that would be dealt to you is
  prevented, put that many +1/+1 counters on this creature."

**The payoff** (`engine/preventionRewards.js`). A prevention in the
replacement layer may carry a payoff. Each prevention reports its amount and
what the damage was: its source, the source's controller, whether the source
was a creature, and its target. The payoff happens after the damage, combat
damage or not:
- counters on the creature spared (Vigor);
- a mill of each opponent (The Mindskinner);
- that much damage back: to a creature source, or to a noncreature source's
  controller (Comeuppance), or always to the source's controller
  (Deflecting Palm);
- an event when damage to a player is prevented, which Selfless Squire's
  trigger reads for its "that many".
Combat payoffs follow the combat damage step. Other damage becomes the
damage left, which the layer does not see again, followed by the payoff.
Combat token payoffs (Inkshield) work as before.

**The shields.** Comeuppance's shield covers its controller and their
planeswalkers against sources they don't control. Mutational Advantage
shields each permanent with counters, one by one, after the hexproof and
indestructible grant, then proliferates. Deflecting Palm's source is chosen
as it resolves: a permanent or a spell on the stack that an opponent
controls. A human picks from them (a question that survives save and
resume). An engine seat takes the topmost opposing spell, else the creature
attacking it with the greatest power, else an opponent's biggest creature.
The shield is used up by its payoff.

**Validation.** 14 focused tests:
- the reads;
- Vigor at three engine seats (a Bolt at another creature becomes counters,
  a Bolt at Vigor is not prevented) and The Mindskinner (a Bolt at an
  opponent, and its unblocked attack, mill each opponent);
- Comeuppance at three engine seats (combat damage back at the creature, a
  Bolt's damage back at its controller);
- Deflecting Palm at three engine seats in response to a Bolt (the shield
  used up), and a human choosing an attacking Hill Giant as the source;
- Mutational Advantage and Selfless Squire at three engine seats.

The new browser drive `scripts/drive-keywords-279-283.mjs` (scenario
`keywords-279-283`) plays two flows:
- the AI's Lightning Bolt at the human, answered with Deflecting Palm: the
  human chooses the Bolt, and the AI takes the 3;
- Vigor on the human's board: the AI's Bolt at the Grizzly Bears becomes
  three +1/+1 counters.

The full suite passes 14,541 tests plus one expected failure across 836
files. A fresh four-seat Practice game finishes in 84 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,714 to 2,718
executable buckets and from 5,341 to 5,347 served rows: Vigor, The
Mindskinner, Comeuppance, Deflecting Palm, Mutational Advantage and Selfless
Squire. The fixed top 1,000, the presets and the supplied corpus are
unchanged.

Not yet served: Caduceus, Staff of Hermes' conditional grant, and Constant
Mists' "Buyback—Sacrifice a land".

This is the first cluster toward 0.60.0. Arbitrary valid Commander deck
support remains in progress.
