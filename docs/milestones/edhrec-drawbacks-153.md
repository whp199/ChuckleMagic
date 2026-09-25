# EDHREC cluster 153 — drawback creatures

The creatures whose price falls on their controller — the cards a player
hands an opponent (The Beamtown Bullies, Donate) as much as plays.

**Phyrexian Negator.** "Whenever this creature is dealt damage, sacrifice that
many permanents": a keep-sacrifice of the controller's own permanents
(`scope: 'own'`), its count read off the damage event by the rung
(`sacrificeFrom: 'eventAmount'`; the atom's own count is 0, so nothing that
cannot read the event sacrifices anything).

**Mindslicer.** "each player discards their hand" (`discardHands`,
DISCARD_HANDS for every seat still in the game).

**Eater of Days.** "you skip your next two turns" (SKIP_TURNS): a per-seat
count, `turnSkips` (a mirror key), spent in `engine/phases.js` `nextTurnOf`
wherever that seat's turn would begin — an extra turn included — and logged
"[Turn] X skips their turn." At two seats the other player takes turn after
turn until the skips are spent.

**Leveler and Inverter of Truth.** "exile all cards from your library"
(EXILE_TOP `all`), face down for the Inverter, whose graveyard is then
shuffled into the empty library.

**Worldgorger Dragon.** Its entry exiles every other permanent its controller
controls, each stamped with the Dragon's link (`linkedExile`, the key
`linkedExileKey` already names); its departure returns the cards that link
names, under their owners' control (CR 607.2a) — a stolen permanent goes
home.

**Bane of Bala Ged.** "defending player exiles two permanents they control"
(`engine/defenderExile.js`): the attack event's defender chooses — a human
through the resolution-choice channel, an engine seat its least valuable
permanents.

**Breaker of Armies.** "All creatures able to block this creature do so" (and
Lure's "… enchanted creature do so"): a requirement on every creature able to
block that attacker, obeyed only by blocking it — `engine/blockRequirements.js`
counts it per blocker–attacker pair, so the human's plan without the blocks is
refused and the engine seats' plans are completed with them.

**Hellcarver Demon.** Everything else sacrificed and the hand discarded, the
top six exiled, then any number of them cast without paying their mana costs
(the resolution cast).

**Boldwyr Heavyweights.** "each opponent may search their library for a
creature card and put it onto the battlefield": the each-player search walk,
over the controller's opponents.

**Also.** Magus of the Wheel's activated wheel resolves through the hand
renewal rung; "Untap equipped/enchanted creature" (Sting, Freed from the
Real, Pemmin's Aura); "can't be sacrificed" survives a SACRIFICE_ALL; Master of
Cruelties' "can only attack alone" is claimed by the statics audit.

**Drive.** `scripts/drive-drawbacks-153.mjs`: The Beamtown Bullies hand Eater
of Days to the active opponent, who skips its next turn when it comes round;
Breaker of Armies attacks the human, whose no-block is refused and whose
blocks with every creature are accepted; an engine seat's Bane of Bala Ged
attacks the human, who chooses the two permanents to exile.

**Not done.** Riftsweeper (a target in exile), Ebonblade Reaper's morph,
Sting's conditional first strike.
