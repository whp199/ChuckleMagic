# EDHREC cluster 423 — Each player may

Three cards that offer every player the same choice:
- Will of the Jeskai: "Choose one. If you control a commander as you cast
  this spell, you may choose both instead. • Each player may discard their
  hand and draw five cards. • Each instant and sorcery card in your
  graveyard gains flashback until end of turn. …";
- Snort: "Each player may discard their hand and draw five cards. Then Snort
  deals 5 damage to each opponent who discarded their hand this way.";
- Kwain, Itinerant Meddler: "{T}: Each player may draw a card, then each
  player who drew a card this way gains 1 life.".

**Reads.** These are the hand renewal of cluster 153 (Magus of the Wheel):
each player is asked in turn order, a human with the size of their hand
shown; an engine seat renews when the draw is at least its hand and its
library covers it. Snort's damage goes to each opponent who took the
renewal. Kwain's draw takes no discard: an engine seat draws while its
library keeps a card back, and each player who drew gains 1 life. Will of
the Jeskai's renewal is its first mode; with a commander and both modes
chosen, the flashback mode follows the renewal before the spell is filed,
so the instants and sorceries just discarded gain flashback and Will of the
Jeskai itself does not.

**Validation.** 10 focused tests:
- Will of the Jeskai renewing its caster's and a two-card hand, a six-card
  hand kept, and with a commander the discarded Lightning Bolt gaining
  flashback while Will of the Jeskai does not (three engine seats);
- Snort renewing the small hands and dealing 5 damage to the opponent who
  took it (three engine seats);
- Kwain drawing each player with a library a card and 1 life, and skipping
  the player with none (three engine seats);
- the human declining Kwain's draw.

The browser drive `scripts/drive-keywords-419-428.mjs` (scenario
`keywords-419-428`) adds two flows:
- the human casts Will of the Jeskai for the renewal, discards their Island
  and draws five;
- the human taps Kwain and draws; every player who drew gains 1 life.

The full suite passes 17,110 tests plus one expected failure across 980 files.
A fresh four-seat Practice game finishes in 154 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,838 to 2,840 executable
buckets and from 5,603 to 5,605 served rows (Kwain, Itinerant Meddler, Will of
the Jeskai); the fixed top 1,000, the presets and the supplied corpus are
unchanged. The top 5,000 goes from 4,510 to 4,513 executable buckets and from
9,114 to 9,117 served rows.

Not yet served: The Second Doctor's "each player may draw a card", whose
opponents who draw can't attack its controller during their next turn.

This is the fifth of ten clusters toward 0.83.0. Arbitrary valid Commander
deck support remains in progress.
