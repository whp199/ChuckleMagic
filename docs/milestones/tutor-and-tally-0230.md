# 0.23.0 — Tutor and Tally

This release adds two Commander rules clusters (107–108): the shared
searches and the counters family — eight of the most-played cards whose
searches and counters the engine could place but not read the shape of.

## The shared searches ([cluster 107](edhrec-shared-searches.md))

- **Field of Ruin.** "Each player searches their library for a basic land
  card" is a search every player makes: the seats the engine plays search by
  policy before the human's own picker opens (after the destruction), and
  resolve inline at a table with no human.
- **The World Tree.** "Any number of God cards" is a count the search reads;
  the picker is sized to the Gods in the library and an engine seat takes
  every one.
- **Wishclaw Talisman.** It enters with its three wish counters (the entry
  seeder had mistaken "wish" for the start of "Wishclaw"); the opponent who
  takes it is the controller's choice, asked before the search, and the
  Talisman changes control once the tutored card is in hand.
- **Finale of Devastation.** The graveyard is offered beside the library in
  the picker, badged, and the pick is lifted from whichever zone held it; at
  X ten or more the board gets +X/+X and haste, the fetched creature included.

## The counters family ([cluster 108](edhrec-counters.md))

- **The Earth Crystal.** "Distribute two +1/+1 counters among one or two
  target creatures you control": the target count decides the split, so the
  human picks one or two creatures and each gets its share; an engine seat
  puts both on its best creature.
- **Midnight Clock.** Counters of every kind are an event now; the twelfth
  hour shuffles the hand and graveyard into the library, draws seven and
  exiles the Clock.
- **Innkeeper's Talent.** Level 2 gives every permanent with a counter ward
  {1}; level 3 doubles every counter its controller puts, on any permanent or
  player — and only from level 3, which the replacement layer now checks.
- **Terrasymbiosis.** Counters you put on a creature you control offer a
  draw of that many, once each turn; a human is asked, an engine seat draws.

Last March of the Ents' row is credited (it was served and scored dead).

## Validation

11,434 passing tests plus one expected failure across 626 files; lint and the
vite build pass with the standing warnings. The fixed top-1,000 audit moves
from 962 to 965 executable buckets, 1,748 to 1,759 of 1,830 served rows and 62
to 53 gap cards, with no regressions; the seven presets and the supplied
corpus are unchanged. Every new choice — the each-player search, the
any-number picker, the opponent for the Talisman, the graveyard pick, the two
counter targets, the twelfth hour, the may-draw — was driven in the dev
browser through the real controls, and a fresh four-seat Practice pod passed
after each cluster with zero stalls or validator refusals.
