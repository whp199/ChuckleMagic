# EDHREC cluster 63 — the attack payoffs

Adeline, Resplendent Cathar, Hero of Bladehold, Goblin Rabblemaster, Legion
Warboss, Shared Animosity and Reconnaissance play whole. Six sentences the
compiler refused before read now (`src/engine/abilities.js`): "Whenever you
attack, for each opponent, create a 1/1 white Human creature token that's
tapped and attacking that player or a planeswalker they control" (one token
per opponent, each with its defender named); "create two 1/1 white Soldier
creature tokens that are tapped and attacking" (the trigger's own defender
is the practice seat's default, and a human controller still chooses each
token's defender, as the Hero of Bladehold ruling has it); "Other Goblin
creatures you control attack each combat if able" (a static the declaration
compels, read by `src/services/triggers.js` and `src/engine/attackers.js`);
"it gets +1/+0 until end of turn for each other attacking Goblin" and "…
for each other attacking creature that shares a creature type with it" (one
`attackingCountPump` atom, counted on resolution against the attackers as
they stand); "That token gains haste until end of turn and attacks this
combat if able" (a rider folded onto the token it follows: a temporary haste
grant and a must-attack stamp the turn wrap and the CR 400.7 entry scrub
both clear); and "{0}: Remove target attacking creature you control from
combat and untap it" (a `REMOVE_FROM_COMBAT` applier in
`src/engine/mutations.js` that clears the attack flags and the blockers).
Two keywords join the keyword table: battle cry (each OTHER attacking
creature gets +1/+0, a stack rung in `src/engine/resolution.js` beside melee
and exalted) and mentor (a +1/+1 counter on target attacking creature with
lesser power, its target chosen at announcement by `mentorTargetSpec` in
`src/engine/zoneTargets.js` against effective power, never the source
itself). "Attacking creature" is a target filter now, and "attacking or
blocking creature" (Eiganjo) keeps its blockers. Rules reference: [official
Comprehensive Rules](https://magic.wizards.com/en/rules).

The must-attack stamp rides the card mods a save and a capture carry
(`src/services/scenario.js`) and is scrubbed with the turn
(`src/services/gameEngine.js`). The enactor cannot remove a creature from
combat: the applier is named withheld in `src/services/aiValidation.js`.

Eleven focused tests (`src/engine/__tests__/edhrec-attack-payoffs.test.js`)
cover the compile of every card, Hero of Bladehold's two Soldiers attacking
the same player from every seat with battle cry on the other attacker,
Adeline's three tokens aimed one per opponent, Goblin Rabblemaster's Goblins
compelled with the Bear left home and the +2/+0 for two other attacking
Goblins (and the Goblins going alone when nothing is declared), Legion
Warboss's combat token with haste and the must-attack stamp, the mentor
trigger's single legal candidate and its counter on resolution, Shared
Animosity's pump for the two Goblins and none for the Bear, Reconnaissance's
removal and untap, and the stamp's survival of a capture. The Launch the
Fleet pin (a human still asked which opponent a tapped-and-attacking token
attacks) and the Eiganjo pin held the two regressions the first cut made.
