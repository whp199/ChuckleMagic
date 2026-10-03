# EDHREC cluster 289 — modal modes

A modal spell or ability is all-or-nothing: one unread mode leaves the whole
card unread, since a player could choose it. These single modes were the
gap:
- Umezawa's Jitte: "Remove a charge counter from Umezawa's Jitte: Choose
  one — • Equipped creature gets +2/+2 until end of turn. …";
- Tiller Engine: "Whenever a land you control enters tapped, choose one —
  • Untap that land. …";
- Pick Your Poison: "… • Each opponent sacrifices a creature with flying of
  their choice.";
- Heartless Act: "… • Remove up to three counters from target creature.",
  and Glissa Sunslayer's "• Remove up to three counters from target
  permanent.";
- Tifa's Limit Break: "• Meteor Strikes — {2} — Double target creature's
  power and toughness until end of turn. • Final Heaven — {6}{G} — Triple
  …";
- The Spear of Leonidas: "• Summon — Create Phobos, a legendary 3/2 red
  Horse creature token.";
- Oltec Matterweaver: "• Create a token that's a copy of target artifact
  token you control."

**The reads.**
- "Equipped creature gets +2/+2 until end of turn" pumps the Equipment's
  creature.
- "Untap that land" untaps the land the trigger saw enter.
- "Remove up to three counters" is its controller's choice, made by policy:
  from its own permanent only the counters that hurt it, from anyone else's
  the ones that help them, shields and loyalty first.
- "Double" or "triple" a creature's power and toughness adds once or twice
  each value.
- An edict may name a keyword ("a creature with flying").
- A token may be named and legendary ("Phobos, a legendary 3/2 …").

**A modal trigger's modes see their event.** The modal-ability rung now
reads the stacked trigger's own ability (an Equipment's "Whenever equipped
creature attacks, choose one —" matches only with its creature as the
subject), and hands each mode the event: the land that entered, the
creature that attacked, the player it hit. The Spear's "It gains double
strike" read already but could not find "it".

**Validation.** 13 focused tests:
- the reads of every mode;
- at three engine seats: Pick Your Poison's flyer edict sparing the Bears;
  Heartless Act removing a shield and two +1/+1 counters, and destroying a
  creature with none; Tifa's Limit Break doubling and tripling;
- at three engine seats: Umezawa's Jitte making its Bears 4/4 for a charge
  counter; Tiller Engine untapping a Guildgate;
- at three engine seats: The Spear's double strike and its Phobos; Glissa
  taking three loyalty from a planeswalker; Oltec Matterweaver copying a
  Treasure;
- at three engine seats: the same reads on two cards outside the modal
  family — Worldwalker Helm copying an artifact token, and Kiora, the
  Rising Tide's "Scion of the Deep, a legendary 8/8 blue Octopus creature
  token".

The new browser drive `scripts/drive-keywords-289-293.mjs` (scenario
`keywords-289-293`) plays two flows:
- the human casts Heartless Act, chooses its second mode and aims it at the
  AI's Hill Giant: its shield and two +1/+1 counters come off;
- the human activates Umezawa's Jitte and chooses "Equipped creature gets
  +2/+2": the Bears become 4/4.

A cluster-135 pin expected Glissa Sunslayer to stay unread; it now reads
all three modes and is still not collapsed.

The full suite passes 14,688 tests plus one expected failure across
846 files. A fresh four-seat Practice game finishes in 119
seconds with zero stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,730 to 2,731
executable buckets and from 5,381 to 5,383 served rows (Glissa Sunslayer
and Umezawa's Jitte); the fixed top 1,000, the presets and the supplied
corpus are unchanged. The top 5,000 goes from 4,072 to 4,079 executable
buckets and from 8,232 to 8,242 served rows across the eight cards above,
Worldwalker Helm and Kiora, the Rising Tide.

Not yet served: modes that need a graveyard or several targets (Naya Charm,
Archenemy's Charm, Bow of Nylea, Pip-Boy 3000, Amazing Acrobatics),
Retreat to Coralhelm's "tap or untap", Thraben Charm's "twice the number",
and the decision modes a modal spell cannot resume yet (Bushwhack's search,
Decisive Denial's fight, Tooth and Nail).

This is the first cluster toward 0.62.0. Arbitrary valid Commander deck
support remains in progress.
