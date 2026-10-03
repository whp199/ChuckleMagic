# 0.62.0 — Modes and Misdeeds

Five Commander rules clusters serve rows that did nothing before. Some were
wrong rather than missing:
- a modal trigger's modes could not see their event, so "Untap that land"
  and The Spear of Leonidas's "It gains double strike" had nothing to act
  on;
- the statics rung skipped every bulleted line, so a Siege's chosen static
  mode never applied;
- nothing knew when a player committed a crime.

## 289 — Modal modes

One unread mode leaves a whole modal card unread, since a player could
choose it. Now read: **Umezawa's Jitte**'s "Equipped creature gets +2/+2",
**Tiller Engine**'s "Untap that land", **Pick Your Poison**'s flyer edict,
**Heartless Act**'s and **Glissa Sunslayer**'s "Remove up to three
counters" (by policy: harmful counters off one's own permanent, helpful ones
off anyone else's), **Tifa's Limit Break**'s double and triple, **The Spear
of Leonidas**'s Phobos and **Oltec Matterweaver**'s artifact-token copy; the
same reads serve **Worldwalker Helm** and **Kiora, the Rising Tide**. A
modal trigger's modes now see the land, the attacker or the player its event
names.

## 290 — Siege modes

A Siege's chosen static mode applies (**Frostcliff Siege**'s Temur); "a
counter is put on a creature you control" triggers (**Hollowmurk Siege**);
the postcombat main phase begins with its own triggers, and "each of your
main phases" fires in both (**Frontier Siege**, **Ninja Pizza**); each death
is recorded under its controller for "a creature died under your control
this turn" (**Barrensteppe Siege**); **Struggle for Project Purity**'s
Brotherhood and **Monastery Siege**'s Khans.

## 291 — Populate

Populate copies a creature token its controller controls: a human with
several is asked which, an engine seat copies its biggest, and riders such
as "The token created this way gains haste" ride the copy (**Rootborn
Defenses**, **Nesting Dovehawk**, **Trostani, Selesnya's Voice**,
**Determined Iteration**, **Druid's Deliverance**, **Cayth, Famed
Mechanist**, **Growing Ranks**).

## 292 — Incubate

Incubate makes an Incubator token with its +1/+1 counters and "{2}:
Transform this token.", becoming a Phyrexian artifact creature as big as the
number incubated (**Chrome Host Seedshark**, **Sunfall**, **Brimaz, Blight
of Oreskos**, **Converter Beast**, **Injector Crocodile**, **Bloated
Processor**, **Merciless Repurposing** and more).

## 293 — Crimes

A crime is seen as a stack object's targets are announced — a spell, an
activated ability or a triggered ability aimed at an opponent, their
permanent or spell, or a card in their graveyard — and raises "Whenever you
commit a crime" and "Whenever an opponent commits a crime" (**Magda, the
Hoardmaster**, **Gisa, the Hellraiser**, **Vadmir, New Blood**,
**Patrolling Peacemaker**, **Forsaken Miner** from its graveyard).

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's:
- 13 tests for modal modes;
- 10 for Siege modes;
- 11 for populate, the human's choice among them;
- 10 for incubate;
- 13 for crimes.

The browser driver `scripts/drive-keywords-289-293.mjs` (scenario
`keywords-289-293`) plays six flows through the table:
- Heartless Act cast for its second mode at the AI's Hill Giant;
- Umezawa's Jitte's first mode from the card menu;
- Frontier Siege cast as Khans, adding {G}{G} at the postcombat main phase;
- Trostani populating the token the human picks;
- Converter Beast's Incubator, transformed into a 5/5 Phyrexian;
- Magda's Treasure for the human's first crime of the turn, and none for the
  second.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 14,732 tests plus one expected failure across 850 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.61.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 993/1,000, unchanged | 1,819/1,822, unchanged |
| Top 3,000 | 2,730 → 2,735 of 3,000 | 5,381 → 5,389 of 5,907 |
| Presets | 546/553, unchanged | 987/993, unchanged |
| Supplied corpus | 299/310, unchanged | 550 → 551 of 584 |

Most of this batch ranks past 3,000: the top 5,000 goes from 4,072 to 4,088
executable buckets and from 8,232 to 8,261 served rows.

## Remaining scope

Not yet served, among others:
- Opposition Agent's search lines and Archdruid's Charm, the last cards of
  the fixed top 1,000 with unserved rows;
- reflexive "When you do" triggers (Guide of Souls, Caesar, Legion's
  Emperor, Ziatora, Sorin, Imperious Bloodlord, Grist's −2);
- modes that need a graveyard or several targets (Naya Charm, Archenemy's
  Charm, Pip-Boy 3000), Retreat to Coralhelm's "tap or untap", and decision
  modes a modal spell cannot resume yet (Bushwhack, Decisive Denial, Tooth
  and Nail);
- "if you've committed a crime this turn" conditions, rad counters,
  transforming an Incubator by instruction (Sunder the Gateway) and dice
  payoffs beyond the tables (Vexing Puzzlebox, Clown Car).

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 294–298.
