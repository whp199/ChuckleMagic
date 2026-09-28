# EDHREC cluster 185 — watchers and counters

- "Double the number of +1/+1 counters on enchanted creature" (Hydra's
  Growth): the Aura's host.
- "When Aerith Gainsborough dies, put X +1/+1 counters on each legendary
  creature you control, where X is the number of +1/+1 counters on Aerith
  Gainsborough": counter sweeps read "legendary", and X is its counters as
  it died.
- The Council of Four: "Whenever a player draws their second card during
  their turn" and "… casts their second spell during their turn" — the
  ordinal and the active-player gate. Before this the cast trigger compiled
  without its ordinal and fired on every spell.
- "Whenever a player taps a land for mana, this enchantment deals 1 damage
  to that player" (Manabarbs): a watcher on any seat joins the tap records
  every mana tap already collects, "that player" being the land's
  controller (a seat field the mirror swaps).

**Drive.** `scripts/drive-watchers-185.mjs`: Manabarbs and a Mountain tapped
for Lightning Bolt.

**Not done.** Quartzwood Crasher's damage batch, Warden of the Grove's
endure, crimes (Magda, the Hoardmaster; Patrolling Peacemaker), Gix's
"its controller may pay 1 life", Rev, Tithe Extractor.
