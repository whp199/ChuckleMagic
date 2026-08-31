# 0.3.4 — "Executable"

**Shipped 2026-08-12 · from `main` at v0.3.3**

The first release scoped entirely from the play-rate corpus rather than from
four decks. Written after the fact: 0.3.4 was driven milestone by milestone
from `coverage-report --top 200`, each one chosen by measuring what actually
blocked the most-played cards.

---

## The number

| | v0.3.3 | v0.3.4 |
|---|---|---|
| **non-land executable (top 200)** | **68/111 (61.3%)** | **83/111 (74.8%)** |
| all 200 incl. lands | 145/200 (72.5%) | 162/200 (81.0%) |
| rank 1–50 | 88% | **94%** |
| rank 51–100 | 80% | **88%** |
| rank 101–200 | 61% | **71%** |
| instants/sorceries executing | 7 | **11** |
| preset Elvish / Simic | 65 / 55 | **66 / 56** |
| playtest deck A / B | 72 / 76 | **73 / 77** |

---

## Milestones

| | What it did | Cards |
|---|---|---|
| **V1** | Tutors and library search | Demonic/Enlightened/Mystical/Worldly Tutor, Farseek, Sakura-Tribe Elder, Wayfarer's Bauble |
| **V2** | Ritual mana + alternative ("pitch") casting costs | Dark Ritual, Pyretic Ritual, Fierce Guardianship, Force of Will |
| **V3** | Counters whose riders name the countered spell's controller | Swan Song, An Offer You Can't Refuse |
| **V4** | Mass grants/pumps, exile-all, and modal spells | Boros Charm |
| **V5** | Protection, graveyard exile, variable draw | Akroma's Will, Farewell, Return of the Wildspeaker |

Plus a three-bug fix to the OpenRouter setup flow (below), which was blocking
real play entirely.

---

## What this release is actually about

**Measure before building, every single time.** Four milestones were re-scoped
or reframed by measuring first, and in each case the plan would have been
wrong:

- **V1** looked like ~6 tutors. 31 of the top 200 say "search your library" and
  **22 were already covered** — fetchlands by `landEntry.js`, basic-land ramp
  by a registry entry matching on *text*. The real target was 9.
- **V4** looked like a choice-UI problem. Scoring the modal *modes* showed
  almost none compiled, so a mode picker would have unlocked **nothing**. The
  effect templates had to come first.
- **Delayed triggers** were requested and measured at **~1 top-200 card**
  (Mana Drain). Modal was 7. That comparison changed the plan.
- A **"~12-clause bucket"** of `This land enters tapped unless…` turned out to
  be `landEntry.js`'s already.

**The measuring instrument is not exempt.** `coverage-report` needed teaching
about the search rung (V1) and again about the modal rung (V4) — both resolve
through a *request* rather than mutations, so `emits` saw nothing and the
milestone appeared to move zero cards. Twice. **When adding a rung that asks
the UI, teach the report in the same commit.**

**Drive a real game.** Every milestone that had a UI surface found something
tests did not: Vampiric Tutor paying 2 life without searching (V1), the free
cast (V2), Farewell stuck at a disabled `Resolve (2 / 4)` because "choose one
or more" was read as "choose exactly four" (V5), and the entire OpenRouter
failure chain.

**Build fixtures from real oracle text.** V5's fixture said "protection from
ALL colors"; Akroma's Will prints "protection from EACH color" and refused
until probed against Scryfall. The test would have passed while the card did
nothing.

---

## Shipped bugs fixed

| Bug | Effect |
|---|---|
| A `search` atom emits nothing, and the spell rung claimed the card anyway | **Vampiric Tutor paid 2 life and never searched.** A search atom is serviceable only by the search rung; if that rung declines, nobody may |
| `GRANT_TEMP` set arbitrary keyword flags; the cleanup deleted a hardcoded list | **A granted `flying` or `double strike` never wore off** — it stuck for the rest of the game |
| `classifyClause` did not distinguish an anthem from a pump | `STATIC_RE` matched "creatures you control get/gain" either way, so **"until end of turn" modes compiled to an empty static and did nothing** |
| Indestructible survived an *exile* wipe | Which is exactly why Farewell is played over a Wrath |
| `COUNTER_STACK_ITEM` ignored "can't be countered" | Counters hit things they legally could not |
| Connection test sent `max_tokens: 20` | A **reasoning model spends that on reasoning**, returning `content: null` — the test could never pass, and Save was gated on it, so **an OpenRouter key could never be saved** |
| "Change Provider" called `clearAiConfig()` first | **Destroyed a saved key without asking**, just for opening settings |

---

## Explicitly not in 0.3.4

Delayed triggers (measured at ~1 card — Mana Drain, Pact of Negation,
Ephemerate), overload (Cyclonic Rift), "unless that player pays" interventions
(Esper Sentinel, Rhystic Study), attack taxes (Propaganda, Ghostly Prison — a
combat-rules change, not a resolution prompt), copy effects, and
reveal-and-maybe-play chains (Chaos Warp, Coiling Oracle).

Priority, replacement effects and CR 613 layers remain 0.4.0.

---

*© 2026 ChuckleCorp*
