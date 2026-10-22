# EDHREC cluster 513 — First strike against Goblins and Orcs

Sting, the Glinting Dagger: "Equipped creature has first strike as long as
it's blocking or blocked by a Goblin or Orc."

**Reads.** The grant is read off the live combat, as the other attachment
conditions are (cluster 305): the equipped creature has first strike while
a Goblin or an Orc is still blocking it, or while it blocks an attacking
Goblin or Orc; a changeling is every type. The damage step reads it as it
begins, so a first-strike step happens for it (CR 510.4), and once it has
struck first it deals no regular damage even if the Goblin is gone. A
blocker that has left, or one blocking another attacker, grants nothing.
With its +1/+1, haste, combat untap and equip, every line of Sting is
served.

**Validation.** 9 focused tests at three engine seats and the human's:
- the grant and its two creature types read; a word that names no
  creature type reads nothing;
- blocked by Krenko, Mob Boss, its Grizzly Bears kills the Goblin first and
  takes no damage; blocked by Hill Giant, the two trade; blocked by an Orc
  and Hill Giant, it kills the Orc first and deals no regular damage after;
- blocking an attacking Orcish Bowmasters, or Universal Automaton (a
  changeling), it strikes first and takes no damage;
- the human divides its damage between an Orc and a changeling in the
  first-strike step, and both die before dealing theirs;
- no first strike out of combat, unblocked, once the Goblin has left, or
  when the Goblin blocks another attacker.

The browser drive `scripts/drive-keywords-509-518.mjs` (scenario
`keywords-509-518`) adds one flow: the human equips Sting to Grizzly Bears
for {2}; wearing it, the Bears block AI's attacking Krenko, Mob Boss,
strike first and kill the Goblin unharmed.

The full suite passes 17,639 tests plus one expected failure across 1,070
files. A fresh four-seat Practice game finishes in 206 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,644 to 5,645 served
rows (Sting, the Glinting Dagger); the fixed top 1,000, the presets and the
supplied corpus are unchanged. The top 5,000 goes from 9,232 to 9,233 served
rows; its 4,562 executable buckets are unchanged.

This is the fifth of ten clusters toward 0.92.0. Arbitrary valid Commander
deck support remains in progress.
