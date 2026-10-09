# 0.85.0 — Walls and Wins

Ten Commander rules clusters serve rows that did nothing before. Older gaps
closed with them:
- "Whenever this creature blocks" was heard only inside compounds ("attacks,
  blocks, or becomes the target of a spell"); it is heard on its own now;
- counters other than +1/+1 and -1/-1 that change power or toughness
  ("-0/-1", "+1/+0", "+2/+2") did nothing to a creature's stats; each now
  counts on its own axis;
- the mana each player spends on spells in a turn was not counted; it is
  now, for expend.

## 439 — Graveyards shuffled back

**Perpetual Timepiece** shuffles any number of cards from its controller's
graveyard into their library, picked as the ability resolves.

## 440 — Blockers' own triggers

**Wall of Frost** keeps the creature it blocks tapped through its
controller's next untap step, and **Shield Sphere** takes a -0/-1 counter
each time it blocks.

## 441 — Damage dealt to you

**Darien, King of Kjeldor** offers a Soldier for each damage its controller
is dealt, and **Dissipation Field** returns the permanent that dealt the
damage to its owner's hand.

## 442 — Artifacts to an opponent's graveyard

**Viridian Revel** offers a draw when an artifact an opponent owns is put
into their graveyard from the battlefield.

## 443 — Expend

**Wandertale Mentor** grows on the fourth mana its controller spends on
spells in a turn, and **Trailtracker Scout** returns a permanent card on the
eighth.

## 444 — Attacking with three

**Legion's Landing** transforms into Adanto, the First Fort when its
controller attacks with three or more creatures.

## 445 — Counters enough to win

**Darksteel Reactor** wins the game once it has twenty or more charge
counters, a state trigger like Dark Depths' empty one.

## 446 — Artifact cards leaving the graveyard

**Imotekh the Stormlord** makes two Necron Warriors when one or more
artifact cards leave its controller's graveyard.

## 447 — Lands to the graveyard, once a turn

**Crawling Sensation** makes an Insect the first time each turn land cards
reach its controller's graveyard, on any player's turn.

## 448 — Monstrous by X

**Hydra Broodmaster** makes X X/X Hydras when it becomes monstrous; the
coverage report now sees what the engine already did.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's. The browser driver `scripts/drive-keywords-439-448.mjs` (scenario
`keywords-439-448`) plays ten flows through the table, one for each
cluster. Every cluster's fresh four-seat Practice game finished with zero
stalls or validator refusals.

The full suite passes 17,228 tests plus one expected failure across 1,005
files. Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.84.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,850/3,000, unchanged | 5,622 → 5,623 of 5,897 |
| Presets | 547/553, unchanged | 988/993, unchanged |
| Supplied corpus | 304/310, unchanged | 559 → 560 of 583 |

This batch ranks past the top 3,000; the top 5,000 goes from 4,524 to 4,529
executable buckets and from 9,135 to 9,151 served rows.

## Remaining scope

Not yet served, among others:
- The Bath Song's third chapter, which shuffles the cards and adds {U}{U};
- Wall of Roots' -0/-1 counter cost and Brimaz, King of Oreskos's token
  blocking the creature Brimaz blocks;
- combat damage from several sources at once counted as one event for
  Darien, which still triggers once for each source;
- Brass's Tunnel-Grinder's "if you descended this turn";
- Helix Pinnacle's 100 tower counters;
- Yuna, Grand Summoner's counters from a permanent put into a graveyard;
- Deeproot Pilgrimage's batch of Merfolk becoming tapped;
- Bushwhack's and Decisive Denial's fight modes, and Secret Tunnel's two
  targets that share a creature type.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with ten clusters per release, starting with 449–458.
