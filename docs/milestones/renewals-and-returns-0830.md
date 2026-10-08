# 0.83.0 — Renewals and Returns

Ten Commander rules clusters serve rows that did nothing before. Older gaps
closed with them:
- a token batch was heard only on its controller's side of the table, so
  "Whenever one or more tokens your opponents control enter" never fired;
  every seat's permanents hear it now;
- a token's own "When this token leaves the battlefield" trigger never went
  on the stack; it fires like a creature's or a permanent's now.

## 419 — What a discarded card was

**Grab the Prize** deals 2 damage to each opponent when the card discarded
for its additional cost was not a land, and **Reckless Handling** when the
card it discards at random is an artifact.

## 420 — Repeated processes

**Ad Nauseam** reveals a card into the hand for life a round at a time, the
human asked to repeat after each round; **Grist, the Hunger Tide**'s +1
makes an Insect for each Insect card milled and one more; **Sphinx's
Tutelage** mills two more while the two cards milled share a colour.

## 421 — Upkeep payoffs

**Twilight Prophet** reveals and drains with the city's blessing, and
**Defense of the Heart** is sacrificed for two creatures once an opponent
controls three or more.

## 422 — Token and death batches

**Kambal, Profiteering Mayor** copies each token an opponent's batch made,
tapped, once each turn, and **The Skullspore Nexus** makes one Fungus
Dinosaur as big as the total power of the creatures that died together.

## 423 — Each player may

**Will of the Jeskai** and **Snort** offer every player a hand of five,
Snort with 5 damage to each opponent who took it, and **Kwain, Itinerant
Meddler** a card and 1 life.

## 424 — Graveyard returns

**Meren of Clan Nel Toth** returns a creature card to the battlefield while
its experience counters cover the card's mana value, to the hand
otherwise, and **Faith & Grief** returns up to two artifact and/or
enchantment cards.

## 425 — Ugin, the Ineffable

**Ugin, the Ineffable**'s +1 exiles the top card face down and makes a
Spirit that returns it to the hand when the Spirit leaves the battlefield.

## 426 — Turn ledgers

**Smuggler's Share** reads each opponent's draws and land entries this turn.

## 427 — Each player may put counters

**Agitator Ant** goads each creature that took its counters, and **Orzhov
Advokist** keeps each player who took them from attacking its controller
until its controller's next turn.

## 428 — Targets of different players

**Run Away Together** returns two creatures controlled by different
players.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's. The browser driver `scripts/drive-keywords-419-428.mjs` (scenario
`keywords-419-428`) plays sixteen flows through the table, one or two for
each cluster. Every cluster's fresh four-seat Practice game finished with
zero stalls or validator refusals.

The full suite passes 17,139 tests plus one expected failure across 985 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.82.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,833 → 2,843 of 3,000 | 5,595 → 5,611 of 5,898 |
| Presets | 547/553, unchanged | 988/993, unchanged |
| Supplied corpus | 303 → 304 of 310 | 558 → 559 of 583 |

Most of this batch ranks inside the top 3,000; the top 5,000 goes from 4,505
to 4,517 executable buckets and from 9,105 to 9,124 served rows.

## Remaining scope

Not yet served, among others:
- Malcolm, Alluring Scoundrel's free cast of the discarded card;
- Grist, the Hunger Tide's Insect creature type off the battlefield, so
  Grist cannot yet lead a deck;
- Vona's Hunger's city's-blessing sacrifice of half the creatures each
  opponent controls;
- Chainsaw's "one or more creatures die", which names every player's
  creatures and still counts each death;
- The Second Doctor's and Breena, the Demagogue's draws;
- Angel of Serenity's exile of up to three creatures and their return;
- Noble Heritage's grant to its owner's commanders;
- Shadrix Silverquill's and Balor's modes, each aimed at a different player.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with ten clusters per release, starting with 429–438.
