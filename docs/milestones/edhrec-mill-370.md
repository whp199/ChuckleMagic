# EDHREC cluster 370 — Mill payoffs

Payoffs for cards reaching a graveyard that did nothing:
- Hedge Shredder: "Whenever one or more land cards are put into your
  graveyard from your library, put them onto the battlefield tapped.";
- Colossal Grave-Reaver: "Whenever one or more creature cards are put into
  your graveyard from your library, put one of them onto the battlefield.";
- Sidisi, Brood Tyrant: "Whenever one or more creature cards are put into
  your graveyard from your library, create a 2/2 black Zombie creature
  token.";
- Glowing One: "Whenever a player mills a nonland card, you gain 1 life.";
- Crawling Infestation: "Whenever one or more creature cards are put into
  your graveyard from anywhere during your turn, create a 1/1 green Insect
  creature token. This ability triggers only once each turn.".

**Reads.** A card put into its owner's graveyard from their library this
turn — milled, surveilled or moved there — is one the "from your library"
payoffs see, together with the other cards that arrived beside it; a
discarded card or a creature that died is not. Hedge Shredder's lands enter
tapped; Colossal Grave-Reaver's controller picks one of the creature cards
(the practice AI takes the one with the greatest mana value), and only cards
still in the graveyard as it resolves can be picked. Glowing One triggers
once for each nonland card milled, by any player. Crawling Infestation sees
creature cards from anywhere, only during its controller's turn, and once
each turn.

**Validation.** 16 focused tests:
- Hedge Shredder's Forest and Island entering tapped from a mill of three,
  the Grizzly Bears staying, and nothing for an opponent's milled land or a
  discarded Forest;
- Colossal Grave-Reaver putting the Hill Giant onto the battlefield over the
  Grizzly Bears;
- the human's Colossal Grave-Reaver asking which creature card, the question
  surviving a capture, and the Grizzly Bears they pick entering;
- Sidisi's one Zombie for a mill with two creature cards and for a
  surveilled Grizzly Bears, and none for a mill of lands;
- Glowing One gaining 2 life when an opponent mills two nonland cards and a
  land;
- Crawling Infestation's Insect for a creature that dies on its controller's
  turn, none for a later mill that turn, and none on an opponent's turn.

The browser drive `scripts/drive-keywords-369-378.mjs` adds two flows:
- the human's Sidisi attacking, milling two creature cards and a Forest, and
  creating one Zombie;
- the human's Colossal Grave-Reaver attacking and the human picking the Hill
  Giant to put onto the battlefield.

The full suite passes 16,245 tests plus one expected failure across 927 files.
A fresh four-seat Practice game finishes in 111 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,539 to 5,541 served
rows (Hedge Shredder and Colossal Grave-Reaver); the fixed top 1,000, the
presets and the supplied corpus are unchanged. The top 5,000 goes from 8,837
to 8,842 served rows; its 4,377 executable buckets are unchanged.

Not yet served: Crawling Sensation's "for the first time each turn" (no
record of earlier arrivals that turn), The Wise Mothman's counters on up to
X targets, and the -1/-1 counter payoffs' wither and infect damage.

This is the second of ten clusters toward 0.78.0. Arbitrary valid Commander
deck support remains in progress.
