# EDHREC cluster 420 — Repeated processes

Three cards that repeat a process:
- Ad Nauseam: "Reveal the top card of your library and put that card into
  your hand. You lose life equal to its mana value. You may repeat this
  process any number of times.";
- Grist, the Hunger Tide's +1: "Create a 1/1 black and green Insect
  creature token, then mill a card. If an Insect card was milled this way,
  put a loyalty counter on Grist and repeat this process.";
- Sphinx's Tutelage: "Whenever you draw a card, target opponent mills two
  cards. If two nonland cards that share a color were milled this way,
  repeat this process.".

**Reads.** Ad Nauseam resolves a round at a time: the card revealed goes
to the hand and its mana value is paid in life before the next round is
offered. The human is asked after each round, with the cards taken so far
and their life shown; an engine seat repeats while its life stays above 14,
at most ten cards in all. An empty library ends the process. Grist's +1
makes an Insect and mills a card, and again for each Insect card milled,
with a loyalty counter for each. Sphinx's Tutelage mills two more while
both cards milled are nonland and share a colour. The library is read as
the ability resolves, so the whole run is known.

**Validation.** 10 focused tests:
- an engine seat's Ad Nauseam taking ten cards at 40 life, stopping at 14
  life from 18, and paying nothing for a land (three engine seats);
- the human repeating Ad Nauseam once and then stopping;
- Grist's +1 making three Insects with two Insect cards on top, and one
  with none (three engine seats);
- Sphinx's Tutelage milling four when the first two share red, and two
  when the first two include a land (three engine seats).

The browser drive `scripts/drive-keywords-419-428.mjs` (scenario
`keywords-419-428`) adds two flows:
- the human casts Ad Nauseam, repeats once and stops: two cards for 3
  life;
- the human's Grist +1 mills Nantuko Husk and repeats; the Island stops
  it: two Insects, loyalty 5.

The full suite passes 17,085 tests plus one expected failure across 977 files.
A fresh four-seat Practice game finishes in 126 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,835 to 2,836 executable
buckets and from 5,597 to 5,599 served rows (Ad Nauseam, Grist, the Hunger
Tide); the fixed top 1,000, the presets and the supplied corpus are unchanged.
The top 5,000 goes from 4,507 to 4,508 executable buckets and from 9,107 to
9,110 served rows.

Not yet served: Grist's "As long as Grist isn't on the battlefield, it's a
1/1 Insect creature in addition to its other types", so Grist cannot yet
lead a deck.

This is the second of ten clusters toward 0.83.0. Arbitrary valid Commander
deck support remains in progress.
