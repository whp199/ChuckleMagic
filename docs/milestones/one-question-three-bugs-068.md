# 0.6.8 — "One Question, Three Bugs" (milestone prefix N)

**Scoped from a player's question, not from a plan.** The report:

> Does the AI believe it has to play a land at the beginning of MAIN1 before
> doing anything else? Playing against Gemini 3.7, even when it has a Lotus
> Cobra, it still plays a land first and loses out on the additional mana. If
> it's just Gemini being dumb, no worries — just wanted to make sure our harness
> isn't forcing it to do this.

**The harness was not forcing it, and Gemini was not being dumb.** Playing the
land first is the CORRECT play with a Lotus Cobra. Answering the question
properly turned up three independent defects stacked on top of each other, any
one of which alone would have made the card look broken.

---

## The question itself, answered

Checked all three places an ordering could be imposed:

| | |
|---|---|
| the prompt (`services/gemini.js`) | no ordering rule. The only land instruction is the LIMIT ("at most one per turn"), and it explicitly says "you can run multiple actions in sequence" |
| the executor (`engine/aiExecutor.js`) | no sorting — it runs the action list in the order given |
| Practice Mode (`services/dummyAi.js`) | **does** hardcode land-first, at literally `// 1. Play a land`. That is the scripted opponent, not the LLM path |

Two mild biases do exist in the prompt and are worth knowing: "Land Drop Limit"
is the FIRST item of the mandatory Rules Audit, and the output-format example
lists `PLAY_LAND` before `CAST_SPELL`. Neither is a rule.

---

## N1 — the queue paused at two of its branches

`applyAiAction`'s contract has said this since it was written: *"shouldPause means
the action put something on the stack, so the queue has to wait for it to resolve
before the next action runs."* It was maintained BY HAND at `CAST_SPELL` and
`ACTIVATE_ABILITY`, and every other action that can stack something violated it.

`PLAY_LAND` is the one that showed. It routes through `enterBattlefield`, which
fires ETB and LANDFALL, and a landfall trigger goes on the STACK — measured,
Lotus Cobra returns `fired=[] stacked=["Lotus Cobra"]` with the mana pool
untouched at that moment.

Now asked of the STACK rather than added as a third branch, because "which
actions can stack something" is not a list anyone keeps correct — `DECLARE_ATTACK`
fires attack triggers too, and the next action added would have had the same hole.

## N2 — nobody asked which colour

Lotus Cobra adds "one mana of **any color**". The colour is a CHOICE, and
`toMutations`' mana arm refuses every choice-shaped production outright:

```js
if (!e.produces || e.variable || e.choice || e.anyColor) break;
```

That refusal is CORRECT and stays — guessing a colour is the confident-wrong-answer
failure this codebase names one function away, in `manaAbilityProduction`. What
was missing is anybody to ASK.

The ACTIVATED half always had an asker: the click flow prompts before charging
the cost. A trigger has no click, so the decision rides GAME state through the
chooseOne channel — a decision the step funnel cannot see is a decision the game
walks over, learned three times now. The AI answers by policy, taking the colour
its own cards want most.

**Measured before building:** fourteen cards in the corpus produce any-colour
mana and **eleven are activated and already worked**. Of the three triggered, two
(Shiny Impetus, Tireless Provisioner) make Treasure or Food tokens and only
mention a colour inside the TOKEN's reminder text. **Lotus Cobra is the only card
with this shape.** One card — below the reach bar this project usually applies,
and built anyway because it came from a real game, which is how 0.6.3 was scoped
too.

## N3 — the flag could not be heard

`shouldPause` was assigned INSIDE a `setGameState` updater and read on the very
next line. React runs updaters lazily, so the read almost always saw the stale
`false`.

**This is why N1 alone changed nothing a player could see.** The engine reported
the pause correctly and the caller could not hear it. The file already warned
about this race in two places; nothing had closed it.

`flushSync` commits the update before returning. Safe here for the reason it is
usually unsafe elsewhere: this runs in an async queue callback, never during
render, and the queue applies about one action per second.

The toasts moved OUT of the updater in the same change. StrictMode is on and
double-invokes updaters, so every AI toast fired twice in development — cosmetic,
but it is a side effect in what is supposed to be a pure function, and it is the
same impurity that made the flag unreadable.

---

## The result, driven

`scenarios/cobra-landfall-mana.json` reproduces it.

**Before:** land → tap a Forest → cast Llanowar Elves → the Cobra trigger resolves
afterwards, having done nothing at all.

**After:** land → `[Trigger] "Lotus Cobra": AI adds 1×{G}` → cast — and the AI
pays for Llanowar Elves **entirely out of the trigger's mana, leaving all three
of its Forests untapped**. Zero `[Mana]` tap lines in the whole turn.

Simic Ramp 62 → 63 cards, 97 → 98 abilities, "nothing at all" 5 → 4, and Lotus
Cobra leaves the "no rung at all" list. Gates: 1894 tests across 124 files, 0
lint errors, clean build.

---

## The rules this release adds

**A contract stated in a doc comment is not enforced by the doc comment.**
`applyAiAction` has described its pause invariant accurately since it was
written, and maintained it at two of the branches that owed it. The fix was to
ask the STACK — the thing the invariant is actually about — rather than to add a
third branch and hope the fourth remembers.

**A fix nothing can hear is not a fix.** N1 was correct, tested, and completely
invisible in play. It was worth saying so plainly rather than reporting it as
done — and the only way to know was to drive it.

**Answer the question that was asked, then keep pulling.** The player asked
whether the harness forced an ordering. It did not, and stopping there would have
left "Gemini being dumb" as the accepted answer for three real bugs.

## Where this stands

**0.6.8 SHIPPED 2026-08-24 (v0.6.8).** Gates: 1894 tests + 1 expected-fail across
124 files, 0 lint errors / 2 intended warnings, clean build.

## Follow-ups leaving 0.6.8

- **Light Up the Stage / Theater of Horrors** — both newly reachable now that
  0.6.7's `lifeLostThisTurn` exists. Spectacle is an alternative cast cost;
  Theater is a conditional play-permission.
- The prompt tells the model its subsequent actions "will be discarded" when an
  action stacks something. They are not — the queue is sliced and RESUMED
  (`setAiActionQueue(currentQueue.slice(index + 1))`). The instruction makes the
  model under-plan its turn. Not changed here because the claim may still hold
  for the search/brainstorm paths, which were not checked.
- Carried from earlier: **L3** (`progressPhase` re-implements the priority grant
  inline), **J3d** (an `attackBatch` event), and the four per-card items from
  0.6.7's Classes and Sagas.
