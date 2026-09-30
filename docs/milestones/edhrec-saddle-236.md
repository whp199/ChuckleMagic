# EDHREC cluster 236 — saddle

Thirty Commander-legal Mounts have Saddle N. Until now the Saddle line was
dead on every one of them, and so was every "attacks while saddled" trigger
that pays it off.

- **Saddle N** is an activated ability that can only be used as a sorcery.
  Its cost is to tap any number of other untapped creatures you control with
  total power N or more, and the Mount becomes saddled until end of turn. The
  cost is crew's power-threshold tap, except that the Mount itself cannot
  pay it. The ability records which creatures saddled the Mount. A
  summoning-sick creature may saddle. The picker says "Tap to saddle", and a
  saddled Mount shows SADDLED until the cleanup step. A Mount that leaves the
  battlefield is no longer saddled.
- **"Whenever this creature attacks while saddled"** compiles as the Mount's
  attack trigger, and the condition is checked as it attacks. An unsaddled
  attack puts nothing on the stack. This is a condition on the trigger, not
  an intervening "if", so the trigger still resolves if the Mount leaves
  before then (Guardian Sunmare's search, for example).
- **The Mount is the "it" of its own trigger:**
  - Brightfield Mustang untaps and gets a counter.
  - Congregation Gryff gets +X/+X for the Mounts you control.
  - Bounding Felidar gains 1 life for each creature it put a counter on.
- "Double the number of +1/+1 counters on target creature" now reads
  (Ornery Tumblewagg).
- **Practice AI:** it saddles in its first main phase when a Mount that can
  attack has a saddled attack trigger. It taps creatures that cannot attack
  this turn first, then the smallest.
- **Model seats:** the saddle row tells them when saddling pays off.

**Validation.** 12 focused tests:
- the compiled Saddle ability and the saddled attack trigger;
- District Mascot at each of the four seats: saddled, it grows as it
  attacks, and unsaddled it does not;
- a Mount cannot saddle itself, needs the power, and saddles only as a
  sorcery;
- a summoning-sick creature saddles, and the practice seat taps it before a
  creature that could attack;
- a Mount that leaves the battlefield forgets it was saddled, and saddled
  lasts only the turn;
- Bulwark Ox's target counter (and no trigger unsaddled), Drover Grizzly's
  trample and Guardian Sunmare's search;
- Brightfield Mustang, Congregation Gryff, Bounding Felidar and Ornery
  Tumblewagg;
- the practice AI saddling before combat.

The browser drive activates District Mascot's Saddle 1 from the card menu
and pays it with the Grizzly Bears in the picker: the Mascot shows SADDLED,
and its attack puts a +1/+1 counter on it. The full suite passes 13,537
tests plus one expected failure across 763 files. A fresh four-seat Practice
game finishes in 87 seconds with zero stalls or validator refusals.

Coverage has no regressions. The Mounts rank below the audited top 3,000,
so those numbers do not move. Measured on the 30 Mounts with saddle, every
one now executes (20 → 30), and 69 of their 78 ability rows are served (35
before).

Not yet served:
- effects on the creatures that saddled the Mount: The Gitrog's sacrifice,
  Calamity's copies, Fortune's flicker and Rambling Possum's return;
- Caustic Bronco's saddled-or-not branch, and Archmage's Newt's flashback
  {0} while saddled;
- "becomes saddled for the first time each turn" (Stubborn Burrowfiend);
- Lagorin's "each of up to two target Mounts and/or Vehicles", and Bulwark
  Ox's sacrifice grant.

This is the third cluster toward 0.50.0. Arbitrary valid Commander deck
support remains in progress.
