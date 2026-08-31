# 0.5.0 — "Replacement"

**SHIPPED as v0.5.0 · from `main` at v0.4.4 · milestone prefix `B`**

The CR 614 layer, deferred from 0.4.0, 0.4.2 and 0.4.3 each time as "structural
work that would eat a release for 3 cards". It is now the largest remaining
cluster in the corpus, and the count is no longer 3.

**This IS a coverage release.** A flat non-land number is a failure.

---

## Baseline

At v0.4.4, re-measured with `npm run coverage-report -- --top 200`:

| | v0.4.4 |
|---|---|
| **executable, non-land** | 98/111 (88.3%) ← steer by this |
| executable, all 200 | 178/200 (89.0%) |
| rank 1–50 / 51–100 / 101–200 | 96% / 92% / 84% |

Regression floor (`--presets`): Elvish **67**/78, Simic **58**/78.

Thirteen non-land cards remain. **Six of them are in this cluster** — twice the
three the roadmap kept quoting, because the roadmap was counting only the pure
replacement effects and not the machinery they share.

---

## What the measurement found

### The three pure CR 614 cards

Real oracle text, checked against Scryfall:

```
Hardened Scales  (#181)
  If one or more +1/+1 counters would be put on a creature you control,
  that many plus one +1/+1 counters are put on it instead.

Doubling Season  (#185)
  If an effect would create one or more tokens under your control, it
  creates twice that many of those tokens instead.
  If an effect would put one or more counters on a permanent you control,
  it puts twice that many of those counters on that permanent instead.

Roaming Throne   (#127)
  Ward {2}
  As this creature enters, choose a creature type.
  This creature is the chosen type in addition to its other types.
  If a triggered ability of another creature you control of the chosen
  type triggers, it triggers an additional time.
```

Two of these are exactly the shape the layer is for. **Roaming Throne is not
one card, it is three mechanics** — an as-enters choice, a type-changing
static, and a trigger-count replacement — which is why it belongs at the end
rather than alongside its neighbours in the rank list.

### The machinery they share, which the roadmap was not counting

`As ~ enters, choose …` is CR 614.12 — a replacement effect, not a trigger, and
the distinction matters: it happens *as* the permanent enters, so there is no
window in which the permanent is on the battlefield without its choice made.
Three more top-200 cards need it:

| Card | Needs |
|---|---|
| **Chrome Mox** (#142) | `Imprint — As this enters, you may exile a nonland, nonartifact card from your hand` + restricted mana |
| **Herald's Horn** (#143) | as-enters choose a type + a cost reduction keyed to it + an upkeep peek |
| **Cavern of Souls** | as-enters choose a type + restricted mana — **and it is currently an OVER-CLAIM, see below** |

### The over-claim, which is worse than any of the misses

`getManaProduction` reads Cavern of Souls' second ability and offers **all five
colours at cost 0, with no restriction**:

```
Cavern of Souls → options: [{C:1}, {W:1}, {U:1}, {B:1}, {R:1}, {G:1}]
```

The card says *"Spend this mana only to cast a creature spell of the chosen
type."* There is **no restricted-mana handling anywhere in the codebase** — a
grep for `spend this mana only` returns nothing — so Cavern is a five-colour
land that pays for anything. That is the Ruinous Ultimatum failure again: the
engine reporting success while handing the player a better deal than the one
printed, and unlike a card that does nothing it will never be noticed by
someone playing it.

Delighted Halfling (#149) has the same clause and the same gap.

> **A correction to `docs/PROJECT_STATE.md`**, which this measurement found
> wrong. §5 recorded these lands as scoring `landEntry` = executable "while
> their actual abilities do nothing". Both halves are wrong: the rung is
> **`mana`**, not `landEntry`; and Three Tree City and Nykthos genuinely
> produce their `{C}` correctly, so they are not over-counted at all. Only
> **Cavern of Souls** is, and it is an over-CLAIM rather than a silent no-op.
> Nykthos is a different problem again — its "choose a color" is inside an
> ACTIVATED ability, not an as-enters choice, so it is not in this cluster.

---

## Scope

| | What it does | Cards |
|---|---|---|
| **B1** | The CR 614 replacement layer; Hardened Scales, Doubling Season | 2 |
| **B2** | `As ~ enters, choose …` (CR 614.12), persisted on the permanent | 0 |
| **B3** | Restricted mana — fixes the **Cavern over-claim** | **0** (see below) |
| **B4** | Herald's Horn — as-enters choice feeding a cost reduction | 1 |
| **B5** | Roaming Throne — trigger-count replacement + type change | 1 |

**SHIPPED: 98 → 102/111 (88.3% → 91.9%)**, plus one over-claim closed. Rank bands 96 / 92 / 88%; floor held at Elvish 67, Simic 58; tests 1135 → 1189.

> **B3's card estimate was wrong and is corrected here.** It was written as 2
> cards (Chrome Mox, Delighted Halfling) on the assumption that the restriction
> was what blocked them. It is not: both are `abilityCostOnly`, blocked by the
> readability of their activated abilities, and Chrome Mox's real problem is
> *imprint* — an as-enters EXILE, a different shape from an as-enters choice.
> B3 as built moves **zero cards** and closes a real over-claim, which is worth
> doing on its own but is not what the table said.

**Order is by dependency, then by risk.** B1 is the layer and must land first
because it defines where a replacement lives. B2 moves **zero cards on its own
and says so up front** — it is the shared machinery three later cards need,
and the §1a structural exemption applies to it alone. B3 is the only milestone
that FIXES something rather than adding, and it is worth taking before the
card work in case restricted mana turns out to reach into the solver further
than expected. B5 is last because it is three mechanics wearing one card.

### B1 — where a replacement effect lives

**In `applyMutations`, in front of the switch.** Architecture rule 2 says
there is exactly one state applier, and that is what makes this cheap: every
rung — the named registry, the compiled IR, the LLM enactor — already funnels
through it, so Doubling Season doubles tokens created by *all three* without
any of them knowing it exists.

```
mutations → [replacement pipeline] → the existing switch
```

The two mutation types that matter today are `CREATE_TOKEN` (mutations.js:332)
and `ADD_COUNTER` (:396), which between them are exactly what Doubling Season
and Hardened Scales replace.

Rules to get right, each of which is a real bug if missed:

- **A given replacement applies at most once to a given event** (CR 614.5).
  Without that, one Doubling Season loops forever.
- **Two different replacements both apply**, and the affected player chooses
  the order (CR 616.1). Two Doubling Seasons genuinely is four tokens; a
  Doubling Season plus a Hardened Scales is `(n × 2) + 1` or `(n + 1) × 2`
  depending on order, and those differ. Order is the player's choice; with one
  of each, take the order that is better for them and log it rather than
  prompting — a prompt on every counter is unplayable.
- **`you control` scopes it.** Doubling Season does not double an opponent's
  tokens, and this engine has been caught by exactly that scoping before
  (0.3.1's `LORD_RE`, 0.4.4's Reliquary Tower).
- **Self-replacement must not recurse**: the doubled event is not a new event.

### B2 — as-enters choices, and why they are a replacement

CR 614.12: "As ~ enters, choose …" is applied *as* the permanent enters, so
there is never a moment where it is on the battlefield with no choice made.
That is not a triggered ability and must not become one — a trigger would use
the stack, could be responded to, and would leave a window where Cavern of
Souls has no chosen type.

The choice is stored on the permanent (`card.chosenType` / `card.chosenColor`)
and read by whatever needs it. The player is asked through the decision channel
0.4.3 Z1 built; the AI answers deterministically from its own deck's most
common creature type, which is both reproducible and usually right.

**Declared zero cards.** It is the machinery B4 and B5 need, and Cavern.

### B3 — restricted mana

The narrowest useful shape: mana produced with a restriction tag, and a solver
that will not spend it on a spell the restriction forbids.

The risk to watch, and the reason this milestone comes before the card work:
`solveManaPayment` owns both halves of a payment (architecture rule 6a) and has
already produced one double-spend bug that passed nine tests because they all
asked only whether a cost *could* be paid. **Test the pool after**, and test
that restricted mana is refused for the wrong spell rather than merely absent
from the "can pay" answer.

---

## Verification

Gates green at each milestone, a real commit per milestone, and
`npm run coverage-report -- --top 200` re-measured at each **card** milestone.
B2 is exempt and says so above.

`scenarios/` gains one per milestone. Two matter more than the rest:

- **the stacking case** — a Doubling Season and a Hardened Scales out together,
  putting one +1/+1 counter on a creature. The answer is 3 or 4 depending on
  order, and the engine must pick one deliberately and say which.
- **the Cavern over-claim** — tap Cavern for `{U}` and try to pay for a
  non-creature spell. It currently succeeds, and must stop.
