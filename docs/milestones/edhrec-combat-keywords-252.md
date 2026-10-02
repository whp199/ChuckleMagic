# EDHREC cluster 252 — bushido, flanking and renown

Three combat keywords:
- bushido, on 37 Commander-legal cards: "Bushido 2 (Whenever this creature
  blocks or becomes blocked, it gets +2/+2 until end of turn.)";
- flanking, on 29: "Flanking (Whenever a creature without flanking blocks
  this creature, the blocking creature gets -1/-1 until end of turn.)";
- renown, on 20: "Renown 1 (When this creature deals combat damage to a
  player, if it isn't renowned, put a +1/+1 counter on it and it becomes
  renowned.)".

Before this cluster, ten bushido cards, ten flanking cards and three
renown cards counted as working, each only through its other abilities.

**Bushido.** One trigger listens to two events: the creature's own block
and its becoming blocked. "Whenever this creature blocks or becomes
blocked" printed on its own now reads the same way.

**Flanking.** Each blocker's block event is now seen by the attacker it
blocks. Flanking triggers once for each blocker without flanking, and that
blocker gets -1/-1. The same event serves Acolyte of the Inferno's
"Whenever this creature becomes blocked by a creature, it deals 2 damage
to that creature", which deals the damage to each blocker.

**Renown.** The keyword's trigger is the creature dealing combat damage to
a player, and its "if it isn't renowned" condition is read off the
creature. It puts the counters on the creature and marks it renowned; the
mark goes when the creature leaves the battlefield.
Read with it:
- "When this creature becomes renowned" (Relic Seeker's search) and
  "Whenever a creature you control becomes renowned" (Valeron Wardens'
  draw);
- "if it's renowned" in a trigger (Consul's Lieutenant's attack, Scab-Clan
  Berserker's damage);
- "As long as this creature is renowned, it has menace" (Goblin Glory
  Chaser).

**Validation.** 12 focused tests:
- the reads;
- bushido at three engine seats, attacking and blocking, and not when
  unblocked;
- flanking at three engine seats against two plain blockers and one with
  flanking;
- Acolyte of the Inferno against two blockers;
- renown at three engine seats: it connects once, gets the counter, has
  menace, and does not grow again;
- Valeron Wardens' draw and Relic Seeker's trigger.

The browser drive attacks the AI with Goblin Glory Chaser. It connects,
gets its +1/+1 counter and becomes renowned.

The full suite passes 14,170 tests plus one expected failure across 809
files. A fresh four-seat Practice game finishes in 98 seconds with zero
stalls or validator refusals.

Coverage has no regressions, and none of these keywords is in the top
3,000 or the supplied corpus. Measured on their own:
- 35 of the 37 bushido cards execute (10 before), with 54 of 74 rows
  served (19 before);
- 27 of the 29 flanking cards execute (10 before), with 43 of 57 rows
  served (16 before);
- all 20 renown cards execute (3 before), with 38 of 41 rows served (13
  before).

Not yet served:
- bushido as a grant (Sensei Golden-Tail) and Takeno's count of it;
- the flip of Bushi Tenderfoot;
- Telim'Tor's pump of the attackers with flanking, Cavalry Master's
  second flanking and Knight of Valor's activated -1/-1;
- Honored Hierarch's granted mana ability, Constable of the Realm's exile
  and Outland Colossus' "can't be blocked by more than one creature".

This is the fourth cluster toward 0.54.0. Arbitrary valid Commander deck
support remains in progress.
