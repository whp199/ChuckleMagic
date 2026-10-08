# EDHREC cluster 424 — Graveyard returns

Two returns from the graveyard:
- Meren of Clan Nel Toth: "At the beginning of your end step, choose target
  creature card in your graveyard. If that card's mana value is less than
  or equal to the number of experience counters you have, return it to the
  battlefield. Otherwise, put it into your hand.";
- Ishgard, the Holy See's adventure, Faith & Grief: "Return up to two target
  artifact and/or enchantment cards from your graveyard to your hand.".

**Reads.** Meren's trigger is the targeted graveyard return of cluster 326,
its destination read as it resolves: the battlefield while the card's mana
value is at most its controller's experience counters, the hand otherwise.
An engine seat aims first at a card its counters return to the battlefield,
the most expensive one. Faith & Grief is the grouped return of cluster 109
(Life from the Loam) with two groups, each admitting an artifact or an
enchantment and never the same card twice.

**Validation.** 6 focused tests at three engine seats:
- Meren returning Grizzly Bears to the battlefield with two experience
  counters (Hill Giant stays), Hill Giant to the hand with none, and Hill
  Giant to the battlefield with four;
- Faith & Grief admitting Sol Ring and Pacifism, refusing Grizzly Bears and
  a repeated card, and returning both to the hand.

The browser drive `scripts/drive-keywords-419-428.mjs` (scenario
`keywords-419-428`) adds two flows:
- with two experience counters, the human's end step Meren returns Grizzly
  Bears to the battlefield;
- the human casts Faith & Grief and returns Sol Ring and Pacifism; Grizzly
  Bears is not offered.

The full suite passes 17,116 tests plus one expected failure across 981 files.
A fresh four-seat Practice game finishes in 201 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,605 to 5,607 served
rows (Ishgard, the Holy See // Faith & Grief, Meren of Clan Nel Toth); the
fixed top 1,000, the presets and the supplied corpus are unchanged. The top
5,000 goes from 9,117 to 9,119 served rows; its 4,513 executable buckets are
unchanged.

Not yet served: Angel of Serenity's exile of up to three creatures from the
battlefield and graveyards, and their return to their owners' hands.

This is the sixth of ten clusters toward 0.83.0. Arbitrary valid Commander
deck support remains in progress.
