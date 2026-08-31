<!--
0.6.3 H7 — the adversarial verification brief for the `damage` atom, saved
verbatim into the repo.

Why this file exists: the pass that produced it ran locally, in a workflow whose
transcript lives outside the repository and cannot be resumed from another
session or another machine. Recording a run id would have handed the next reader
a dead pointer. This is the substance instead.

What was ACTED ON at the time (0.6.3 H7a):
  * the target spec was taken back out of TARGETING_KINDS
  * DAMAGE_CREATURE stopped destroying non-creature permanents
  * `scripts/coverage-report.mjs` stopped manufacturing a target the game never
    supplies (this brief's MISS 3)

What is NOT yet done is in section 1 (the emitter's B1/B3/B5/B6 branches) and in
the E7b finding — both are carried as follow-ups in docs/milestones/granted-keywords-063.md.
Read those two as the live worklist; the rest of this document is the record of
how it was measured.
-->

I have everything measured. Writing the brief.

---

# 0.6.3 H7 — FINAL DESIGN BRIEF: `damage` goes where the card points it

## 0. Provenance, and who I side with

**Every party ran code, and so did I. I side with all three adversarial verdicts: designs A and B are sound, design C as shipped is refuted.** I reproduced their central claims independently and found no measurement error in any of the three. Where they disagree with each other it is because they ran different commits, and I say so below.

**HEAD moved twice during this pass.** The brief was written against the base; the interim commit ("H7 — damage goes where the card points it", designs A+B+C) and the shipped fix ("H7a — only a phrase that says target may consume a target") have both landed. My exports: `<scratchpad>/syn/head` and `<scratchpad>/syn/base` = `git archive` of the shipped fix and of the base, each with a `node_modules` symlink and `cacheDir` pinned into its own tree (`vite.config.js:12`). `git status --porcelain` on the repo is empty; **I edited nothing in the working tree.**

Corpora: 42 hand-picked cards (0 missing) for end-to-end drives, and a **wide sweep of 2625 commander-legal cards** matching Scryfall `o:"damage to" legal:commander -is:digital` → 5308 compiled abilities, **1463 damage atoms, 838 whose phrase contains the word `target`**.

Gates at the shipped fix, my run: `npx vitest run` → **112 files, 1750 passed + 1 expected fail**; `npx eslint src electron scripts` → **0 errors, 2 intentional warnings** (`Tabletop.jsx:920`, `:1040`). **Every defect below is invisible to both gates.**

**One correction to the evasion verdict, which ran the interim commit and not the shipped fix:** its BREAK 4 (Smash to Smithereens firing `DAMAGE_CREATURE` at the artifact it just destroyed; Star of Extinction's 20-point sweep aimed at one clicked land) **is fixed by H7a's word test.** Measured at HEAD, `Smash to Smithereens` `toMutations('TID')` = `[{"MOVE_CARD","cardId":"TID","to":"graveyard"}]` — the 3 damage is now *dropped*, not misaimed. Both states are wrong; the new one is less dangerous. The brief below assumes the shipped fix.

**The corrected census is 12 target-word rows on 12 cards in the shipped decks, not 10/10.** The brief's list missed the two modal rows (`Rip Apart`, `Boros Charm`), which live in `ability.modes[j].effects` and are reached by `modalMutations` (`abilities.js:1409`), not `ability.effects`. And the brief's "Desert names a CREATURE and hits a FACE" is **stale** — H6b's unparsed-sibling guard (`abilities.js:3284`) already emptied it at the base. Desert's real problem is now the opposite one, §2.

---

## 1. The emitter — exact `case 'damage':` body, in test order

Anchor: `src/engine/abilities.js`, `case 'damage':` (line **3569** at the shipped fix; **quote the anchor, not the number** — it was 3532 at the base and the lead engineer is editing this file). The switch head guard is `export const toMutations = (ability, ctx = {}) =>` at `:3285` with `const { controller = 'player', sourceCard = null, targetId = null, state = null } = ctx;` at `:3286`.

Branches in the order they must be tested. **B0–B2 and B7–B9 exist and ship today; B3, B4, B6, B8, B10 are the H7 delta.**

```js
case 'damage': {
  // ── B0  0.6.2 audit — a non-numeric amount is not a mutation.  [SHIPPED :3579]
  //     "deals X damage to any target, where X is the number of Dragons you
  //      control"  — Scourge of Valkas
  if (!Number.isFinite(Number(e.amount))) break;

  // ── B1  NEW — normalise the phrase ONCE, and strip the artifact a GRANTED
  //     quoted ability leaves on it. The parser hands the atom the closing
  //     quote of the granted text, and every anchored test below then fails.
  //     "…creates a 0/1 Wizard token with \"Whenever you cast a noncreature
  //      spell, this token deals 1 damage to each opponent.\""  — Circle of Power
  //     Measured: 10 atoms in the wide corpus are lost to this alone
  //     (`each opponent."` ×5, `you."` ×3, `target player."` ×1,
  //      `defending player."` ×1).
  const phrase = String(e.target || '').trim().replace(/[."'\s]+$/, '');

  // ── B2  0.6.2 G3 — "itself" is the SOURCE PERMANENT.  [SHIPPED :3586]
  //     "Whenever Vrondiss … deals 1 damage to itself"  — Vrondiss, Rage of Ancients
  //     Must stay ABOVE every target branch: `e.target` is a subject phrase,
  //     and a self-reference fills it.
  if (/^(itself|himself|herself|themselves)$/i.test(phrase)) {
    if (sourceCard?.instanceId)
      out.push({ type: 'DAMAGE_CREATURE', cardId: sourceCard.instanceId, amount: e.amount });
    break;
  }

  // ── B3  NEW — "each player" is TWO faces, not one.
  //     "Flame Rift deals 4 damage to each player."  — Flame Rift
  //     Shipped and baseline BOTH emit only `CHANGE_LIFE target:'ai'`, so the
  //     caster has never taken its own Flame Rift. This is the one shape with
  //     no other half to drop, so delivering it whole is complete and correct.
  if (/^each player$/i.test(phrase)) {
    out.push({ type: 'CHANGE_LIFE', target: controller, amount: -e.amount });
    out.push({ type: 'CHANGE_LIFE', target: opponent,   amount: -e.amount });
    break;
  }

  // ── B4  OWN face.  [SHIPPED, folded into FACE_PHRASE :3617]
  //     "{T}, Pay 1 life: Add {B}."  → "Llanowar Wastes deals 1 damage to you"
  //     14 rows in the shipped decks — the painlands and all 8 Talismans.
  //     `its controller` is REMOVED from this branch: see B6.
  if (/^you$/i.test(phrase)) {
    out.push({ type: 'CHANGE_LIFE', target: controller, amount: -e.amount });
    break;
  }

  // ── B5  OPPONENT face — a CLOSED, ANCHORED list.  [SHIPPED :3616-3621]
  //     "…deals 1 damage to each opponent"          — Tectonic Giant
  //     "…deals 3 damage to that player"            — Thunderbreak Regent
  //     "…deals 1 damage to target opponent or planeswalker"
  //                                                  — Theater of Horrors
  //     The anchors are load-bearing: they are what keeps Demanding Dragon's
  //     "target opponent UNLESS that player sacrifices a creature of their
  //     choice" out — the unless-clause is the half this rung would swallow
  //     (0.6.2 G8 whole-refusal).
  //     NEW additions, each a single recipient a heads-up game can name:
  //       "defending player"                        — Simian Sling, Commander Mustard
  //       "the player or planeswalker it's attacking"        — Hellrider
  //       "the player or planeswalker that creature is attacking"
  //     and an optional "up to one/two " prefix, which is why
  //     Chandra, Dressed to Kill's "up to one target player or planeswalker"
  //     currently escapes this branch and reaches B10 (§2, BREAK 1).
  if (/^(up to (one|two|three) )?(each opponent|that player|target opponent|target player|defending player|the player or planeswalker (it's|that creature is) attacking)( or planeswalker)?$/i
        .test(phrase)) {
    out.push({ type: 'CHANGE_LIFE', target: opponent, amount: -e.amount });
    break;
  }

  // ── B6  NEW — a REFERENT phrase names a player this rung cannot identify.
  //     Refuse, explicitly, rather than guessing a side.
  //     "Whenever an opponent draws a card, this creature deals 1 damage to
  //      them."                                      — Razorkin Needlehead
  //     "Whenever another creature enters, this creature deals 1 damage to
  //      that creature's controller."                — Rampaging Ferocidon
  //     "…deals 2 damage to that permanent's controller."  — Cindervines
  //     "…deals 3 damage to that artifact's controller."   — Smash to Smithereens
  //     The referent is EITHER side depending on the trigger subject, and
  //     `toMutations` is not given the subject. the base sent all of them to
  //     the CONTROLLER unconditionally (wrong half the time); guessing
  //     `opponent` instead would be wrong the other half. 22 atoms.
  if (/^(them|it|its controller|that (creature|permanent|artifact|land|spell)'s controller|the player)$/i
        .test(phrase)) break;

  // ── B7  0.6.3 H7a word test — only a phrase that SAYS "target" may consume
  //     a target id.  [SHIPPED :3630]  Same predicate, same reason, as the
  //     `counter` atom at :3653.
  //     "Blasphemous Act deals 13 damage to each creature."  — without this
  //     the 13 lands on whichever id happened to ride the stack item.
  if (!/\btarget\b/i.test(phrase)) break;

  // ── B8  NEW — a phrase containing "target" that is still NOT one hit.
  //     A single-targetId stack item cannot express any of these, and
  //     delivering one of N halves is the 0.6.0 E5 half-resolution.
  //     "…deals 1 damage to each of up to two target creatures"  — Dual Shot
  //     "…deals 2 damage to each attacking or blocking creature target player
  //      controls"                                   — Brigid, Hero of Kinsbaile
  //     "…deals 3 damage to each tapped creature target player controls"
  //                                                  — Rowan Kenrith
  //     "…deals X damage to any other target AND X damage to itself"
  //                                                  — Self-Destruct
  //     "…deals 4 damage to target creature you don't control AND 2 damage to
  //      target creature you control"                — Reckless Rage
  //     Measured: 35 `each`-carrying + 40 multi-clause atoms reach B10 today.
  if (/\beach\b/i.test(phrase)) break;
  if (/\band\b[^.]*\bdamage\b/i.test(phrase) || /\band\/or\b/i.test(phrase)) break;

  // ── B9  0.6.3 H7 — require an id.  [SHIPPED :3633]
  //     "This creature deals 1 damage to any target."  — Shivan Hellkite
  //     THIS is design (B), and it is the whole of the strict improvement:
  //     382 cards stop burning their own controller.
  if (!targetId) break;

  // ── B10  AIM IT.  [SHIPPED :3634]
  //     "Bituminous Blast deals 4 damage to target creature."
  //     `sourceName` is what makes the applier log say the card's name rather
  //     than "An effect" (mutations.js:735).
  out.push({ type: 'DAMAGE_CREATURE', cardId: targetId, amount: e.amount,
             sourceName: sourceCard?.name });
  break;
}
```

### The load-bearing companion change, and it is NOT in this file

`DAMAGE_CREATURE` has **no type check**. `mutations.js:721` finds its victim by a bare `instanceId` scan over both battlefields:

```js
const targetInfo = ['playerBattlefield', 'aiBattlefield']
  .flatMap(k => (updated[k] || []).map(c => ({ c, k })))
  .find(x => x.c.instanceId === mut.cardId);
```

and `mutations.js:733` asks `getStats` for a toughness. `services/rules.js:64 getStats` returns `{power: 0, toughness: 0}` for any card with no printed P/T, so the lethal test at `mutations.js:742` — `if ((Number.isFinite(tough) && marked >= tough) || deathtouch)` — is `N >= 0`, **always true**. My measurement, each victim alone on the battlefield (`<scratchpad>/p1.out`):

```
Legendary Planeswalker — Liliana   amt=1 -> GONE grave=Liliana Vess
   log: ["\"Probe\" deals 1 damage to \"Liliana Vess\".",
         "\"Liliana Vess\" dies and moves to AI's Graveyard."]   ← she had 5 loyalty
Artifact (Sol Ring)                amt=1 -> GONE
Basic Land — Forest                amt=1 -> GONE
Enchantment (Rhystic Study)        amt=1 -> GONE
Creature — Bear 2/2                amt=1 -> ALIVE marked=1        ← the only correct row
```

**Add a creature guard to the applier, not to the emitter.** `toMutations` destructures `state = null` (`abilities.js:3286`) and most callers pass nothing, so a type-check there would silently refuse everything whenever state is absent. The applier already holds the real board. One line after `:724`:

```js
if (!String(victim.typeLine || '').toLowerCase().includes('creature')) break;
```

This protects every present and future caller at the one place that cannot drift. It is safe for both existing emitters: E7b's option list is already creature-filtered (`resolution.js:607`), and the `itself` arm always names a creature.

---

## 2. The refusal — exact predicate, and the regression set it must not touch

**The refusal is B9: `if (!targetId) break;`, guarded by B7's word test `if (!/\btarget\b/i.test(phrase)) break;`.** It is the same predicate the `counter` atom uses at `abilities.js:3653` (`if (/\btarget\b/i.test(e.target || '') && !targetId) break;`) and for the same stated reason — `e.target` holds the subject *phrase*, and a self-reference fills it too.

**Measured effect of the refusal alone, wide corpus, the base → the shipped fix:**

| | cards |
|---|---|
| Face hit removed, base target was the **controller** — a self-burn, deserved | **382** |
| Face hit removed, base target was the **opponent** — directionally right, **a loss** | **97** |

The 382 is design (B) paying off. The 97 is the cost, and §6 accounts for it.

### The non-target regression set — verified byte-identical

`toMutations` output, `hasTargetedEffect`, and `triggerTargetSpec` are **identical at the base and the shipped fix** for every row below (`<scratchpad>/sweep-base.json` vs `sweep-head.json`, keyed on `name|abilityIndex`):

- **The painlands — 6 cards.** Llanowar Wastes, Yavimaya Coast, Underground River, Battlefield Forge, Caves of Koilos, Sulfurous Springs. Phrase `you`, shape `siblings:["mana","damage"]`, `[{"CHANGE_LIFE","target":"player","amount":-1}]`.
- **The Talismans — 8 cards.** Indulgence, Dominance, Hierarchy, Progress, Creativity, Curiosity, Conviction (+ Impulse). Same shape. **This is the largest damage block in the shipped decks and the one the refusal most obviously must not break.** B4 (`^you$`) is what protects it; B7's word test protects it a second time.
- **`itself` — Vrondiss, Rage of Ancients.** `[{"DAMAGE_CREATURE","cardId":"probe_1174","amount":1}]`, and `hasTargetedEffect` stays **false** so the dice trigger still fires inline. This is the 0.6.2 G3 milestone and it is the single most fragile thing here: `hasTargetedEffect` (`abilities.js:3140`) was taught to ask the builder specifically to save it. Measured `hasTargetedEffect true→false: 0 cards` across 2625 — nothing that fired inline stopped.
- **`each opponent` — Tectonic Giant, Knight Paladin, Reaver Titan.** `CHANGE_LIFE target:'ai'`.
- **`that player` — Thunderbreak Regent.** `[{"CHANGE_LIFE","target":"ai","amount":-3}]`.

**The one intended change in this set:** Blasphemous Act `each creature` 13 goes `[{"CHANGE_LIFE","target":"player","amount":-13}]` → `[]`. A board wipe that dealt 13 to its own caster now deals nothing. Same for Piru, the Volatile (`each nonlegendary creature`, 7).

---

## 3. The spec — what may join `TARGETING_KINDS`, and what must not be offered

**Verdict on design C: `damage` may stay in `TARGETING_KINDS` (`abilities.js:2643`), but the builder as shipped is too permissive and three of the eight readers still ask the raw table.**

### 3a. What the builder must decline, beyond what it declines today

Shipped builder, `abilities.js:2664-2670`:
```js
damage: (e) => {
  const phrase = String(e.target || '').trim();
  if (!/\btarget\b/i.test(phrase)) return null;
  if (/^any target/i.test(phrase)) return null;
  if (/^target (opponent|player)\b/i.test(phrase)) return null;
  return specFor(e);
}
```

Four more refusals are required. **Each corresponds to a shape the engine cannot deliver, and the rule is: if the engine cannot deliver a shape, it must not be offered.**

**(i) `any target` — the anchor is wrong.** `^any target` does not match `"any other target and X damage to itself, where X is its power"` (**Self-Destruct**). Measured at HEAD: `compiledSpellTargetSpec` = that phrase, and because `legalForFilter` finds no type word it falls to `abilities.js:2702 if (types.length === 0) return true;` — **every permanent is legal**:
```
## Self-Destruct spec = {"hint":"any other target and X damage to itself, where X is its power"}

   legal = ["My Bear","My Sol Ring","My Forest","Opp Bear","Liliana, Dreadhorde General","Opp Sol Ring"]
   toMutations(OPPBEAR) = []
```
Use `/\bany (other )?target\b/i`, and add an explicit no-type-word refusal: `if (!TYPES.some(t => phrase.includes(t))) return null;`.

**(ii) A phrase whose type list admits a PLANESWALKER must not offer one.** There is **no loyalty mutation anywhere**: `grep -ni "loyalty\|planeswalker" src/engine/mutations.js` returns only the `withStartingLoyalty` import (`:14`), the entry stamp (`:106`), and a type-word list (`:877`). `damagePlaneswalker` (`planeswalkers.js:96`) has exactly one caller, `applyWalkerDamage` at `Tabletop.jsx:4754`, fed only by `services/combat.js:275,310,439` — combat-only, and in a React component, not in the mutation vocabulary. `REMOVE_COUNTER{counterType:'loyalty'}` is not a substitute; measured:
```
REMOVE_COUNTER loyalty 5 of 5 -> [{"n":"Liliana Vess","counters":{}}] grave= []
  after runStateBasedActions: aiBattlefield= ["Liliana Vess"]   ← immortal at 0 loyalty
```
because `mutations.js:577 if (counters[type] === 0) delete counters[type];` erases the key and `planeswalkers.js:47 hasKnownLoyalty` then reads the walker as "loyalty never established", so `sweepDeadPlaneswalkers`'s filter (`planeswalkers.js:115`) drops it.

So: **`legalForFilter` must drop `planeswalker` from a `damage` atom's type list.** For `"target creature or planeswalker"` that leaves a creature-only legal set — the creature half keeps working (62 atoms), the walker is never offered. For a phrase naming **only** a walker (`"target planeswalker"` — Mishra's Command; `"target player or planeswalker, where X is…"` — Go-Shintai of Ancient Wars) the list empties and the builder must return null.

**This is not hypothetical. Measured at HEAD, end to end:**
```
## RIP APART   "• Rip Apart deals 3 damage to target creature or planeswalker."

   modalTargetSpecs = [{"hint":"target creature or planeswalker",…},{"hint":"artifact or enchantment",…}]
   legal(mode0) = ["My Bear","Opp Bear","Liliana, Dreadhorde General"]
   legalTargetsForSpec(mode0) = ["My Bear","Opp Bear","Liliana, Dreadhorde General"]
   modalMutations(mode0 -> PW) = [{"type":"DAMAGE_CREATURE","cardId":"PW","amount":3,"sourceName":"Rip Apart"}]
   aiBattlefield after = ["Opp Bear"] | aiGraveyard = ["Liliana, Dreadhorde General"]
   log = ["\"Rip Apart\" deals 3 damage to \"Liliana, Dreadhorde General\".",
          "\"Liliana, Dreadhorde General\" dies and moves to AI's Graveyard."]   ← she had 6 loyalty
```
and worse, on a **loyalty ability that adds mana**:
```
## CHANDRA, DRESSED TO KILL   "+1: Add {R}. Chandra deals 1 damage to up to one target player or planeswalker."

   spec = {"hint":"up to one target player or planeswalker","optional":false}
   legal = ["Liliana, Dreadhorde General"]        ← planeswalkers only; no face is ever offered
   toMutations(PW) = [{"ADD_MANA",{"R":1}},{"DAMAGE_CREATURE","cardId":"PW","amount":1,…}]
   log = ["PLAYER adds 1×{R}…","…deals 1 damage to \"Liliana, Dreadhorde General\".",
          "\"Liliana, Dreadhorde General\" dies and moves to AI's Graveyard."]
```
**A `+1` that adds mana one-shots any planeswalker at any loyalty.** Across the wide corpus, **31 cards emit `DAMAGE_CREATURE` from a walker-admitting spec today**: Annie Joins Up, Trumpeting Carnosaur, Skysovereign Consul Flagship, Dawnsire Sunstar Dreadnought, Chandra Dressed to Kill, Volcanic Salvo, Unholy Heat, Demon Bolt, Broadside Barrage, Chandra Bold Pyromancer, Volatile Arsonist, Mine Collapse, Molten Exhale, Strangle, Take Out the Trash, Shower of Sparks, Sear, Squash, Outpace Oblivion, Thundering Rebuke, Reiterating Bolt, Heated Debate, Sol'Kanar the Tainted, Magmatic Sinkhole, Careless Celebrant, Hungry Flames, Cunning Strike, Iroas's Blessing, Fry, Molten Rebuke, Carnival // Carnage — plus Rip Apart, Crash and Burn and Molten Blast through `modalTargetSpecs`. **This was unreachable at the base; H7 opened it.**

**(iii) A qualifier `legalForFilter` cannot express must not be stated to the player.** `legalForFilter` (`abilities.js:2674-2705`) knows only the five type words and `nonland`; `specFor` (`abilities.js:2632-2641`) carries only `opponentOnly` for `you don't control` / `an opponent controls`. It has **no `attacking`, `blocking`, `tapped`, `with flying`, `you control`, or colour predicate.** Measured: **71 cards** get a legal set that contradicts the hint the player is shown. `"target attacking creature"` (Desert) offers every creature; `"target attacking or blocking creature"` (**Eiganjo, Seat of the Empire**) the same; `"target creature you control"` (**Rile**) offers the AI's creatures. This is exactly the class of stated falsehood H6b just fixed for or-lists. `effects.js:207 buildRemovalSpec` already understands `attacking` (`:226`, `:244`) and `tapped` — either teach `legalForFilter` the same, or decline these phrases. Declining is the H7-scoped answer.

**(iv) The builder must ask the same question the emitter will answer.** This is the deepest lesson and the one H7 missed by one layer. The builder tests the **atom's phrase** (`:2666`); the emitter is gated by the **whole ability's** siblings — the unparsed guard at `abilities.js:3284` and the non-finite guard at `:3579`. Those are different predicates, and where they disagree you get the H6 hole verbatim: a spec is offered, a cost is charged, and nothing is emitted.

**Measured: 113 cards do this at HEAD** — 83 blocked by an `unparsed` sibling, 28 by a non-finite amount, 2 other. The canonical case is the one the brief named:
```
## DESERT   "{T}: This land deals 1 damage to target attacking creature.

             Activate only during the end of combat step."
   siblings = ["damage","unparsed"]
   triggerTargetSpec  base null  →  fixed {"hint":"target attacking creature",…}
   legal = ["My Bear","Opp Bear"]        ← no `attacking` predicate
   toMutations(OPPBEAR) = []
```
`Tabletop.jsx:3275 const abilitySpec = triggerTargetSpec(ability);` → `:3286 setTargeting(...)` opens click-to-target, `finalizeAbilityActivation` charges the `{T}`, and `resolution.js:1826` gets `[]`. **Cost paid, question asked, nothing delivered — before H7 no question was asked.** And `aiValidation.js:301` now refuses the AI's own Desert activation for not naming a target. Same shape: Eiganjo, Hell to Pay, Chandra Awakened Inferno, Rile, Goblin Negotiation, Olivia Voldaren, Cramped Vents, Dragon's Fire, Kelsien the Plague, Arcbound Javelineer, Exploding Barrel, Bjorna Nightfall Alchemist, Fire Prophecy, Gempalm Incinerator, The Rollercrusher Ride, Self-Destruct, Frantic Firebolt, Chandra Nalaar, Ravaging Blaze, Hobbit's Sting, and 93 more.

**The fix:** the builder must return null when the carrying ability would be emptied — i.e. when any sibling is `unparsed`, or when the atom's own amount is non-finite. That is one predicate shared by builder and emitter, and it is what closes Desert.

### 3b. The three readers that still ask the raw table

`hasTargetedEffect` (`:3140`) and `compiledSpellTargetSpec` (`:3168`) were taught to ask the builder. **These were not:**

**`triggerTargetSpec` — `abilities.js:3158-3159`, and this one is LIVE:**
```js
const targeted = (ability?.effects || []).filter(e => TARGETING_KINDS[e.kind] && e.target);
if (targeted.length !== 1) return null;
const spec = TARGETING_KINDS[targeted[0].kind](targeted[0]);   // :3162 — too late
if (!spec) return null;
```
The length check runs **before** the builder is asked. A `damage` atom's `target` is a recipient phrase and is always truthy, so a *declining* damage atom still counts toward the length and kills the spec for its sibling. Measured, **15 abilities lose a spec they had**; 12 are spells and are rescued by `compiledSpellTargetSpec`'s continue-scanning fix (`:3174-3179`), which is why `compiledSpellTargetSpec LOST: 0 cards`. **Three are not spells and are genuinely broken:**

| card | ability kind | spec at the base | at the shipped fix | consumer |
|---|---|---|---|---|
| **Cindervines** | activated | `artifact or enchantment` | **null** | `Tabletop.jsx:3275`, `priority.js:249`, `aiValidation.js:301` |
| **Extinguisher Battleship** | triggered | `noncreature permanent` | **null** | `resolution.js:383` |
| **Swooping Pteranodon** | triggered | `creature an opponent controls` | **null** | `resolution.js:383` |

Cindervines — `"{1}, Sacrifice this enchantment: Destroy target artifact or enchantment. This enchantment deals 2 damage to that permanent's controller."` — measured: `toMutations(null)` `[]`, `toMutations('TID')` `[{"MOVE_CARD","cardId":"TID","to":"graveyard"}]`; with no spec, no target is ever asked, so `targetId` is always null and **a working piece of artifact/enchantment removal is now dead**, with `aiValidation.js:301` no longer forcing the AI to name a target for it. Fix: move the builder call above the length check and filter on `build(e) != null`.

**The three `undeliverable` predicates — `:2741`, `:2992`, `:3033`** — all `!!(TARGETING_KINDS[e.kind] && e.target)`. Measured: **6 cards lose the pay-gate rung**: Leyline of Lightning, Flameblast Dragon, Lightning Rift, Tweeze, Oros the Avenger, Furnace Celebration. Leyline of Lightning — `"Whenever you cast a spell, you may pay {1}. If you do, this enchantment deals 1 damage to target player or planeswalker."` — its payoff is one **B5 would deliver**; the gate is refused for carrying a deliverable atom. `solePayGateShape` (`:2727`) is read at `resolution.js:433,447,450` and by `decisionServedTrigger` (`:3100`); Tweeze additionally loses `compiledSpellEffects` via `:2598`. Fix: ask the builder here too.

**`modeTargetSpecs` — `:1436`** — `.find(e => TARGETING_KINDS[e.kind] && e.target)` returns the *first* table-matching atom and only then builds, so a declining damage atom paired with a real targeted atom in the same mode loses the real one. **0 corpus abilities pair them today — latent, not live**, but it is the same bug and should be fixed in the same pass.

### 3c. "any target" — do not route it into E7b

The design asks whether `"any target"` should go to the E7b `chooseOne` rung. **No, not in H7.** `resolution.js:572-666`, anchor `// 0.6.0 E7b — trigger effects aimed at ANY target or a target PLAYER`:

- **Gate `:577`** — `if (card.isTrigger && card.originalCard && item.triggerContext?.eventType)`. **Triggers only.** Shivan Hellkite is activated, Outpost Siege is a spell — neither can use it.
- **Predicate `:584-590`** — exactly one effect, kind `damageSubjectPower` or `targetPlayerDrawLose`, plus `decisionServedTrigger`. A plain `damage` atom cannot reach it: `parseSentence` claims `deals? N damage to (.+)$` at `:711` first.
- **The option list `:603-607`** is `.filter(c => String(c.typeLine || '').toLowerCase().includes('creature'))` and **never calls `canTarget`**, while its sibling `legalTargetsForSpec` does (`resolution.js:143`). So the rung the design proposes to route into **bypasses 0.6.3 H4's targeting layer** — it will offer a shrouded or hexproof creature — and it still has **no planeswalker option**.
- **A spell routed through `chooseOne` is removed from the game.** `Tabletop.jsx:3730-3752` pops the stack item and never places the card, unlike the `search` branch at `:3705-3721` which appends to `graveKey`.

`"any target"` is **216 atoms** — the single largest target-word shape. It stays refused by B9, which is a strict improvement over burning its own controller, and it is the headline item in §6.

---

## 4. Per-card outcome table — the 12 shipped-deck rows

Corrected census (the brief's 10 missed the two modal rows). the base → the shipped fix → **proposed**. Measured in `<scratchpad>/spec-base.out` and `spec-head.out`.

| # | card | deck | ability | oracle phrase | before (the base) | shipped (the shipped fix) | proposed |
|---|---|---|---|---|---|---|---|
| 1 | **Bituminous Blast** | Planar Portal | spell | `target creature` | `CHANGE_LIFE player -4` (self-burn) | `DAMAGE_CREATURE TID 4` — but `compiledSpellTargetSpec` is **null** (cascade line is `unparsed`, all-or-nothing at `:2557`), so **inert** | unchanged; inert until the cascade line parses |
| 2 | **Spit Flame** | Draconic Rage | spell | `target creature` | `CHANGE_LIFE player -4` | `DAMAGE_CREATURE TID 4`, **inert** — the registry entry `recursion-to-hand` claims the card above the compiled rung; 4 damage dropped entirely | unchanged; separate bug, record it |
| 3 | **Shivan Hellkite** | Draconic Rage | activated | `any target` | `CHANGE_LIFE player -1` — **burns its own controller** | `[]`, no spec | **`[]`** — B9. The strict improvement |
| 4 | **Outpost Siege** | Draconic Rage | `kind:'spell'` on an enchantment | `any target` | `CHANGE_LIFE player -1` | `[]` | `[]` |
| 5 | **Sanguinary Priest** | Forces of the Imperium | triggered | `any target` | `CHANGE_LIFE player -1`, fired **inline** (`stacked=[]`) | `[]` | `[]` |
| 6 | **Rip Apart** | Lorehold Legacies | modal `modes[0]` | `target creature or planeswalker` | `CHANGE_LIFE player -3`; `modalTargetSpecs[0]` **null** | `DAMAGE_CREATURE` — **graveyards a 6-loyalty Liliana** | `DAMAGE_CREATURE` at a **creature only**; walker not offered (§3a-ii) |
| 7 | **Theater of Horrors** | Planar Portal | activated | `target opponent or planeswalker` | `CHANGE_LIFE ai -1` | `CHANGE_LIFE ai -1` | unchanged — B5; walker half stays unserved and **recorded** |
| 8 | **Demanding Dragon** | Draconic Rage | triggered | `target opponent unless that player sacrifices a creature of their choice` | `CHANGE_LIFE ai -5`, inline; the "unless" silently dropped | `[]` — anchored out of B5 | `[]`, **and record it as a lost live effect**, not a fix (§6) |
| 9 | **Boros Charm** | Lorehold Legacies | modal `modes[0]` | `target player or planeswalker` | `CHANGE_LIFE ai -4` | `CHANGE_LIFE ai -4` | unchanged — B5 |
| 10 | **Scourge of Valkas** | Draconic Rage | triggered | `any target, where X is the number of Dragons you control` | `[]` (B0, non-finite) | `[]` | `[]` |
| 11 | **Rile** | Draconic Rage | spell | `target creature you control` | `[]` (H6b unparsed sibling) | `[]`, but **now carries a spec** whose legal set includes the AI's creatures | **no spec** — B(iii) + B(iv) |
| 12 | **Desert** | Draconic Rage | activated | `target attacking creature` | `[]`, **no spec, no question** | `[]`, **spec offered, `{T}` charged** — the H6 hole | **no spec** — B(iv) closes it |

Regression rows, all byte-identical before/shipped/proposed: **Vrondiss** `itself` → `DAMAGE_CREATURE probe_1174 1`, `hasTargetedEffect` false; **6 painlands + 8 Talismans** `you` → `CHANGE_LIFE player -1`; **Thunderbreak Regent** `that player` → `CHANGE_LIFE ai -3`.

---

## 5. Test plan

**Extend** `src/engine/__tests__/h7-damage-targeting.test.js` (exists, 8 describes) and **add** `src/engine/__tests__/h7b-damage-delivery.test.js`. Real Scryfall oracle text, not synthetic cards — H7's one positive case today is `"Plain Bolt"` (`h7-damage-targeting.test.js:66`), which is in no deck.

### `h7b-damage-delivery.test.js`

| # | describe / it | card + oracle | asserts |
|---|---|---|---|
| 1 | applier / `DAMAGE_CREATURE` refuses a planeswalker | Liliana Vess, `counters:{loyalty:5}` | `applyMutations` amount 1 **and** 3 → still on battlefield, graveyard empty, no `dies` log |
| 2 | …an artifact | Sol Ring | survives amount 99 |
| 3 | …a land | Forest | survives |
| 4 | …an enchantment | Rhystic Study | survives |
| 5 | …and still kills a creature | Runeclaw Bear 2/2 | 1 → `damageMarked:1`; 2 → graveyard + `dies` event |
| 6 | …deathtouch / indestructible / statics unchanged | Darksteel Plate, Glorious Anthem | 0.6.3 H1/H3 behaviour preserved |
| 7 | **Rip Apart's walker is not offered** | `"• Rip Apart deals 3 damage to target creature or planeswalker."` | `modalTargetSpecs[0].legal(walker) === false`; `legal(creature) === true`; `modalMutations(mode0→creature)` emits `DAMAGE_CREATURE` |
| 8 | **Chandra, Dressed to Kill's +1 does not one-shot a walker** | `"+1: Add {R}. Chandra deals 1 damage to up to one target player or planeswalker."` | `triggerTargetSpec` is **null**; `toMutations` = `[ADD_MANA, CHANGE_LIFE ai -1]` via B5's `up to one` prefix |
| 9 | `"target planeswalker"` is never aimable | Mishra's Command | spec null |
| 10 | **Desert asks no question it cannot answer** | `"{T}: This land deals 1 damage to target attacking creature. Activate only during the end of combat step."` | `triggerTargetSpec === null` (unparsed sibling), `toMutations` `[]` — spec and emitter agree |
| 11 | same, non-finite | Scourge of Valkas | spec null, muts `[]` |
| 12 | **Cindervines keeps its spec** | `"{1}, Sacrifice this enchantment: Destroy target artifact or enchantment. This enchantment deals 2 damage to that permanent's controller."` | `triggerTargetSpec.hint === 'artifact or enchantment'`; `toMutations('OA')` contains `MOVE_CARD` |
| 13 | Extinguisher Battleship + Swooping Pteranodon keep theirs | — | spec non-null |
| 14 | **Leyline of Lightning keeps its pay-gate** | `"Whenever you cast a spell, you may pay {1}. If you do, this enchantment deals 1 damage to target player or planeswalker."` | `solePayGateShape` truthy, `decisionServedTrigger` true, `resolveScriptedItem` returns a `payGate` request |
| 15 | **`each player` hits both faces** | `"Flame Rift deals 4 damage to each player."` | two `CHANGE_LIFE`, one per side |
| 16 | **a granted quoted ability still hits a face** | `"…with \"Whenever you cast a noncreature spell, this token deals 1 damage to each opponent.\""` — Circle of Power | `CHANGE_LIFE ai -1` |
| 17 | **`defending player` and Hellrider** | `"Whenever a creature you control attacks, Hellrider deals 1 damage to the player or planeswalker it's attacking."` | `CHANGE_LIFE ai -1` |
| 18 | **a referent phrase is refused, not guessed** | Razorkin Needlehead `"…deals 1 damage to them."`; Rampaging Ferocidon `"…to that creature's controller."` | `[]`, and **no spec** |
| 19 | **mass-with-target is not one hit** | Brigid `"…deals 2 damage to each attacking or blocking creature target player controls."`; Dual Shot `"…1 damage to each of up to two target creatures."`; Rowan Kenrith | spec null, muts `[]` |
| 20 | **multi-clause is refused whole** | Self-Destruct `"…deals X damage to any other target and X damage to itself, where X is its power."`; Reckless Rage | spec null (0.6.2 G8) |
| 21 | **no-type-word never offers a Forest** | Self-Destruct | if a spec ever exists, `legal(Forest) === false` |
| 22 | qualifier phrases are not stated falsely | Desert `attacking`, Rile `you control`, Bow of Nylea `with flying`, Rending Volley `white or blue` | spec null **or** legal set honours the qualifier — never "offers everything while claiming otherwise" |

### Regression lock, in the same file

| # | it | asserts |
|---|---|---|
| 23 | Vrondiss still damages itself and fires inline | `DAMAGE_CREATURE` vs `sourceCard.instanceId`; `hasTargetedEffect === false` |
| 24 | all 6 painlands + all 8 Talismans | `[{CHANGE_LIFE, target:'player', amount:-1}]`, spec null — table-driven |
| 25 | `each opponent` / `that player` | Tectonic Giant, Knight Paladin, Reaver Titan, Thunderbreak Regent → `CHANGE_LIFE ai` |
| 26 | Blasphemous Act no longer burns its caster | `[]` |
| 27 | Shivan Hellkite / Outpost Siege / Sanguinary Priest | `[]` with `targetId` null **and** non-null |

### Commands

```bash
npx vitest run src/engine/__tests__/h7b-damage-delivery.test.js
npx vitest run src/engine/__tests__/h7-damage-targeting.test.js
npx vitest run                      # gate: expect 113 files, 1750+N passed + 1 expected fail
npx eslint src electron scripts     # gate: 0 errors, 2 intentional warnings
node scripts/coverage-report.mjs --presets ./deck-playtest.txt --json
```

**The coverage report is not a gate for this change and must be fixed before it is trusted.** `scripts/coverage-report.mjs:49 const PROBE_TARGET = '__probe_target__'` is passed as `targetId` at `:126` and `:480`, so **every** damage atom whose phrase contains "target" emits `DAMAGE_CREATURE` against a fake id and scores executable — including Shivan Hellkite, Desert and Self-Destruct, which no rung can aim in play. Before H7 the report was true and the effect was wrong; after H7 the report is false. That is the E1 report-truth failure the script's own header warns against. **Add a companion assertion: an atom scores executable only if some spec path can supply the id the emitter requires.**

---

## 6. What this deliberately does NOT deliver — with measured counts

Wide corpus: 2625 cards, 5308 abilities, 1463 damage atoms, 838 with the word `target`.

| # | not delivered | count | why |
|---|---|---|---|
| 1 | **`any target`** — Lightning Bolt, Orcish Bowmasters, Walking Ballista, Goblin Bombardment, Grapeshot, Shivan Hellkite, Outpost Siege, Sanguinary Priest | **216 atoms** | spans creature + player + planeswalker; `legalTargetsForSpec` (`resolution.js:129-143`) is battlefield-or-stack only and **a player is never in the list**. E7b is triggers-only, creature-filtered, `canTarget`-free and walker-free (§3c). Refused by B9 — strictly better than burning its own controller |
| 2 | **any planeswalker damage outside combat** | **62 `creature or planeswalker` atoms + 2 walker-only** | no loyalty mutation exists (`mutations.js`, 23 cases, none); `damagePlaneswalker` is combat-only via `Tabletop.jsx:4754`; `REMOVE_COUNTER` leaves an immortal 0-loyalty walker (measured). The creature half of a mixed phrase **is** delivered |
| 3 | **directionally-right opponent face hits removed by the refusal** | **97 cards** | Delayed Blast Fireball, Pyrohemia, Pestilence, Goblin Chainwhirler, Tectonic Hazard, Sarkhan's Unsealing, Volcanic Fallout, Cavalcade of Calamity, Raid Bombardment, Demanding Dragon… Almost all are mass or multi-clause and refuse whole under 0.6.2 G8 — correct but a real loss. **Demanding Dragon is the clearest single case: `CHANGE_LIFE ai -5` → `[]`** |
| 4 | **referent player phrases** — `them`, `that creature's controller`, `that permanent's controller`, `that spell's controller` | **22 atoms** | the referent is either side depending on the trigger subject, which `toMutations` is not given. Refused rather than guessed (B6) |
| 5 | **mass phrases containing "target"** — Brigid, Rowan Kenrith, Dual Shot, Volcanic Salvo | **35 atoms** | one hit per stack item; delivering 1 of N is the 0.6.0 E5 half-resolution |
| 6 | **multi-clause damage** — Self-Destruct, Reckless Rage, Burning Sun's Avatar, Shower of Sparks, The Brothers' War | **40 atoms** | two independent targets; the stack item carries one `targetId` (`resolution.js:1870`) |
| 7 | **qualified creature filters** — `attacking`, `blocking`, `tapped`, `with flying`, `you control`, colour | **71 cards** | `legalForFilter` (`:2674`) knows only five type words + `nonland`; `specFor` (`:2632`) carries only `opponentOnly`. `effects.js:207 buildRemovalSpec` already knows `attacking`/`tapped` — the port is a separate change |
| 8 | **abilities blocked by an `unparsed` sibling or a non-finite amount** | **113 cards** (83 + 28 + 2) | H6b's whole-refusal (`:3284`) and B0 stand; H7's job is to stop *asking*, not to make them resolve |
| 9 | **Spit Flame's 4 damage** | 1 card | claimed by the registry entry `recursion-to-hand` above the compiled rung — pre-existing, untouched |
| 10 | **Bituminous Blast's cascade line** | 1 card | `compiledSpellEffects` (`:2557`) is all-or-nothing and the reminder text is `unparsed`, so the card never reaches the compiled rung — the commit comment at `abilities.js:3597` claims it dealt 4 to the caster; **it did not, it was never reached** |

**What it DOES deliver, measured:** **382 cards stop burning their own controller**, and **103 cards** gain correctly aimed creature damage — a plain single-creature target phrase that `legalForFilter` can express, on an ability nothing else blocks (Chandra Torch of Defiance, Flame of Anor, Mizzium Mortars, Electrickery, Chainsaw, Magmatic Galleon, Goblin Cratermaker, Lightning Axe, Zacama, Mjölnir…). That is the win, and it is worth keeping.

---

## 7. What is still uncertain

1. **Whether the 97 lost opponent-face hits should be recovered by widening B5 rather than refused.** I measured the phrase frequencies but not, card by card, whether each dropped clause is severable. `"each creature and each player"` (22 atoms — Pestilence, Pyrohemia, Crypt Rats, Plague Spitter, Volcanic Fallout) is the largest block: G8 says refuse whole, but these cards are *unplayable* without their damage, and the base at least delivered one of four halves. **This needs a decision, not a measurement.**

2. **Whether `Demanding Dragon` going silent is acceptable.** `CHANGE_LIFE ai -5` → `[]`. The punisher rung (`solePunisher`, `resolution.js:727`) exists and may be the right home for `"target opponent unless that player sacrifices a creature of their choice"`. I did not test whether the atom can be re-parsed into that shape.

3. **Whether narrowing `legalForFilter` for `damage` only, or for all kinds, is right.** Dropping `planeswalker` from a `damage` atom's type list is a `damage`-specific hack. `destroy`/`exileTarget` on `"target creature or planeswalker"` presumably work correctly today via `MOVE_CARD` — I did not verify that, and if they do, the asymmetry needs a comment saying why.

4. **Whether the AI's target choice respects a narrowed spec.** I drove the player path (`Tabletop.jsx:2192 handleCompleteCastModal`, `:1376` click gate, `:3275` activation) and read `dummyAi.js:180-191` and `aiValidation.js:301-318`, but I did not drive a full AI turn end to end against a narrowed walker spec. The delivery verdict reports measuring `dummyAi` selecting a lone walker for Rip Apart; I did not reproduce that specific run.

5. **`"each player"` emitting two `CHANGE_LIFE` mutations** — I verified nothing in the corpus currently does this, so I cannot say whether any downstream consumer (a life-loss trigger, `emitEvent` ordering) mishandles two life changes in one list. **Test it before shipping B3.**

6. **The `unparsed`-sibling refusal in the builder (B-iv) is the change I am least able to bound.** It would null out specs on 83 cards at once. I verified the 15 current spec losses card by card; I did **not** verify that all 83 of those abilities are ones nothing else depends on. That is the single highest-risk item in this brief and it should land with its own sweep.

7. **Whether the E7b rung's missing `canTarget` (`resolution.js:603-607` vs `:143`) is in H7's scope at all.** It bypasses 0.6.3 H4's shroud/hexproof layer for the three `damageSubjectPower` cards (Warstorm Surge, Flayer of the Hatebound, Terror of the Peaks). It is a real defect, it is adjacent, and it is arguably H4 follow-up rather than H7.

**Files:** the two `git archive` exports and the raw measurements (`p1`, `p3`, `p4`, the head/base spec runs, the head/base sweeps, `wide.json`, `probe-cards.json`) lived in a session scratchpad and are gone. Every number quoted above is reproducible from the commits named at the top of this brief.