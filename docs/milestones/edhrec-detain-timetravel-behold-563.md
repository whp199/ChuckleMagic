# EDHREC Cluster 563 — Detain, Time Travel & Behold

## Goal

Implement three EDHREC mechanics with dedicated engine modules, thin hub hooks, human + practice AI + validator + executor + model prompt + 4-seat mirror + save/reload support, and honest compiler refusals for unimplemented sibling clauses:

- **Detain (CR 701.29)**: `src/engine/detain.js`
- **Time Travel (CR 701.54)**: `src/engine/timeTravel.js`
- **Behold (CR 701.62)**: `src/engine/behold.js`

## Design & Architecture

### 1. Detain (`src/engine/detain.js`)
- Stamps each detention onto `card.detains` as `{ controller, expiresAtTurn, sourceId?, sourceName? }` using `windowExpiry(state, detainer, 'endOfNextTurn')`.
- **Duration & cleanup**:
  - `activeDetains(state, card)` filters stamps where `turnOrdinal(state) < expiresAtTurn` and `!isEliminated(state, d.controller)`.
  - `src/services/gameEngine.js` clears expired `card.detains` on turn wrap (`nextOrdinal`), and `src/engine/elimination.js` strips stamps whose `controller === seat` when a detaining player leaves the game (CR 800.4).
  - `src/engine/mutations.js` clears `detains` on zone transitions; `src/services/scenario.js` serializes and restores `card.detains`.
  - `src/engine/mirror.js` automatically remaps `controller` inside `card.detains` across 4-seat views (`SIDE_VALUE_KEYS`).
- **Rule enforcement (CR 701.29a)**:
  - `src/engine/statics.js` reads `activeDetains(state, card)` to apply `cantAttack`, `cantBlock`, `detained: true`, and `activationProhibitedBy` (`scope: 'all'`), blocking all activated abilities including mana abilities (`getManaProduction`) and planeswalker loyalty abilities (`validateAiAction`).
  - `src/services/gemini.js` annotates detained permanents with `DETAINED (can't attack, block, or activate abilities including mana abilities)`.
- **Compiler & targeting**:
  - `src/engine/abilities.js` compiles targeted single detain (`detain`), multi-target `detain up to N target ... your opponents control` (`fixedTargets` with `action: 'detain'` executed in `src/engine/resolution.js`), `detainAll` (`Lavinia of the Tenth`, nonland permanents opponents control with MV 4 or less), and `Tax Collector` modal (`tempSpellTax` + `detain`). `src/engine/polarity.js` classifies detain effects as `POLARITY.HARM`.

### 2. Time Travel (`src/engine/timeTravel.js`)
- `timeTravelCandidates(state, controller)` collects every suspended card owned by `controller` in exile plus every phased-in permanent controlled by `controller` with at least one time counter.
- **Human & AI choice**:
  - Emits sequential `TIME_TRAVEL` mutations (`count` / `times` loop in `toMutations`).
  - For AI seats, `aiTimeTravelDecisions` removes 1 time counter from suspended cards in exile and impending/`no time counters` permanents, and adds 1 time counter to counter-scaling permanents such as `Rotating Fireplace`.
  - For human seats, `TIME_TRAVEL` parks a per-object `pendingResolutionChoice` (`resumeKey: 'timeTravel'`, `'Add a time counter'` / `'Remove a time counter'` / `'Do nothing'`), applying each pass's counter adjustments together via `timeTravelDecisionPlan` and resuming `continuations` in `src/engine/mutations.js`.
  - Removing the last time counter from a suspended card triggers its suspend free-cast trigger cleanly.
  - Supports save/reload (`src/engine/resumers.js`, `src/services/captureEligibility.js` via strict `expectedTimeTravelRequest` comparison).
- **Card-specific support**:
  - `The Tenth Doctor` (`Allons-y!` -> `EXILE_UNTIL_NONLAND_SUSPEND`, `Timey-Wimey` -> `time travel three times`), `The Parting of the Ways` (Chapter I -> `EXILE_TOP_MV_SUSPEND`, Chapter II -> `time travel, then time travel`), `Rotating Fireplace` (`{T}: Add an amount of {C} equal to the number of time counters on this artifact`), and `gainedSuspend` persistence across `suspend.js`, `mutations.js`, `gameEngine.js`, and `scenario.js`.

### 3. Behold (`src/engine/behold.js`)
- Leaf module (`./seats` only, zero import cycles) implementing `parseBeholdQuality`, `matchesBeholdQuality` (battlefield + hand, creature & planeswalker subtypes, Changeling creature-subtype matching while excluding planeswalker subtypes such as `Jace`), `beholdCandidates`, `beholdPick`, `printedFlashBehold`, `beholdLandClause`, `beholdLandSatisfied`, `soleBeholdGate`, `beholdGateRequest`, `expectedBeholdGateRequest`, and `aiBeholdGatePick`.
- **Cast-time & resolution paths**:
  - Additional costs in `src/engine/abilities.js`: mandatory `behold <subtype> and exile it`, binary `behold <subtype> or pay {N}`, optional `you may behold <subtype>`, and flash behold (`src/engine/castingTiming.js` `requiredFlashBehold` + `canCastAtInstantSpeed`).
  - Linked cast exile (`behold <subtype> and exile it`) reuses `exileCostLink` / `castCostExile` across `src/engine/aiExecutor.js`, `src/components/Tabletop.jsx`, `src/engine/mutations.js`, and `src/services/scenario.js`, returning the exiled card to its owner's hand on LTB via `returnLinkedCastExile`.
  - Spell/ETB stamps: `src/engine/bargain.js` (`castBeheld`) stamps `beheld`, `beheldSubtype`, and `additionalCostPaid` at cast time; `mutations.js` `freshOnEntry` clears `beheld` / `beheldSubtype` on non-cast re-entry; `src/engine/counterTax.js` reads `altTax.beheld` for `Dispelling Exhale`; `fightSpellShape` / `fight.js` runs conditional beheld riders (`Piercing Exhale`).
  - Resolution/trigger `beholdGate` (`Sarkhan, Dragon Ascendant`) parks `pendingResolutionChoice` (`resumeKey: 'beholdGate'`) with strict `captureEligibility.js` validation; Sarkhan's Dragon-ETB trigger grants temporary `Dragon` subtype + `flying` (`selfTempGrant`), with an `etb` subtype qualifier check added in `src/engine/abilityTriggers.js`.
  - As-enters behold land (`Theorist's Sanctum`) evaluated in `src/engine/landEntry.js`.
  - Supporting clauses: `Lys Alana Dignitary` graveyard Elf mana gate (`abilityCosts.js`, `statics.js`, `rules.js`) and `Soulbright Seeker` 3rd-resolution mana bonus (`nthResolution` extended to activated abilities in `abilities.js`, `nthResolution.js`, `resolution.js`).

## Cards Served vs. Honestly Refused

- **Detain (12 served)**: `Lavinia of the Tenth`, `Tax Collector`, `Martial Law`, `Azorius Arrester`, `Lyev Skyknight`, `Inaction Injunction`, `Azorius Justiciar`, `Archon of the Triumvirate`, `New Prahv Guildmage`, `Lyev Decree`, `Soulsworn Spirit`, `Isperia's Skywatch`.
- **Time Travel (6 fully served, 3 refused/partial)**:
  - Served: `The Tenth Doctor`, `Time Beetle`, `Wibbly-wobbly, Timey-wimey`, `Rotating Fireplace`, `All of History, All at Once`, `The Parting of the Ways`.
  - Honestly unserved lines: `The Girl in the Fireplace` (horsemanship / horse token trigger), `The Wedding of River Song` (multiplayer hand suspend), `Coward // Killer` (Killer's conditional Coward attack trigger / static).
- **Behold (18 fully served, 1 partial, 4 refused)**:
  - Served: `Champions of the Perfect`, `Champion of the Path`, `Champions of the Shoal`, `Champion of the Clachan`, `Sarkhan, Dragon Ascendant`, `Theorist's Sanctum`, `Lys Alana Dignitary`, `Countersculpt`, `Silvergill Mentor`, `Soulbright Seeker`, `Mudbutton Cursetosser`, `Caustic Exhale`, `Kinsbaile Aspirant`, `Dispelling Exhale`, `Piercing Exhale`, `Osseous Exhale`, `Hyperion's Atomic Vision`, `Molten Exhale`.
  - Partially served: `Champion of the Weird` (behold-and-exile + LTB return served; `Blight 2` left unparsed).
  - Honestly refused: `Hulk's Thunderclap` (conditional 3rd target when additional cost paid), `Elven Passage` (search + trailing `behold ... untap that land`), `Celestial Reunion` (cast-time type choice + multi-behold + conditional battlefield put), `Kindle the Inner Flame` (`Flashback—{1}{R}, Behold three Elementals`).

## Verification

Focused Vitest run (`--maxWorkers=1`):

```bash
npx vitest run --maxWorkers=1 \
  src/engine/__tests__/edhrec-detain-timetravel-behold-563.test.js \
  src/engine/__tests__/s2b-transposition.test.js \
  src/engine/__tests__/edhrec-host-locks-251.test.js \
  src/engine/__tests__/edhrec-next-cast-270.test.js
```

Result: 4 test files passed, 75/75 tests passed (`edhrec-detain-timetravel-behold-563.test.js`: 25, `edhrec-next-cast-270.test.js`: 14, `edhrec-host-locks-251.test.js`: 10, `s2b-transposition.test.js`: 26).
