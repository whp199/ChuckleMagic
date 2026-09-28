# EDHREC cluster 184 — locks, restrictions and free casts

- "Creatures you control can't attack." (Glacial Chasm).
- Grafdigger's Cage: "Creature cards in graveyards and libraries can't enter
  the battlefield" — MOVE_CARD refuses such an entry while a live Cage is
  out, whatever put it there — and "Players can't cast spells from
  graveyards or libraries", read by castForbiddenBySource for every player.
- Archangel of Tithes: "As long as this creature is untapped, creatures
  can't attack you or planeswalkers you control unless their controller pays
  {1} for each of those creatures."
- Animar's "Protection from white and from black": the report reads a
  colour "and from" continuation as the same keyword (targeting.js already
  enforced it); non-colour continuations stay unread.
- The free-cast statics: "You may cast spells from your hand without paying
  their mana costs" (Omniscience), "You may cast Dragon spells without paying
  their mana costs" (Dracogenesis), "You may pay {0} rather than pay the
  mana cost for Zombie creature spells you cast" (Rooftop Storm). A free
  cast is taken automatically, so an X spell is never offered one (it would
  fix X at 0).

**Drive.** `scripts/drive-locks-184.mjs`: Shivan Dragon cast from hand beside
Omniscience with no lands.

**Not done.** Archangel of Tithes' block tax, Mycosynth Lattice, Dragonfire
Blade's hexproof from monocolored, Manabarbs.
