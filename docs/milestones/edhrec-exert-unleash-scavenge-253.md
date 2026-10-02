# EDHREC cluster 253 — exert, unleash and scavenge

Three keywords:
- exert, on 36 Commander-legal cards: "You may exert this creature as it
  attacks. When you do, it gets +2/+2 until end of turn. (An exerted
  creature won't untap during your next untap step.)";
- unleash, on 14: "You may have this creature enter with a +1/+1 counter
  on it. It can't block as long as it has a +1/+1 counter on it.";
- scavenge, on 14: "Scavenge {3}{B}{G} ({3}{B}{G}, Exile this card from
  your graveyard: Put a number of +1/+1 counters equal to this card's power
  on target creature. Scavenge only as a sorcery.)".

Before this cluster, 11 exert cards, two unleash cards and two scavenge
cards counted as working. Only Combat Celebrant's exert form was read.

**Exert.** The plain form compiles to the same gate as Combat Celebrant's:
an attack trigger whose first step is the exert. This includes the named
form ("You may exert Themberchaud as he attacks") and the bare "You may
exert this creature as it attacks." The payoff's "it" is the exerted
creature, and its target is the one the trigger announced. A human is
asked. The practice seat:
- exerts Combat Celebrant only with another attacker to untap;
- takes any other payoff;
- takes a bare exert only when it controls a "Whenever you exert a
  creature" payoff.

Exerting a creature now raises that event, which serves Trueheart Twins'
pump, Vizier of the True's tap, Resolute Survivors' drain and Battlefield
Scavenger's loot. The exerted creature stays tapped through its
controller's next untap step, as before.

**Unleash.** The choice is made as the creature enters, through the same
entry choice as riot. A human is asked "unleash?" (enter with the counter,
or not), and anything else the entry does waits for the answer. An engine
seat unleashes. While it has a +1/+1 counter, an unleashed creature can't
block. Chaos Imps' "has trample as long as it has a +1/+1 counter on it"
is read too.

**Scavenge.** A graveyard activation offered at sorcery speed: pay the
cost and exile the card, then put counters equal to the card's power on
the target creature. The power is the card's own in the graveyard, not
what it had on the battlefield before it died.

**Validation.** 14 focused tests:
- the exert reads;
- Hooded Brawler at three engine seats: exerted for +2/+2 and still tapped
  after the untap step;
- Trueheart Twins and Vizier of the True on the exert event, Battlefield
  Scavenger's bare exert, and a bare exert declined;
- a human's exert prompt;
- scavenge at three engine seats, from a card that died bigger;
- unleash at three engine seats, and a human's choice both ways;
- Chaos Imps' trample.

The browser drive runs two steps:
- it scavenges Dreg Mangler from the graveyard onto Grizzly Bears, which
  gets three counters;
- it casts Rakdos Cackler and answers its "unleash?" choice with "Don't
  unleash"; the Cackler enters without a counter.

The full suite passes 14,184 tests plus one expected failure across 810
files. A fresh four-seat Practice game finishes in 196 seconds with zero
stalls or validator refusals.

Coverage has no regressions, and none of these keywords is in the top
3,000 or the supplied corpus. Measured on their own:
- all 36 exert cards execute (11 before), with 57 of 61 rows served (26
  before);
- 12 of the 14 unleash cards execute (2 before), with 10 of 14 rows served.
  Unleash now counts as how the card enters, not as an ability row;
- all 14 scavenge cards execute (2 before), with 25 of 27 rows served (11
  before).

Not yet served:
- Rohirrim Chargers' Equipment reveal;
- three "Exert this creature:" activations: Hope Tender's untap of two
  lands, Basri's token and Angel of Condemnation's exile;
- Glorybringer's and Sandstorm Crasher's targeted payoffs, and Oketra's
  Avenger's damage prevention;
- Tesak's grant of unleash and its mana;
- Exava's haste for countered creatures;
- Boneyard Mycodrax's power and Bannerhide Krushok's reinforce.

This is the fifth cluster toward 0.54.0. Arbitrary valid Commander deck
support remains in progress.
