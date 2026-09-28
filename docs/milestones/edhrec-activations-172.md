# EDHREC cluster 172 — activated abilities

Sentences on activated abilities that no template read:

- "Target creature you control can't be blocked this turn" (Thassa, God of
  the Sea).
- "Until end of turn, this creature gets +2/+2 and gains lifelink"
  (Resplendent Angel) — the duration leading or trailing.
- "All Zombies gain menace until end of turn" (Lord of the Accursed, every
  player's Zombies) and "<Subtype>s you control gain …". The mass grant's
  subtype test now tries both singulars: "Zombies" was being read as
  "Zomby" and matched nothing.
- "Proliferate twice" (Contagion Engine).
- "Remove an ice counter from Dark Depths"; "Untap Tergrid's Lantern" (a
  self untap by name).
- "This land becomes a 2/2 creature with all creature types" (Mutavault):
  the animation grants changeling.
- "Shuffle this artifact and your graveyard into their owner's library"
  (Elixir of Immortality), and "Exile each opponent's graveyard"
  (Soul-Guide Lantern).
- "Tap enchanted creature" (Freed from the Real).

**Drive.** `scripts/drive-activations-172.mjs`: Elixir of Immortality and
Dark Depths activated at the table.

**Not done.** Witch's Clinic's "target commander", Giver of Runes' colour
choice, Temur Sabertooth, Codsworth, Mishra's Bauble's look.
