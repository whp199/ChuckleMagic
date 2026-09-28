# 0.40.0 — Cages and Councils

This release adds five more rules families for arbitrary Commander decks:

- locks, restrictions and free casts — Grafdigger's Cage and Omniscience
  among them;
- watchers and counters;
- activated abilities;
- spell sentences;
- graveyard and equip permissions.

Running copies of 0.39.0 are offered this release by the in-app updater.

## Locks, restrictions and free casts ([cluster 184](edhrec-locks-184.md))

- Grafdigger's Cage keeps creature cards in graveyards and libraries off the
  battlefield and stops casting from those zones; Glacial Chasm, Archangel
  of Tithes' tax while untapped, Animar's two-colour protection.
- Omniscience, Dracogenesis and Rooftop Storm make spells free (never an X
  spell, whose X would be fixed at 0).

## Watchers and counters ([cluster 185](edhrec-watchers-185.md))

- Hydra's Growth, Aerith Gainsborough, Manabarbs.
- Fixed: The Council of Four's "second spell during their turn" fired on
  every spell; both of its triggers now read the ordinal and the turn.

## Activated abilities ([cluster 186](edhrec-activations-186.md))

- Ezuri, Sceptre of Eternal Glory, Ainok Strike Leader, Endbringer, Roiling
  Vortex, Cranial Plating, Bloodthirsty Blade, Assault Formation.

## Spell sentences ([cluster 187](edhrec-spells-187.md))

- Crimson Wisps, Shadow Rift, Escape to the Wilds, Inspired Tinkering,
  Taunt from the Rampart.

## Graveyard and equip permissions ([cluster 188](edhrec-permissions-188.md))

- Squee, the Immortal (from the graveyard or from exile), The Indomitable,
  Bruenor Battlehammer's and Forge Anew's free first equip.

## Validation

12,885 passing tests plus one expected failure across 714 files. The fixed
top 1,000 reads 981/1,000 and 1,792/1,823 (unchanged from 0.39.0). The live
top 3,000 reads 2,641/3,000 and 5,202/5,916 (2,630/3,000 and 5,173/5,916 at
0.39.0). The supplied corpus reads 297/310 and 544/584, and the Golgari
Elves deck gains an ability (115/116). Each cluster was driven through the
table, and a four-seat practice game ran to its end on the finished release.
