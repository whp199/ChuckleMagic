# EDHREC cluster 152 — control changes

The cards that take, trade, give away and hand back permanents.

**Only the printed "for as long as" anchors.** A plain one-shot "gain control
of target creature" lasts after its source is gone (CR 611.2): the emitter
used to tie it to the source, which handed Keiga's creature straight back —
its source already in the graveyard — and would have ended Agent of
Treachery's and Captivating Vampire's steals with them. `sourceId` now rides
only "for as long as you control …", and the source may be named ("for as
long as you control Kellogg", `boundName`); a name that is not the card's own
compiles as unread (`withOwnBoundName`).

**The riders.** "Untap that permanent" folds onto the control change as
"Untap it" does (Zealous Conscripts); "It becomes a Vampire in addition to
its other types" types the taken creature (Captivating Vampire,
`addTypeIt`). A control change that changes nothing — the permanent is
already its controller's — still untaps it and gives it haste (Zealous
Conscripts on one's own permanent, Alexios at its controller's upkeep).

**Giving and returning.** Humble Defector: "Target opponent gains control of
this creature" (`donateSelf`, an opponent-only player target). Homeward
Path: every creature back to its owner (`homeward`). Insurrection: every
creature untapped, taken until end of turn and hasty; the caster's own
untapped and hasty in place (`threatenAll`).

**Gilded Drake.** `exchangeSelfWithTarget`, served by its own resolution arm:
"up to one target creature an opponent controls", and "this ability still
resolves if its target becomes illegal" — the fizzle check leaves it alone,
and no exchange means the Drake is sacrificed. An engine seat takes the
opponent's creature of the highest mana value.

**Bronze Bombshell's state trigger** (CR 603.8). "When a player other than
this creature's owner controls it" is checked with the state-based actions
(engine/sba.js `raiseStateTriggers`), whatever put it under that control — a
put under an opponent's control, a steal, an exchange — and not raised again
while its trigger waits on the stack. That player sacrifices it and takes 7;
a player who no longer controls it sacrifices nothing.

**Alexios, Deimos of Kosmos.** At each player's upkeep that player gains
control of it, untaps it and puts a +1/+1 counter on it; it gains haste
(`passSelf`). Its restrictions on itself live in `engine/selfRestrictions.js`:
"can't be sacrificed" (no sacrifice cost or edict pool offers it, and a
sacrifice named by id leaves it on the battlefield) and "can't attack its
owner" (the player — the owner's planeswalkers stay attackable;
`canAttackSeat`'s `walker` option). The must-attack claim now covers a
sentence's sibling restrictions only when the engine reads them.

**Coveted Jewel.** "Whenever one or more creatures an opponent controls attack
you and aren't blocked" is its own event (`unblockedOnYou`), once per
attacking player and attacked player once blocks are declared; that player
draws three cards and gains control of the Jewel, untapped.

**The practice seat.** It activates Homeward Path when it gets back more of
its own creatures than it hands back, and its steals (Captivating Vampire,
Kellogg) at an opponent's best creature.

**Audits.** The probe puts a self-referencing permanent (the Drake, the
Defector, Alexios, the Jewel, the Bombshell) on the battlefield where the game
has it, and gives Homeward Path a creature another player took.

**Drive.** `scripts/drive-control-152.mjs`: The Beamtown Bullies put Bronze
Bombshell under the active opponent's control, whose state trigger makes that
player sacrifice it and take 7; the human's Humble Defector at an opponent;
the human's Gilded Drake exchanged for an opponent's creature; Alexios
passing to the human at their upkeep.

**Not done.** Treasure Nabber (a trigger on an opponent's mana ability),
Thieving Skydiver (kicker X), Commandeer, Expropriate, and control of a
player's turn.
