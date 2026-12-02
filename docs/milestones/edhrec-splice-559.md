# EDHREC cluster 559 — Splice (CR 702.47)

Implemented `Splice onto Arcane` and `Splice onto instant or sorcery` across the
30 Commander-legal splice cards in the Scryfall pool, together with
`Minamo's Meddling` and spell-cost/resolution enforcement.

## Cards Served (26 of 30 Splice Cards + `Minamo's Meddling`)

- **Arcane & Instant/Sorcery Splice served (26):**
  Blessed Breath, Consuming Vortex, Dampen Thought, Desperate Ritual, Everdream,
  Evermind, Fell Beast's Shriek, Glacial Ray, Goryo's Vengeance, Hideous
  Laughter, Horobi's Whisper, Hundred-Talon Strike, Into the Fray, Kodama's
  Might, Lifted by Clouds, Psychic Puppetry, Roar of Jukai, Shifting Borders,
  Soulless Revival, Spiritual Visit, Splicer's Skill, Through the Breach,
  Torrent of Stone, Veil of Secrecy, Vital Surge, Wear Away.
- **Additional companion interaction served:**
  Minamo's Meddling (`Counter target spell. That spell's controller reveals their
  hand, then discards each card with the same name as a card spliced onto that
  spell.`).
- **Honestly Refused (4 splice cards):**
  Overblaze (damage-doubling replacement effect on arbitrary permanent), Reweave
  (sacrifice-and-cascade library polymorphism), Candles' Glow (next-N damage
  prevention shield with life gain equal to prevented amount), and Strange
  Inversion (power/toughness switch until end of turn). Each parses its splice
  cost cleanly, but `spliceableCardSupported` refuses them because their printed
  spell effects are not yet compiled/executed.

## Architecture

- **`src/engine/spliceShape.js` (leaf):**
  - `parseSpliceSpec`, `isSpliceLine`, `hasSplice`, `canSpliceOntoSpell` (CR 702.47a/b host matching, face-down/self exclusion, unsupported cost rejection),
  - Supports mana costs and non-mana splice costs: sacrifice permanents, return colored/typed permanent to hand, tap untapped colored creature, exile cards from graveyard, discard cards, pay life, opponent gains life,
  - `hasUnpayableManaCost` (`Evermind`), blocking normal casts when no free/alternative permission applies,
  - `soleEachOpponentTapGoad` (`Fell Beast's Shriek`).
- **`src/engine/splice.js`:**
  - Casting-time planning & validation (`normalizeSplices`, `spliceManaCost`, `validateAndPlanSplices`, `spliceCostMutations`, `stackSplicedRecords`) ensuring distinct cards in hand, legal splice targets per part, and non-overlapping mana/sacrifice/tap/exile/discard resource reservations,
  - Ordered resolution (`resolveSpliceItem`, `advanceSpliceFrom`, `resumePendingSplice`): host resolves first, then each spliced card in chosen order; CR 608.2b combined target check (whole spell fizzles when all combined targets are illegal; individual targeted parts skip cleanly when all of their own targets become illegal); host disposed once on completion, while spliced cards remain in hand,
  - Serializable resolution resumers `'eachOpponentTapGoad'` (`Fell Beast's Shriek`) and `'spliceChoice'` (`Blessed Breath` protection color choice inside splice),
  - Practice AI splice planner `chooseAiSplices` and Gemini prompt hints `geminiSpliceRows`.
- **Thin hub hooks:**
  - `src/engine/abilities.js` + `src/engine/effects.js`: Veil of Secrecy, Into the Fray, Shifting Borders, Roar of Jukai, Fell Beast's Shriek, Minamo's Meddling, Goryo's Vengeance (`legendary creature`, haste, end-step exile), and Soulless Revival pre-targeted return.
  - `src/engine/abilityCosts.js`: color-filtered `tapOther` candidates (`Hundred-Talon Strike`).
  - `src/engine/mutations.js`: `ctx.deferSpellDisposal` guard, `Minamo's Meddling` `discardSpliced` hand reveal/discard on `COUNTER_STACK_ITEM`, and copying `spliced` on `COPY_SPELL`.
  - `src/engine/resolution.js`, `src/engine/resumers.js`, `src/engine/resolutionChoices.js`: dispatch `item.spliced`, `exchangeControl` fixedTargets, `soleEachOpponentTapGoad`, `spliceColorChoiceRequest`, and idle splice resumption.
  - `src/services/rules.js`, `src/services/aiValidation.js`, `src/engine/aiExecutor.js`, `src/services/dummyAi.js`, `src/services/gemini.js`: nonexistent-cost refusal (`Evermind`), splice mana/non-mana costs before reducers, stack stamping, Practice AI planning, and model seat prompts.
  - `src/services/captureEligibility.js` & `src/services/scenario.js`: round-trip `spliced` on stack items and refuse altered `'eachOpponentTapGoad'` or `'spliceChoice'` capture requests.
  - `src/components/Tabletop.jsx`: reuses `CostChoiceModal` (`mode: 'splice'` / `'spliceCost'`) for human splice selection, targeting, and non-mana splice costs plus `pendingSplice` continuation after UI resolution prompts.
  - `scripts/coverage-report.mjs`: credits `soleEachOpponentTapGoad` in the spell decision rung while keeping unsupported splice cards uncredited.
