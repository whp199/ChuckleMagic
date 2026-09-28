# EDHREC cluster 173 — entry and step triggers

- A damage target narrowed by its controller is aimable: "it deals 5 damage
  to target creature or planeswalker an opponent controls" (Annie Joins Up,
  Skysovereign, Consul Flagship). The damage spec read only the bare type
  words before, so these triggers had no target at all.
- A noncreature card back from the graveyard: "return target land card from
  your graveyard to the battlefield" (Titania, Protector of Argoth), "…
  Equipment card …" (Forge Anew), "you may return target enchantment card …"
  (Starfield of Nyx).
- Two counter sweeps in one sentence (Brokers Ascendancy: +1/+1 counters on
  creatures, loyalty counters on planeswalkers).
- "That player draws two additional cards" (Font of Mythos).
- Sunspine Lynx: each player takes a damage per nonbasic land they control.

**Drive.** `scripts/drive-phases-173.mjs`: Skysovereign enters and kills
AI's Grizzly Bears.

**Not done.** Creeping Bloodsucker's "damage dealt this way", Jadar's
decayed condition, The Chain Veil, Glacial Chasm's land sacrifice, Contagion
Engine's entry, Hydra's Growth.
