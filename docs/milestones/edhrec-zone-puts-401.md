# EDHREC cluster 401 — Puts from a hand or graveyard

What a card put from its controller's hand or graveyard does:
- Bonny Pall, Clearcutter: "When Bonny Pall enters, create Beau, a legendary
  blue Ox creature token with "Beau's power and toughness are each equal to
  the number of lands you control."" and "Whenever you attack, draw a card,
  then you may put a land card from your hand or graveyard onto the
  battlefield.";
- Hakbal of the Surging Soul: "Whenever Hakbal attacks, you may put a land
  card from your hand onto the battlefield. If you don't, draw a card.";
- Danitha, Benalia's Hope: "When Danitha enters, you may put an Aura or
  Equipment card from your hand or graveyard onto the battlefield attached
  to Danitha.";
- Kastral, the Windcrested: "Whenever one or more Birds you control deal
  combat damage to a player, choose one — • You may put a Bird creature card
  from your hand or graveyard onto the battlefield with a finality counter
  on it. • Put a +1/+1 counter on each Bird you control. • Draw a card.".

**Reads.** The put is one question over the cards of the hand and graveyard
that qualify, asked after the instructions printed before it (Bonny Pall's
draw can find the land). A human picks among them, or none when the put is
a "may"; an engine seat takes a graveyard's card before a hand's, the
costliest first. "If you don't, …" runs when no card is put. An Aura comes in
attached to the source, offered only when it can enchant it; an Equipment
comes in and is attached. A modal trigger's put is its own mode: an engine
seat chooses it when a card qualifies. A named token can define its power
and toughness by its name (Beau).

**Validation.** 19 focused tests at three engine seats and the human's:
- Bonny Pall putting a graveyard's Forest before the hand's, the Forest its
  draw found, and Beau at 3/3 with three lands;
- Hakbal putting a Forest, drawing with no land, and a human's choice of
  none drawing a card;
- Danitha taking Rancor from the graveyard attached and Bonesplitter from
  the hand attached, never Wild Growth;
- Kastral returning Birds of Paradise with a finality counter, and growing
  its Birds when none is there to put.

The browser drive `scripts/drive-keywords-399-408.mjs` (scenario
`keywords-399-408`) adds two flows:
- the human's attacking Hakbal: they put no land and draw a card;
- the human's Kastral connecting: they choose the put and return their Birds
  of Paradise with a finality counter.

The full suite passes 16,875 tests plus one expected failure across 958 files.
A fresh four-seat Practice game finishes in 169 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,476 to 4,479
executable buckets and from 9,042 to 9,047 served rows.

Not yet served: Worldsoul's Rage's lands from a hand and/or graveyard after
its damage, and Aminatou's Augury's land from among exiled cards.

This is the third of ten clusters toward 0.81.0. Arbitrary valid Commander
deck support remains in progress.
