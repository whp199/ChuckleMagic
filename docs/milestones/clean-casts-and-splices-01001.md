# 0.100.1 — Clean Casts and Splices

A hotfix point release addressing a 0.100.0 crash on untargeted human casts
and commander casts, together with seventeen engine and tabletop fixes found
in the pre-release regression sweep across clusters 559–563 and human play
paths.

## Untargeted and commander casts

- **Null cast-selection crash fixed.** Passing `null` as `addlChoice` into
  `additionalCastCosts`, `validateAdditionalCastPayment`,
  `validateCastCostAtoms`, `castBeheld`, `castBeholdSelection`,
  `castBeholdCandidates`, and `castTargetIdsOf` threw
  `TypeError: Cannot read properties of null (reading 'chosenModes')` on
  untargeted human casts (such as Turn 1 `Island` into `Wayfarer's Bauble`)
  and commander casts. All entry points now normalize null selections cleanly.
- **Untargeted AI Strive casts.** `addStriveCost` now guards `ids` with
  `Array.isArray(ids)`, preventing crashes when an AI `CAST_SPELL` action
  carries `targetCardIds: null`.

## Splicing and interactive resolution

- **Sequential `CostChoiceModal` resets.** Both cast-cost and ability-cost
  `CostChoiceModal` instances now carry step-discriminating React keys so
  splicing targeted or extra-cost cards (`Glacial Ray`, `Blessed Breath`,
  `Goryo's Vengeance`, `Veil of Secrecy`, `Through the Breach`) and
  multi-step additional costs never carry stale `picked` IDs from the prior
  prompt.
- **Interactive spliced spells resolve every part.** Extracted a shared
  resolution request opener (`openResolutionRequest`) in `Tabletop.jsx` and
  preserved accumulated state, deferred host disposal, and resumed splice UI
  requests (`pendingSplice.request`) across `splice.js`, `resolution.js`,
  `libraryEntry.js`, `entryTransactions.js`, and every interactive modal
  completion handler (`cardPick`, `brainstorm`, `reorderTop`, `chooseOne`,
  `payGate`, `mayGate`, `modalChoice`, `keepSacrifice`, `search`,
  `graveyardPick`). Priority and save eligibility gate `pendingSplice.request`
  through the shared `hasPendingSlot` and `canRestorePendingRequests` helpers.
- **Clean recasts and cost reservation.** `spliced`, `beheld`, and
  `beheldSubtype` cast stamps are cleared on cast and zone return
  (`castFaces.js`, `Tabletop.jsx`, `mutations.js`). Host additional costs
  (sacrifices, returns, taps, discards, exiles, and life) are reserved when
  validating splices across human and AI cast paths so the same resource
  cannot pay both host and spliced costs.
- **Parked splice continuations.** `spliceColorChoiceRequest` and
  `expectedEachOpponentTapGoadRequest` initialize and flush
  `payload.continuations`, with defensive guards in `mutations.js`.

## Commanders, mana payment, and attachments

- **`{X}` commanders.** Casting an `{X}` commander from the Command Zone
  (`Old Stickfingers`, `Mikaeus, the Lunarch`, `Gadwick, the Wizened`) now
  opens `ManaPaymentModal` even when non-X mana plus tax is payable, and
  preserves `xValue` on the commander stack item.
- **Offering commanders and cast timing.** Command Zone casts now respect
  `timing.offeringOnly` and `timing.sneakOnly` and support casting Kamigawa
  Patron commanders via Offering (with creature sacrifice and tax-aware mana
  reduction).
- **Accurate `xValue` in `ManaPaymentModal`.** `ManaPaymentModal` emits `0`
  (not default `1`) when `baseCost.x === 0`, and `handleManaPaymentConfirm`
  preserves life-X values (`Toxic Deluge`) while keeping non-X spells at
  `xValue = 0`.
- **Overload flags preserved.** `isOverloaded` and `skipOverload` survive
  through `ManaPaymentModal`, cast-cost prompts, and click-to-target so
  overloaded casts no longer fizzle and "Cast normally" no longer re-prompts.
- **Human-controlled Auras on opponents' creatures.** `SeatLane` keeps the
  player's own Auras and Equipment interactive when fanned out on an
  opponent's permanent so activated abilities such as `Aura swap` (`Arcanum
  Wings`) and `Cage of Hands` can be used from the card menu.

## Rules and four-seat edge cases

- **Behold `chosenType` precision.** `matchesBeholdQuality` now requires a
  type-adding rule (`/is the chosen type in addition to its other types/i`)
  before accepting `card.chosenType`, so permanents like `Cavern of Souls` or
  `Herald's Horn` no longer falsely satisfy Behold costs.
- **Offering cost calculation in Practice AI.** `dummyAi` now passes the raw
  parsed mana cost into `effectiveCost` for Offering candidates instead of
  double-applying board cost reducers and taxes.
- **No-mana-cost free casts.** `canCastNow` now allows no-mana-cost spells
  (`Evermind`) when `Omniscience` or another static/free cast source applies.
- **Epic round-trips and four-seat transposition.** `scenario.js` and
  `epic.js` preserve `sourceName`, `epicId`, `targetSeat`, and stripped Epic
  copies across save/load round-trips; `mirror.js` includes `candidateIds` in
  `SIDE_VALUE_KEYS` so bare seat IDs in `epicCopyTarget` transpose cleanly.

## Validation

The full suite passes 22,551 tests plus one expected failure across 1,160
files. Lint has no errors and one existing hook warning; Vite build and
included-precon checks pass (353 unique cards, zero classified gaps).
Coverage reports against 0.100.0 have zero card or ability regressions across
fixed top 1,000 (995/1,000; 1,822/1,822), top 3,000 (2,906/3,000;
5,748/5,886), presets (547/553; 988/993), and supplied corpus (306/310;
570/583); `src/data/engine-support.json` differs from 0.100.0 only in its
version stamp.

Live Electron smokes against the production bundle verified Turn 1 `Island`
into `Wayfarer's Bauble`, targeted removal (`Swords to Plowshares`), `{X}`
commander casting (`Old Stickfingers`), targeted splicing (`Reach Through
Mists` + `Glacial Ray`), interactive spliced resolution (`Through the Breach`
+ `Glacial Ray`), Commander Offering (`Patron of the Orochi`), `Toxic Deluge`
paid through `ManaPaymentModal` at `X = 4`, and activating a human-controlled
Aura (`Cage of Hands`) attached to an opponent's creature with zero runtime,
page, or application console errors.
