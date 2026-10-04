# 0.69.0 — Chapters and Comebacks

Five Commander rules clusters serve rows that did nothing before. Four
older defects surfaced while building them, each fixed with its cluster:
- a combat damage trigger beginning "When" (RMS Titanic) was never read as
  combat damage, and a list of subtypes with commas (Spawning Kraken) cut
  the trigger short;
- a grant to "each creature you control" or "each other creature you
  control" read its "each" as a filter no creature passed, so every such
  grant did nothing;
- the human's graveyard picker for a return to the battlefield offered
  creature cards whatever the instruction said;
- the coverage report's probe had empty graveyards, so a count of an
  opponent's graveyard (One Ring to Rule Them All's third chapter) was
  counted as doing nothing though it worked.

## 324 — Combat damage payoffs

**Ikra Shidiqi, the Usurper**'s life equal to the connecting creature's
toughness, **Waterbender Ascension**'s draw at its fourth quest counter,
**Xyris, the Writhing Storm**'s draws for both players, **RMS Titanic**'s
Treasures, **Vexing Radgull**'s rad counters or proliferate, and **Spawning
Kraken**'s 9/9 for its sea creatures.

## 325 — Saga chapters

**One Ring to Rule Them All**'s drain for each opponent's own graveyard,
**Phyrexian Scriptures**' exile of every opponent's graveyard, **The Mending
of Dominaria**'s lands back with the rest shuffled in, **Bahamut, Warden of
Light**'s counters and flying, and the non-Phyrexian and sea-creature
bounces (**Jin-Gitaxias**'s Saga, **Summon: Leviathan**).

## 326 — Graveyard returns

A targeted return may be "up to one" (announced with none, it returns
nothing and fizzles nothing) or "another", may cap the card at the
attacker's power or the life gained this turn, may name a subtype, a list
of them or one it spares, and may put a counter on the card as it enters:
**Metamorphosis Fanatic**, **Yuna, Hope of Spira**, **Gixian Puppeteer**,
**Salvation Engine**, **Carmen, Cruel Skymarcher**, **Guardian Scalelord**,
**Moseo, Vein's New Dean**, **Bladewing the Risen**, **Heliod, the Radiant
Dawn**, **Mudflat Village** and **Elspeth Conquers Death**'s third chapter.
A return to hand may be followed by a proliferate, a Food, the Ring's
temptation or tokens (**Unnatural Restoration**, **Revive the Shire**,
**Sam's Desperate Rescue**, **Spawnbed Protector**). A permanent with a
finality counter that would die is exiled instead.

## 327 — Mill, then return

The pick after a mill may be a land returned tapped (**Blossoming
Tortoise**, **Teval, the Balanced Scale**), a creature card under a mana
value cap (**Tyvar, Jubilant Brawler**'s −2, whose "may" a loyalty ability
now asks), or only the cards the mill put there (**Zoological Study**,
**Fetch Quest**).

## 328 — More Saga chapters

**The Eldest Reborn**'s creature or planeswalker from any graveyard,
**Urabrask**'s 3 damage to one opponent and each creature they control,
**Fable of the Mirror-Breaker**'s rummage of up to two, **Summon: Ixion**'s
two counters and 2 life, **Phyrexian Scriptures**' counter and artifact
type, **One Ring to Rule Them All**'s mill by the Ring-bearer's power, and
**Elspeth Conquers Death**'s spell tax until its controller's next turn.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's:
- 20 tests for combat damage payoffs;
- 17 for Saga chapters;
- 51 for graveyard returns;
- 21 for mill, then return;
- 24 for more Saga chapters.

The browser driver `scripts/drive-keywords-324-328.mjs` (scenario
`keywords-324-328`) plays ten flows through the table:
- the human's Xyris connecting with the AI, and each drawing three;
- the human's Hill Giant connecting under Ikra Shidiqi for 3 life;
- One Ring to Rule Them All's third chapter draining the AI;
- Summon: Leviathan's first chapter sparing the human's Octoprophet;
- Metamorphosis Fanatic's 0–1 target picker and lifelink counter;
- Unnatural Restoration's return, then the proliferate choice;
- Blossoming Tortoise's picker offering only the milled Forest;
- Zoological Study's picker offering only the creature cards it milled;
- Fable of the Mirror-Breaker's discard choice;
- The Eldest Reborn taking the AI's Jace Beleren from its graveyard.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 15,425 tests plus one expected failure across 885 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.68.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,772 → 2,775 of 3,000 | 5,460 → 5,471 of 5,906 |
| Presets | 546/553, unchanged | 987/993, unchanged |
| Supplied corpus | 300/310, unchanged | 553/584, unchanged |

Most of this batch ranks past 3,000: the top 5,000 goes from 4,224 to 4,236
executable buckets and from 8,504 to 8,548 served rows.

## Remaining scope

Not yet served, among others:
- Lord of the Void's creature from the damaged player's top seven,
  Barrowgoyf's "if you do" pick and Geode Golem's free commander;
- returns of two or more targets (Reveillark, Smile at Death) and
  Gyruda's pick across every milled graveyard;
- There and Back Again's "can't block for as long as you control this
  Saga", Song of Freyalise's granted mana ability, and the chapters that
  exile the Saga and return it transformed;
- the "during your turn" grants (Blacksmith's Talent, Yuna's own static).

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 329–333.
