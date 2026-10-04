# EDHREC cluster 353 — Command zone

Commander abilities that work from the command zone, and a commander put
onto the battlefield from there, that did nothing:
- Edgar Markov: "Eminence — Whenever you cast another Vampire spell, if
  Edgar is in the command zone or on the battlefield, create a 1/1 black
  Vampire creature token.";
- Arahbo, Roar of the World: "Eminence — At the beginning of combat on your
  turn, if Arahbo is in the command zone or on the battlefield, another
  target Cat you control gets +3/+3 until end of turn." and "Whenever
  another Cat you control attacks, you may pay {1}{G}{W}. If you do, it
  gains trample and gets +X/+X until end of turn, where X is its power.";
- Inalla, Archmage Ritualist: "Eminence — Whenever another nontoken Wizard
  you control enters, if Inalla is in the command zone or on the
  battlefield, you may pay {1}. If you do, create a token that's a copy of
  that Wizard. The token gains haste. Exile it at the beginning of the next
  end step.";
- Oloro, Ageless Ascetic: "At the beginning of your upkeep, if Oloro is in
  the command zone, you gain 2 life.";
- Hellkite Courser: "When this creature enters, you may put a commander you
  own from the command zone onto the battlefield. It gains haste. Return it
  to the command zone at the beginning of the next end step."

**Reads.** A commander's triggered ability that says "if [it] is in the
command zone or on the battlefield" (eminence) or "if [it] is in the command
zone" now triggers from its owner's command zone too. Only those abilities
do; a commander's other abilities still need it on the battlefield. The
condition is checked as the ability triggers and again as it resolves.
"Another target Cat you control" may be any Cat while Arahbo is in the
command zone. "Its power" on an attacking Cat's trigger is that Cat's.
Hellkite Courser puts a commander from the command zone onto the
battlefield without commander tax. A human picks which commander, or none;
an engine seat puts its costliest. The commander has haste and goes back to
the command zone at the beginning of the next end step.

**Validation.** 21 focused tests, most at three engine seats:
- the reads;
- Edgar Markov's Vampire from the command zone and from the battlefield, and
  none for a Grizzly Bears or an opponent's Vampire;
- Arahbo's +3/+3 on Savannah Lions as its controller's combat begins, and
  none on an opponent's turn;
- Arahbo's attacking Savannah Lions paying {1}{G}{W} for 4/3 and trample;
- Inalla's hasty copy of Snapcaster Mage, exiled at the end step;
- Oloro's 2 life from the command zone, 2 (not 4) on the battlefield, and
  none at an opponent's upkeep;
- Hellkite Courser's Edgar Markov, hasty and back in the command zone after
  the end step;
- a human choosing whether Hellkite Courser brings out their commander, and
  getting a Vampire from their own Edgar Markov in the command zone.

The browser drive `scripts/drive-keywords-349-353.mjs` adds two flows:
- with Edgar Markov in the human's command zone, their Vampire Nighthawk
  makes a 1/1 Vampire;
- the human casts Hellkite Courser and puts Edgar Markov onto the
  battlefield with haste, due back at the end step.

The full suite passes 15,929 tests plus one expected failure across 910 files.
A fresh four-seat Practice game finishes in 116 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,794 to 2,795 executable
buckets and from 5,514 to 5,515 served rows (Hellkite Courser); the fixed top
1,000, the presets and the supplied corpus are unchanged. The top 5,000 goes
from 4,324 to 4,325 executable buckets and from 8,710 to 8,712 served rows.

Not yet served: Derevi, Empyrial Tactician's activation from the command
zone, Geode Golem's free commander cast, and Tevesh Szat's commanders from
every command zone.

This is the fifth and last cluster toward 0.74.0. Arbitrary valid Commander
deck support remains in progress.
