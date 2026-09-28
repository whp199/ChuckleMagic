# EDHREC cluster 186 — activated abilities

- "Regenerate another target Elf" (Ezuri, Renegade Leader): the typed
  regeneration takes one type and "another".
- "{T}: Add three mana of any one color. Activate only if you control three
  or more lands with the same name." (Sceptre of Eternal Glory): the mana
  reader served it already; the report's restriction board now carries
  three lands of one name.
- "Creature tokens you control gain indestructible until end of turn"
  (Ainok Strike Leader).
- "Target creature can't attack or block this turn" (Endbringer).
- "Your opponents can't gain life this turn" (Roiling Vortex): a turn-long
  lock lifeGain.js reads, cleared at the turn change.
- "Attach this Equipment to target creature you control" (Cranial Plating)
  and "… an opponent controls" (Bloodthirsty Blade): the equip effect at the
  ability's own timing; an attach instruction may name an opponent's
  creature, which Equip itself may not.
- "Target creature with defender can attack this turn as though it didn't
  have defender" (Assault Formation).

The cluster 185 drive's unused import is fixed here (lint ran before the
drive was written).

**Drive.** `scripts/drive-activations-186.mjs`: Cranial Plating's {B}{B}
attach, picked over Equip.

**Not done.** Halo Fountain, Thrasios, Ioreth's two targets, Bow of Nylea's
graveyard mode, Shorikai's Pilot, Perpetual Timepiece.
