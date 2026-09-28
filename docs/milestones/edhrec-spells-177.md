# EDHREC cluster 177 — spell sentences

- "deals damage to each player equal to twice the number of nonbasic lands
  that player controls" under the spell's own name (Price of Progress).
- "Counter target spell with mana value 4 or greater" and "… N or less"
  (Disdainful Stroke): the counter filter learned a mana-value bound.
- "Target artifact or creature gains … until end of turn" (Loran's Escape).
- "If it's an artifact creature, it gets +2/+2 until end of turn"
  (Blacksmith's Skill): the same target, only with every named type.
- "Then discard a card unless you attacked this turn" (Chart a Course).
- "Double target player's life total" (Beacon of Immortality).
- "Put a +1/+1 counter, a reach counter, and a deathtouch counter on target
  creature. Untap it." (Gift of the Viper): one target, three kinds, and
  "Untap it" now serves a spell's own target.
- Orim's Chant: "Target player can't cast spells this turn" (a lock on that
  seat alone) and, kicked, "creatures can't attack this turn" (every
  creature marked by computeStatics until the turn changes). Any kicker
  rider that is not an "instead" is read as a condition on the cast's
  `isKicked`.
- Temur Battle Rage's Ferocious rider: "That creature also gains trample
  until end of turn if you control a creature with power 4 or greater".

**Drive.** `scripts/drive-spells-177.mjs`: Price of Progress at the real
table — AI's two Command Towers cost it 4 life, the human's basics nothing.

**Not done.** Brainsurge (Brainstorm's flow is name-matched), Time Wipe,
Dark Deal, Grab the Prize's discarded-card check, Mindbreak Trap, Run Away
Together, Stubborn Denial's Ferocious "instead".
