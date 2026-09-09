# 0.12.0 — Commander Choices and Convoke

This release expands Commander play with shared cost payment, announced
choices, linked card identities and recoverable pending decisions. It includes
all Commander work since 0.11.4. Full arbitrary-deck support remains in progress.

## Play changes

- **Convoke:** choose creatures alongside mana sources, or request a suggested
  payment. Hour of Reckoning preserves tokens and destroys nontoken creatures.
  Chord of Calling searches only for creatures within the chosen X. Printed
  convoke works from the command zone, including commander tax.
- **Commander pairs and costs:** Background commanders have independent casting
  and tax. Dusk Mangler's additional costs, Collective Effort's Escalate,
  Phyrexian payments, sacrifice ordering and mana abilities with damage riders
  use shared payment and trigger accounting.
- **Exile, graveyards and copies:** Dead Man's Chest, Share the Spoils, Suspend,
  Nihilith, Phthisis, Lorcan, Bag of Devouring, Psionic Ritual, Aboleth Spawn and
  Grell Philosopher have verified costs, choices and object tracking. Sun Titan
  and Celestine announce graveyard targets before responses. Noncast Aura and
  token-copy entry complete their choices before arrival.
- **Interaction and combat:** Phyrexian Revoker names legal cards and blocks
  matching activations; Spellskite redirects supported single targets. Outpost
  Siege respects its mode. Haunted One, undying, Berserker's Frenzy and War
  Cadence use shared timing, blocking choices and payment rules.
- **Recovery and reliability:** exact captures and Resume preserve verified
  pending choices. Practice replans after land entry. Scryfall calls share a
  paced queue, caches and bounded retries, respecting rate-limit cooldowns.

## Validation

- **8,401 passing tests plus one existing expected failure across 443 files**;
  1,699 tests added since 0.11.4.
- **483 completed human browser scenarios**, including 265 added since 0.11.4.
  The final 15 Convoke/Chord scenarios and nine Phyrexian-payment regressions
  pass. The Convoke picker was visually inspected.
- A fresh four-seat Background Practice game completed in **88 seconds** with
  zero stalls and zero validator refusal lines. All driver and chat-audit
  criteria passed: 11 turns, 170 chat lines, both reply caps held.
- Lint: zero errors and two standing hooks warnings. Production build passes.
  All three actual coverage JSON reports pass their snapshot checks.
- Linux AppImage, Debian and Windows NSIS packages built. Packaged application
  version/identity checks and privacy scans pass; update manifest sizes and
  hashes match. A fresh packaged Linux profile passed onboarding, Practice
  setup, four-seat precon startup and opening-hand completion with no development
  hooks. Windows runtime behavior was not tested.

## Coverage and remaining work

| Corpus | Classified executable cards | Served effect rows |
| --- | ---: | ---: |
| Seven presets | 533 / 553 | 964 / 998 |
| Cached public top 1,000 | 777 / 1,000 | 1,376 / 1,775 |
| Deduplicated playtest corpus A–D | 276 / 310 | 481 / 576 |

The five-precon classifier identifies **five gap cards**, down from 22 at
0.11.4: Triumph of Saint Katherine, Zephyrim, Sister Repentia, Inquisitor
Eisenhorn and Launch the Fleet. They are all in Forces of the Imperium.
Its served rows are 149/157; Planar Portal is 140/140, Draconic Rage 155/155,
Lorehold Legacies 150/150 and Mind Flayarrrs 151/151.

Classification does not certify every printed effect or interaction. Costs,
casting restrictions and deck-construction properties are excluded from effect
counts; that lowers some totals without removing an implemented effect.
Convoke's removal from keyword rows accounts for the positional comparison's
Clever Concealment warning; its phase-out effect remains unsupported. The
merged playtest corpus has no card or ability differences from 0.11.4.

Granted convoke, snow and monocolored-hybrid costs, broader copy retargeting,
legacy trigger timing and other rules still need work. Kasla's convoke payments
are tested, not its entire text. Bag's exile-replacement edge follows the
published graveyard requirement pending verification of a reported later
clarification. See [the support notes](../PRECON_SUPPORT.md) and
[the next-session handoff](../NEXT_SESSION.md) for the remaining behavior review.
