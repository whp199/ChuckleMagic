# 0.61.0 — Coins and Charges

Five Commander rules clusters serve rows that did nothing before. Some were
wrong rather than missing:
- a trigger that names a legendary by its first name ("Whenever Smaug
  attacks") never fired;
- a creature with decayed could block, and stayed after it attacked;
- nothing could flip a coin, so every coin card was dead.

## 284 — Conditions on the turn's events, and decayed

Each seat's discards, entries and loyalty activations, and the nontoken
creatures that died, are recorded for the turn. Intervening "if"s read them
and the board: **Jadar, Ghoulcaller of Nephalia**, **Lunar Convocation**,
**The Chain Veil**, **Éowyn, Shieldmaiden**, **Luminarch Ascension**,
**Scytheclaw Raptor**, **Tataru Taru**, **The Raven Man**, **High Score**,
**Glimmervoid**, **Helix Pinnacle** and **Liliana's Contract**; and counts
read them (**Gadrak, the Crown-Scourge**, **Gyome, Master Chef**). Decayed
is enforced: no blocking, and sacrificed at end of combat after attacking.

## 285 — Cast triggers sized by the spell, and composite wards

"The mana value of that spell" and the spell's colors size tokens, amass,
pumps and counters (**Ovika, Enigma Goliath**, **Saruman, the White Hand**,
**Skittering Cicada**, **Ramos, Dragon Engine**); "They gain …" reaches the
tokens or legendary creatures just named (**Ardbert, Warrior of
Darkness**); **Lozhan, Dragons' Legacy** never targets a commander;
**Basim Ibn Ishaq** can't be blocked; **Sorcerer Class** counts the turn's
instants and sorceries. A ward may ask {N} and N life together (Ovika,
**Gisa, the Hellraiser**).

## 286 — Attack triggers: attacking tokens, pumps and damage

Tokens enter attacking (**Brimaz, King of Oreskos**, **Parhelion II**): the
token's controller chooses whom it attacks, unless the text names "that
player" (**Soaring Lightbringer**). Attackers pump by a count (**Rampaging
Brontodon**, **Muxus, Goblin Grandee**, **Orcish Siegemaster**), deal a
count to any target (**Smaug the Magnificent**), grant double strike to
creatures with counters (**Chocobo Knights**) and pump another creature
(**Oliphaunt**, **Restless Ridgeline**). Muxus's entry puts every Goblin of
mana value 5 or less from the top six onto the battlefield.

## 287 — Coin flips

The engine flips coins. **Krark's Thumb** doubles the coins of a flip and
keeps a won one; each result is logged before it is used; "If you win the
flip", "If you lose the flip", "for each flip you won" and coins that come
up heads read it; and "Whenever you win a coin flip" / "Whenever a player
wins a coin flip" trigger on each win. Served: **Krark, the Thumbless**
(the spell returned to hand or copied), the commanders **Okaun, Eye of
Chaos** and **Zndrsplt, Eye of Wisdom**, **The Gold Saucer**, **Tavern
Scoundrel**, **Mirror March**, **Chance Encounter**, **Sorcerer's
Strongbox**, **Stitch in Time**, **Bottle of Suleiman**, **Crazed
Firecat**, **Mana Crypt**, **Frenetic Efreet**, **Molten Birth**, **Mijae
Djinn**, **Scoria Wurm**, **Planar Chaos** and **Ral Zarek**'s ultimate.

## 288 — Equipment payoffs

The equipped creature's payoffs: **Batterskull** returns to its owner's
hand, **Sword of Body and Mind** makes a Wolf and mills ten, **Mage Slayer**
deals its creature's power to what it attacks, **Wand of Orcus** gives it
and the Zombies deathtouch, both **Andúrils** (the city's blessing; a
legendary creature's Spirits attack), **Resurrection Orb** returns its
creature at the end step, **Komainu Battle Armor** (and **Marisi, Breaker
of the Coil**) goad the damaged player's creatures, **Mjölnir, Storm
Hammer** taps, stuns and deals damage, **Blade of the Bloodchief** counts a
Vampire twice and **Hexplate Wallbreaker** untaps the attackers.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's:
- 13 tests for conditions on the turn's events and decayed;
- 10 for cast triggers sized by the spell and composite wards;
- 13 for attack triggers;
- 31 for coin flips, with each coin decided;
- 13 for Equipment payoffs.

The browser driver `scripts/drive-keywords-284-288.mjs` (scenario
`keywords-284-288`) plays eight flows through the table:
- Luminarch Ascension's Angel refused at three quest counters, made at four;
- Jadar's decayed Zombie at the human's end step;
- Ovika's hasty Goblins, and its ward countering the human's Bolt;
- Brimaz and Rampaging Brontodon attacking, the human choosing the Cat
  Soldier's defender while Soaring Lightbringer's Glimmer joins unasked;
- Muxus's entry;
- The Gold Saucer's won flip with Tavern Scoundrel and Chance Encounter;
- Krark's lost flip, then a won one;
- Mage Slayer and Sword of Body and Mind on the human's attackers.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 14,674 tests plus one expected failure across 845 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.60.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 993/1,000, unchanged | 1,819/1,822, unchanged |
| Top 3,000 | 2,727 → 2,730 of 3,000 | 5,375 → 5,381 of 5,907 |
| Presets | 546/553, unchanged | 987/993, unchanged |
| Supplied corpus | 299/310, unchanged | 550/584, unchanged |

Most of this batch ranks past 3,000: the top 5,000 goes from 4,051 to 4,072
executable buckets and from 8,173 to 8,232 served rows.

## Remaining scope

Not yet served, among others:
- Opposition Agent's search lines and Archdruid's Charm, the last cards of
  the fixed top 1,000 with unserved rows;
- reflexive "When you do" triggers (Guide of Souls, Caesar, Legion's
  Emperor, Ziatora, Sorin, Imperious Bloodlord, Grist's −2);
- modes not yet read (Glissa Sunslayer's counter removal, Umezawa's Jitte's
  equipped pump, Retreat to Coralhelm's tap or untap, Pick Your Poison's
  flyer);
- the crime mechanic (Gisa, the Hellraiser's Zombies, Magda, Forsaken
  Miner) and dice payoffs beyond the tables (Vexing Puzzlebox, Clown Car).

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 289–293.
