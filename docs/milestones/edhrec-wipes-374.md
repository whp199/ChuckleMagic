# EDHREC cluster 374 — Board wipes with riders

Sweepers that did nothing, or only half:
- Kaya's Wrath: "Destroy all creatures. You gain life equal to the number of
  creatures you controlled that were destroyed this way.";
- Phyrexian Rebirth: "Destroy all creatures, then create an X/X colorless
  Phyrexian Horror artifact creature token, where X is the number of
  creatures destroyed this way.";
- Villainous Wrath: "Target opponent loses life equal to the number of
  creatures they control. Then destroy all creatures.";
- Terminus: "Put all creatures on the bottom of their owners' libraries.";
- Ravnica at War: "Exile all multicolored permanents.";
- Elspeth Tirel's −5: "Destroy all other permanents except for lands and
  tokens.";
- Condemn: "Put target attacking creature on the bottom of its owner's
  library. Its controller gains life equal to its toughness.".

**Reads.** A sweep's riders read the casualty ledger: the creatures its
controller controlled among those destroyed, and the creatures destroyed in
all for a token's size — an indestructible creature that survived is not
counted. "Destroy all X, then create …" is the sweep, then the token. A
target opponent's creatures are counted from that opponent's board before
the sweep after it, and the practice AI aims it at the opponent with the
most creatures. A sweep can now leave out its own source ("all other"), an
exception list ("except for lands and tokens"), or keep only multicolored or
monocolored permanents. Putting every creature on the bottom of its owner's
library is no destruction, so indestructible is no shelter. Condemn's life
is the attacker's toughness as the spell resolves, before it leaves.

**Validation.** 21 focused tests at three engine seats:
- Kaya's Wrath destroying five creatures and gaining its caster 2 for their
  own two;
- Phyrexian Rebirth's 3/3 Horror for three destroyed creatures, with a
  Darksteel Myr surviving and uncounted;
- Villainous Wrath draining the opponent with three creatures by 3, no other
  opponent, then destroying every creature;
- Terminus putting a Grizzly Bears and a Darksteel Myr at the bottom of their
  owners' libraries and leaving a Forest;
- Ravnica at War exiling the Kitchen Finks and keeping a Llanowar Elves and
  a Sol Ring;
- Elspeth Tirel's −5 keeping itself, a Forest and a Soldier token;
- Condemn putting an attacking Hill Giant on the bottom and its controller
  gaining 3.

The browser drive `scripts/drive-keywords-369-378.mjs` adds two flows:
- the human's Kaya's Wrath destroying every creature and gaining them 2;
- the human's Terminus putting their Grizzly Bears and the AI's Darksteel
  Myr at the bottom of their owners' libraries.

The full suite passes 16,332 tests plus one expected failure across 931 files.
A fresh four-seat Practice game finishes in 165 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,381 to 4,387
executable buckets and from 8,864 to 8,871 served rows.

Not yet served: Mandate of Abaddon's power threshold from a chosen creature,
Necromantic Selection's return, Fade from History's Bears, Aetherspouts'
top-or-bottom choices, and Expel the Interlopers' chosen number.

This is the sixth of ten clusters toward 0.78.0. Arbitrary valid Commander
deck support remains in progress.
