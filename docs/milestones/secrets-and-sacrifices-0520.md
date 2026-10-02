# 0.52.0 — Secrets and Sacrifices

Five Commander rules clusters serve hideaway, gift's remaining forms,
control Auras, harmonize and mayhem, and casualty and conspire. Several
close bugs where a printed rule was silently misread or never ran:
- a hidden-away card was exiled face up, and the log named it to the table;
- Wiretapping's draw-step trigger never fired;
- when one permanent had two triggers on the same event and one of them
  needed the stack, the other resolved on the spot and the first was
  dropped (Scrapshooter's gift and its destroy);
- an Equipment's own "When this Equipment enters" trigger never fired;
- a control Aura (Control Magic, Mind Control) took nothing in Practice
  Mode;
- an unread casualty or conspire line kept the whole spell from compiling.

Together the clusters cover about 140 Commander-legal cards.

## 239 — Hideaway

The hidden card is exiled face down. Only the seat that hid it can see it,
and no log line names it until it is played. Windbrisk Heights (three
attackers this turn), Shelldock Isle (a library of twenty or fewer),
Howltooth Hollow (every hand empty) and Clive's Hideaway (four legendary
creatures) read their conditions. The other payoffs:
- Watcher for Tomorrow returns its card to hand;
- Evercoat Ursine hides two cards and plays one;
- Smuggler's Buggy casts its card on combat damage and returns to hand;
- Rabble Rousing makes a Citizen per attacker;
- Collector's Cage counts different powers, and Wiretapping counts the hand.

All 15 hideaway cards execute. The practice AI activates a hideaway land
when its condition holds.

## 240 — Gift, the remaining forms

"If the gift wasn't promised" sentences apply to unpromised casts:
Nocturnal Hunger's life loss, Parting Gust's end-step return with a +1/+1
counter, Kitnap's stun counters.

A permanent with a gift asks the promise at cast. Its gift arrives as it
enters, and the promise gates its own "if the gift was promised" triggers:
Scrapshooter's destroy, Starforged Sword's attachment and Octomancer's
Octopus. Bilbo's Gambit's promise stops every player casting spells that
turn, and Wildfire Howl's promised form is read whole.

## 241 — Control Auras

"You control enchanted creature / permanent / artifact / land / …" moves
the permanent to the Aura controller's battlefield, linked to the Aura. It
goes home when the Aura leaves, changes sides or stops enchanting it. The
later of two such Auras wins, and another control effect already running
is left to end first. This covers Control Magic, Mind Control, Treachery,
Confiscate, Annex, Steal Artifact, a bestowed Hypnotic Siren and the rest:
40 of the 42 cards execute.

## 242 — Harmonize and mayhem

A discard marks the card in its graveyard for the turn. For that turn it
can be cast by its mayhem cost (Electro's Bolt, Chameleon, Master of
Disguise), or played as a land (Oscorp Industries). Harmonize casts the
card from the graveyard and exiles it. When mana alone is short, the
payment taps the smallest creature whose power covers the rest
(Nature's Rhythm, Wild Ride).

## 243 — Casualty and conspire

Each is an optional additional cost:
- casualty sacrifices a creature with power N or greater;
- conspire taps two creatures that share a color with the spell.

Paying it puts "copy this spell" on the stack above the spell, and the
copy may take a new target. With the keyword read, 19 of the 26 cards
execute (1 before).

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover all four seats:
- 15 tests for hideaway;
- 10 for gift;
- 11 for control Auras;
- 8 for harmonize and mayhem;
- 7 for casualty and conspire.

The browser driver `scripts/drive-keywords-239-243.mjs` (scenario
`keywords-239-243`) covers all five clusters through the table:
- Windbrisk Heights hiding Wrath of God through the picker, then casting it
  free after three attackers;
- Scrapshooter promised from the gift prompt;
- Control Magic taking the AI's Serra Angel;
- Electro's Bolt cast by mayhem after Tormenting Voice discarded it, and
  Wild Ride cast by harmonize with the Hill Giant tapped;
- Light 'Em Up with casualty, its copy aimed from the prompt.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 14,070 tests plus one expected failure across 800 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

All four coverage comparisons with 0.51.0 have no card or ability
regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 988/1,000, unchanged | 1,808 → 1,811 of 1,822 |
| Top 3,000 | 2,663 → 2,664 of 3,000 | 5,259 → 5,264 of 5,911 |
| Presets | 546/553, unchanged | 986/993, unchanged |
| Supplied corpus | 298/310, unchanged | 547/584, unchanged |

Windbrisk Heights, Parting Gust, Nature's Rhythm and Chameleon, Master of
Disguise are the top-3,000 cards that gained rows. Most cards these
clusters serve rank lower; measured on their own:
- the 15 hideaway cards execute (13 before), with all 45 rows served;
- 20 of the 25 gift cards execute (15 before), with 49 of 56 rows served;
- 40 of the 42 control Auras execute (15 before), with 102 of 121 rows
  served;
- 19 of the 27 harmonize and mayhem cards execute (13 before), with 54 of
  62 rows served;
- 19 of the 26 casualty and conspire cards execute (1 before).

## Rules references and remaining scope

Behavior follows the Comprehensive Rules for hideaway (702.75), gift
(702.174), control-changing effects (613.1b), mayhem, harmonize, casualty
(702.153) and conspire (702.78).

Not yet served:
- a hideaway play is a permission for the rest of the turn, not the
  resolution;
- gift's promised second or extra targets (Wear Down, Mind Spiral, Dewdrop
  Cure), Cruelclaw's Heist and Longstalk Brawl;
- the riders beside some control lines (In Bolas's Clutches, Enslave,
  Abduction's return, Illusory Gains' move, the upkeep costs);
- Sandman's Quicksand's mayhem branch, and the human's own pick of the
  creature a harmonize payment taps;
- Casualty X (Ob Nixilis, the Adversary).

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 244–248.
