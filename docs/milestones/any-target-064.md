# 0.6.4 — "Any Target" (milestone prefix J)

*Prefix J, not I — 0.6.3 was H, and `I1` reads as `11` in a log line.*

**Scoped from the 0.6.3 follow-up list, re-verified against the working tree
rather than taken on trust.** One entry on that list turned out to be already
fixed; the three below are real, and they are one defect wearing three hats:
**0.6.3 H4 built a targeting layer, and the rung that most needs it does not
call it.**

---

## What was measured first

`npm run coverage-report -- --presets` at HEAD, the pass-condition
baseline every claim below is measured against:

| preset | cards | abilities |
|---|---|---|
| Golgari Elves | 66/78 (84.6%) | 93/117 (79.5%) |
| Simic Ramp | 61/78 (78.2%) | 94/134 (70.1%) |
| Planar Portal | 38/75 (50.7%) | 72/148 (48.6%) |
| Draconic Rage | 37/75 (49.3%) | 87/157 (55.4%) |
| Lorehold Legacies | 50/82 (61.0%) | 93/153 (60.8%) |
| Mind Flayarrrs | 46/82 (56.1%) | 79/158 (50.0%) |
| Forces of the Imperium | 48/83 (57.8%) | 97/162 (59.9%) |

**"any target" appears on SEVEN distinct cards across the seven presets**, not
the five the 0.6.3 note estimated. Two are activated abilities, five are
triggers:

| card | deck | shape |
|---|---|---|
| Shivan Hellkite | Draconic Rage | **activated** — `{1}{R}:` 1 damage |
| Bosh, Iron Golem | Lorehold Legacies | **activated** — damage = sacrificed artifact's mana value |
| Warstorm Surge | Draconic Rage | trigger — damage = its power (**already routed**, see J1) |
| Scourge of Valkas | Draconic Rage | trigger — X = number of Dragons |
| Alibou, Ancient Witness | Lorehold Legacies | trigger — X damage *and* scry X |
| Outpost Siege | Draconic Rage | trigger — 1 damage, inside a modal chapter |
| Sanguinary Priest | Forces of the Imperium | trigger — 1 damage |

**And the number that keeps J2 honest: there is exactly ONE planeswalker in the
seven shipped decks** — Daretti, Scrap Savant, in Lorehold Legacies. J2 is a
correctness rung, not a coverage win, and it must be argued as one.

---

## J1 — the rung that never asks whether the target is legal

`resolution.js:604` builds the option list for a `damageSubjectPower` trigger
from every creature on both battlefields:

```js
const creatures = [...(state.aiBattlefield || []), ...(state.playerBattlefield || [])]
  .filter(c => String(c.typeLine || '').toLowerCase().includes('creature'));
```

No `canTarget`. No planeswalkers. Measured consequence: **Warstorm Surge offers
"Deal 5 to Guarded Bear" and "Deal 5 to Hexy Bear" when those creatures have
shroud and hexproof**, and offers nothing at all for a planeswalker on the same
board. Every other targeting site in the engine — `effects.js:45`,
`resolution.js:143/302/393/841/1568/1615`, `targeting.js:127`,
`aiValidation.js:159/312`, `aiExecutor.js:524` — routes through `canTarget`.
This one is the hole.

**What lands.** The option list is filtered by `canTarget` with the statics map,
and gains planeswalkers. If nothing is legal, the rung says so in the log rather
than offering an illegal choice — the 0.6.2 G8 refusal rule.

**This must land before or with J3.** J3 routes six more cards through this
rung; doing it first would multiply the defect by seven.

---

## J2 — damage to a planeswalker outside combat

`mutations.js:738` is explicit about it:

```js
if (!String(victim.typeLine || '').toLowerCase().includes('creature')) {
  logs.push(`… deals N damage to "X" — it is not a creature, and this engine deals no damage to it.`);
  break;
}
```

0.6.3 H7a wrote that guard, and it was the right fix for the urgent half: before
it, `getStats` returned toughness 0 for anything with no printed P/T, so
`marked >= tough` was `N >= 0` and **one damage annihilated a planeswalker**.
Stopping that was correct. Dealing the damage properly is the other half.

CR 306.8: damage to a planeswalker removes that many loyalty counters. The
machinery exists but lives in the wrong place — `walkerDamage` is built inside
`services/combat.js:275` and applied by `applyWalkerDamage` in `Tabletop.jsx`,
reachable only from the combat damage step.

**What lands.** A loyalty path in the mutation rung itself, so any source of
damage can reach a planeswalker. The combat path keeps working and both agree.

**Stated honestly: this moves no coverage number**, and one card in the shipped
corpus can even be the victim. It is here because the alternative is an engine
that silently refuses a rule it appears to implement, and because J1 is about to
start offering planeswalkers as targets — J1 without J2 would offer a choice
that does nothing.

---

## J3 — the six cards that never reach the rung at all

`abilities.js:3154` — the `damage` atom "refuses `any target` and player
targets" because it cannot aim. So the five triggers and two activated abilities
above either do nothing or hit a default.

**What lands.** `"any target"` compiles to a spec the rung understands, and both
the activated path and the trigger path route into it. The AI answers by policy
(it already does for `damageSubjectPower`); the player gets the chooseOne
channel.

**Watch the amount shapes** — they are not all flat, and this is where the work
actually is: Bosh reads the *sacrificed artifact's* mana value, Scourge counts
Dragons, Alibou carries a *second clause* (`and you scry X`) that 0.6.0 E1's
swallowed-remainder rule says must not be dropped silently, and Outpost Siege's
lives inside a modal chapter.

---

## Pass conditions

1. `coverage-report --presets` — Draconic Rage and Lorehold Legacies move UP.
   The other five must not move. Any movement elsewhere is a bug, not a bonus.
2. Warstorm Surge stops offering shroud and hexproof creatures. Measured on a
   real board, not asserted in a unit test.
3. A planeswalker loses loyalty to non-combat damage and dies at 0 — through the
   natural path (`emitEvent` → scan → stack), not only a scenario drive. That is
   0.6.0 E10a's lesson and it is not optional.
4. Gates green: `npm run lint && npm test && npm run build`.
5. Every milestone gets an adversarial pass. In 0.6.3 that pass refuted five of
   seven milestones and three of the defects it found were introduced BY the
   milestone under review.

---

## Corrections to the 0.6.3 follow-up list

**Item 3 — "the AI's auto-block never asks whether the block is legal" — is
already fixed and should not be carried forward.** H5 moved the assignment into
`services/combat.js` behind the same predicates the damage step re-checks with;
`Tabletop.jsx:4520` now calls `assignAiBlocks({..., staticsMap})`. The list entry
describes the pre-H5 code.

Item 5-old and 6d-old are marked `-old` because H6 closed them; they are kept as
historical record, not as work.

---

## Results — measured, and partial

`coverage-report --presets` after J1–J3, against the baseline table above:

| preset | cards | abilities | |
|---|---|---|---|
| Draconic Rage | 37 → **38**/75 | 87 → **88**/157 | Shivan Hellkite |
| Forces of the Imperium | 48 → **49**/83 | 97 → **98**/162 | Sanguinary Priest |
| the other five | unchanged | unchanged | pass condition 1 |

**Two of the seven "any target" cards now execute, not six.** The plan said
"route the other six"; that was wrong, and the reason each of the remaining four
refuses is a different problem from routing:

| card | why it still refuses |
|---|---|
| Outpost Siege | the damage clause lives inside a chosen modal chapter (`• Dragons —`), and the trigger classifier never hands the rung a standalone ability for it — **J3c** |
| Scourge of Valkas | `X, where X is the number of Dragons you control` — an amount this rung cannot compute — **J3b** |
| Alibou, Ancient Witness | same X problem, plus a second clause (`and you scry X`) that 0.6.0 E1 says must refuse whole rather than be dropped — **J3b** |
| Bosh, Iron Golem | amount is the *sacrificed artifact's* mana value, which is known only to the cost payment — **J3b** |

Refusing drops each to the enactor, which is the honest outcome. All four are
pinned by tests asserting the refusal, so a future change that starts serving
them will announce itself.

**The report had to be taught in the same commit.** Draconic Rage did not move on
the first measurement, because `decisionServedActivated` did not know the new
activated ask-shape — the trap this project has now hit often enough to have a
rule about it. `soleAnyTargetDamage` is the shared answer for both the trigger
and activated halves, narrowed to the served member so it cannot over-count.

---

## J2b — what driving the natural path found, and reading the patch did not

**Shivan Hellkite killed a 3-loyalty Daretti with one activation.** The log read
`deals 1 damage to "Daretti, Scrap Savant" — it loses 1 loyalty (0 remaining)`,
then the SBA swept him.

That is **the same defect 0.6.3 H7 shipped and H7a fixed** — one damage
annihilating a planeswalker — arriving through a different door, introduced by
the milestone that quoted H7a as its reason for existing.

Root cause: a walker minted straight onto the battlefield never goes through
`enterBattlefield`, so it carries its printed `loyalty` *string* and no loyalty
*counters*. `loyaltyOf` reads that as zero, and `max(0, 0 - 1)` is 0. The
**combat path had the identical hole** — `applyWalkerDamage` calls the same
function — and nobody had ever damaged a scenario-loaded walker before.

Fixed in both places: `damagePlaneswalker` establishes printed loyalty before
subtracting (the layer that owns the answer, so every caller is covered), and the
scenario loader stamps starting loyalty in the same sweep where it already stamps
as-enters choices for exactly this reason. The `hasKnownLoyalty` distinction is
load-bearing on the way in as well as the way out: a walker legitimately at 0
must not be re-stamped back to its printed value.

**Pass condition 3, on the natural path** (`emitEvent` → scan → stack, not a
scenario drive of the rung): Shivan Hellkite's `{1}{R}` offers both faces,
Grizzly Bears, itself and Daretti, and does **not** offer Slippery Bogle
(hexproof). Daretti goes 3 → 2 → 1 and stays on the battlefield. Warstorm Surge's
trigger produces the identical list off a creature entering. Both were driven in
a real Practice-Mode game.

Gates at the end: **1775 tests** (from 1751) across 114 files — 24 new across
two new files — 0 lint errors, clean build.

## Follow-ups this milestone creates

- **J3b** — an amount the rung cannot compute (Scourge of Valkas, Alibou, Bosh).
  Needs resolution-time X evaluation, and for Bosh a value carried from the cost.
- **J3c** — a triggered clause inside a chosen modal chapter never reaches the
  rung (Outpost Siege).
- **J2c** — `sweepDeadPlaneswalkers` is the only thing that removes a walker at
  0, and it is correct; but nothing yet re-checks a walker damaged *while a
  trigger is still on the stack*. Not observed, not measured — noted, not claimed.

---

## J3b — done, and what it cost to find out

**Two of the three landed; the third is blocked on something J3b never scoped.**

| card | outcome |
|---|---|
| Scourge of Valkas | **executes.** "X, where X is the number of Dragons you control" — the `where X is …` tail was riding INSIDE the target phrase, so the target read `any target, where X is …` and matched nothing. Split off, and X is now evaluated against the controller's board at resolution. |
| Bosh, Iron Golem | **executes.** The amount is a property of the COST, not the board — by resolution the artifact is in the graveyard. `payNonManaCosts` now records what it consumed, both activation paths stamp it on the stack item, and the rung refuses if no record arrived. |
| Alibou, Ancient Witness | **still refuses — reclassified.** Not an amount problem. See below. |

Coverage: **Draconic Rage 38 → 39** (Valkas), **Lorehold Legacies 50 → 51** (Bosh).
Milestone total from the 0.6.4 baseline: Draconic Rage 37 → 39, Lorehold 50 → 51,
Forces of the Imperium 48 → 49, the other four byte-flat. **1751 → 1780 tests.**

### The count vocabulary is closed on purpose

`parseXCount` reads "the number of [tapped] <noun> you control" and nothing else.
Devotion, cards in hand, an opponent's board and life totals are deliberately
absent until a corpus card needs one. The alternative is what 0.6.2 already paid
for: an amount the compiler could not compute became NaN, the applier's own
`!amount` guard swallowed it, and the card reported executable while doing
nothing.

### J3b2 — a duplication bug the drive found, and the patch would not have

Driving Bosh produced **two Bosh, Iron Golem entries sharing one instanceId**,
with the log line «"Bosh, Iron Golem" resolves and enters the Battlefield».

`applyMutations` ends with a "resolving spell the mutations didn't move" fallback.
A permanent paying its own ability's sacrifice cost is not a trigger, not an
ability, and not moved by that cost — so it took the `isPermanentCard` branch and
entered the battlefield a second time.

**0.4.2 Y1b found this exact class and fixed ONE of its three call sites.** The
mana-ability path carries the comment "NO `resolvingCard` — nothing is resolving;
this is a cost being paid, and passing it would drop the source in the graveyard
exactly as it did in Y1b." Its two siblings — the player's non-mana path and the
AI's — kept passing it, so the rule bound one call site in three. Both fixed and
pinned.

Pre-existing, and reachable by any permanent with a sacrifice or discard cost —
J3b only made it easy to hit.

## Alibou is not an amount problem — reclassified as J3d

The compound parses fine and the count vocabulary sizes it. What stops it is that
**"Whenever one or more artifact creatures you control attack" has no event to
fire on.** The classifier maps `/\battacks\b/` → `attack`; Alibou's wording is the
plural verb "attack", and more importantly the engine emits `attack` **once per
attacker**. Classifying Alibou there would fire it once per attacking artifact
creature — the over-claim direction, and the exact defect the `combatDamageBatch`
entry above it exists to prevent.

Serving it needs an **`attackBatch` event that fires once when the declare-attackers
step closes**. That does not exist, and cannot be bolted onto the three per-attacker
emission sites: the player toggles attackers one at a time, the AI declares them
individually through its action list, and neither is "attackers are declared". The
right home is the `advanceStepFrom` funnel — 0.4.4's rule that a turn-based action
needs ONE funnel out of a step.

**A scry rider was built for Alibou and then REVERTED.** It worked, but its only
corpus consumer is unreachable, and it broke 0.6.2 G8's deliberate refusal of
Alibou — a guarantee built by sweeping every captured string field across all the
decks. Shipping machinery whose only consumer cannot reach it is the "tested but
wired to nothing" failure class 0.5.1 named. The G8 guarantee stands.

## J3c is a missing FEATURE, not a fix — deferred with the reason

Outpost Siege compiles its `• Dragons —` chapter as a `spell` ability, so the
trigger inside it never reaches any rung. Making it compile as `triggered` is a
two-line change **and would be wrong**: it would then fire whether or not the
player chose Dragons. Firing an ability the player did not choose is the
over-claim direction — right half the time and silent about it, which is the
shape this project refuses on principle.

Doing it correctly needs **mode-gated permanent abilities**: a mode chosen by an
ETB trigger, stored on the permanent, gating which of its abilities are live.
That is the same machinery 0.6.3 recorded as missing for **Class levels and
leveler bands** (item 2c — `grep -rn "classLevel\|levelUp" src/` still returns
nothing), and it would unblock Barbarian Class and the Saga chapter family too.

It is a milestone, not a pre-tag fix, and it touches `matchTriggeredAbilities` —
which is load-bearing. 0.6.3's own history is three defects introduced by the
milestones that were fixing something adjacent. Deferred deliberately.

## Where this stands

**0.6.4 SHIPPED 2026-08-24 (v0.6.4).** Gates at release: `npm test` 1780 passed
+ 1 expected-fail across 114 files, `npm run lint` 0 errors / 2 intended
warnings, `npm run build` clean. Coverage moved on exactly the three decks
predicted and nowhere else.

**J3c and J3d are deliberately NOT in this tag**, and the reason is in the two
sections above rather than implied: each needs machinery that does not exist,
and the cheap version of each would fire an ability the player never chose. That
is the over-claim direction, which this project refuses on principle — it is
right half the time and silent about it.

## Follow-ups leaving 0.6.4

- **J3c** — mode-gated permanent abilities (Outpost Siege, Barbarian Class, Sagas).
- **J3d** — an `attackBatch` event off the declare-attackers funnel (Alibou).
- **J2c** — nothing re-checks a walker damaged while a trigger is still on the stack.
  Noted, not observed, not claimed.
