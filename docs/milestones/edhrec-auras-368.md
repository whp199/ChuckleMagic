# EDHREC cluster 368 — Auras

Aura lines that did nothing:
- Pemmin's Aura: "{U}: Enchanted creature gains flying until end of turn."
  and "{U}: Enchanted creature gains shroud until end of turn.";
- Light of Promise: "Enchanted creature has "Whenever you gain life, put
  that many +1/+1 counters on this creature."";
- Well Rested: "Enchanted creature has "Whenever this creature becomes
  untapped, put two +1/+1 counters on it, then you gain 2 life and draw a
  card. This ability triggers only once each turn."";
- Idolized: "Enchanted creature has "Whenever this creature attacks alone, it
  gets +X/+X until end of turn, where X is the number of nonland permanents
  you control."";
- Martial Impetus: "Whenever enchanted creature attacks, each other creature
  that's attacking one of your opponents gets +1/+1 until end of turn.".

**Reads.** An Aura's activated "Enchanted creature gains … / gets … until
end of turn" acts on the creature it's on as it resolves. A quoted trigger
an Aura gives is also delivered for its creature becoming untapped and for
its controller gaining life. "It" and "this creature" in such a quote are
the creature: its counters, its pump. "This ability triggers only once each
turn" in a quote is honoured, on the untap path too. A quote's own "until end
of turn" no longer keeps the line it sits in from reading as a static grant.
"Whenever ~ attacks alone" no longer fires when another creature attacked
beside it; before, any attack fired it. Martial Impetus pumps the other
attackers, not its own creature.

**Validation.** 15 focused tests at three engine seats:
- Pemmin's Aura giving its Grizzly Bears flying, then shroud;
- Light of Promise putting 3 counters on its creature as its controller
  gains 3 life, and none when an opponent does;
- Well Rested's 2 counters, 2 life and card on an untap, and nothing on a
  second untap that turn;
- Idolized's Grizzly Bears attacking alone at 5/5 beside Idolized, a Sol
  Ring and a Forest, and at 2/2 attacking with a Hill Giant;
- Martial Impetus's Hill Giant and Craw Wurm at +1/+1 while its own
  Grizzly Bears has only the Aura's static +1/+1.

The browser drive `scripts/drive-keywords-364-368.mjs` adds two flows:
- the human gives their enchanted Grizzly Bears flying with Pemmin's Aura;
- the human's Grizzly Bears attacks alone with Idolized and gets +3/+3.

The full suite passes 16,207 tests plus one expected failure across 925 files.
A fresh four-seat Practice game finishes in 150 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,537 to 5,539 served
rows (Pemmin's Aura); the fixed top 1,000, the presets and the supplied corpus
are unchanged. The top 5,000 goes from 4,370 to 4,372 executable buckets and
from 8,824 to 8,829 served rows.

Not yet served: Pemmin's Aura's "+1/-1 or -1/+1" choice, Eidolon of
Countless Battles, Eye of Nidhogg and Pain for All.

This is the fifth and last cluster toward 0.77.0. Arbitrary valid Commander
deck support remains in progress.
