# EDHREC Cluster 561 — Haunt, Recover & Epic

## Mechanics Implemented

### 1. Haunt (CR 702.55)
- **Dedicated module**: `src/engine/haunt.js`
- **All 10 printed Haunt cards supported**:
  - **Creatures (7)**: `Blind Hunter`, `Belfry Spirit`, `Orzhov Pontiff` (modal ETB and haunted-dies triggers), `Absolver Thrull`, `Orzhov Euthanist` (`creature that was dealt damage this turn`), `Exhumer Thrull`, `Graven Dominator` (`each other creature has base power and toughness 1/1 until end of turn`).
  - **Instants / Sorceries (3)**: `Cry of Contrition`, `Benediction of Moons` (`You gain 1 life for each player`), `Seize the Soul` (`nonwhite, nonblack creature`).
  - **Negative guard**: Cards containing "Haunt" only in their name (e.g. `The Haunt of Hightower`) are excluded via strict keyword-line/keyword-array matching (`HAUNT_LINE_RE`).
- **Rules & tracking**:
  - Creature Haunt triggers when put into a graveyard from the battlefield (honoring ability loss on the pre-departure board via `beforeBattlefieldState`); instant/sorcery Haunt triggers when moved to its owner's graveyard on normal resolution (never when countered, fizzled, or redirected away from graveyard).
  - Target announcement (`hauntExileTargetSpec` in `src/engine/zoneTargets.js`) prompts human controllers via `pendingZoneTarget`, selects legal creature targets for engine seats, and removes the trigger cleanly under CR 603.3d when no legal creature exists.
  - Exiled haunting cards carry `haunting: { targetId, targetEnteredAt, targetName, controller }`.
  - Linked departures (`hauntLinkedTriggersForDeparture` in `src/engine/haunt.js` called from `emitPermanentLeft` in `src/engine/events.js`) clear the link whenever the haunted creature leaves the battlefield (e.g. bounce or exile) and stack the haunting card's `"When ... dies"` ability from exile when it goes to a graveyard.
  - Self-death parser exclusion in `hasSelfTrigger` strips `Haunt (...)` reminder text so dying Haunt creatures do not raise duplicate phantom death triggers.
  - Round-trips cleanly across `src/engine/mirror.js` (`viewFor`/`fromView`) and `src/services/scenario.js` (`hauntingTarget`), plus `pendingZoneTarget` capture verification in `src/services/captureEligibility.js`.

### 2. Recover (CR 702.59)
- **Dedicated module**: `src/engine/recover.js`
- **All 7 printed Recover cards supported**:
  - `Garza's Assassin` (`Recover—Pay half your life, rounded up`)
  - `Grim Harvest` (`Recover {2}{B}`)
  - `Icefall` (`Recover {R}{R}`)
  - `Controvert` (`Recover {2}{U}{U}`)
  - `Resize` (`Recover {1}{G}`)
  - `Sun's Bounty` (`Recover {1}{W}`)
  - `Krovikan Rot` (`Recover {1}{B}{B}`)
- **Rules & policy**:
  - Triggers for each Recover card already in a graveyard when another creature is put into its owner's graveyard from the battlefield (never for itself on the same death batch, via `beforeBattlefieldState` check).
  - Stamps `graveyardObjectId` via `rememberGraveyardTarget`; if the card already left the graveyard before resolution, the trigger does nothing (neither returns nor exiles it).
  - Human choice routes through `pendingResolutionChoice` (`resumeKey: 'recover'`) with strict save/reload validation via `expectedRecoverRequest` in `src/services/captureEligibility.js`.
  - Engine/AI policy pays mana when affordable without sacrificing non-Treasure permanents, and pays life for `Garza's Assassin` while staying at a safe buffer (`life >= 12`), otherwise declining and exiling the card.

### 3. Epic (CR 702.50)
- **Dedicated module**: `src/engine/epic.js`
- **All 5 printed Epic spells supported**:
  - `Eternal Dominion` (search target opponent's library for an artifact, creature, enchantment, or land card and put it onto the battlefield)
  - `Enduring Ideal` (search your library for an enchantment card and put it onto the battlefield)
  - `Endless Swarm` (create a 1/1 green Snake creature token for each card in your hand)
  - `Neverending Torment` (search target player's library for X cards, where X is the number of cards in your hand, and exile them)
  - `Undying Flames` (exile cards from top until a nonland card, deal damage equal to its mana value to any target via `resolveUndyingFlames`)
- **Rules & lock**:
  - On normal resolution (never when countered or fizzled), `recordEpicSpell` records an enduring entry in `state.epicSpells` carrying the Epic-stripped card copy (`stripEpicFromCard`).
  - `epicLockReason` is enforced in `printedCastTimingProblem` (`src/engine/castingTiming.js`), `castRestrictionsFor` (`src/engine/statics.js`), `canCastNow`, `dummyAi`, `aiValidation`, `aiExecutor`, and `gemini` (`castLimitNote`), preventing spell casts from all zones while continuing to allow land plays and activated/triggered abilities.
  - At the beginning of each of the caster's upkeeps (`epicTriggersFor` in `src/engine/events.js`), pushes Epic copy triggers onto the stack. Resolving creates a copy without Epic (`withoutEpic: true`) — prompting humans cleanly via `pendingResolutionChoice` (`resumeKey: 'epicCopyTarget'`, validated by `expectedEpicTargetRequest` in `src/services/captureEligibility.js`) or picking valid targets for engine seats.
  - Eliminated seats' Epic records are pruned in `departStampedSeat` (`src/engine/elimination.js`).
  - Round-trips cleanly across `src/engine/mirror.js` (`viewFor`/`fromView`) and `src/services/scenario.js` (`epicSpells`).

## Files Changed
- **New**:
  - `src/engine/haunt.js`
  - `src/engine/recover.js`
  - `src/engine/epic.js`
  - `src/engine/__tests__/edhrec-haunt-recover-epic-561.test.js`
  - `src/engine/__tests__/fixtures/edhrec-haunt-recover-epic-561.json`
  - `docs/milestones/edhrec-haunt-recover-epic-561.md`
- **Modified (minimal hooks)**:
  - `src/engine/abilities.js`
  - `src/engine/abilityTriggers.js`
  - `src/engine/events.js`
  - `src/engine/zoneTargets.js`
  - `src/engine/mutations.js`
  - `src/engine/resolution.js`
  - `src/engine/libraryEntry.js`
  - `src/engine/castingTiming.js`
  - `src/engine/statics.js`
  - `src/engine/elimination.js`
  - `src/services/gemini.js`
  - `src/services/captureEligibility.js`
  - `src/services/scenario.js`
  - `src/services/aiValidation.js`
  - `src/components/Tabletop.jsx`
  - `scripts/lib/deck-source.mjs`
  - `scripts/coverage-report.mjs`

## Verification
- Targeted Vitest run (`--maxWorkers=1`) covering Cluster 561, mirror transposition, capture eligibility/requests, and Cluster 553 (`increment` / `paradigm`).
- ESLint verification across all new and touched JS/JSX files.
