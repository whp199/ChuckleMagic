# EDHREC cluster 307 — Divided damage and phasing

Damage divided among targets had one shape, "any number of targets"; these
did nothing:
- Inferno Titan: "it deals 3 damage divided as you choose among one, two, or
  three targets";
- Dragonlord Atarka: "it deals 5 damage divided as you choose among any
  number of target creatures and/or planeswalkers your opponents control";
- Fireball: "deals X damage divided evenly, rounded down, among any number
  of targets", with its {1} more for each target beyond the first;
- Robe of Stars: "Equipped creature phases out."

**Reads.** A division names how many targets it needs: one to three, one
or two, or any number. "Your opponents control" offers only the opponents'
creatures and planeswalkers. An even division rounds each share down. A
phasing Equipment phases out the creature it is attached to.

**Validation.** 10 focused tests at three engine seats:
- Inferno Titan's 3 damage among its targets, and Dragonlord Atarka's 5
  killing an opponent's creature while its own creature and every player go
  untouched;
- Fireball for X=6 at two opponents, {1} more for the second target, 3 to
  each;
- Robe of Stars phasing out its creature.

The browser drive `scripts/drive-keywords-304-308.mjs` adds two flows:
- the human divides Inferno Titan's 3 damage, 2 to the AI and 1 to AI2;
- Dragonlord Atarka offers only the opponents' creatures, and its 5 damage
  kills the AI's Serra Angel.

The full suite passes 14,957 tests plus one expected failure across 864 files.
A fresh four-seat Practice game finishes in 92 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,139 to 4,141
executable buckets and from 8,373 to 8,377 served rows.

Not yet served: divisions on a spell (Shatterskull Smashing, Fire Covenant,
Magma Opus), Drakuseth's 4 and 3, March of Swirling Mist's X targets,
Galadriel's Dismissal's kicked phasing, and Oubliette's phasing until it
leaves.

This is the fourth cluster toward 0.65.0. Arbitrary valid Commander deck
support remains in progress.
