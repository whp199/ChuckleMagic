# 0.7.17 "Said in the Log" — two silent numbers, and a move

**Milestone prefixes `ZQ`–`ZR`. Built 2026-08-31, against `v0.7.16`.**

Two reported defects of the same shape — the engine changed a life total and
did not say why — plus the move of development to a new, anonymous host.

---

## 1. The numbers

| Gate | v0.7.16 | v0.7.17 |
|---|---|---|
| `npm test` | 2732 + 1 expected fail, 196 files | **2752 + 1 expected fail, 196 files** |
| …without `.scryfall-cache`, which is what CI runs | 2717 + 1 + 15 skipped | **2737 + 1 + 15 skipped** |
| `npm run lint` | 0 errors, 2 standing warnings | unchanged |
| `npm run build` | clean | clean |
| Coverage, merged playtest decks | 253/310 (81.6%) · 440/580 (75.9%) | unchanged |

Coverage is flat on purpose: both fixes are correctness and reporting, not
reach.

---

## 2. ZQ — combat says where the life came from

Reported: the AI went 34 → 40 in one combat with **no log line at all**.
`attackerLifeGain`/`defenderLifeGain` had been folded into the life arithmetic
and never logged; only `damageToDefender` got a line.

**A sweep of every saved debug log says it was not one game.** Replaying each
`state` entry's life pair and flagging every INCREASE with no explanatory line
between it and the previous entry finds **six unexplained gains across five
games** — and **four of the six went to the player**. It was quietly favouring
whoever happened to hold the lifelinker.

The totals were never wrong; `combat.test.js` had asserted them for releases.
What was missing was any way to explain them.

**One ledger line per side, because two cannot both close.** The first cut
pushed the gain as its own line beside the damage line, and both printed the
post-everything total while naming one component:

```
Combat: AI takes 3 total damage (AI life: 33).
Combat: AI gains 2 life from lifelink — "Angel of Vitality" (AI life: 33).
```

34 − 3 is 31 and 34 + 2 is 36; neither closes. It survived a driven check
because it needs a side that BOTH takes damage and gains life, and neither
board tried had one. Now:

```
Combat: AI takes 3 total damage and gains 2 life from lifelink
        — "Sanguinary Priest" (AI life: 33).
```

**The formatter lives in `combat.js`, and that is the more important half.**
The suite never loads `Tabletop.jsx` and there is no DOM runner, so a string
built in the component can only be checked by driving a browser — which is
exactly how the contradiction got through.

Aggregated per SOURCE, not per damage event: a double striker gains in two
steps and a trampler gains off the blocker *and* the player, and two lines for
one creature reads as two triggers.

---

## 3. ZR — combat damage counts toward `lifeLostThisTurn`

`mutations.js`'s CHANGE_LIFE applier maintains that tracker, and its comment
claimed to be *"the one applier every life change goes through (combat damage
included — the damage step emits CHANGE_LIFE)"*. **That was false.** The combat
block writes `playerLife`/`aiLife` directly and had zero references to the
tracker, so it sat at ZERO through any amount of combat.

Reproduced in a driven game **before** fixing, because the handoff entry
demanded it:

| | before | after |
|---|---|---|
| a 3/3 connects | AI 40 → 37 | AI 40 → 37 |
| `lifeLostThisTurn` | `{player: 0, ai: 0}` | `{player: 0, ai: 3}` |
| Davros' end step | no token, no choice | **Dalek Token, and the AI faced the choice** |

Three consumers read that tracker, so every one returned 0 after an alpha
strike.

**It takes the DAMAGE, never the net**, which is why it cannot just read the
life delta: the rule CHANGE_LIFE already states is that "the life they lost
this turn" is a running total of LOSSES, so a side that takes 3 and gains 5
from lifelink has still lost 3.

---

## 4. The rules this release adds

**A NUMBER THE ENGINE CHANGES MUST SAY WHY.** Both defects are the same shape,
and both were invisible to the suite. The sweep that found them generalises:
replay a saved log's state entries, diff the value, and flag every change with
no explanatory line adjacent. Filter for INCREASES — a decrease is nearly
always an explained cost or damage. And beware a loose filter: `"Player takes
11 total damage (Player life: 26)"` hid the reported lifelink gain from the
first pass.

**A COMMENT CLAIMING TO BE THE ONE FUNNEL IS A CLAIM, NOT A FACT.** ZR's
tracker had a comment asserting combat went through it. Nothing checked, and
nothing had for releases.

**IF THE STRING IS NOT TESTABLE, MOVE THE STRING.** ZQ's contradiction lived in
`Tabletop.jsx`, which the suite never loads. Moving the formatter into a pure
module turned an un-assertable sentence into seven assertions, including the
case that broke.

---

## 5. The move

Development moved to an anonymous host and the history was flattened to shed
the previous authorship. What that took, beyond the obvious string search:

- **C2PA provenance** inside three generated JPEGs — a signed manifest from the
  image generator. No personal data in it, but metadata nobody put there
  deliberately. Stripped losslessly (`jpegtran -copy none`); pixels verified
  bit-identical.
- **Eleven tracked scratch scripts.** A `.gitignore` rule had been added for
  them *after* they were already tracked, which does nothing.
- **The corpus deck provenance**, which was the strongest identifier by far and
  was not a name at all — the docs framed four decks as personal and named
  their commanders together. They are decks A–D now, and the lettering matches
  the convention `DECK_REPORT.md` set in 0.3.2. The first cut of that got it
  wrong and made `deck A` mean two different decks in one file.
- **Join keys**: 30 pre-flatten commit SHAs, an exact release inventory, agent
  branch names.
- **A rig fingerprint** in the portrait generator, now deleted.

`docs/NEXT_SESSION.md` §0a is the standing checklist. The rule that keeps the
docs readable while satisfying it: **a card NAME is engineering content and
stays; a sentence saying whose DECK it is, is provenance and goes.**

**Releases now run on GitLab CI.** electron-builder has a native `gitlab`
publish provider; `package.json` `build.publish` points at it and the tag
pipeline builds the AppImage and .deb. There is no Windows job — the shared
runners are Linux containers.
