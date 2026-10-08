# EDHREC cluster 431 — Creature types bid

Patriarch's Bidding: "Each player chooses a creature type. Each player
returns all creature cards of a type chosen this way from their graveyard to
the battlefield.".

**Reads.** Every player chooses in turn order (engine/typeBidding.js): a
human from the creature type list, an engine seat the type most common
among the creature cards in its own graveyard. Then every creature card of
any chosen type — a changeling's every type included — returns from every
graveyard to the battlefield under its owner's control, together, and the
spell is filed.

**Validation.** 4 focused tests:
- each engine seat naming its commonest type: its Elves and an opponent's
  Grizzly Bears return, its Goblin Guide and the opponent's Hill Giant stay
  (three engine seats);
- the human offered the creature type list, naming Giant: their Hill Giant
  returns beside AI's Goblin Guide, their Grizzly Bears stay.

The browser drive `scripts/drive-keywords-429-438.mjs` (scenario
`keywords-429-438`) adds one flow: the human names Giant and AI names
Goblin; Hill Giant and Goblin Guide return, the Bears stay.

The full suite passes 17,154 tests plus one expected failure across 988 files.
A fresh four-seat Practice game finishes in 91 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,845 to 2,846 executable
buckets and from 5,613 to 5,614 served rows (Patriarch's Bidding); the fixed
top 1,000, the presets and the supplied corpus are unchanged. The top 5,000
goes from 4,519 to 4,520 executable buckets and from 9,126 to 9,127 served
rows.

Not yet served: Eerie Ultimatum's return of any number of permanent cards
with different names.

This is the third of ten clusters toward 0.84.0. Arbitrary valid Commander
deck support remains in progress.
