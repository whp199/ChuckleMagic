# EDHREC cluster 415 — Borrowed activated abilities

A permanent that has the activated abilities of other objects:
- Marvin, Murderous Mimic: "Marvin has all activated abilities of creatures
  you control that don't have the same name as this creature.";
- Necrotic Ooze: "As long as this creature is on the battlefield, it has all
  activated abilities of all creature cards in all graveyards.";
- Drana and Linvala: "Drana and Linvala has all activated abilities of all
  creatures your opponents control. You may spend mana as though it were
  mana of any color to activate those abilities.".

**Reads.** Each donor's printed activated abilities are the host's own for as
long as the donor qualifies: its controller's creatures of other names, the
creature cards in every graveyard, or the opponents' creatures. They are
compiled as the host (granted activations), so "{T}" taps the host, "this
creature" is the host, and the donor's name reads as the host's. Drana and
Linvala's borrowed costs take any mana for their coloured pips. Only printed
abilities are borrowed, so two borrowers never borrow from each other, and
mana abilities are not among them.

**Validation.** 9 focused tests at three engine seats:
- Marvin pinging an opponent with its controller's Prodigal Sorcerer's
  ability, tapping Marvin and not the Sorcerer, and nothing from an
  opponent's Sorcerer;
- Necrotic Ooze destroying a tapped Hill Giant with the Royal Assassin in a
  graveyard, and nothing once that graveyard is empty;
- Drana and Linvala pumping with an opponent's Frozen Shade's {B}, paid with
  colourless mana.

The browser drive `scripts/drive-keywords-409-418.mjs` (scenario
`keywords-409-418`) adds two flows:
- the human's Marvin taps for their Prodigal Sorcerer's ping, 1 damage to AI;
- the human's Necrotic Ooze, with Royal Assassin in AI's graveyard, destroys
  AI's tapped Hill Giant.

The full suite passes 17,044 tests plus one expected failure across 972 files.
A fresh four-seat Practice game finishes in 173 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,829 to 2,830 executable
buckets and from 5,584 to 5,586 served rows (Marvin, Murderous Mimic, Drana
and Linvala); the fixed top 1,000, the presets and the supplied corpus are
unchanged. The top 5,000 goes from 4,500 to 4,502 executable buckets and from
9,093 to 9,096 served rows.

Not yet served: borrowed mana abilities, Agatha's Soul Cauldron's and Hazel's
Brewmaster's abilities of the cards they exiled, and Conspicuous Snoop's of
the top card of its controller's library.

This is the seventh of ten clusters toward 0.82.0. Arbitrary valid Commander
deck support remains in progress.
