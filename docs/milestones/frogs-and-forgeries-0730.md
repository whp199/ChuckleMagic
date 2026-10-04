# 0.73.0 — Frogs and Forgeries

Five Commander rules clusters serve rows that did nothing before. Three
older gaps surfaced while building them, each closed with its cluster:
- the coverage probe seated no commander in the command zone, so "the
  greatest mana value among your commanders" (Cactus Preserve) counted as
  dead;
- the plain fog was read only as a whole text, so a fog after another
  sentence (Blessed Respite's) did nothing;
- the card preview gave no sign that a permanent had lost all its
  abilities, a transform Aura's host included.

## 344 — Manlands and base sizes

A manland may become an X/X (**Lair of the Hydra**, and **Cactus Preserve**
as big as its controller's commander) and has its quoted attack trigger while
it is a creature: **Raging Ravine**'s +1/+1 counter, **Den of the
Bugbear**'s attacking Goblin. **Llanowar Loamspeaker** animates a land with
haste, and base sizes until end of turn may cover one creature type that
also becomes another (**Allosaurus Shepherd**) or take X from a count or the
cost (**Jolrael, Mwonvuli Recluse**, **Biomass Mutation**, **Katara, Water
Tribe's Hope**).

## 345 — Copies

**Silent Hallcreeper** chooses each mode once for as long as it stays.
**For the Common Good** copies a token X times, then makes every token
indestructible and counts them for life. **Sunfrill Imitator** and **Irma,
Part-Time Mutant** become copies of another creature that keep their own name
and ability, and Irma gets her +1/+1 counter.

## 346 — Spells aimed at players

A spell aims at several players as it is cast: **Singularity Rupture**'s
wipe, then halved libraries; **Call the Coppercoats**' Soldiers, its strive
paid for each extra opponent; **Scheming Symmetry**'s card on top for two
players. Abilities aimed at players do more: **Tinybones Joins Up**'s
discards and mills, **Communal Brewing**'s draws counted in ingredient
counters (which then size its controller's creature spells), **Riverchurn
Monument**'s exhaust and **Stonespeaker Crystal**'s exiled graveyards.

## 347 — Hands, boards and graveyards

**Duress**, **Thoughtseize**, **Inquisition of Kozilek** and **Despise**
reveal a hand and discard the card their caster picks. **River's Rebuke**
returns one player's nonland permanents. **Crypt Incursion** and
**Canoptek Scarab Swarm** exile a graveyard for life or Insects, and
**Blessed Respite** shuffles one in and stops combat damage.

## 348 — Abilities lost

Until end of turn a creature loses all abilities: **Turn to Frog** (a 1/1
blue Frog), **Ovinize** and **Humble**, a player's creatures (**Sudden
Spoiling**, **Polymorphist's Jest**), the creature **Merfolk Trickster** taps,
and until its caster's next turn **Azure Beastbinder**'s target. Anthems
stop, activations and keywords go, and a pump cast afterwards still applies.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's:
- 17 tests for manlands and base sizes;
- 14 for copies;
- 24 for spells aimed at players;
- 24 for hands, boards and graveyards;
- 17 for abilities lost.

The browser driver `scripts/drive-keywords-344-348.mjs` (scenario
`keywords-344-348`) plays ten flows through the table:
- Raging Ravine animated and attacking for a +1/+1 counter;
- Allosaurus Shepherd making Llanowar Elves a 5/5 Dinosaur;
- Irma, Part-Time Mutant becoming a copy of Hill Giant with a counter;
- Sunfrill Imitator becoming a copy of Colossal Dreadmaw as it attacks;
- Call the Coppercoats aimed at two opponents, strive paid, three Soldiers;
- Scheming Symmetry putting Hill Giant on top for the human;
- Duress taking Divination from the AI's revealed hand;
- River's Rebuke returning AI2's Grizzly Bears and Sol Ring;
- Turn to Frog making the AI's Serra Angel a Frog, the preview saying so;
- Polymorphist's Jest making AI2's creatures Frogs.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 15,818 tests plus one expected failure across 905 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.72.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,785 → 2,792 of 3,000 | 5,500/5,906 → 5,510/5,903 |
| Presets | 546/553, unchanged | 987/993, unchanged |
| Supplied corpus | 301/310, unchanged | 554/584, unchanged |

Most of this batch ranks past 3,000: the top 5,000 goes from 4,284 to 4,301
executable buckets and from 8,643 to 8,674 served rows.

## Remaining scope

Not yet served, among others:
- Final Showdown's "Choose a creature you control" mode, Dress Down's static
  loss of abilities and Tishana's Tidebinder's loss for as long as it stays;
- Gogo, Mysterious Mime's copy, Likeness Looter's graveyard copy and
  Kambal, Profiteering Mayor's copies of opponents' tokens;
- Pact of the Serpent's chosen creature type and Mathemagics' 2ˣ cards.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 349–353.
