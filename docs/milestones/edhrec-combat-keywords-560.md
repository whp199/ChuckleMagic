# EDHREC Cluster 560 — Provoke, Amplify, Rampage, Poisonous & Absorb

Implemented full engine, four-seat, human-UI, AI-policy, and save/reload support for five combat and creature-entry keywords:

- **Provoke (CR 702.39)** — dedicated module [`src/engine/provoke.js`](../../src/engine/provoke.js)
  - Optional attack trigger targeting a creature the defending player controls (`announcedTriggerSpec` / `zoneTargetCandidates` in `zoneTargets.js`, removing the trigger under CR 603.3d if no legal target exists).
  - On resolution, re-checks `canTarget` (CR 608.2b) so gaining hexproof/shroud/protection fizzles Provoke; human controllers receive a `pendingResolutionChoice` (`resumeKey: 'provoke'`) to untap and force the target to block the provoking creature this combat if able, or decline; survives capture save/reload (`captureEligibility.js`, plus `mustBlockCombatBindings` round-trip in `scenario.js`) and rejects tampered targets.
  - Engine seats rank legal targets (`rankProvokeTargets`) and decline unfavorable untaps (`shouldAiAcceptProvoke`), including when the provoking attacker has left the battlefield before resolution.
  - Binds the creature for **this combat only** via `mustBlockCombatBindings` (`{ attackerId, turn, combat }`) checked by `boundTo` (`src/engine/blockRequirements.js`), cleared in `main2` (`src/services/gameEngine.js`) and cleanup (`src/engine/temporary.js`), and swapped cleanly across all four seats (`mirror.js`).
  - Supports printed Provoke (`Goblin Grappler`, `Deftblade Elite`, `Krosan Vorine`, `Feral Throwback`, `Brontotherium`, `Crested Craghorn`, `Swooping Talon`, `Lowland Tracker`), `Swooping Talon`'s temporary flying loss, `Hunter Sliver`'s global `"All Sliver creatures have provoke."` grant (including Changelings and Isshin stacking), and guards `EVENT_CATALOG.attack.selfMatches` when `event === undefined`.

- **Amplify N (CR 702.38)** — dedicated module [`src/engine/amplify.js`](../../src/engine/amplify.js)
  - As-enters replacement ability (`amplifyOf`, `isAmplifyLine`, `amplifyCandidates`, `aiAmplifyPick`) allowing any number of cards in hand sharing a creature type with the entering creature (including Changeling instants/creatures) to be revealed, entering with `N` `+1/+1` counters per revealed card (applied before CR 614.1c counter replacements like `Doubling Season`).
  - Wired into `enterBattlefield`, `prepareBattlefieldBatch` (`deferredBatch`), and `preflightMutationEntries` (`deferredMutation`) (`src/engine/mutations.js`), with `seedEnterCounters` ignoring Amplify's own reminder text so counters are never double-seeded.
  - Human players pick any subset via `ModalChoiceModal` (`src/components/Tabletop.jsx`) with save/reload (including `deferredEntry`, `deferredBatch`, and `deferredMutation` in `captureEligibility.js`) and tampered-option refusal. Engine seats reveal matching cards while `Embalmed Brawler` respects a low-life threshold.
  - Also adds support for `Canopy Crawler` (pump equal to `+1/+1` counters) and `Daru Stinger` (damage to target attacking or blocking creature equal to `+1/+1` counters).
  - **Honest refusal:** `Ghastly Remains`'s graveyard upkeep trigger (`At the beginning of your upkeep, if this card is in your graveyard, you may pay {B}{B}{B}. If you do, return it to your hand.`) remains unserved (`decisionServedTrigger === false`) because `EVENT_CATALOG.upkeep` only scans the battlefield and command zone.

- **Rampage N (CR 702.23)** — dedicated module [`src/engine/rampage.js`](../../src/engine/rampage.js)
  - Supports all printed Rampage cards (`Varchild's War-Riders`, `Gorilla Berserkers`, `Teeka's Dragon`, `Chromium`, `Craw Giant`, `Wolverine Pack`, `Marhault Elsdragon`, `Aerathi Berserker`, `Horrible Hordes`, `Balduvian War-Makers`, `Hunding Gjornersen`, `Frost Giant`) including semicolon-delimited keyword lines.
  - Triggered on `becomesBlocked`, giving `+N/+N` until end of turn for each live, non-phased-out creature blocking it beyond the first (`resolution.js`).
  - Supports `Rapid Fire` (`BEFORE_BLOCKERS_CAST_TIMING` in `frenzyShape.js`/`castingTiming.js`, conditional `rampage 2` grant only if it doesn't have rampage) and `Gabriel Angelfire`'s upkeep `keywordChoice` granting `rampage 3` until next upkeep (`keywordChoice.js`, surfaced in `hasKeywordWithStatics` and `grantedKeywordsNow` via `nextTurnGrants`).

- **Poisonous N (CR 702.70)** — dedicated module [`src/engine/poisonous.js`](../../src/engine/poisonous.js)
  - Triggered ability on `combatDamageToPlayer` (`events.js`), stacking independently per instance (separate from static Toxic replacement).
  - Supports `Virulent Sliver` (`"All Sliver creatures have poisonous 1."`, across all seats and Changelings) and `Snake Cult Initiation` (`"Enchanted creature has poisonous 3."`), including 10-poison elimination via state-based actions.

- **Absorb N (CR 702.64)** — dedicated module [`src/engine/absorb.js`](../../src/engine/absorb.js)
  - Static damage prevention preventing `N` damage from each combat and noncombat source that would deal damage to the creature (`replacements.js`), collected before `losesAbilities` early skip so Layer 6 grants arriving after an ability loss (`Dress Down` followed by `Lymph Sliver`) still apply.
  - Stacks across multiple `Lymph Sliver` instances (`"All Sliver creatures have absorb 1."`) and honors `"Damage can't be prevented"` (`Everlasting Torment`).

## Verification

- Real Scryfall card fixture in [`src/engine/__tests__/fixtures/edhrec-combat-keywords-560.json`](../../src/engine/__tests__/fixtures/edhrec-combat-keywords-560.json) (51 cards converted via `toEngineCard`).
- Targeted suite run:
  `npx vitest run --maxWorkers=1 src/engine/__tests__/edhrec-combat-keywords-560.test.js src/services/__tests__/state-capture-requests.test.js src/engine/__tests__/s2b-transposition.test.js src/engine/__tests__/edhrec-devour-221.test.js`
  - Result: verified after final edits.
