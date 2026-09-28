# EDHREC cluster 182 — activated abilities

- Spire of Industry's "{T}, Pay 1 life: Add one mana of any color. Activate
  only if you control an artifact.": a compiled mana ability with a cost the
  auto-payer does not take is activated by hand, and validateCosts asks its
  restriction; the report credits it when the gate reads the restriction.
- "Counter target spell or ability that targets you or a creature you
  control" (Siren Stormtamer) and "… targets a permanent you control": the
  aim is checked for abilities too.
- "Regenerate target Insect, Rat, Spider, or Squirrel" (Swarmyard; Accursed
  Duneyard's list too).
- "Destroy each nonland permanent with mana value equal to the number of
  charge counters on this land" (Blast Zone): its counters as it was
  sacrificed.
- "Target legendary creature becomes a God in addition to its other types.
  Put a +1/+1 counter on it." (Tyrite Sanctum): a follow-up that names the
  same object ("on it") is no second target.
- Tezzeret the Seeker's −5: its controller's artifacts become 5/5 artifact
  creatures until end of turn.
- Arcane Lighthouse: until the turn changes, its controller's opponents'
  creatures lose hexproof and shroud (a seat list the mirror swaps).
- Nezahal, Primal Tide: "Exile Nezahal" (the card's own name — a spell's
  "Exile <name>" stays its own exile) and "Return it to the battlefield
  tapped under its owner's control at the beginning of the next end step"
  (a delayed return record).

**Drive.** `scripts/drive-activations-182.mjs`: Blast Zone with two charge
counters, picked from the ability picker.

**Not done.** Halo Fountain's untap costs, Tezzeret the Seeker's +1 (the
counted-target session serves spells and triggers only) and −X, Giver of
Runes' colorless option, connive (Spymaster's Vault), Mishra's Bauble's look.
