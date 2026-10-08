# EDHREC cluster 411 — Copies from graveyards and costs

Token copies of a card that left a graveyard, a hand or the battlefield:
- Ardyn, the Usurper: "Starscourge — At the beginning of combat on your
  turn, exile up to one target creature card from a graveyard. If you exiled
  a card this way, create a token that's a copy of that card, except it's a
  5/5 black Demon.";
- Hashaton, Scarab's Fist: "Whenever you discard a creature card, you may
  pay {2}{U}. If you do, create a tapped token that's a copy of that card,
  except it's a 4/4 black Zombie.";
- Cleaver Skaab: "{3}, {T}, Sacrifice another Zombie: Create two tokens that
  are copies of the sacrificed creature.".

**Reads.** The copy of "that card" is the card the ability handed over: the
creature card Ardyn exiled (The Scarab God's graveyard exile, now "up to
one", and nothing made when nothing was exiled), or the creature card
Hashaton's controller discarded, made tapped. Each copy takes its printed
exceptions: a 5/5 black Demon, a 4/4 black Zombie. Cleaver Skaab's copies
are of the Zombie its cost sacrificed, as it last existed.

**Validation.** 9 focused tests at three engine seats:
- Ardyn exiling an opponent's Serra Angel from their graveyard for a 5/5
  black Demon copy, and making nothing with no creature card to exile;
- Hashaton paying {2}{U} for a tapped 4/4 black Zombie copy of the Serra
  Angel its controller discarded;
- Cleaver Skaab sacrificing Gravecrawler for two copies of it.

The browser drive `scripts/drive-keywords-409-418.mjs` (scenario
`keywords-409-418`) adds two flows:
- at the human's beginning of combat, Ardyn exiles AI's Serra Angel from
  AI's graveyard and makes a 5/5 black Demon copy;
- the human sacrifices their Gravecrawler to Cleaver Skaab and makes two
  copies of it.

The full suite passes 17,002 tests plus one expected failure across 968 files.
A fresh four-seat Practice game finishes in 196 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,493 to 4,495
executable buckets and from 9,083 to 9,086 served rows.

Not yet served: Abyssal Harvester's "a creature card from a graveyard that
was put there this turn", Lazotep Quarry's "creature card with mana value
X", and Faerie Artisans' and Echoing Assault's copies.

This is the third of ten clusters toward 0.82.0. Arbitrary valid Commander
deck support remains in progress.
