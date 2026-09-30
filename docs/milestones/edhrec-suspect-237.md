# EDHREC cluster 237 — suspect

Nineteen Commander-legal cards suspect a creature. A suspected creature has
menace and can't block. It stays suspected until it leaves the battlefield
or an effect says it is no longer suspected. Before this cluster the engine
had no suspected designation, so every one of these lines was dead or
refused.

- **The designation.** Suspected is a mark on the permanent. The statics
  layer gives a suspected creature menace and "can't block", and combat
  enforces both. A creature that leaves the battlefield comes back as a new
  object, no longer suspected. The table marks it SUSPECTED.
- **Suspecting:**
  - "Suspect it": the creature entering (Barbed Servitor, Person of
    Interest), taken (Caught Red-Handed) or returned (It Doesn't Add Up,
    whose reanimation now carries the rider on both the human and the AI
    path);
  - "Suspect [up to one] [other] target creature [you control | an opponent
    controls]" (J. Jonah Jameson, Clandestine Meddler, Rune-Brand Juggler,
    Absolving Lammasu's death);
  - "Sacrifice a suspected creature" pays only with a suspected creature
    (Rune-Brand Juggler); until now the cost could never be paid;
  - "Suspect enchanted creature" (Convenient Target, Incriminating Impetus).
- **Ending suspicion:** "All suspected creatures are no longer suspected"
  (Absolving Lammasu).
- **The branches:**
  - Agrus Kos exiles a suspected target and suspects any other;
  - Repeat Offender grows while suspected and suspects itself otherwise;
  - Rubblebelt Braggart may suspect itself as it attacks, and does not
    trigger once suspected;
  - Nelly Borca suspects her target, then goads every suspected creature.

Fixed on the way: the practice AI now aims a helpful counter at its own
side. That covers +1/+1, shield and keyword counters, and "double the
number of +1/+1 counters on target creature". The saddle triggers of cluster
236 showed the bug: an AI Bulwark Ox put its counter on an opponent's
creature, and an AI Ornery Tumblewagg doubled an opponent's counters. A
-1/-1 or stun counter still goes to an opponent's creature.

**Validation.** 15 focused tests:
- the compiled suspect shapes;
- Barbed Servitor entering suspected at each of the four seats, with menace,
  two blockers needed and no blocking;
- J. Jonah Jameson's target; suspicion ending when the creature leaves or
  when Absolving Lammasu enters;
- Agrus Kos, Repeat Offender, It Doesn't Add Up and Nelly Borca;
- Rubblebelt Braggart, and Convenient Target on its host;
- Rune-Brand Juggler's sacrifice;
- the practice seat's gifts to its own side.

The browser drive casts Barbed Servitor from the hand: it enters suspected
and the table marks it SUSPECTED. The full suite passes 13,552 tests plus
one expected failure across 764 files. A fresh four-seat Practice game
finishes in 112 seconds with zero stalls or validator refusals.

Coverage has no regressions. The suspect cards rank below the audited top
3,000, so those numbers do not move. Measured on the 19 suspect cards, 16
now execute (8 before), and 33 of their 41 ability rows are served (17
before).

Not yet served:
- Hot Pursuit's goad that lasts while it remains, and its control swap;
- Case of the Stashed Skeleton (the Case's solve condition);
- Presumed Dead's granted death trigger, and Frantic Scapegoat passing its
  suspicion;
- Nelly Borca's shared draw, and Reasonable Doubt's "counter unless its
  controller pays {2}" beside a second target.

This is the fourth cluster toward 0.50.0. Arbitrary valid Commander deck
support remains in progress.
