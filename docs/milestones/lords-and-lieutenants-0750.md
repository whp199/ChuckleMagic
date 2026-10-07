# 0.75.0 — Lords and Lieutenants

Five Commander rules clusters serve rows that did nothing before. Three older
gaps surfaced while building them, each closed with its cluster:
- a changeling was not every creature type to a lord, so "Other Elves you
  control get +1/+1" left Changeling Outcast a 1/1;
- intimidate was never enforced in combat;
- a keyword Scryfall lists for a card only because of its "during your
  turn" grant, or its back face, was the card's on every turn.

## 354 — Equipment

**Mjölnir, Hammer of Thor** doubles all damage its creature deals, and
**Inquisitor's Flail** its combat damage and the combat damage dealt to it.
**Wizard's Staff** gives prowess and doubles its creature's triggered
abilities, the granted prowess included; "Equip Wizard {1}" and Mjölnir's
"Equip worthy {1}" target only those creatures. **Infantry Shield**'s
creature mobilizes its power. **Caduceus, Staff of Hermes** gives +5/+5,
indestructible and damage prevention at 30 life. **Black Mage's Rod**'s
creature deals 1 damage to each opponent for each noncreature spell, and
**Nim Deathmantle** makes its creature a 4/4 black Zombie with intimidate.

## 355 — Activations and blows

Activating an ability that isn't a mana ability is an event: **Runic
Armasaur** draws for an opponent's creature or land ability, **Harsh
Mentor** deals 2 damage to an opponent who activates an artifact, creature or
land ability, and **Satoru Umezawa** digs three for each ninjutsu, once each
turn. On combat damage, **The Cabbage Merchant**'s controller sacrifices a
Food, **Gix, Yawgmoth Praetor** offers the damaging creature's controller a
card for 1 life, and **Vincent, Vengeful Atoner** deals the same damage to
each other opponent at power 7 or greater.

## 356 — Lords

**Silver-Fur Master** pumps Ninjas and Rogues, **Empyrean Eagle** and
**Favorable Winds** creatures with flying, and **On Wings of Gold** Zombies
and tokens. **Elvish Champion**, **Goblin King**, **Lord of Atlantis** and
**Lord of the Undead** pump every player's creatures of their type, with
landwalk. A changeling counts as every creature type for every lord.

## 357 — Granted keywords

Granted melee (**Adriana, Captain of the Guard**, **Depthshaker Titan**,
**Skyhunter Strike Force** while its controller has their commander out),
dethrone (**Marchesa, the Black Rose**) and afflict (**Cyberman Patrol**,
**Lost Monarch of Ifnir**) trigger for the creature that has them.
**Spider-Punk** gives entering Spiders riot, and **Behind the Scenes**
gives skulk.

## 358 — Conditions

Statics that hold while a condition does: **Voice of the Blessed** at four
and ten counters, **Essence Channeler** once its controller has lost life,
**Elenda, Saint of Dusk** above its controller's starting life, **Angelic
Field Marshal** with its controller's commander out, **Toby, Beastie
Befriender** at four creature tokens and **Ozai, the Phoenix King** at six
unspent mana. During their controller's turn, **Dion, Bahamut's Dominant**
and other Knights fly, and **Yuna, Hope of Spira** and enchantment creatures
have trample, lifelink and ward {2}.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's:
- 25 tests for Equipment;
- 19 for activations and blows;
- 16 for lords;
- 16 for granted keywords;
- 16 for conditions.

The browser driver `scripts/drive-keywords-354-358.mjs` (scenario
`keywords-354-358`) plays ten flows through the table:
- Wizard's Staff's doubled prowess on the human's Grizzly Bears;
- Black Mage's Rod and Mjölnir dealing 2 damage to each opponent;
- the AI's Harsh Mentor punishing the human's Mind Stone draw;
- Gix's card for 1 life after the human's Grizzly Bears connects;
- Elvish Champion's forestwalking Llanowar Elves connecting for 2;
- Silver-Fur Master's Changeling Outcast connecting for 2;
- Adriana's melee Grizzly Bears connecting for 3;
- Spider-Punk's riot counter on the human's Giant Spider;
- Elenda, Saint of Dusk connecting as a 5/5 lifelinker at 41 life;
- Yuna's lifelink on the human's Courser of Kruphix.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 16,023 tests plus one expected failure across 915 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.74.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,795 → 2,800 of 3,000 | 5,515 → 5,524 of 5,903 |
| Presets | 546 → 547 of 553 | 987 → 988 of 993 |
| Supplied corpus | 301/310, unchanged | 554 → 556 of 584 |

Most of this batch ranks past 3,000: the top 5,000 goes from 4,325 to 4,339
executable buckets and from 8,712 to 8,754 served rows.

## Remaining scope

Not yet served, among others:
- Nim Deathmantle's paid return-and-attach, Dragonfire Blade's hexproof from
  monocolored and Thornbite Staff's quoted abilities;
- Satoru Umezawa's ninjutsu for each creature card in the hand and Norn's
  Decree's poison;
- Kellan, the Fae-Blooded's count of attachments, Scion of Draco's keywords
  by colour and Cayth, Famed Mechanist's granted fabricate.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 359–363.
