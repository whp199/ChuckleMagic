# 0.79.0 — Prepare and Proliferate

Ten Commander rules clusters serve rows that did nothing before. Older gaps
closed with them:
- a spell whose one effect is damage to "target player or planeswalker"
  (Lava Spike, Lava Axe) had no cast-time target, so a face a model seat aimed
  it at read as a gone permanent and the spell fizzled;
- Kaya, Geist Hunter's −2 read as a standing token doubler, so every token
  her controller made while she was on the battlefield came in twice;
- The Ooze's "{T}: Exile target card from a graveyard. Create a Mutagen
  token." counted as served while its graveyard target fizzled;
- a human's "you may attach this Equipment to it" trigger (Hero's Blade) was
  asked for a target it does not have;
- Heartfire Hero's valiant fired for any creature its controller targeted.

## 379 — Granted activated abilities

**The Odd Acorn Gang**'s Squirrels, **Squirrel Nest**'s land, **Rain of
Filth**'s lands, **Retraction Helix**'s target, **Song of Freyalise**'s and
**The Grand Evolution**'s creatures, and **Skittering Invasion**'s and
**Spawning Bed**'s Eldrazi tokens have the abilities granted to them in
quotation marks.

## 380 — Prepare

Secrets of Strixhaven's prepare creatures (**Studious First-Year**, **Void
Extrapolator**, **Theorix Metamage**, **Emeritus of Woe**, **Grave
Researcher**, **Scheming Silvertongue**, **Harmonized Trio**) become
prepared, and their copies of their spells are cast from exile.

## 381 — Doubles and twice

**Vorel of the Hull Clade**, **Aetheric Amplifier** and **The Millennium
Calendar** double counters, **Doubling Cube** doubles mana, **Surgehacker
Mech** deals twice a count, **Banquet Guests** and **Junk Winder** have
affinity for Foods and tokens, and **Neriv, Heart of the Storm** doubles the
damage of creatures that entered this turn.

## 382 — Amounts sized by a creature

**Berserk**, **Ancestral Anger**, **Thickest in the Thicket** and
**Shadowheart, Dark Justiciar** read a creature's power or a graveyard count;
**Otepec Huntmaster** and **Brallin, Skyshark Rider** grant to one creature
type; **Iron Spider, Stark Upgrade** counts each artifact creature and
Vehicle once.

## 383 — Pumps until end of turn

**Charix, the Raging Isle**, **Jazal Goldmane**, **Bladewing the Risen**,
**Devilish Valet**, **Might of the Meek**, **Hidden Hideout** and **Secluded
Starforge**.

## 384 — One-line spells and abilities

**Aether Gale**, **Argoth, Sanctum of Nature**, **Reckoner's Bargain**,
**Restless Cottage**, **Lembas**, **Ghostway**, **Barkform Harvester**,
**Open the Vaults**, **Children of Korlis**, **Noxious Ghoul** and **Roadside
Reliquary**.

## 385 — Counted and conditional amounts

**Goblin War Strike**, **Galvanic Blast**'s metalcraft, **Psychotic Fury**,
**Cerulean Wisps**, **Labyrinth of Skophos** and **Kaya, Geist Hunter**'s −2
and −6.

## 386 — Keyword actions by the count

**Spymaster's Vault**, **Raffine, Scheming Seer** and **Norman Osborn**
connive; **Maester Seymour** becomes monstrous and **Avenger of the Fallen**
mobilizes by a count; **Tromell, Seymour's Butler**, **Serum Snare** and
**Contaminant Grafter** proliferate; **Warden of the Grove** makes a creature
endure — counters or a Spirit, new to the engine.

## 387 — Named and chosen tokens

**Michelangelo, Weirdness to 11** and **The Ooze** make Mutagen tokens,
**Mutable Explorer** a Mutavault, **Overlord of the Hauntwoods** the
Everywhere land; **Transmutation Font** makes a token of its controller's
choice, **Increasing Devotion** ten by flashback, **Fade from History** a
Bear for each player with an artifact or enchantment, and **Fractured
Identity** a copy for every other player.

## 388 — Attachments and animations

**Sword of the Squeak** and **Shielded by Faith** attach to an entering
creature, **Blacksmith's Talent** makes its Sword, **The Aetherspark**
attaches itself and adds ten mana, **Mech Hangar** and **Peacewalker
Colossus** animate Vehicles without crew, and **Ajani's Chosen** offers an
entering Aura its Cat.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's. The browser driver `scripts/drive-keywords-379-388.mjs` (scenario
`keywords-379-388`) plays twenty flows through the table, two for each
cluster. Every cluster's fresh four-seat Practice game finished with zero
stalls or validator refusals.

The full suite passes 16,644 tests plus one expected failure across 945 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.78.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,808 → 2,810 of 3,000 | 5,542/5,903 → 5,552/5,900 |
| Presets | 547/553, unchanged | 988/993, unchanged |
| Supplied corpus | 302 → 303 of 310 | 557/584 → 558/583 |

Most of this batch ranks past 3,000: the top 5,000 goes from 4,400 to 4,442
executable buckets and from 8,895 to 8,984 served rows.

## Remaining scope

Not yet served, among others:
- Charix's, Kopala's, Esior's and Killian's costs that depend on a spell's
  target;
- Zimone, Paradox Sculptor, Thraben Charm's graveyard mode, Stargaze and The
  Millennium Calendar's untap count;
- Brallin's "Partner with" search, and Lethal Scheme's conniving convokers;
- Toby, Beastie Befriender's Beast that can't attack or block alone, and
  Palani's Hatcher's sacrificed Egg;
- Blacksmith's Talent's level 2 (a trigger with two targets) and The
  Aetherspark's first line.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with ten clusters per release, starting with 389–398.
