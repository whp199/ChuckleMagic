# EDHREC cluster 367 — Deaths and sacrifices

Death and sacrifice triggers that did nothing, or fired too often:
- Garna, Bloodfist of Keld: "Whenever another creature you control dies,
  draw a card if it was attacking. Otherwise, Garna deals 1 damage to each
  opponent.";
- Vincent Valentine: "Whenever a creature an opponent controls dies, put a
  number of +1/+1 counters on Vincent Valentine equal to that creature's
  power.";
- Blowfly Infestation: "Whenever a creature dies, if it had a -1/-1 counter
  on it, put a -1/-1 counter on target creature.";
- Marchesa, the Black Rose: "Whenever a creature you control with a +1/+1
  counter on it dies, return that card to the battlefield under your control
  at the beginning of the next end step.";
- Baloth Prime: "Whenever you sacrifice a land, create a tapped 4/4 green
  Beast creature token and untap this creature.".

**Reads.** Garna reads the dying creature as it last existed: a card if it
was attacking, 1 damage to each opponent if it wasn't. Before, the damage
happened every time. Zurgo Stormrender's leaves-the-battlefield line has the
same form and is read the same way. Vincent Valentine's counters are the dying creature's
last power. Blowfly Infestation checks for a -1/-1 counter on the dying
creature. Marchesa's trigger now needs a +1/+1 counter on the creature. It
fired for any of its controller's creatures before, and its return now comes
back under its controller's control. "Whenever you sacrifice a land" (or a
creature, artifact or enchantment) is a sacrifice event. The trigger map knew
only permanents, tokens and the named artifact tokens, so Baloth Prime never
fired.

**Validation.** 15 focused tests at three engine seats:
- Garna drawing for an attacking Grizzly Bears and dealing 1 to each
  opponent for one that wasn't attacking;
- Vincent Valentine getting 3 counters for an opponent's Hill Giant and none
  for its controller's;
- Blowfly Infestation moving a -1/-1 counter onto an opponent's Craw Wurm,
  and not for a Grizzly Bears without one;
- Marchesa returning a Grizzly Bears with a +1/+1 counter at the next end
  step, but not a Hill Giant without one;
- Baloth Prime's tapped 4/4 Beast and untap for a sacrificed Forest, and
  nothing for a sacrificed Grizzly Bears.

The browser drive `scripts/drive-keywords-364-368.mjs` adds two flows:
- the human's Lightning Bolt kills the AI's Hill Giant, and the human's
  Vincent Valentine gets three +1/+1 counters;
- the human sacrifices a Forest to Baloth Prime's own ability: 2 life, a
  tapped 4/4 Beast, and Baloth untaps.

The full suite passes 16,192 tests plus one expected failure across 924 files.
A fresh four-seat Practice game finishes in 130 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,536 to 5,537 served
rows (Zurgo Stormrender); the fixed top 1,000, the presets and the supplied
corpus are unchanged. The top 5,000 goes from 4,368 to 4,370 executable
buckets and from 8,818 to 8,824 served rows.

Not yet served: Riveteers Ascendancy's and Jackdaw Savior's returns of a
card with lesser mana value, Grave Betrayal, Hateful Eidolon's count of
Auras, and Galian Beast's return.

This is the fourth cluster toward 0.77.0. Arbitrary valid Commander deck
support remains in progress.
