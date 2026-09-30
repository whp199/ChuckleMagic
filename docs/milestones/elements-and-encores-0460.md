# 0.46.0 — Elements and Encores

Five Commander rules clusters serve eight keyword mechanics that were unread
before: buyback, monstrosity, the four Avatar bending actions (earthbend,
airbend, firebending and waterbend) and blitz and encore. Together they cover
about 250 Commander-legal cards, most outside the audited top 3,000, which
is where arbitrary decklists need them.

## 214 — Buyback

A mana buyback cost is an optional additional cost on every seat. A spell
cast with buyback returns to its owner's hand as it resolves; countered or
cast without it, it goes to the graveyard. The human is asked when the
buyback can be paid, model seats add `"buyback": true`, and the practice AI
pays it whenever it can.

## 215 — Monstrosity

"Monstrosity N" and "Monstrosity X" put N +1/+1 counters on the same object
and make it monstrous, once. "When this creature becomes monstrous" and
"enters or becomes monstrous" triggers read the X (Hydra Broodmaster's X
Hydras), and "as long as this creature is monstrous" statics apply
(Fleecemane Lion). The table badges a monstrous creature.

## 216 — Earthbend and airbend

Earthbend N makes target land you control a 0/0 creature with haste that's
still a land, with N +1/+1 counters. When it dies or is exiled, it returns to
the battlefield tapped as a plain land. X reads Forests, experience counters
or a dying creature's power, and Avatar Kyoshi untaps the land it earthbends.
Airbend exiles a permanent, and its owner may cast it for {2} while it stays
exiled: it shows as a ghost in the owner's hand and is cast from there.

## 217 — Firebending and waterbend

Firebending N adds N {R} when the creature attacks. The mana lasts through
the combat steps and empties when combat ends. X reads the creature's power,
a creature count or experience counters. A "Waterbend {N}" activation cost can
be paid in part by tapping untapped artifacts and creatures, one generic mana
each. A permanent whose {T} is part of the cost cannot help. The human gets a
Waterbend picker in the payment panel, and the practice AI does not waterbend
away its attackers before combat.

## 218 — Blitz and encore

A creature cast for its blitz cost has haste and "When this creature dies,
draw a card," and is sacrificed at the beginning of the next end step. The
human chooses Blitz or Cast normally, and model seats add `"blitzed": true`.
Encore exiles the card from its owner's graveyard at sorcery speed. It makes a
hasty token copy for each opponent, and each copy attacks that opponent this
turn if able. The copies are sacrificed at the next end step.

## Every seat

Each mechanic is served for the human, model seats and the practice AI, and
survives capture and the named scenario format where it leaves state on the
table: an earthbent land, a monstrous creature, an airbended card's
permission, a blitzed creature's record and an encore copy's opponent.

## Verification

Focused suites cover all four seats for each mechanism: 8 tests for buyback,
8 for monstrosity, 22 for earthbend and airbend, 15 for firebending and
waterbend and 14 for blitz and encore. The browser driver
`scripts/drive-keywords-214-218.mjs` (scenario `keywords-214-218`) exercises
all five clusters through the table:
- the buyback prompt;
- Alpha Deathclaw's monstrosity with its badge and trigger;
- Earthbending Lesson and Airbending Lesson with targets chosen on the board;
- an airbended card cast from the ghost hand for {2};
- Fire Lord Azula's red mana through combat;
- Giant Koi's Waterbend {3} paid through the picker;
- the Blitz prompt with its end-step sacrifice and draw;
- three encore copies attacking three opponents.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 13,319 tests plus one expected failure across 745 files.
Lint has no errors and two existing hook warnings; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

All four coverage comparisons with 0.45.0 have no card or ability
regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 988/1,000, unchanged | 1,808/1,823, unchanged |
| Top 3,000 | 2,657 → 2,659 | 5,233 → 5,238 |
| Presets | 545 → 546 of 553 | 985 → 986 of 993 |
| Supplied corpus | 298/310, unchanged | 546/584, unchanged |

In the top 3,000, Badgermole Cub, Ba Sing Se, Airbender Ascension, Giggling
Skitterspike, Impulsive Pilferer and Reiterate gain rows. Buyback and blitz
lines describe how a card is cast, so they leave the per-ability count and
the top-3,000 total falls from 5,909 to 5,907. In the presets, Shipbreaker
Kraken gains its monstrosity row.

## Rules references and remaining scope

Behavior follows the Comprehensive Rules for buyback (702.27), monstrosity
(701.37), encore (702.141) and blitz (702.152), and the reminder text of the
Avatar bending keywords.

Not yet served:
- non-mana buyback and blitz costs;
- monstrous payoffs whose own text is unread;
- two earthbends in one ability;
- airbending spells or several targets, and mass airbend;
- waterbend as a spell's additional cost, "unless you waterbend" and ward —
  waterbend;
- "whenever you earthbend/firebend" payoffs;
- blitz from the graveyard;
- blitz and encore granted by other cards.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 219–223.
