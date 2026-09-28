# EDHREC cluster 178 — combat restrictions and small triggers

- "This creature can't attack or block unless you have the city's blessing"
  (Wayward Swordtooth) and "… unless you control seven or more lands"
  (Topiary Stomper): engine/evasion.js reads the restriction, the condition
  is staticConditions.js's, and computeStatics marks the creature while the
  condition fails. The Mindskinner's "can't block" line comes along.
- "Skrelv can't block." — a card's own name (whole, or before its comma)
  reads as "this creature" for the printed block restrictions.
- "When you play another land, sacrifice this land" (City of Traitors).
- "Whenever you put one or more +1/+1 counters on this creature" (Exemplar
  of Light), with its once-each-turn rider.
- "Whenever a Dwarf you control becomes tapped" (Magda, Brazen Outlaw): a
  watcher on the tapped permanent's side joins the tap records every tap
  path already collects; Magda's "an artifact or Dragon card" search is a
  mixed type-or-subtype filter.
- "Whenever a spell or ability you control counters a spell" (Baral): the
  counter applier announces a `spellCountered` event for a countered spell.
- "Other non-Human creatures you control get +1/+1 and have undying"
  (Mikaeus, the Unhallowed): the lord grammar reads a hyphenated negated
  subtype, and undying is a static grant word.
- "This creature can't be blocked this turn" as an activated effect (Ghostly
  Pilferer) and "Target commander gains lifelink until end of turn"
  (Witch's Clinic).

**Drive.** `scripts/drive-restrictions-178.mjs`: a Forest played beside City
of Traitors, which is sacrificed.

**Not done.** Skrelv's activated ability, Conqueror's Flail's turn lock,
Jadar's decayed Zombies, Gingerbrute's haste-only evasion.
