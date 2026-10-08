# 0.78.0 — Wraths and Wellsprings

Ten Commander rules clusters serve rows that did nothing before. Older gaps
closed with them:
- a card's own "When this creature leaves the battlefield" trigger fired only
  for a short list of shapes; it now fires whenever its effects read whole;
- the turn's creature entries were read through an engine seat's own view
  with the wrong seat, so "a creature entered under your control this turn"
  could never hold for some seats;
- counters a player put reached only +1/+1 payoffs, and a card's own name
  holding an "and" kept it from dealing "that much damage";
- a compound count ("… plus the number of …") was refused outright, though
  both halves read.

## 369 — Counter payoffs

**Shalai and Hallar** deals that much damage for counters on its controller's
creatures; **Wildwood Scourge** grows for counters on its other non-Hydra
creatures; **Nest of Scarabs**, **Hapatra, Vizier of Poisons** and **Obelisk
Spider** pay off the -1/-1 counters their controller puts; **Flourishing
Defenses** makes an Elf Warrior for each -1/-1 counter; **Rikku, Resourceful
Guardian** makes a creature its controller put counters on unblockable, and
its Steal moves a counter.

## 370 — Mill payoffs

**Hedge Shredder** puts its controller's milled lands onto the battlefield
tapped, **Colossal Grave-Reaver** one of the milled creature cards (a human
picks), **Sidisi, Brood Tyrant** makes a Zombie for milled or surveilled
creature cards, **Glowing One** gains 1 life for each nonland card milled, and
**Crawling Infestation** makes an Insect once each turn.

## 371 — Activation conditions

**Tectonic Edge**, **Speaker of the Heavens**, **Goro-Goro, Disciple of
Ryusei**, **Lilypad Village**, **Bloodsoaked Champion**, **Diamond City** and
**Metallurgic Summonings** activate once their restrictions hold, and Diamond
City moves its shield counter.

## 372 — Conditional statics

**Svyelun of Sea and Sky**, **Agent Frank Horrigan**, **Armored Scrapgorger**,
**Lyse Hext** and **K-9, Mark I** hold their "as long as" statics;
**Lumbering Worldwagon**, **Toph, the Blind Bandit** and **Abomination of
Llanowar** define their power.

## 373 — Mana grants and echoes

**Tyvar Kell**'s and **Joraga Treespeaker**'s Elves, **Brightcap Badger**'s
Fungi and Saprolings and **Path of Annihilation**'s Eldrazi tap for the mana
granted them; **Ultima, Origin of Oblivion** echoes {C} from lands, **Roxanne,
Starfall Savant** echoes artifact tokens, and **Zhur-Taa Druid** deals 1 to
each opponent when tapped for mana.

## 374 — Board wipes with riders

**Kaya's Wrath**, **Phyrexian Rebirth**, **Villainous Wrath**, **Terminus**,
**Ravnica at War**, **Elspeth Tirel**'s −5 and **Condemn**.

## 375 — Enter and leave triggers

**Whitemane Lion**, **Shrieking Drake** and **Kor Skyfisher** return a
permanent their controller picks; **Ethereal Investigator** investigates for
each opponent, **Fanatic of Mogis** and **Omnath, Locus of the Roil** deal
damage by a count, **Hare Apparent** makes its Rabbits, and **Rapacious
Guest** drains as it leaves.

## 376 — Card draw variants

**Visions of Beyond**, **Tezzeret, Artifice Master**'s 0, **Flow of
Knowledge**, **Keep Watch**, **Soul's Majesty** and **Kaito, Bane of
Nightmares**'s 0.

## 377 — Combat and end step triggers

**Jenova, Ancient Calamity** and **Maester Seymour** grow another creature by
their power, **Wall of Reverence** gains life, **Howlsquad Heavy**'s Goblin
attacks, and **Odric, Lunarch Marshal** shares its controller's creatures'
keywords.

## 378 — Scry, proliferate, token and tap payoffs

**Matoya, Archon Elder** draws for a scry or surveil, **Ezuri, Stalker of
Spheres** for each proliferate, **Staff of the Storyteller** counts creature
token batches, **Treebeard, Gracious Host** grows a Treefolk by the life
gained, and **Kilo, Apogee Mind** proliferates when tapped.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's. The browser driver `scripts/drive-keywords-369-378.mjs` (scenario
`keywords-369-378`) plays twenty flows through the table, two for each
cluster. Every cluster's fresh four-seat Practice game finished with zero
stalls or validator refusals.

The full suite passes 16,405 tests plus one expected failure across 935 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.77.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,807 → 2,808 of 3,000 | 5,539 → 5,542 of 5,903 |
| Presets | 547/553, unchanged | 988/993, unchanged |
| Supplied corpus | 302/310, unchanged | 557/584, unchanged |

Most of this batch ranks past 3,000: the top 5,000 goes from 4,372 to 4,400
executable buckets and from 8,829 to 8,895 served rows.

## Remaining scope

Not yet served, among others:
- All Will Be One and Danny Pink's granted trigger, and -1/-1 counters from
  wither and infect damage reaching the counter payoffs;
- Crawling Sensation's "first time each turn" and The Wise Mothman's targets;
- Blitzball, Jeweled Amulet and Mistveil Plains;
- Oviya's and Blast-Furnace Hellkite's grants to creatures attacking their
  controller's opponents, and Unlicensed Hearse;
- Song of Freyalise's and Rain of Filth's temporary mana grants;
- Mandate of Abaddon, Necromantic Selection and Aetherspouts;
- Reveillark's returns and the initiative;
- Highway Robbery, Witch's Mark and Brainstorm's "put two back";
- Rammas Echor's exalted and Angelic Skirmisher's chosen keyword;
- expend (Wandertale Mentor, Trailtracker Scout) and lord-granted triggers.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with ten clusters per release, starting with 379–388.
