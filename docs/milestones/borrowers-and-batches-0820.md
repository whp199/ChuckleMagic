# 0.82.0 — Borrowers and Batches

Ten Commander rules clusters serve rows that did nothing before. Older gaps
closed with them:
- an engine seat divided its damage (Inferno Titan, Fury) as all but a point
  to its first target and a point to each other, and Inferno Titan's could
  reach its own side when the opposition had too few targets; it now gives
  each creature or planeswalker what kills it, the rest to a player, and
  aims only at the opposition beyond what it must choose;
- Arena of Glory's current Oracle wording, "If any of that mana is spent on
  a creature spell", read as nothing: its haste rider is served again.

## 409 — Batches entering and leaving

**Ingenious Artillerist** deals as much damage as the artifacts that entered
together, **Celes, Rune Knight** counters its creatures when one came from a
graveyard, and **Dour Port-Mage** and **Aang, Airbending Master** hear
creatures leave without dying: one trigger for the whole batch.

## 410 — Life for mana

**K'rrik, Son of Yawgmoth** makes every {B} of its controller's costs
payable with 2 life, and each **Defiler** one pip of its colour on a
permanent spell of that colour.

## 411 — Copies from graveyards and costs

**Ardyn, the Usurper** makes a 5/5 black Demon copy of the creature card it
exiled, **Hashaton, Scarab's Fist** a tapped 4/4 black Zombie copy of the
creature card its controller discarded, and **Cleaver Skaab** two copies of
the Zombie it sacrificed.

## 412 — Offers to opponents

**Charismatic Conqueror** asks an opponent to tap the permanent that entered
untapped, or makes a lifelink Vampire, and **Kazuul, Tyrant of the Cliffs**
makes an Ogre unless the attacker's controller pays {3}.

## 413 — Divided damage spells

**Forked Bolt**, **Arc Lightning**, **Electrolyze**, **Fire**, **Rolling
Thunder**, **Pyrokinesis**, **Fire Covenant** and **Shatterskull Smashing**
announce their targets and divide their damage as they are cast.

## 414 — The top card, revealed and routed

**Thrasios, Triton Hero** scries, then puts a land onto the battlefield
tapped or draws, **Nylea, Keen-Eyed** puts a creature card into the hand or
lets the card go to the graveyard, and **Fecund Greenshell** digs for a
creature with toughness greater than its power.

## 415 — Borrowed activated abilities

**Marvin, Murderous Mimic**, **Necrotic Ooze** and **Drana and Linvala**
have the printed activated abilities of other creatures and creature cards,
Drana and Linvala's paid with any mana.

## 416 — Abilities of exiled cards

**Agatha's Soul Cauldron** and **Hazel's Brewmaster** give their creatures
with +1/+1 counters and their Foods the activated abilities of the creature
cards they exiled.

## 417 — Numbers chosen

**Talion, the Kindly Lord** chooses a number as it enters and punishes
spells that match it, and **Expel the Interlopers** chooses one as it
resolves.

## 418 — Lands that count lands

**Valakut, the Molten Pinnacle** deals 3 damage when a Mountain enters beside
five other Mountains, and **Arid Archway** surveils when the land it returns
is another Desert.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's. The browser driver `scripts/drive-keywords-409-418.mjs` (scenario
`keywords-409-418`) plays twenty flows through the table, two for each
cluster. Every cluster's fresh four-seat Practice game finished with zero
stalls or validator refusals.

The full suite passes 17,068 tests plus one expected failure across 975 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.81.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,823 → 2,833 of 3,000 | 5,574 → 5,595 of 5,898 |
| Presets | 547/553, unchanged | 988/993, unchanged |
| Supplied corpus | 303/310, unchanged | 558/583, unchanged |

Most of this batch ranks inside the top 3,000; the top 5,000 goes from 4,492
to 4,505 executable buckets and from 9,073 to 9,105 served rows.

## Remaining scope

Not yet served, among others:
- Satoru, the Infiltrator's and Twilight Diviner's entry batches;
- Demon of Fate's Design's enchantment cast for life;
- Abyssal Harvester's card "put there this turn", and Lazotep Quarry's
  target of mana value X;
- Unsettled Mariner's counter unless its controller pays {1};
- Sarinth Steelseeker's and Gathering Stone's optional reveals;
- Conspicuous Snoop's abilities of the top card, and borrowed mana
  abilities;
- Claim Jumper's "repeat this process once".

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with ten clusters per release, starting with 419–428.
