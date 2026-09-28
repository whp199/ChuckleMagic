# EDHREC cluster 187 — spell sentences

- "Target creature becomes red and gains haste until end of turn" (Crimson
  Wisps): GRANT_TEMP carries a colour, cleared with the turn's grants.
- "Target creature gains shadow until end of turn" (Shadow Rift): shadow is a
  grantable keyword — services/combat.js reads it both ways.
- Impulse spells whose rider is its own paragraph: "You may play an
  additional land this turn" (Escape to the Wilds, whose "You may play cards
  exiled this way until the end of your next turn" reads now too) and a
  Treasure (Inspired Tinkering) fold onto the impulse and are emitted after
  it.
- Taunt from the Rampart: "Goad all creatures your opponents control. Until
  your next turn, those creatures can't block." — a "can't block" held until
  the caster's next turn, read by the block check.

**Drive.** `scripts/drive-spells-187.mjs`: Inspired Tinkering at the table.

**Not done.** Soul's Fire's any-target bite, Hell to Pay's excess damage,
Worldsoul's Rage, Transpose, Rousing Refrain, Glimpse the Impossible.
