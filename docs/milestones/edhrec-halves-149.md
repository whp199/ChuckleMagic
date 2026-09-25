# EDHREC cluster 149 — halves and life totals

The halving family: a life total, a library, a count or the card's own X,
halved and rounded as printed — and its neighbours, "that player's life total
becomes N" and "you lose all but 1 life".

**The size.** `resolveXAmount` gains `half` (another size, halved, rounded
`up` or `down`, never below zero) and the two sizes it halves: `playerLife`
and `librarySize`, each the life or library of the player the atom
addresses (`subjectSide`), else the controller's. `parseXDescriptor` reads
"half <size>, rounded up|down" over its own vocabulary, so a where-tail
halves a count (Endless Ranks of the Dead's Zombies).

**The templates.**
- "you lose half your life, rounded up" (Ebonblade Reaper's attack) and
  "that player / they / target player / target opponent / each opponent
  loses half their life, rounded up" (Ebonblade Reaper's and Unstoppable
  Slasher's combat damage, Quietus Spike): the ordinary life atom, sized by
  `half` over `playerLife` for the seat it addresses.
- "target player / target opponent mills half their library" (Traumatize,
  Jidoor's Overture — the mill target is opponent-only when printed so) and
  "each opponent mills half their library" (Maddening Cacophony's kicked
  "instead", carried on the one mill atom and read off the cast's kicker).
- Peer into the Abyss: Sign in Blood's atom with both amounts halved off the
  chosen player (`drawLoseAmountsFor`), read before anything is drawn.
- "draw half X cards" (Wan Shi Tong) and "create half X Food tokens" (The
  Goose Mother): the card's own X, rebound with its siblings (`rebindCostX`:
  the entry's X on a self-entry trigger, the spell's X on a spell).
- "that player's life total becomes N" (`setLife`): the difference, gained or
  lost (CR 119.5).
- Soulgorger Orgg: "you lose all but 1 life" remembers the amount on THAT
  object (`REMEMBER_ENTRY_LIFE_LOSS`, `entryLifeLost`), and "you gain life
  equal to the life you lost when it entered" reads it off the departure
  snapshot. A new object remembers nothing (the per-visit field is scrubbed).

**Master of Cruelties.** The unblocked trigger's wording "attacks a player and
isn't blocked" joins "attacks and isn't blocked" (not when it attacked a
planeswalker); "This creature assigns no combat damage this combat" stamps
the combat on the source (`NO_COMBAT_DAMAGE`), and combatResolve.js leaves an
unblocked stamped creature out of the damage; "This creature can only attack
alone" is read by the declaration (`attacksOnlyAlone`): with company it is
refused and the rest of the declaration stands.

**Sign in Blood's human path.** A player targeted as the spell was cast is
the target: the resolution no longer asks again.

**Drive.** `scripts/drive-halves-149.mjs`: Ebonblade Reaper attacks for an
engine seat (39 → 19, and the player it hit 25 → 24 → 12); Master of
Cruelties declared with the Bears is refused, then alone and unblocked takes
the defender to 1 with no combat damage; the human's Peer into the Abyss on
an opponent draws 16 of 31 and takes 7 life to 3.

**Not done.** Singularity Rupture ("any number of target players"), Saw in
Half (token copies with halved stats), Vorinclex's halving replacement,
Unstoppable Slasher's return with stun counters, and Ebonblade Reaper's
morph.
