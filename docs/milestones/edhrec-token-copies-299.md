# EDHREC cluster 299 — Token copies of targets

"Create a token that's a copy of target creature" was served (0.7.1 Q4);
these forms of it were dead:
- Heat Shimmer: "… target creature, except it has haste and 'At the
  beginning of the end step, exile this token.'";
- Relm's Sketching: "… target artifact, creature, or land";
- City of Death: "… target non-Saga token you control", on five chapters;
- Octomancer: "At the beginning of each end step, … target creature token
  that entered the battlefield this turn";
- Urza, Prince of Kroog: "{6}: … target artifact you control, except it's a
  1/1 Soldier creature in addition to its other types";
- Flamerush Rider: "Whenever this creature attacks, … another target
  attacking creature and that's tapped and attacking. Exile the token at end
  of combat.";
- Hazel of the Rootbloom: "At the beginning of your end step, … target token
  you control. If that token is a Squirrel, instead create two tokens that
  are copies of it.";
- Rhys the Redeemed: "For each creature token you control, create a token
  that's a copy of that creature.";
- Clone Legion: "For each creature target player controls, create a token
  that's a copy of that creature."

**Reads.** A target may be a list of types, a token not of a subtype, or a
creature token that entered the battlefield this turn; the last is checked
when the target is chosen and again as the ability resolves. A copy's
exceptions may give it a delayed exile at the next end step, or make it a
1/1 creature of a subtype in addition to its other types (Urza's +2/+2 then
applies to it). Flamerush Rider's copy enters tapped and attacking (its
controller chooses whom it attacks, CR 508.4). It is exiled by a delayed
trigger at end of combat, the one myriad's tokens use. Clone Legion
targets a player as it is cast.

**Engine seats.** A token copy belongs to its controller wherever the
original is. An engine seat aims a copy trigger at the most valuable legal
permanent on any side (Octomancer copies the Octopus it gifted). A token
that would be copied twice (Hazel's Squirrel) counts twice.

**Validation.** 16 focused tests:
- the reads;
- at three engine seats: Heat Shimmer's hasty copy of a foe's Hill Giant,
  exiled at the end step, and Relm's Sketching's Sol Ring;
- at three engine seats: Octomancer copying only the creature token that
  entered this turn, and Hazel copying a Squirrel twice;
- at three engine seats: Urza's 3/3 Soldier Sol Ring, Rhys copying each
  creature token, and Clone Legion copying a player's creatures;
- at three engine seats: Flamerush Rider's copy, tapped and attacking, gone
  at end of combat;
- at three engine seats: City of Death's chapter copying a Treasure.

The browser drive `scripts/drive-keywords-299-303.mjs` (scenario
`keywords-299-303`) plays three flows:
- the human casts Clone Legion at AI2 and gets copies of its Hill Giant and
  Grizzly Bears;
- at the human's end step, Hazel of the Rootbloom's trigger copies the
  Squirrel Mob token twice;
- the human attacks with Flamerush Rider and the Hill Giant, aims the
  trigger at the Giant, and sends the copy at the AI; the AI takes 9, and
  the copy is exiled at end of combat.

The full suite passes 14,851 tests plus one expected failure across 856 files.
A fresh four-seat Practice game finishes in 213 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,104 to 4,109
executable buckets and from 8,296 to 8,309 served rows.

Not yet served: Hazel's "Tap X untapped tokens you control" mana ability;
copies for the turn (Twinflame, Mimic Vat, Flameshadow Conjuring), which
come next; and copies of an event's subject (Kambal, Profiteering Mayor,
Nightmare Shepherd, Preston, the Vanisher).

This is the first cluster toward 0.64.0. Arbitrary valid Commander deck
support remains in progress.
