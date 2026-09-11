# EDHREC gaps through the damage and life-loss amplifiers

The seventeenth pass over the cached top 1,000's unserved rows, chosen by
measuring the remaining rows by shared mechanism: the "would deal damage"
and "would lose life" replacements the damage layer could not read. Three
cards, three rows.

- **Torbran, Thane of Red Fell** — "If a red source you control would deal
  damage to an opponent or a permanent an opponent controls, it deals that
  much damage plus 2 instead." The damage layer had multipliers, halvings
  and preventions; this is its first ADDITIVE record, and the first keyed on
  the source's colour, read off the event's source card (an event that names
  no source cannot say its colour and does not apply — the narrowing
  direction). It reaches every damage seam: the applier's DAMAGE_CREATURE and
  damage-tagged CHANGE_LIFE, and the combat ledger.
- **Solphim, Mayhem Dominus** — "If a source you control would deal
  noncombat damage to an opponent or a permanent an opponent controls, it
  deals double that damage to that player or permanent instead." A
  multiplier that steps aside for combat damage. Beside Torbran the
  multiplier goes first (CR 616.1: the affected player orders simultaneous
  replacements, and for damage dealt to them multiplying first is the order
  that favours them — 3 becomes 8, not 10), the mirror of the counter
  family's additive-first.
- **Bloodletter of Aclazotz** — "If an opponent would lose life during your
  turn, they lose twice that much life instead." A life-LOSS replacement
  the two loss writers ask after the damage layer has had its say: the
  CHANGE_LIFE applier (damage's loss and a plain loss alike) and the combat
  ledger (which now carries the life each seat actually loses beside the
  damage it was dealt, and the batch's loss events read that figure). The
  damage dealt is unchanged — the damage triggers, the per-turn damage
  tracker and the commander tally read the hit — and the life lost, the
  per-turn loss tracker and the loss event carry the doubled figure. Off the
  controller's turn, and for the controller's own losses, nothing changes.

The implementation follows [CR 614.1a, 616.1 and 120.3](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Validation:

- **9 new behavioral tests** (`edhrec-damage-amplifiers.test.js`) cover the
  three records and claims; Torbran's plus 2 for a red spell at an opponent
  and a red creature's combat damage to their permanent, and nothing for a
  green source, an unknown source, the controller's own permanent or an
  opponent's Torbran; the applier charging 5 life and recording a 5-damage
  hit; Solphim doubling noncombat damage and stepping aside for combat, and
  the ordering beside Torbran with both log lines; Bloodletter's reader,
  its doubling for an opponent on its controller's turn only (never the
  controller's own, nothing off-turn or phased out), a plain loss and a
  Bolt's loss doubled through the applier with the trackers split as the
  rules say, Torbran and Bloodletter compounding (5 dealt, 10 lost), and
  the combat ledger charging 4 for an unblocked 2/2 with the ledger line and
  the batch's loss figure, and 2 on the opponent's own turn.
- **Five real-browser cases** (`scripts/drive-damage-amplifiers.mjs`,
  `scenarios/damage-amplifiers.json`): the human's Lightning Bolt, aimed at
  the practice opponent through the resolution decision, hitting for 5
  under Torbran, for 6 under Solphim and for 8 under both; under Bloodletter
  on the human's turn a 3-damage Bolt costing the opponent 6 life with the
  damage tracker still at 3; at two seats an unblocked Grizzly Bears costing
  it 4 through "Resolve Damage & Clash" with the ledger's replacement line;
  and a Bolt cast in response to the opponent's creature spell on its own
  turn costing 3, no doubling line.
- The full suite passes **9,207 tests plus one expected failure across 483
  files**. Lint and the production
  build pass with their standing warnings; `precon-support --check` reports
  zero gaps.
- A fresh four-seat Practice pod with deck D in the player's chair completes
  in **85 seconds** with zero stalls, zero validator refusals and zero
  fallbacks, every game and chat-audit criterion held.
- The cached top 1,000 is **831/1000 executable card buckets** (from 829)
  and **1481/1773 served effect rows** (from 1478), 246 cards with unserved
  rows (from 249): Torbran and Bloodletter of Aclazotz became executable and
  Solphim's replacement row is served. The seven presets and the merged
  corpus (285/310 · 500/574) are unchanged; no card or row regressed.

Known limitations, recorded rather than claimed:

- A life PAYMENT (a Phyrexian pip, "Pay 2 life") is a cost, not a loss the
  replacement sees; the engine's payments do not pass through the loss
  writers.
- Brash Taunter's "Whenever this creature is dealt damage, it deals that
  much damage to target opponent" is a trigger on the damage event, not a
  replacement; it stays refused.
