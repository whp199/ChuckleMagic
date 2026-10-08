# EDHREC cluster 394 — Phasing and the Marches

Permanents phased out until their source leaves, and the Marches' optional
cost:
- March of Swirling Mist: "As an additional cost to cast this spell, you may
  exile any number of blue cards from your hand. This spell costs {2} less to
  cast for each card exiled this way." and "Up to X target creatures phase
  out.";
- March of Otherworldly Light: the same cost, in white cards;
- Oubliette: "When this enchantment enters, target creature phases out until
  this enchantment leaves the battlefield. Tap that creature as it phases in
  this way.";
- Out of Time: "When this enchantment enters, untap all creatures, then those
  creatures phase out until this enchantment leaves the battlefield. Put a
  time counter on this enchantment for each creature that phased out this
  way." and its bare "Vanishing".

**Reads.** A March offers to exile cards of its colour from the hand, each
taking {2} off the cost, X included; an engine seat exiles none unless told
to, and a human sees which counts their hand can pay. Up to X target
creatures can phase out. A permanent can phase out until its source leaves
the battlefield: it stays out through its controller's untap steps, phases in
when the source is gone (a source that phased out has not left), tapped when
the card says so, and nothing phases out if the source left before its
trigger resolved. A bare "Vanishing" counts down the time counters another
ability put on the permanent.

**Validation.** 12 focused tests at three engine seats:
- March of Swirling Mist phasing out two creatures at X=2 for {U} with an Opt
  exiled, refused without it, and offering one blue card but not two;
- March of Otherworldly Light exiling a Hill Giant at X=4 for {2}{W} with a
  Swords to Plowshares exiled;
- Oubliette holding a Hill Giant and its Holy Strength out through the
  Giant's controller's untap step, and both returning, the Giant tapped, when
  Oubliette leaves;
- Out of Time untapping and holding out a Grizzly Bears and a Hill Giant with
  two time counters, and both phasing in untapped after two upkeeps.

The browser drive `scripts/drive-keywords-389-398.mjs` adds two flows:
- the human's Oubliette holding the AI's Hill Giant out;
- the human's Out of Time holding out their Grizzly Bears and the AI's Hill
  Giant with two time counters.

The full suite passes 16,744 tests plus one expected failure across 951 files.
A fresh four-seat Practice game finishes in 102 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,811 to 2,812 executable
buckets and from 5,555 to 5,556 served rows (March of Swirling Mist); the
fixed top 1,000, the presets and the supplied corpus are unchanged. The top
5,000 goes from 4,458 to 4,460 executable buckets and from 9,012 to 9,014
served rows.

Not yet served: Galadriel's Dismissal's kicked target player, March of
Burgeoning Life's search by name, and March of Reckless Joy's "up to two of
those cards".

This is the sixth of ten clusters toward 0.80.0. Arbitrary valid Commander
deck support remains in progress.
