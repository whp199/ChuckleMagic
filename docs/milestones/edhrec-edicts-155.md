# EDHREC cluster 155 — edicts and survivor wipes

The sacrifices a player chooses: an edict aimed at one player, the edict of
the greatest, and the wipes that let each board keep a few and lose the rest.

**The targeted edict.** "Target player sacrifices a creature" (Liliana of the
Veil's −2, Diabolic Edict; "target opponent" too): the keep-sacrifice atom
learns `targetPlayer`, its target spec aims at a player (`edict: true`) as the
spell or ability goes on the stack, and the keep-sacrifice walk asks that
seat — an engine seat gives up its weakest, a human is asked. The practice
seat aims at the opponent with the fewest candidates.

**The edict of the greatest.** "Each opponent sacrifices a creature or
planeswalker with the greatest mana value among creatures and planeswalkers
they control" (Soul Shatter, Flare of Malice) and "… a creature with the
greatest power among creatures that player controls" (Professor Onyx's −3,
Crackling Doom): `greatest` restricts the shared pool (`sacrificePool`) to the
ones tied for greatest — power live, mana value printed — in the walk, the
human's modal and the table's auto-answer alike. Crackling Doom's "deals 2
damage to each opponent" comes first (`edictAfterEffectsShape`; state-based
actions wait for the resolution to end).

**The survivor wipes** (`engine/survivorWipe.js`). One question per slot, one
board at a time in APNAP order, through the resolution-choice channel; an
engine seat keeps its own most valuable and, choosing for an opponent, that
opponent's least valuable; then the rest of each board's scope goes at once.
- Each player keeps one of each printed type (Cataclysm; Cataclysmic
  Gearhulk over nonland permanents), one of each permanent type (Liliana,
  Dreadhorde General's −9, opponents only), one creature or planeswalker
  (Single Combat), one creature (Divine Reckoning — destroyed, so an
  indestructible survives), creatures of total power 4 or less (Slaughter
  the Strong — an answer over the cap is asked again).
- The controller chooses for every board (Tragic Arrogance, The Eternal
  Wanderer's −4), or up to N creatures among all of them (Duneblast, Mount
  Doom — whose "Sacrifice Mount Doom and a legendary artifact" is now two
  sacrifice costs).
- Single Combat's "Players can't cast creature or planeswalker spells until
  the end of your next turn": `ADD_CAST_LOCK`, a `castLocksUntil` record read
  by `castForbiddenBySource` for every seat and dropped as the caster's next
  turn ends (`expireCastLocks`).

The practice seat casts or activates a survivor wipe only when the opponents
would lose more than it would (`survivorWipeForecast`), and an edict when an
opponent has something to give up.

**Drive.** `scripts/drive-edicts-155.mjs`: the human's Liliana of the Veil −2
at AI3, who gives up the Bears; Crackling Doom takes 2 from each opponent and
each one's greatest-power creature; Single Combat, where the human keeps the
Dreadmaw, the engine seats keep their best, and a creature spell is then
refused.

**Not done.** Rankle's "choose any number" modes, Priest of Forgotten Gods'
any number of target players, Witch of the Moors' edict with a graveyard
return, Witch-king of Angmar's "that dealt combat damage to you this turn",
Liliana of the Veil's piles, Rakdos, Patron of Chaos.
