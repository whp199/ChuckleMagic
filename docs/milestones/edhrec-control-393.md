# EDHREC cluster 393 — Control changes

Creatures taken for as long as a source remains, until end of turn, or by
power:
- Sower of Temptation: "When this creature enters, gain control of target
  creature for as long as this creature remains on the battlefield.";
- Coercive Recruiter: "Whenever this creature or another Pirate you control
  enters, gain control of target creature until end of turn. Untap that
  creature. Until end of turn, it gains haste and becomes a Pirate in
  addition to its other types.";
- Flayer of Loyalties: "When you cast this spell, gain control of target
  creature until end of turn. Untap that creature. Until end of turn, it has
  base power and toughness 10/10 and gains trample, annihilator 2, and
  haste.";
- Blue Sun's Twilight: "Gain control of target creature with mana value X or
  less. If X is 5 or more, create a token that's a copy of that creature.";
- Threaten: "Untap target creature and gain control of it until end of turn.
  That creature gains haste until end of turn.";
- Mob Rule: "Gain control of all creatures with power 4 or greater until end
  of turn. Untap those creatures. They gain haste until end of turn." or the
  same for power 3 or less.

**Reads.** A steal can last for as long as its source remains on the
battlefield, whoever controls the source, and a source already gone when the
trigger resolves takes nothing. A creature stolen until end of turn can
become a creature type, get a base power and toughness, and gain keywords and
annihilator for the turn. A spell's X can gate a copy of the creature it
stole. "Untap target creature and gain control of it" is one sentence with
two instructions. A mass steal can take only the creatures of a power.

**Validation.** 18 focused tests at three engine seats:
- Sower of Temptation keeping a Hill Giant until it leaves the battlefield,
  and taking nothing when it is gone before its trigger resolves;
- Coercive Recruiter taking a tapped Hill Giant untapped, hasty and a Pirate
  until end of turn;
- Flayer of Loyalties' cast trigger making a stolen Grizzly Bears a 10/10
  with trample, annihilator 2 and haste above the Flayer;
- Blue Sun's Twilight taking a Hill Giant at X=4 with no copy, and a Craw
  Wurm with a token copy at X=6;
- Threaten untapping and taking a Hill Giant with haste;
- Mob Rule taking Craw Wurm and Colossal Dreadmaw but not Grizzly Bears, and
  the other way around.

The browser drive `scripts/drive-keywords-389-398.mjs` adds two flows:
- the human's Threaten taking the AI's Hill Giant until end of turn;
- the human's Mob Rule, power 4 or greater, taking the AI's Craw Wurm and
  leaving its Grizzly Bears.

The full suite passes 16,732 tests plus one expected failure across 950 files.
A fresh four-seat Practice game finishes in 185 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,454 to 4,458
executable buckets and from 9,007 to 9,012 served rows.

Not yet served: Thieving Skydiver's kicker {X}, and Sorin of House Markov's
exile and return transformed.

This is the fifth of ten clusters toward 0.80.0. Arbitrary valid Commander
deck support remains in progress.
