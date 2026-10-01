# 0.50.0 — Emblems and Evidence

Five Commander rules clusters serve planeswalker emblems, saddle, suspect
and collect evidence. Several close bugs where a printed rule was silently
misread:
- Wrenn and Seven lifted her controller's hand limit before her ultimate;
- "return all permanent cards from your graveyard to your hand" returned
  one card;
- the practice AI put +1/+1 counters on its opponents' creatures, and
  doubled their counters;
- Cryptex was used as a free mana source without its evidence being paid.

Together the clusters cover about 150 Commander-legal cards.

## 234 — Emblem triggers

An emblem's triggered ability now compiles for every shape the event bus
delivers to an emblem:
- steps (each upkeep or end step, yours or an opponent's, your draw step,
  combat on your turn);
- typed casts and "a player casts a spell";
- a creature, artifact, enchantment, land or basic land type entering;
- drawing a card and gaining life.

Nineteen more walkers' ultimates work: Kiora, the Crashing Wave's Krakens,
Kaito's Ninjas, Sorin's edict, Tyvar Kell's Elves (the spell keeps the haste
it was given) and Koth's Mountains among them. The practice AI takes an
emblem ultimate as soon as it can, even when that spends the walker.

## 235 — Emblem statics

An emblem's anthem, lord, base power and toughness, "no maximum hand size"
and free-cast lines are read by the same readers as a permanent's:
- Vivien Reid's +2/+2 with vigilance, trample and indestructible;
- Kaito, Bane of Nightmares' Ninjas, with emblems stacking;
- The Capitoline Triad's base 9/9;
- Wrenn and Seven's hand size;
- Tamiyo, Field Researcher's free casts.

Wrenn and Seven's −8 now returns every permanent card from her controller's
graveyard.

## 236 — Saddle

Saddle N taps other creatures with total power N or more, as a sorcery,
and saddles the Mount until end of turn. The Mount remembers which
creatures saddled it, and the table marks it SADDLED. "Whenever this
creature attacks while saddled" triggers only for a saddled Mount. All 30
Mounts execute, and the practice AI saddles a Mount before combat when a
saddled attack would pay off.

## 237 — Suspect

A suspected creature has menace and can't block until it leaves the
battlefield or an effect ends the suspicion; the table marks it SUSPECTED.
Served:
- suspecting an entering, taken or returned creature, a target, or an
  Aura's host;
- Absolving Lammasu ending every suspicion;
- Agrus Kos's exile-or-suspect and Repeat Offender's counter-or-suspect;
- Nelly Borca's goad of every suspected creature;
- Rubblebelt Braggart;
- "sacrifice a suspected creature".

## 238 — Collect evidence

Collecting evidence exiles graveyard cards with enough total mana value.
It is paid three ways:
- as an activation cost, picked by mana value the way crew picks by power;
- as a spell's optional additional cost, which marks "if evidence was
  collected" on the spell and on the permanent it becomes;
- as a trigger's "you may collect evidence N. If you do, …".

"Whenever you collect evidence" fires for its controller's collections.
The practice AI collects whenever its graveyard can pay.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover all four seats: 16 tests for emblem triggers, 16 for
emblem statics, 12 for saddle, 15 for suspect and 14 for collect evidence.
The browser driver `scripts/drive-keywords-234-238.mjs` (scenario
`keywords-234-238`) covers all five clusters through the table:
- Kiora, the Crashing Wave's −5, and the end-step 9/9 Kraken;
- Vivien Reid's −8, previewing the Grizzly Bears at 4/4;
- District Mascot saddled from the card menu, growing as it attacks;
- Barbed Servitor entering suspected;
- Forensic Researcher collecting evidence from the card menu.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 13,566 tests plus one expected failure across 765 files.
Lint has no errors and two existing hook warnings; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

All four coverage comparisons with 0.49.0 have no card or ability
regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 988/1,000, unchanged | 1,808/1,822, unchanged |
| Top 3,000 | 2,662 → 2,663 of 3,000 | 5,258 → 5,259 of 5,911 |
| Presets | 546/553, unchanged | 986/993, unchanged |
| Supplied corpus | 298/310, unchanged | 547/584, unchanged |

In the top 3,000, Tamiyo, Field Researcher gains its emblem row. Most cards
these clusters serve rank below the audited top 3,000; measured on their
own:
- the 83 emblem cards serve 150 of 300 rows (130 before), and 71 execute
  (65 before);
- all 30 saddle Mounts execute (20 before), with 69 of 78 rows served;
- 16 of the 19 suspect cards execute (8 before), with 33 of 41 rows served;
- 11 of the 22 evidence cards execute (6 before), with 25 of 42 rows served.

## Rules references and remaining scope

Behavior follows the Comprehensive Rules for emblems (114), saddle
(702.171), suspect (701.60) and collect evidence (701.59).

Not yet served:
- emblems with activated abilities or two quotes (Mu Yanling, Saheeli),
  "becomes tapped" emblems, and walker halves that are not read (The
  Capitoline Triad's activation, Mordenkainen);
- effects on the creatures that saddled a Mount (The Gitrog, Calamity,
  Fortune), Caustic Bronco's saddled branch, and "becomes saddled for the
  first time each turn";
- Hot Pursuit's lasting goad, Case of the Stashed Skeleton, and Frantic
  Scapegoat passing its suspicion;
- "When you do" after collecting evidence (Sample Collector, Memory
  Vampire), ward and bestow paid with evidence, and Conspiracy Unraveler.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 239–243.
