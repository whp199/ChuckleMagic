# EDHREC cluster 381 — Doubles and twice

Effects that double, or count twice:
- Vorel of the Hull Clade: "Double the number of each kind of counter on
  target artifact, creature, or land.";
- Aetheric Amplifier: "Choose one. Activate only as a sorcery. • Double the
  number of each kind of counter on target permanent. • Double the number of
  each kind of counter you have.";
- The Millennium Calendar: "Double the number of time counters on The
  Millennium Calendar.";
- Doubling Cube: "Double the amount of each type of unspent mana you have.";
- Surgehacker Mech: "it deals damage equal to twice the number of Vehicles you
  control to target creature or planeswalker an opponent controls";
- Banquet Guests: "Affinity for Foods" and "This creature enters with twice X
  +1/+1 counters on it.";
- Junk Winder: "Affinity for tokens";
- Neriv, Heart of the Storm: "If a creature you control that entered this
  turn would deal damage, it deals twice that much damage instead.".

**Reads.** A doubling of counters reads every kind on its target, a player's
own counters, or the one kind it names on the permanent itself (by its name
too). "Twice <count>" scales any count the X vocabulary reads. A modal
activation whose head says "Activate only as a sorcery" keeps that timing.
Affinity counts Foods and tokens. A cost reduction larger than the printed
generic now pays down the X the caster chooses, as the total cost includes it
(CR 601.2f): Banquet Guests with two Foods is cast for {G}{W} at X = 2.

**Validation.** 24 focused tests at three engine seats:
- Vorel doubling a Grizzly Bears' two +1/+1 counters and its shield counter;
- Aetheric Amplifier's two modes, and its sorcery timing;
- The Millennium Calendar doubling five time counters;
- Doubling Cube doubling {R}{R}{G};
- Surgehacker Mech dealing 2 with one Vehicle and 4 with two;
- Banquet Guests cast for {G}{W} at X = 2 with two Foods, entering with four
  counters;
- Junk Winder cast for {U}{U} with five tokens;
- Neriv doubling only a creature that entered this turn, and only its
  controller's.

The browser drive `scripts/drive-keywords-379-388.mjs` adds two flows:
- the human's Vorel doubling their Grizzly Bears' counters;
- the human's Surgehacker Mech dealing 4 to the AI's Hill Giant.

The full suite passes 16,473 tests plus one expected failure across 938 files.
A fresh four-seat Practice game finishes in 265 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,545 to 5,546 served
rows (Aetheric Amplifier); the fixed top 1,000, the presets and the supplied
corpus are unchanged. The top 5,000 goes from 4,407 to 4,411 executable
buckets and from 8,918 to 8,925 served rows.

Not yet served: Zimone, Paradox Sculptor's "up to two target creatures
and/or artifacts", Thraben Charm's graveyard mode, Stargaze, and The
Millennium Calendar's untap count and 1,000-counter trigger.

This is the third of ten clusters toward 0.79.0. Arbitrary valid Commander
deck support remains in progress.
