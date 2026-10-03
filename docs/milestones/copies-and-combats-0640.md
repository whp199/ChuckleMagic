# 0.64.0 — Copies and Combats

Five Commander rules clusters serve rows that did nothing before. Some were
wrong rather than missing:
- an engine seat aimed "untap target creature" only at its opponents'
  creatures;
- a counter named by two words ("a double strike counter") was not read at
  all;
- Tifa, Martial Artist's "creatures with power 7 or greater" batch was not
  filtered by power;
- Vitalize and Village Bell-Ringer always untapped, but the coverage probe
  measured them dead on a board with nothing tapped.

## 299 — Token copies of targets

A token copy may now be aimed at a list of types (**Relm's Sketching**), a
token not of a subtype (**City of Death**), a creature token that entered
this turn (**Octomancer**), another attacking creature (**Flamerush
Rider**, its copy tapped and attacking and exiled at end of combat), or a
player whose creatures are copied (**Clone Legion**). A copy's exceptions
may give it a delayed exile (**Heat Shimmer**) or make it a 1/1 creature of
a subtype (**Urza, Prince of Kroog**). **Hazel of the Rootbloom** copies a
Squirrel twice; **Rhys the Redeemed** copies each creature token. An engine
seat aims a copy trigger at the most valuable legal permanent on any side.

## 300 — Token copies for the turn

Copies made X times (**Devastating Onslaught**'s X, **Rionya, Fire
Dancer**'s "one plus …"), riders inside a payment's "If you do"
(**Flameshadow Conjuring**), a fixed-target session of any number of
creatures with strive's added cost (**Twinflame**), and copies of tokens
that entered this turn, tapped and attacking (**Redoubled Stormsinger**).
**Mimic Vat** links the card it exiles and copies it; an engine seat
declines an imprint that trades down. **Nightmare Shepherd** copies the
creature that died as a 1/1 Nightmare, and **Preston, the Vanisher** copies
a creature that wasn't cast as a 0/1 Illusion.

## 301 — Untaps and additional combats

**Full Throttle**'s two additional combats follow the main phase back to
back, and its spell-made trigger untaps the turn's attackers as each combat
begins. **All-Out Assault** adds a combat and a main phase and untaps its
controller's creatures as they next attack. Also served: **Fear of Missing
Out** (delirium as an intervening if), **Tifa, Martial Artist** ("if it's
the first combat phase of your turn"), **Akki Battle Squad** (modified
creatures, CR 700.9), **Grim Reaper's Sprint**, **Vitalize** and **Village
Bell-Ringer**.

## 302 — Goad

"Goad each creature target player controls" (**Geode Rager**; an engine
seat picks the opponent with the most creatures) and "goad target creature
that player controls" (**Alela, Cunning Conqueror**). **Spectacular
Showdown** puts its double strike counter on the target and goads it.
**Bothersome Quasit**'s goaded creatures can't block; **The Sound of
Drums** goads its creature and doubles its combat damage; **Baeloth
Barrityl, Entertainer** goads the opponents' creatures with less power.

## 303 — Cost reductions

Self-reductions with a condition, read as the cost is paid: life gained this
turn (**Mortality Spear**), a creature with flying (**Winged Words**), a
Wizard (**Wizard's Retort**), a creature that died (**Grim Reaper's
Sprint**), ten nonland permanents (**Hour of Revelation**), an opponent's
multicolored permanent (**Ghostfire Slice**) and delirium (**Drag to the
Roots**); and counted ones: domain (**Scion of Draco**), instants and
sorceries in the graveyard (**The Magic Mirror**), the Dragons' mana value
(**Earthquake Dragon**) and the life lost (**Shadow of Mortality**). Static
discounts: flying creature spells (**Warden of Evos Isle**), spells cast
from anywhere other than the hand (**Fortune Teller's Talent**, **Savvy
Trader**), the turn's second spell (**Alisaie Leveilleur**) and first
artifact spell (**Artificer Class**); and the activation discounts of
**Heartstone** and **Zirda, the Dawnwaker**.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's:
- 16 tests for token copies of targets;
- 22 for token copies for the turn;
- 19 for untaps and additional combats;
- 13 for goad;
- 13 for cost reductions.

The browser driver `scripts/drive-keywords-299-303.mjs` (scenario
`keywords-299-303`) plays twelve flows through the table:
- Clone Legion at AI2: copies of its Hill Giant and Grizzly Bears;
- Hazel of the Rootbloom copying the Squirrel Mob token twice;
- Flamerush Rider's tapped and attacking copy, exiled at end of combat;
- Twinflame on two creatures for strive's {2}{R} more;
- Mimic Vat's imprint of the AI's dead Hill Giant and its hasty copy;
- Flameshadow Conjuring's {R} for a hasty Grizzly Bears;
- Full Throttle's three combats in a row, the Bears untapping for each;
- All-Out Assault's combat and main phase, the attackers untapping;
- Geode Rager's landfall goading each creature AI2 controls;
- Spectacular Showdown's double strike counter and goad;
- Winged Words for {1}{U} beside Serra Angel;
- Alisaie Leveilleur's {2} off the human's second spell.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 14,918 tests plus one expected failure across 860 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.63.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 993/1,000, unchanged | 1,819/1,822, unchanged |
| Top 3,000 | 2,739 → 2,745 of 3,000 | 5,400 → 5,409 of 5,907 |
| Presets | 546/553, unchanged | 987/993, unchanged |
| Supplied corpus | 299/310, unchanged | 551/584, unchanged |

Most of this batch ranks past 3,000: the top 5,000 goes from 4,104 to
4,134 executable buckets and from 8,296 to 8,344 served rows. A supported
self-reduction is a casting property rather than an ability row, so the top
5,000 now counts 10,109 rows instead of 10,119.

## Remaining scope

Not yet served, among others:
- Opposition Agent's search lines and Archdruid's Charm, the last cards of
  the fixed top 1,000 with unserved rows;
- Kambal, Profiteering Mayor's copies of an opponent's tokens,
  Thousand-Faced Shadow's "enters from your hand" and Echoing Assault;
- Great Train Heist's spree modes, Take the Bait and Bumi, Unleashed's
  land-creature combat;
- Grenzo, Havoc Raiser's library exile, Agitator Ant and Death Kiss;
- energy payments ({T}, Pay {E}: Aether Hub, Aetherworks Marvel);
- divided damage beyond triggers (Fire Covenant, Fireball).

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 304–308.
