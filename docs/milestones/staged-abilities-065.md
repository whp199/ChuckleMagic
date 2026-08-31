# 0.6.5 — "Staged Abilities" (milestone prefix K)

**Scoped from measurement, and the measurement made it four times bigger than
the follow-up that prompted it.** 0.6.4 deferred J3c as "mode-gated permanent
abilities, for Outpost Siege". Sweeping the seven shipped presets for the whole
family found **five cards across four decks**, all needing the same thing:

> A permanent carries a STATE, and that state decides which of its abilities are
> live.

| family | cards | decks |
|---|---|---|
| as-enters named mode | Outpost Siege | Draconic Rage |
| Class levels | Barbarian Class, Warlock Class | Draconic Rage, Planar Portal |
| Saga chapters | Birth of the Imperium, Kiora Bests the Sea God | Forces of the Imperium, Simic Ramp |

0.6.3 recorded this as item 2c — "level and stage bands are gated, not tracked"
— and noted `grep -rn "classLevel\|levelUp" src/` returns nothing. It still does.

---

## What the compiler does with each today (measured, not assumed)

**Outpost Siege.** `asEntersChoice` returns **null** — that module knows only
"choose a creature type" and "choose a color". The header compiles as unparsed
`spell` text, and BOTH chapters compile as `spell` abilities, which is why 0.6.4
J3's rung could never reach the Dragons chapter: its damage atom is right there
and correctly parsed, on an ability of the wrong kind, with no trigger
classification and no mode gate.

**Barbarian Class.** Better shaped than expected — `{1}{R}: Level 2` already
compiles as an **activated** ability whose sole effect is `unparsed: "Level 2"`.
The structure exists; the atom does not.

**And a live over-claim, which is the most urgent thing in this file.** The
level-2 and level-3 abilities compile as ordinary `triggered` abilities with **no
gate at all** — "Whenever you attack…" and "Whenever a creature you control
attacks alone…" are classified, matched and eligible to fire while the Class sits
at level 1. Practice Mode is saved only by accident: their effects are `unparsed`,
so they emit nothing and drop to the enactor. With an LLM configured, the enactor
is handed a trigger the card does not yet have. 0.6.3 H3 closed this for the
STATICS rung and left the TRIGGER rung open.

**Sagas.** All three chapters compile as `spell` abilities with the `I —`,
`II —`, `III —` prefix sitting unread inside an `unparsed` atom, and the reminder
text parses as two more unparsed atoms. No lore counters, no chapter firing, no
sacrifice.

---

## The design

**One question, asked of one place: `abilityIsLive(card, ability)`.**

The compiler tags each ability with the stage it belongs to —
`stage: { kind: 'mode', name: 'dragons' }`, `{ kind: 'level', n: 2 }`,
`{ kind: 'chapter', n: 1 }` — and every consumer that decides whether an ability
exists asks that one function instead of inferring. An ability with no `stage` is
always live, so nothing that works today changes.

This is 0.6.3's rule again — *ask the layer that owns the answer* — and the
no-drift contract `ownsStaticGrant`, `decisionServedTrigger` and
`hasCostModifier` already have. `coverage-report` must consume the same answer,
or it will count abilities the game will not fire.

The permanent's state:

| | stored as | set by |
|---|---|---|
| mode | `chosenMode` | the as-enters channel (CR 614.12), where Cavern of Souls' chosen type already lives |
| level | `counters.level` | a `LEVEL_UP` mutation from the `Level N` atom |
| chapter | `counters.lore` | already a counter — added as it enters and after the draw step |

Sagas and Classes both become *counters*, which the engine has had since 0.2.2
Q1. That is deliberate: it means saves, `Doubling Season`-class replacement
effects and the counter UI all work without new plumbing.

---

## Milestones

- **K1** — the substrate: `stage` on the compiled ability, `abilityIsLive`, and
  every consumer switched to it. Includes closing the Barbarian Class over-claim,
  which is the one thing here that is a BUG rather than a missing feature.
- **K2** — Outpost Siege: an as-enters named-mode choice, and the chapters
  becoming real abilities gated on it.
- **K3** — Class levels: the `Level N` atom, `LEVEL_UP`, sorcery-speed timing.
- **K4** — Sagas: lore counters on entry and after the draw step, chapter
  triggers, sacrifice after the final chapter.

**K1 lands first and alone**, because it is the only one that can move a number
DOWN — an ability that stops firing is the pass condition, exactly as 0.6.3 H3's
was.

## Pass conditions

1. `coverage-report --presets` — Draconic Rage and Planar Portal may move DOWN at
   K1 (the Class over-claim closing) and that is the pass condition, not a
   regression. They move back UP at K3.
2. No preset moves that has no card in the table above.
3. A Saga must be driven through all three chapters in a real game, and a Class
   through all three levels — the natural path, not a scenario drive of the rung.
4. Gates green, and an adversarial pass on each milestone.

---

## Results

Five cards, four decks, exactly the five the opening scan named — and no deck
without one of them moved.

| preset | cards | what moved |
|---|---|---|
| Simic Ramp | 61 → **62** | Kiora Bests the Sea God (K4) |
| Planar Portal | 38 → **39** | Warlock Class (K3) |
| Draconic Rage | 39 → **41** | Outpost Siege (K2), Barbarian Class (K3) |
| Forces of the Imperium | 49 → **50** | Birth of the Imperium (K4) |
| Golgari Elves, Lorehold, Mind Flayarrrs | unchanged | no staged card |

**1780 → 1831 tests.** Both Classes and both Sagas are correctly flagged
HALF-WORKING — their band and chapter effects are not all parsed — which is the
honest state rather than a rounded-up one.

The `STAGE_MACHINERY` flags did what they were built for: each of K2/K3/K4
flipped its own flag in the commit that built the machinery, so the abilities
re-entered the denominator in the same change that made them reachable and the
movement each milestone claimed is the movement it caused.

---

## Three defects, none of them in the plan

**K1 — Barbarian Class's level-3 trigger fired at level 1.** Classified, matched,
and `triggerReachable` said true, with no level counters on the card at all.
Practice Mode was saved by accident — the effect is unparsed, so it emitted
nothing and dropped to the enactor, which with an LLM configured is handed a
trigger the card does not have. 0.6.3 H3 closed this for the statics rung and
left the trigger rung open. This was the one thing in the milestone that was a
BUG rather than a missing feature, which is why K1 landed first and alone.

**K2 — `coverage-report` was lying, in its second measure.** The per-ability
scorer called `decisionServedTrigger` with NO reachability gate, while the
card-level scorer has always had one. That file's own header warns that a second
coverage measure is exactly where a rule drifts from the first, and it had.
Found by Outpost Siege's Dragons chapter. Fixing it moved TWO numbers down —
Draconic Rage and, unrelated to this milestone, one further row in Lorehold
Legacies that sits in the report's truncated tail and was not isolated.

**K4 — the first state-based action with no mutation behind it.** This engine
runs SBAs at the end of `applyMutations` and nowhere else, which is not CR 704.3.
For every SBA before this one the difference never showed, because whatever makes
a creature die is itself a mutation. A Saga's condition arrives without one: the
final chapter resolves, the stack empties, nothing else happens. Measured — a
finished Saga sat through a full turn cycle including the opponent's combat, and
a land drop did not clear it either, because the land path calls
`enterBattlefield` directly and never `applyMutations`.

---

## The rule this release adds

**A permanent's STATE decides which of its abilities exist, and exactly one place
answers that.** `abilityIsLive` binds the trigger rung, `activatableAbilities`,
`manaAbilities` and `orphanedManaAbilities` — gating only the trigger rung would
have left a Class's level-3 ACTIVATED ability on the click menu at level 1, which
is the one-call-site-of-three shape that cost 0.6.4 two separate bugs.

**And its sibling: what the ENGINE can reach is a different question from what a
permanent HAS.** `stageReachable` exists because `coverage-report` needs the
first and the rung needs the second, and answering both with one function would
have counted every band and chapter as working the moment they compiled.

---

## Where this stands

**0.6.5 SHIPPED 2026-08-24 (v0.6.5).** Gates at release: `npm test` 1831 passed
+ 1 expected-fail across 118 files, `npm run lint` 0 errors / 2 intended
warnings, `npm run build` clean. Coverage moved on exactly the four decks with a
staged card and nowhere else.

## Follow-ups leaving 0.6.5

- **K5** — `leavesBattlefield` as a real event. Outpost Siege's Dragons chapter
  compiles correctly and cannot be delivered; `dies` alone has six emission
  points and this needs all of them plus bounce and exile.
- **K6** — run the SBA loop where a player receives priority (CR 704.3), rather
  than only at the end of `applyMutations`. K4 works around it with a narrow
  Saga-only sweep in the step funnel; the general gap is still open and now has
  a measured example.
- **J3d** (from 0.6.4) — an `attackBatch` event off the declare-attackers funnel.
- Both Classes and both Sagas remain HALF-WORKING: their band and chapter effects
  are the next parser work, not more staging.
