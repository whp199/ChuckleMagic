# EDHREC cluster 250 — bloodthirst, bolster and support

Three counter keywords:
- bloodthirst, on 23 Commander-legal creatures: "Bloodthirst 3 (If an
  opponent was dealt damage this turn, this creature enters with three
  +1/+1 counters on it.)";
- bolster, on 24 cards: "Choose a creature with the least toughness among
  creatures you control and put N +1/+1 counters on it.";
- support, on 19 cards: "Put a +1/+1 counter on each of up to N other
  target creatures."

Before this cluster, no bloodthirst card, two bolster cards and two support
cards counted as working.

**Bloodthirst.** The counters are added as the creature enters, however it
enters. They come from the turn's record of damage dealt to each player,
combat and noncombat:
- "Bloodthirst N" adds N counters if any opponent was dealt damage this
  turn;
- "Bloodthirst X" (Petrified Wood-Kin, Indoraptor) adds one counter for each
  point of damage dealt to all opponents this turn.

Damage you took yourself does not count. Bloodlord of Vaasgoth's "Whenever
you cast a Vampire creature spell, it gains bloodthirst 3" marks the spell,
and when that creature enters it gets those counters on top of its own.

Also read for these cards:
- Skarrgan Firebird's "Activate only if an opponent was dealt damage this
  turn" (its return from the graveyard);
- Battering Wurm's and Skarrgan Pit-Skulk's "Creatures with power less than
  this creature's power can't block it";
- Rabble-Rouser's "Attacking creatures get +X/+0 until end of turn, where X
  is this creature's power";
- Gristleback's "You gain life equal to this creature's power" when it is
  sacrificed.

**Bolster.** Nothing is targeted: the creature is chosen as the bolster
happens, from its controller's creatures with the least toughness. If only
one has it, that creature gets the counters. A tie is the controller's
choice. A human is asked ("Bolster 4: choose one of your creatures with the
least toughness …"), and anything else the same effect does waits for the
answer. An engine seat picks among the tied creatures in this order: one
with evasion, then a card over a token, then the most power. With no
creature, nothing happens.

"Bolster X" counts its X as it resolves: Dragonscale General's tapped
creatures, Sunbringer's Touch's hand, Sandsteppe War Riders' differently
named artifact tokens. Two follow-ups count their creatures after the
bolster, so the bolstered creature is included:
- Scale Blessing's "then put a +1/+1 counter on each creature you control
  with a +1/+1 counter on it";
- Sunbringer's Touch's "Each creature you control with a +1/+1 counter on
  it gains trample until end of turn".

**Support.** "Support N" puts a counter on each of up to N other target
creatures, any player's. An entry trigger's targets are chosen as it goes
on the stack, and the practice AI picks its own most valuable creatures. A
support spell can have untargeted instructions after it, which happen after
the counters:
- Shoulder to Shoulder's "Draw a card.";
- Unity of Purpose's "Untap each creature you control with a +1/+1 counter
  on it."

Generous Patron's "Whenever you put one or more counters on a creature you
don't control, draw a card" triggers.

The coverage report now counts abilities a card can activate from the
graveyard (Skarrgan Firebird, Reassembling Skeleton). It also tests a pump
of the attacking creatures on a board that has an attacker.

**Validation.** 18 focused tests:
- every read;
- bloodthirst N and X at three engine seats, including damage the seat took
  itself;
- a Shock followed by a creature returned from the graveyard;
- Bloodlord of Vaasgoth's grant;
- Skarrgan Firebird's condition and Battering Wurm's blockers;
- Rabble-Rouser and Gristleback;
- bolster at three engine seats;
- a human's bolster choice, with what follows waiting for it;
- Scale Blessing, Sunbringer's Touch and Dragonscale General's X;
- support at three engine seats;
- a human's support targets;
- Shoulder to Shoulder and Unity of Purpose.

The browser drive runs three steps:
- Shock hits the second seat, then Stormblood Berserker enters with two
  counters;
- Dromoka's Gift asks which of two tied creatures to bolster, and Memnite
  gets four counters;
- Aerie Auxiliary's targets do not include itself, and it supports Grizzly
  Bears and Serra Angel.

The full suite passes 14,148 tests plus one expected failure across 807
files. A fresh four-seat Practice game finishes in 149 seconds with zero
stalls or validator refusals.

Coverage has no regressions:
- the top 1,000 goes from 988 to 989 executable buckets (Reassembling
  Skeleton);
- the top 3,000 goes from 2,675 to 2,677 (Reassembling Skeleton and
  Together Forever), with 5,268 → 5,269 of 5,910 served rows.

Measured on their own:
- 19 of the 23 bloodthirst cards execute (none before). Their bloodthirst
  lines now count as how the card enters, not as ability rows, so 18 of 23
  rows are served;
- 21 of the 24 bolster cards execute (2 before), with 29 of 42 rows served
  (9 before);
- 15 of the 19 support cards execute (2 before), with 26 of 36 rows served
  (9 before).

Not yet served:
- Indoraptor's enrage;
- Burning-Tree Bloodscale's two block abilities;
- Bogardan Lancer's flanking;
- Skarrgan Skybreaker's sacrifice damage;
- Optimus Prime's conversion;
- Gleam of Authority's statics;
- Abzan Advantage's sacrifice with a bolster after it;
- support X (Blitzball Stadium, The Crowd Goes Wild);
- Press into Service's second target;
- Nissa's Judgment;
- Joraga Auxiliary's activated support;
- Together Forever's return;
- Captured by Lagacs' "Enchanted creature can't attack or block". The
  engine does not enforce Pacifism's restriction yet; it is the next
  cluster.

This is the second cluster toward 0.54.0. Arbitrary valid Commander deck
support remains in progress.
