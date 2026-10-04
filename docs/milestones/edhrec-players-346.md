# EDHREC cluster 346 — Spells aimed at players

Spells and abilities aimed at several players that did nothing:
- Singularity Rupture: "Destroy all creatures, then any number of target
  players each mill half their library, rounded down.";
- Call the Coppercoats: strive, then "Choose any number of target opponents.
  Create X 1/1 white Human Soldier creature tokens, where X is the number of
  creatures those opponents control.";
- Scheming Symmetry: "Choose two target players. Each of them searches their
  library for a card, then shuffles and puts that card on top.";
- Tinybones Joins Up: "any number of target players each discard a card" as
  it enters, and "each mill a card and lose 1 life" when a legendary creature
  enters under its controller's control;
- Communal Brewing: "any number of target opponents each draw a card", then
  an ingredient counter and one more for each card drawn this way, and
  "Whenever you cast a creature spell, that creature enters with X
  additional +1/+1 counters on it";
- Riverchurn Monument's exhaust: "Any number of target players each mill
  cards equal to the number of cards in their graveyard.";
- Stonespeaker Crystal: "Exile any number of target players' graveyards.
  Draw a card."

**Reads.** A spell aims at its players as it is cast, through the same
target session as a spell's other multiple targets: the players' picker for
a human, and for an engine seat the policy its abilities already use. Effects
without a target come first (Singularity Rupture's wipe). Each chosen player
may mill one card, half their library rounded down, or as many cards as are
in their graveyard. They may also discard a card of their choice, find any
card for the top of their library, or have their graveyard exiled. A human
discards through the discard prompt and finds through the card picker, and a
search for "a card" has no quality to miss, so it must find one. Strive's
cost grows with each target beyond the first. A cast trigger may stamp the
spell it saw with counters it enters with, read when the trigger resolves.

**Validation.** 24 focused tests, most at three engine seats:
- the reads, and that a seat cannot aim Call the Coppercoats at itself;
- Singularity Rupture's wipe and its opponents' halved libraries;
- Call the Coppercoats aimed at the two opponents with creatures, its
  strive paid, for three Soldiers;
- Scheming Symmetry's Hill Giant on top for the caster and the opponent
  holding the fewest cards;
- Tinybones Joins Up's discards, then its mill and life loss as Isamaru
  enters;
- Communal Brewing's three draws and four counters, and a Grizzly Bears
  entering with four +1/+1 counters;
- Riverchurn Monument's graveyards doubled and Stonespeaker Crystal's
  exiled, with its draw;
- a human finding their card for Scheming Symmetry, and choosing Tinybones
  Joins Up's discard.

The browser drive `scripts/drive-keywords-344-348.mjs` adds two flows:
- the human aims Call the Coppercoats at the AI and AI2 (only opponents are
  offered), pays strive and makes three Soldiers;
- the human aims Scheming Symmetry at themselves and the AI, and puts their
  Hill Giant on top while the AI finds a card of its own.

The full suite passes 15,777 tests plus one expected failure across 903 files.
A fresh four-seat Practice game finishes in 87 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,788 to 2,791 executable
buckets and from 5,506 to 5,509 served rows (Call the Coppercoats, Scheming
Symmetry, Singularity Rupture); the fixed top 1,000, the presets and the
supplied corpus are unchanged. The top 5,000 goes from 4,290 to 4,295
executable buckets and from 8,656 to 8,665 served rows.

Not yet served: Thraben Charm's mode that exiles any number of graveyards,
Kozilek, the Broken Reality's manifests, and the spells aimed at one player's
whole board (Sudden Spoiling, Polymorphist's Jest, River's Rebuke).

This is the third cluster toward 0.73.0. Arbitrary valid Commander deck
support remains in progress.
