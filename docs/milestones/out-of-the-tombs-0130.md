# 0.13.0 — Out of the Tombs

The first release aimed at arbitrary Commander decklists rather than the five
included precons. It includes all Commander work since 0.12.0: four working
checkpoints on supplied deck D and a first pass over the cached EDHREC top
1,000, every one of them a shared mechanism read off printed text rather than a
card entry. Full arbitrary-deck support remains in progress.

## Play changes

- **Life:** "Your opponents can't gain life" and "players can't gain life"
  stop every gain (spells, lifelink, combat) and name the permanent; losses
  still count toward end-step drains. "Twice that much life" doublers (Phial of
  Galadriel, Rhox Faithmender) read the same three writers. Piru, the
  Volatile's death sweep keeps its last known lifelink.
  See [Archfiend of Despair and Piru](deck-d-ransom-drain.md).
- **Draws:** Out of the Tombs returns a creature card instead of drawing from
  an empty library, or loses as printed; Laboratory Maniac wins instead. Phial
  doubles an empty-hand draw; Alhammarret's Archive and Teferi's Ageless
  Insight double every draw but the draw step's first. AI seats answer at
  once; a human answers through the choice modal. Nothing replaced is decked
  out. See [deck D recursion, draws and Urborg](deck-d-recursion-draws.md).
- **Costs and choices:** the upkeep ransom (Piru) asks pay-or-sacrifice with
  the sacrifice as the decline option; Impending casts both Overlords from the
  cast modal, enters with time counters, is not a creature meanwhile and counts
  down at the end step ([Impending](impending.md)); "mill, then return a
  creature card" opens the picker on the graveyard after the mill.
- **The board:** Urborg, Yavimaya and Dryad of the Ilysian Grove grant land
  types the mana rules read; Liliana's −7 spares Zombies and changelings;
  Flayer of the Hatebound fires for anything entering from your graveyard;
  Authority of the Consuls and Blind Obedience tap what opponents put onto
  the battlefield; Kutzil and Voice of Victory stop opponents' spells on your
  turn with the reason shown; Seedborn Muse untaps the whole board; Aetherize
  and Evacuation bounce; Nature's Claim's controller gains; Branching Evolution
  doubles +1/+1 counters ([EDHREC gaps through shared statics](edhrec-shared-statics.md)).
- **Mass damage:** "each nonlegendary creature" and the other type-excluded
  sweeps resolve on the stack, where a response can still save a creature.

## Validation

- The full suite passes **8,995 tests plus one expected failure across 467
  files** (from 8,869 and 456 at the sacrifice-return checkpoint). Lint has no
  errors and the two standing warnings; the production build passes.
- **Fourteen human browser cases** across three drivers (`drive-piru-ransom`,
  `drive-deck-d-recursion`, `drive-impending`) pass through the real controls.
- **Four fresh four-seat Practice pods** with deck D in the player's chair
  completed (125, 92, 116 and 87 seconds) with zero stalls or
  validator refusals and every game and chat-audit criterion; the remaining
  fallbacks in their logs are Brass's Tunnel-Grinder's end step (transform is
  not implemented) and Halimar Depths' entry reorder.
- Supplied deck D is **95/100 executable card buckets** and **163/175 served
  effect rows** (from 89/100 and 150/177 at 0.12.0); the merged private corpus
  **284/310** and **500/574**; the cached top 1,000 **786/1000** and
  **1394/1775** (from 778 and 1378). Impending's rows left the count as a cost
  property. The seven presets are unchanged and the precon audit reports zero
  classified gaps. No card or ability regressed in any comparison.

## Known limitations

Practice seats never cast for impending. A capture taken while the ransom
prompt is open loses that trigger. Sweep damage lands one hit at a time.
Brass's Tunnel-Grinder (transform), Animate Dead's graveyard target, Serra's
Emissary's card-type protection, Terror of the Peaks' life tax, Valgavoth,
Breach the Multiverse, Ancient Brass Dragon and Grand Abolisher's
activated-ability half remain on the fallback, and the roadmap says so.
