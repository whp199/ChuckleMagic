# EDHREC cluster 180 — statics

- "Green spells you control can't be countered" (Allosaurus Shepherd): the
  uncounterable reader takes colour words, matched on the spell's colours.
- "Each spell costs {3} more to cast except during its controller's turn"
  (Defense Grid): every player's spells, off their own turn.
- "As long as this Equipment is attached to a creature, your opponents can't
  cast spells during your turn" (Conqueror's Flail).
- "1 plus the number of card types among cards in your opponents'
  graveyards" (Nighthawk Scavenger): the count vocabulary reads card types
  among cards in a set of graveyards (Tarmogoyf's count too) and "N plus
  the number of …".
- "Creatures of the chosen type have fear" (Cover of Darkness): every
  player's creatures, read against the type the source chose; fear is a
  static grant word (combat already enforces it).
- "Each nonland permanent you control is all colors" (Leyline of the
  Guildpact).
- "Skeletons you control and other Zombies you control get +1/+1 and have
  deathtouch" (Death Baron): one effect over the union — a Skeleton Zombie
  gets it once, the source only as a Skeleton.

The count-vocabulary pins that used Tarmogoyf's phrase as the unreadable
example now use "different mana values among cards in all graveyards".

**Drive.** `scripts/drive-statics-180.mjs`: Nighthawk Scavenger attacks with
power 4 off three card types in its opponents' graveyards.

**Not done.** Eldrazi Conscription's granted annihilator, Brave the Sands'
extra block, Spirit Mantle's protection from creatures, Norn's Annex,
Sting's conditional first strike, Caduceus.
