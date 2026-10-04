# EDHREC cluster 317 — Modes

A modal card is served only when every one of its modes is; one unread
mode left these doing nothing:
- Final Act: "Each opponent loses all counters.";
- Will of the Mardu: "Create a number of 1/1 red Warrior creature tokens
  equal to the number of creatures target player controls." and "deals
  damage to target creature equal to the number of creatures you control";
- Astarion, the Decadent: "Target opponent loses life equal to the amount
  of life they lost this turn." and "You gain life equal to the amount of
  life you gained this turn.";
- Retreat to Coralhelm: "You may tap or untap target creature.";
- Glorious Sunrise: 'Target land gains "{T}: Add {G}{G}{G}" until end of
  turn.' and "Draw a card if you control a creature with power 3 or
  greater.";
- Amazing Acrobatics: "Tap one or two target creatures."

**Reads.** A player's counters can all be lost at once (energy lost counts
toward the turn's tally). A count may be read off a mode's target player,
and a damage amount printed after its target reads as the usual order. The
turn's ledgers size Astarion's modes: Feed aims at the opponent who lost
the most life this turn and does nothing when none lost any. "Tap or
untap" flips the target as it stands, aimed like a tap. A target land may
gain a mana ability for the turn, and a condition printed after its effect
reads as the prefixed form. A mode may tap one or two targets. An engine
seat choosing a modal trigger's mode passes over one that would only move a
life total by zero.

**Validation.** 20 focused tests, most at three engine seats:
- the reads;
- Final Act taking every opponent's poison and energy and none of its
  caster's;
- Will of the Mardu's three Warriors for an opponent's three creatures and
  its damage killing Hill Giant, and both modes allowed with a commander;
- Astarion feeding on the opponent who lost five this turn, and befriending
  four gained;
- Retreat to Coralhelm's landfall tapping an opponent's Grizzly Bears;
- Glorious Sunrise's land producing {G}{G}{G}, and its draw beside Hill
  Giant but not Grizzly Bears;
- Amazing Acrobatics tapping two creatures; a human asked Astarion's mode.

The browser drive `scripts/drive-keywords-314-318.mjs` adds two flows:
- the human's landfall with Retreat to Coralhelm taps the AI's Grizzly
  Bears;
- the human's Will of the Mardu makes a Warrior for each of the AI's two
  creatures.

The full suite passes 15,149 tests plus one expected failure across 874 files.
A fresh four-seat Practice game finishes in 245 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,761 to 2,764 executable
buckets and from 5,443 to 5,446 served rows; the supplied corpus goes from 299
to 300 executable buckets and from 551 to 552 served rows; the fixed top 1,000
and the presets are unchanged. The top 5,000 goes from 4,184 to 4,192
executable buckets and from 8,451 to 8,461 served rows.

Not yet served: graveyard targets inside a modal spell (Naya Charm, Bow of
Nylea, Archenemy's Charm), the repeated counter-unless-pay modes of Mystic
Confluence, Rankle's edicts among any number of modes, and the X modes of
Kozilek's Command and Profane Command.

This is the fourth cluster toward 0.67.0. Arbitrary valid Commander deck
support remains in progress.
