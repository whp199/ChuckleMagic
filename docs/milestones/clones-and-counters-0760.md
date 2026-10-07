# 0.76.0 — Clones and Counters

Five Commander rules clusters serve rows that did nothing before. Four older
gaps surfaced while building them, each closed with its cluster:
- Scryfall lists plain "Hexproof" beside "Hexproof from", so Elenda, Saint of
  Dusk, Volatile Stormdrake and Breaker of Creation were fully hexproof;
- the coverage report credited every Equipment's "Equip" line, compiled or
  not, and Dragonfire Blade could never be attached;
- a cost that sacrifices "a creature with defender" found none;
- a target named by a list of creature types ("Cleric, Rogue, Warrior, or
  Wizard") accepted any creature.

## 359 — Hexproof from

A card that prints only "hexproof from" has no plain hexproof. Its quality
decides what its controller's opponents can't target it with: instants
(**Elenda, Saint of Dusk**), activated and triggered abilities (**Volatile
Stormdrake**), each colour (**Breaker of Creation**) or monocolored sources
(**Dragonfire Blade**'s creature). Dragonfire Blade's equip costs {1} less
for each colour of the creature it targets. **Commander's Plate** has
"Equip commander", and **Luxior, Giada's Gift** equips a planeswalker and
makes it a creature.

## 360 — Damage by toughness

**Assault Formation**, **Felothar the Steadfast** and **Bedrock Tortoise**
make their controller's creatures deal combat damage equal to their
toughness; **Baldin, Century Herdmaster** does it for every creature during
its controller's turn. Felothar and Assault Formation let a creature with
defender attack, and **Walking Bulwark** grants that, haste and toughness
damage until end of turn. **Towering Titan** enters with its controller's
other creatures' total toughness as counters.

## 361 — Counters spent and counted

"Remove a counter from a creature, nonland permanent or permanent you
control" is a cost (**Fain, the Broker**, **O'aka, Traveling Merchant**,
**Power Conduit**). **Dawn of a New Age** draws while it has hope and is
sacrificed for 4 life with its last. **Reckoner Bankbuster**'s last charge
counter makes a Treasure and a Pilot, which crews as though its power were
2 greater (also **Shorikai, Genesis Engine**'s). **Treasure Map**, **Edgar
Markov's Coffin** and **Strixhaven Stadium** act on their third, third and
tenth counter, and **Gemstone Mine** is sacrificed with its last mining
counter as it taps for mana.

## 362 — Attack payoffs

**Hermes, Overseer of Elpis** scries when Birds attack, **Merry, Esquire of
Rohan** draws when it attacks beside another legendary creature, and
**Bitter Work** draws for each player a power-4 creature attacks. **Within
Range** drains each opponent by the creatures attacking them, **Paladin
Class** gives one attacker +1/+1 for each other and double strike, and
**Seasoned Dungeoneer** gives an attacking Cleric, Rogue, Warrior or Wizard
protection from creatures and has it explore.

## 363 — Clones with exceptions

**Sakashima the Impostor** keeps its name, is legendary and can return
itself to hand; **Sakashima's Student** is a Ninja too; **Deceptive
Frostkite** copies its controller's creature with power 4 or greater as a
flying Dragon; **Altered Ego** enters with X more +1/+1 counters; **Echoing
Deeps** copies a land card in any graveyard; and **Vizier of Many Faces**'
embalm token stays a white Zombie with no mana cost.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's:
- 16 tests for hexproof from;
- 13 for damage by toughness;
- 25 for counters spent and counted;
- 19 for attack payoffs;
- 17 for clones with exceptions.

The browser driver `scripts/drive-keywords-359-363.mjs` (scenario
`keywords-359-363`) plays ten flows through the table:
- Dragonfire Blade equipped to the human's Grizzly Bears for {3};
- the human's Lightning Bolt refused by the AI's Elenda, Saint of Dusk;
- Felothar's Wall of Omens attacking for 4;
- Walking Bulwark's summoning-sick Wall of Omens attacking for 4;
- Fain, the Broker taking the human's Grizzly Bears' counter for a Treasure;
- Reckoner Bankbuster's Pilot crewing it alone;
- Within Range draining the AI by 2 before combat;
- Paladin Class's double-striking Hill Giant;
- Echoing Deeps copying the Forest in the AI's graveyard;
- Sakashima's Student copying the AI's Serra Angel as a Ninja.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 16,114 tests plus one expected failure across 920 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.75.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,800 → 2,802 of 3,000 | 5,524 → 5,530 of 5,903 |
| Presets | 547/553, unchanged | 988/993, unchanged |
| Supplied corpus | 301 → 302 of 310 | 556 → 557 of 584 |

Most of this batch ranks past 3,000: the top 5,000 goes from 4,339 to 4,353
executable buckets and from 8,754 to 8,792 served rows.

## Remaining scope

Not yet served, among others:
- Skrelv, Defector Mite's "hexproof from that color" and Volatile
  Stormdrake's control exchange;
- Felothar's draw and discard by the sacrificed creature, and Baldin's "up
  to one hundred target creatures";
- a human's choice of which counter kind to remove, Primal Amulet's
  optional transform and Jeweled Amulet's noted mana type;
- Bonny Pall's land from the hand or graveyard, Raffine's connive X and
  Swashbuckler Extraordinaire's Treasure sacrifice.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 364–368.
