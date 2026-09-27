# EDHREC cluster 156 — mass returns and qualified wipes

The sweeps that take or give back everything of a kind, narrowed by a
trailing clause the compiler did not read.

**The mass returns.** "Return all <types> cards from your graveyard to the
battlefield" takes a list of card types ("artifact and enchantment",
Brilliant Restoration; "creature and planeswalker", Ascend from Avernus),
"legendary permanent" (Primevals' Glorious Rebirth — `legendary`, and
"permanent" is any permanent card), a mana-value cap (Raise the Past's 2,
Ascend's X — the spell's X) and the single types it always had (Resurgent
Belief's enchantments; an Aura with nothing to enchant stays in the
graveyard). Bloodline Bidding chooses a creature type
(`chooseTypeEffect` 'returnOwnOfType'; the engine seat takes the type that
brings back the most) and returns those creature cards by id.

**The qualified wipes.** `parseWipeFilter` strips a trailing qualifier before
it reads the type: "with no counters on them" (Damning Verdict), "that aren't
enchanted" (Winds of Rath — an Aura attached from any seat counts), "that
entered this turn" (Force of Despair — the entry ordinal), "that aren't
legendary" (Urza's Ruinous Blast); and a comma list reads as the "and" list
always did ("artifacts, creatures, and enchantments", Nevinyrral's Disk). The
applier's filter (`wipeFilterMatcher`) and the practice seat's sweep forecast
read the same flags.

**The "each … to its owner's hand" bounces.** Wave Goodbye's "each creature
without a +1/+1 counter on it", Desynchronization's "each nonland permanent
that's not historic" (artifacts, legendaries and Sagas stay) and Scourge of
Fleets' "each creature your opponents control with toughness X or less …,
where X is the number of Islands you control" — BOUNCE_ALL learns
`withoutCounter`, `notHistoric` and `toughnessMax`.

**Drive.** `scripts/drive-mass-returns-156.mjs`: Damning Verdict spares the
human's Bears with a counter; Brilliant Restoration returns Sol Ring, Mox
Amber and Rhystic Study and leaves the Bears; Nevinyrral's Disk destroys
every artifact, creature and enchantment, itself too.

**Not done.** Patriarch's Bidding (each player's type), Eerie Ultimatum's
different names, Expel the Interlopers' chosen number, Time Wipe's own
bounce, Ugin's −X, Blast Zone's counters, Hallowed Burial, Season of
Gathering.
