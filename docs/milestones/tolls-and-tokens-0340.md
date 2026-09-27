# 0.34.0 — Tolls and Tokens

This release adds five more rules families for arbitrary Commander decks:

- token makers sized by X, by a count or by the turn's deaths, and the
  Gold, Blood and Lander tokens;
- edicts aimed at a player or at the greatest creature, and the wipes that
  let each board keep a few permanents and lose the rest;
- mass returns from the graveyard and wipes narrowed by a trailing clause;
- the statics that tax or discount spells and abilities;
- life drains and the "… and you …" riders that come with them.

Running copies of 0.33.0 are offered this release by the in-app updater.

## Token counts ([cluster 154](edhrec-token-counts-154.md))

- The bare "Create X …" of an {X} spell: Secure the Wastes, Awaken the Woods
  (its Forest Dryads tap for {G}), Grand Crescendo and Song of Totentanz (the
  grant after the tokens reaches them).
- "If X is N or more": Finale of Glory's Angels; White Sun's Twilight's wipe
  of every other creature, which spares its own Mites.
- Army of the Damned's thirteen Zombies, Wurmcoil Engine's two Wurms,
  Mahadi's Treasures for each creature that died this turn, Cavern-Hoard
  Dragon's for each artifact the damaged player controls, Goldvein Hydra,
  Aura Mutation, Urabrask's Forge.
- The Gold, Blood and Lander tokens (Curse of Opulence, Voldaren Estate,
  Horizon Explorer).

## Edicts and survivor wipes ([cluster 155](edhrec-edicts-155.md))

- "Target player sacrifices a creature" (Liliana of the Veil's −2, Diabolic
  Edict) asks the player it was aimed at.
- The edict of the greatest: Soul Shatter, Flare of Malice, Professor Onyx's
  −3, Crackling Doom (after its 2 damage to each opponent).
- The survivor wipes, one question at a time: Cataclysm, Cataclysmic
  Gearhulk, Liliana, Dreadhorde General's −9, Single Combat (and its lock on
  creature and planeswalker spells), Divine Reckoning, Slaughter the Strong,
  Tragic Arrogance, The Eternal Wanderer's −4, Duneblast and Mount Doom.

## Mass returns and qualified wipes ([cluster 156](edhrec-mass-returns-156.md))

- "Return all …" with several card types, legendary permanents, a mana-value
  cap or X: Brilliant Restoration, Resurgent Belief, Primevals' Glorious
  Rebirth, Raise the Past, Ascend from Avernus; Bloodline Bidding's chosen
  type.
- Damning Verdict, Winds of Rath, Force of Despair, Urza's Ruinous Blast,
  Nevinyrral's Disk.
- Wave Goodbye, Desynchronization, Scourge of Fleets.

## Cost modifiers ([cluster 157](edhrec-cost-modifiers-157.md))

- Taxes on the opponents' spells (Grand Arbiter Augustin IV, God-Pharaoh's
  Statue, Aura of Silence, Aven Interrupter) and discounts on spells cast
  from a graveyard or exile (Emet-Selch of the Third Seat, Doc Aurlock), by
  mana value (It That Heralds the End) or creature type (Ancient
  Cellarspawn).
- Spells that cost less for what is on the board: Embercleave, Ancient Stone
  Idol, Cavern-Hoard Dragon, Metalwork Colossus, Emrakul, the Promised End,
  Bloodsoaked Insight, Hagra Mauling.
- Cheaper abilities: Training Grounds, Forensic Gadgeteer, Fighter Class's
  equip, Voldaren Estate.

## Drains and compound riders ([cluster 158](edhrec-drains-158.md))

- Midnight Reaper, Sword of Fire and Ice (the draw follows the 2 damage
  wherever it is aimed), Sword of War and Peace, Sword of Light and Shadow,
  Kambal, Consul of Allocation, Quintorius Kand, Aurelia, the Law Above.
- Stormfist Crusader and Summon: Primal Odin ("each player loses N life").
- Revenge of Ravens, Parasitic Impetus and Hissing Miasma drain the
  attacking creature's controller; Suture Priest and Blood Seeker the
  entering creature's.
- Righteous Valkyrie, Verdant Sun's Avatar, Wolverine Riders, Kaervek the
  Merciless, Dark Confidant and Yuriko, the Tiger's Shadow.

## Validation

12,615 passing tests plus one expected failure across 684 files. The fixed
top 1,000 reads 980/1,000 and 1,787/1,825 (980/1,000 and 1,786/1,825 at
0.33.0). The live top 3,000 reads 2,516/3,000 and 4,926/5,926 (2,464/3,000
and 4,856/5,933 at 0.33.0; seven self-reduction lines now count as casting
properties rather than abilities). The supplied corpus reads 296/310 and
539/585 (295/310 and 539/586 at 0.33.0); the included decks are unchanged.
Each cluster was driven through the table, and a four-seat practice game ran
to its end after each one.
