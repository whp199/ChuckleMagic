# EDHREC cluster 181 — spell sentences

- Stubborn Denial's Ferocious "If you control a creature with power 4 or
  greater, counter that spell instead": folded onto the tax atom by
  compiledSpellEffects; the tax resolver counters outright while it holds.
- "Each player discards all the cards in their hand, then draws that many
  cards minus one" (Dark Deal).
- The shuffle-and-redraw wheels: "Each player shuffles their hand and
  graveyard into their library, then draws seven cards" (Timetwister, Echo
  of Eons) and "… the cards from their hand … then draws that many cards"
  (Winds of Change).
- "Each opponent loses two times X life" (Debt to the Deathless).
- "deals X damage to each creature without flying and each player"
  (Earthquake) and "… with flying …" (Hurricane): the spell's own X.
- "Return two target creatures to their owners' hands" (Step Through): the
  counted-target session bounces; typecycling reads any creature subtype the
  tutor filter reads (Wizardcycling, Slivercycling).

**Drive.** `scripts/drive-spells-181.mjs`: Dark Deal at the table.

**Not done.** Get Lost's Map tokens (explore is not implemented), Time Wipe,
Unnatural Restoration (the regrowth rung refuses an emitting sibling), Grab
the Prize, Galadriel's Dismissal's kicked form, Taunt from the Rampart.
