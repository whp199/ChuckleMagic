# EDHREC cluster 164 — mana triggers

A mana trigger resolves at once, off the stack (CR 605.1b), so — as the
land echoes (Mirari's Wake, Caged Sun) and the Wild Growth bonuses already
were — each is a bonus, an echo or a multiplier stamped on the tapped
permanent's own record by the statics scan and read where every mana option
is minted (`getManaProduction`): the solver on either side, the autotapper,
the validator and the manual float all see the same yield.

- **A creature tapped for mana** adds an additional {G} (Leyline of
  Abundance, Badgermole Cub): the board-bonus reader learns "a creature"
  (and "an artifact").
- **Kinnan, Bonder Prodigy**: an echo of the produced type on the
  controller's NONLAND permanents (Sol Ring taps for {C}{C}{C}).
- **Every player's lands** (Mana Flare, Heartbeat of Spring, Dictate of
  Karametra, Zhur-Taa Ancient): the echo on every seat's lands.
- **Gauntlet of Power**: one more of the chosen colour from every basic land
  tapped for it, whoever controls the land, and "Creatures of the chosen
  color get +1/+1" for every player's creatures (none while unchosen).
- **Fertile Ground** and **Regal Behemoth** (while its controller is the
  monarch): "an additional one mana of any color" — one option per colour.
- **Virtue of Strength**: its controller's basic lands produce three times
  as much.

**Drive.** `scripts/drive-mana-triggers-164.mjs` (and the new shared
`scripts/lib/table-drive.mjs`): Llanowar Elves beside Leyline of Abundance
and one Forest pay for Centaur Courser; two Forests under a green Gauntlet
of Power pay for it too.

**Not done.** Extraplanar Lens (the imprinted land's name), Manabarbs and
Vorinclex, Voice of Hunger's second line (a tap event), Treasure Nabber,
Badgermole Cub's earthbend.
