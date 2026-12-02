# EDHREC cluster 562 — Ripple, Offering, Gravestorm, Transfigure, Aura Swap & Fortify

Six classic mechanics and Future Sight / Coldsnap / Fallout oddities implemented with dedicated pure engine modules, thin shared-hub wiring, full 4-seat parity (human, Practice AI, Validator/Executor, Gemini prompt hints), and save/reload state-capture gates:

- **Ripple N (CR 702.60, 6 cards):** `Thrumming Stone` (`Spells you cast have ripple 4.`), `Surging Dementia`, `Surging Aether`, `Surging Flame`, `Surging Sentinels`, and `Surging Might`.
  - `src/engine/ripple.js` adds cast-time trigger generation (`rippleTriggersFor`), static ripple-4 grant detection (`rippleValuesFor` via live battlefield scan + `hasLostAllAbilities`), interactive human prompts (`rippleMay` + `pendingResolutionCast` with `ripple` + `rippleBottomOrder`), and deterministic bottom-of-library ordering without shuffling uncast revealed cards (`resolutionCast.js`).
  - Chained ripple triggers from casting revealed copies push in APNAP order above waiting spells (`finishResolutionCast` + `events.js`).
  - Save/reload validation in `captureEligibility.js` enforces strict equality on `rippleMay`, `pendingResolutionCast.ripple`, and `rippleBottomOrder` (refusing tampered prompts).

- **Offering (CR 702.48, 6 cards):** `Blast-Furnace Hellkite` (`Artifact offering`), `Patron of the Moon` (`Moonfolk offering`), `Patron of the Orochi` (`Snake offering`), `Patron of the Nezumi` (`Rat offering`), `Patron of the Kitsune` (`Fox offering`), and `Patron of the Akki` (`Goblin offering`).
  - `src/engine/offering.js` (with CR 702.48a reduction helpers in leaf `src/engine/offeringReduction.js` so `offeringCandidates` / `offeringAvailable` can default `statics` to `computeStatics(state)` without creating a cycle with `statics.js`) computes type/subtype matching including Changelings (`matchesOfferingType`), instant-speed flash permission while offered (`castingTiming.js`, `rules.js` `offeringOnly`), CR 702.48a mana-cost reduction (`applyOfferingReduction`: matching colored pips reduce matching colored pips; generic and excess colored/hybrid/Phyrexian pips reduce generic mana), and commander-safe AI sacrifice selection (`bestOfferingSacrifice`).
  - Sibling abilities on all six Offering cards also execute end-to-end: `Blast-Furnace Hellkite`'s `Creatures attacking your opponents have double strike.` (`statics.js` `FOE_ATTACKER_GRANT_RE`), `Patron of the Moon`'s `{1}: Put up to two land cards from your hand onto the battlefield tapped.` (`abilities.js` `putLandFromHand` + `resolution.js`), `Patron of the Orochi`'s once-per-turn `{T}: Untap all Forests and all green creatures.` (`abilities.js` `forestsAndGreenCreatures`), `Patron of the Nezumi`'s opponent-graveyard permanent trigger (`events.js` `observesDies` + `abilityTriggers.js` `ownerOf` + `abilities.js` `subjectOwner`), plus `Patron of the Kitsune` and `Patron of the Akki`.
  - Wired across `Tabletop.jsx` (Offering modal + sacrifice picker + `effectiveCost`), `priority.js` (`respondableOptions`), `dummyAi.js` (`candidates`, `additionalCastPlans`, `responseCastChoices`), `aiValidation.js`, `aiExecutor.js`, and `gemini.js`.

- **Gravestorm (CR 702.69, 3 cards):** `Bitter Ordeal`, `Ominous Harvest`, and `Follow the Bodies`.
  - `src/engine/gravestorm.js` reads turn-scoped `permanentsToGraveyardThisTurn` (incremented whenever a permanent leaves a battlefield into a graveyard in `events.js:emitPermanentLeft`, cleared on turn advance in `gameEngine.js`, and preserved cleanly across `mirror.js` and `scenario.js`).
  - `copyTriggerResolution.js`, `captureEligibility.js`, and `scripts/coverage-report.mjs` serve Gravestorm copy targets (allowing new target selection for each copy) and `Bitter Ordeal`'s `Search target player's library for a card and exile it. Then that player shuffles.` (`resolution.js` `spec.library === 'targetPlayer'`).

- **Transfigure (CR 702.71, `Fleshwrither`):** `src/engine/transfigure.js` parses `Transfigure {cost}` into a sorcery-speed `{cost}, Sacrifice this creature` search for a creature card with the same mana value (`mvExact: 'X', mvFromSacrifice: 0`), with AI worth policy (`aiTransfigureWorth`) requiring strictly greater total stats in the library.

- **Aura Swap (CR 702.65, `Arcanum Wings`):** `src/engine/auraSwap.js` parses `Aura swap {cost}`, exchanges the attached Aura with an Aura card in hand that can legally enchant the same host (`canEnchant`), moves both in one transaction (`auraAttachment` passed on `MOVE_CARD` to avoid spurious `auraEntry` prompts for human seats), supports human prompt save/reload (`expectedAuraSwapRequest`), and picks strictly dearer legal Auras for AI (`bestAuraSwapCard`).

- **Fortify (CR 702.67, `Darksteel Garrison`, `C.A.M.P.`):**
  - `src/engine/fortify.js` enforces sorcery-speed own-land targeting (`fortifyActivationError`, `sequencedTargets.js`), battlefield attachment (`ATTACH_FORTIFICATION` in `mutations.js`), copy target timestamp updates (`copyTargets.js` `equipTargetEnteredAt` for `'fortify'`), and SBA unattaching via `equipment.js:sweepOrphanedEquipment` / `fortifyUnattachReason` (host leaves, host stops being a land, Fortification becomes a creature per CR 301.6, or host gains protection).
  - `statics.js` grants `Fortified land has <keyword>` (`Darksteel Garrison` indestructible) before creature-only attach returns and claims it in `staticClauseServed`.
  - `tappedTriggerShape.js`, `tappedTriggers.js`, `events.js`, `mutations.js`, `resolution.js`, `Tabletop.jsx`, and `aiExecutor.js` record and resolve both `Whenever fortified land becomes tapped...` (`Darksteel Garrison`) and `Whenever fortified land is tapped for mana...` (`C.A.M.P.` + `PREDEFINED_TOKENS.junk` + `manaProducedColors` color-share check).

## Coverage Summary
All 19 Cluster 562 cards were audited offline against real Scryfall objects via `classifyPerAbility` (`scripts/coverage-report.mjs`): **19/19 cards** and **29/29 printed non-property abilities** are served cleanly without unparsed fallbacks (`Thrumming Stone`'s static grant is claimed as a cast/grant property with 0 unserved lines).

## Focused Verification
- `npx vitest run --maxWorkers=1 src/engine/__tests__/edhrec-ripple-offering-562.test.js`
- Related hub regression suites verified with `--maxWorkers=1` (`edhrec-emerge-245.test.js`, `edhrec-storm.test.js`, `q3-equipment.test.js`).
