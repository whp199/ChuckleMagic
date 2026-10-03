# 0.66.0 — Denials and Doubles

Five Commander rules clusters serve rows that did nothing before. One defect
was found by the browser drive rather than the tests: Tataru Taru's entry
trigger, whose offer has a target, resolved at once without asking for it,
so the human's opponent was never offered the card.

## 309 — Chosen mana

Mana of a chosen colour from a spell, a trigger or a loyalty ability:
**Manamorphose**'s two in any combination, **Burnt Offering**'s X in black
and/or red sized by the sacrificed creature, **Coalition Relic**'s charge
counters, **Carpet of Flowers**' X of one colour counted off the targeted
opponent's Islands, **Chandra, Hope's Beacon**'s +2 and **Dark
Petition**'s spell mastery. **Orcish Lumberjack**'s "{T}, Sacrifice a
Forest" is activated by hand. A human picks the split as the effect
resolves; an engine seat takes the split that covers the most coloured pips
its hand still needs.

## 310 — Energy

"Pay {E}" by symbol (**Aether Hub**, **Solar Transformer**, **Unstable
Amulet**), the energy paid each turn (**Izzet Generatorium**'s draw after
four, and its one more {E} for every gain), a gate paid in energy
(**Lightning Runner**'s eight for another combat), and **Aetherworks
Marvel**'s {E} for each permanent put into a graveyard and its free spell
from the top six. Unstable Amulet's card stays playable until the Amulet
exiles another.

## 311 — Counterspells

A counter's riders: the countered card on top of its owner's library
(**Memory Lapse**) or in their hand (**Remand**), a lock on its
controller's spells for the turn (**Render Silent**), a proliferate read off
its mana value (**Reject Imperfection**). Taxes that grow with a Bird
(**Dazzling Denial**) or each Faerie (**Spell Stutter**), and activated
taxes (**Malevolent Hermit**, **Vodalian Hexcatcher**, **Frontline Medic**).
Filters for triggered abilities only (**Spider-Sense**), legendary spells
(**Tale's End**) and mana values bounded by Faeries (**Spellstutter
Sprite**). **Mana Sculpt** is Mana Drain's delayed mana with a Wizard.

## 312 — Returns and riders

An Aura's return as its creature dies: to its owner's hand (**Angelic
Destiny**), or at the next end step, enchanting as it enters (**Ghoulish
Impetus**; **Gift of Immortality** goes back on the creature it returned).
Sacrifice gates naming a creature type (**Wilhelt, the Rotcleaver**) or "an
artifact or creature" (**Reactor Raid**, a spell's gate). **Folio of
Fancies** draws X for each player and mills each opponent by their own
hand; **Disciple of the Vault**'s drain is optional; **Gond Gate** lets only
Gates enter untapped.

## 313 — Spell copies

A copy's mana value cap (**Expansion**), the second spell each turn copied
(**Storm of Saruman**), and a creature spell's copy (**Double Major**), each
copy of a legend a token that isn't legendary. **Tataru Taru**'s offered
draw is asked of a human and taken by an engine seat unless its library
would run out.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's:
- 24 tests for chosen mana;
- 18 for energy;
- 20 for counterspells;
- 16 for returns and riders;
- 12 for spell copies.

The browser driver `scripts/drive-keywords-309-313.mjs` (scenario
`keywords-309-313`) plays ten flows through the table:
- Manamorphose's {U}{R} picked from fifteen splits, then its draw;
- Coalition Relic's two charge counters as {G}{G};
- Aether Hub's {G} for {E};
- Lightning Runner's eight {E} paid for an untap and another combat;
- Memory Lapse putting the AI's Divination on top of its library;
- Dazzling Denial's {4} beside a Bird, which the AI cannot pay;
- Ghoulish Impetus returning at the end step on the Hill Giant the human
  picks;
- Wilhelt, the Rotcleaver trading a Zombie token for a card;
- Storm of Saruman copying the human's second spell, Thalia, as a token
  that isn't legendary;
- Tataru Taru's offered card taken by the AI, and the human's Treasure.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 15,074 tests plus one expected failure across 870 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.65.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 993/1,000, unchanged | 1,819/1,822, unchanged |
| Top 3,000 | 2,747 → 2,752 of 3,000 | 5,418 → 5,432 of 5,907 |
| Presets | 546/553, unchanged | 987/993, unchanged |
| Supplied corpus | 299/310, unchanged | 551/584, unchanged |

Most of this batch ranks past 3,000: the top 5,000 goes from 4,146 to 4,169
executable buckets and from 8,388 to 8,430 served rows.

## Remaining scope

Not yet served, among others:
- Opposition Agent's search lines and Archdruid's Charm, the last cards of
  the fixed top 1,000 with unserved rows;
- searches of another player's library (Bribery, Praetor's Grasp) and the
  search hosers (Aven Mindcensor, Ashiok, Dream Render);
- divisions on a spell (Shatterskull Smashing, Comet Storm) and phasing for
  a count or a kicked spell (March of Swirling Mist, Galadriel's
  Dismissal);
- Chthonian Nightmare's "Pay X {E}", Kozilek, the Great Distortion's
  discard-sized counter, and Increasing Vengeance's two copies after a
  graveyard cast.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 314–318.
