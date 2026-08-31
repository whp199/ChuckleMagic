# 0.7.10 — "Asked, Not Told"

**Milestone prefix `Y`. Built 2026-08-28, against `v0.7.9`.**

This release started as a question, not a bug report:

> *"To get this into a generally-playable state, is there a way we could make
> the AI resolution enactor strong enough, or give it the tools, to resolve
> more triggers without the need of all this coding we are doing?"*

Two cards came with it. They turned out to be the two different answers.

---

## The two ceilings

**Cyberdrive Awakener** — *"did not let me attack with my mana rocks."* The
enactor was invoked, and from the saved log it understood the card completely:

> `thoughtProcess`: "It affects all noncreature artifacts controlled by the
> active player: Talisman of Indulgence, Geth's Grimoire, Mind's Eye, and Dimir
> Signet. Each becomes a 4/4 artifact creature until end of turn (and gains
> flying from Cyberdrive Awakener's static ability). **Continuous animation
> effects are tracked by the game engine's layer system.**"
>
> `mutations`: `[ { "type": "LOG_MESSAGE", ... } ]`

Right four permanents, right stats, right duration, right source for the
flying — and one log line, because **there was no verb for it**, and it assumed
the engine had one. A larger model changes nothing here.

**Mind's Eye** — *"I didn't see the option to draw."* The enactor was never
invoked. Four AI draws after it hit the table, zero triggers. Not an enactor
problem in any degree: an event the bus does not deliver.

So the answer to the question is **yes, but only for the first kind**, and the
ceiling is vocabulary and reach rather than intelligence.

---

## What the measurement said

Rather than guess at how much is left, both ends were measured.

**From the live 34-minute session:** 16 enactor calls total, median 8.2s. Of
those, 4 emitted only a `LOG_MESSAGE` — and **three were correct refusals**
("AI controls no creatures to sacrifice", "AI lost 0 life this turn"). One was
Cyberdrive. The scripted ladder already handles nearly everything; the enactor
is the last rung, not the main one. (The opponent AI is the real time sink: 66
calls, 7.8 of the 34 minutes.)

**From the corpus:** the engine implemented **26** mutation appliers and the
enactor prompt exposed **16**. The ten withheld were enumerated with reasons in
`aiValidation.js` — and two of those reasons were wrong rather than
conservative, which is what this release acts on.

---

## Y1 — `ANIMATE_PERMANENT`

`BECOME_CREATURE` looks like the verb for this and is not. It is **crew**
(CR 702.122b): it hardcodes a crew log line, stamps `crewedThisTurn`, and never
touches power or toughness, because a Vehicle prints its own. Animation *sets*
a base P/T the permanent does not have. That is why this is a second case and
not a widened first one — and why the old withheld-list reason
("needs card-specific state the model cannot see") was true of the *verb* and
false of the *effect*.

**The teardown already existed.** `stripUntilEndOfTurn` has restored
`originalTypeLine` / `originalPower` / `originalToughness` since 0.7.9 W8 — the
undo was written for crew and the do was never written for anything else.

Two bugs the tests caught that inspection would not have:

- **A Sol Ring has no printed power.** `originalPower ?? c.power` stamped
  `undefined`, the restore's `!== undefined` gate never fired, and the rock
  stayed a 4/4 artifact creature **permanently** — exactly the strand-forever
  failure `temporary.js`'s own comment block warns about, in a case it had not
  met. `null` is now the stamp meaning "delete it".
- **`??` treats that `null` stamp as absent**, so a *second* animation in the
  same turn overwrote it with the first animation's 4. `'originalPower' in c`
  is the record-once test.

And the model's own aside checked out: `Other artifact creatures you control
have flying` starts applying the instant the rock becomes an artifact creature,
so the animation is the whole fix. Asserted, because if it were false the verb
would only be half an answer.

## Y2 — `GRANT_TEMP`

The highest-frequency shape in Magic — "+N/+N and gains trample until end of
turn" is 40 of the 761 cached cards — and it was withheld as "documented
scripted-only" with nothing enforcing that.

Both new verbs write **raw properties** onto game objects (`card[flag] = true`),
which no other enactor mutation does. Unfiltered, that is a write primitive
pointed at game state: a model could set `tapped`, `owner`, `instanceId`. **The
keyword whitelist is the entire reason these could be opened at all**, and it is
`engine/abilities`' own `GRANTABLE_KEYWORDS` rather than a second copy — the
0.7.9 W8 drift lesson, one release old.

Protection takes colour **words**, not mana letters, because that is what
`targeting.js` reads (0.3.4 V5). A letter would be stored, match nothing, and
grant the player a protection they were told they had.

## Y3 — the guard, widened

`unappliedClauseNotes` existed and **did not catch Cyberdrive**. Its three
checks covered battlefield arrival, tokens and mill; an animation described and
not performed produced `[]`, so the failure reached the table as a confident
Judge line and was found by the player rather than the engine. *A verb without
its check just moves where the next silence happens.*

Two checks added, and one guard against the opposite error: a manland prints
`becomes a 3/2 … Elemental creature` inside an **activated ability** the
enactor never sees, so clause text is now read with cost-prefixed lines removed.
A cost symbol before the colon is the marker — not the colon alone, because
"When this creature enters, choose one:" is a trigger and stripping it would
drop real reports.

## Y4 — `REQUEST_CHOICE`, and the structural one

The ceiling 0.7.9 X5 named and could not fix: *"there is no verb for handing a
choice back to the human."* Breach the Multiverse milled ten from each library
for real and then narrated a reanimation over an unchanged board, with legal
targets sitting in both graveyards. The model obeyed "emit the part you CAN".

It can ask now. Two-sided exactly like `DISCARD`: the player gets a picker, the
AI answers on its own — and both halves compute the pool, the ranking, and the
resulting moves through a new leaf, `engine/cardPick.js`, so they cannot drift.
`Tabletop`'s `handleCompleteCardPick` and `cardPickPool` were moved onto it too;
three implementations of "what does choosing a card DO" was the alternative.

**The liveness check lives in the applier, deliberately.** `validateEnactorMutations`
runs **once**, against the state as it was *before* the resolution — the
snapshot problem X5 recorded. Breach mills, *then* chooses from the graveyards
the mill just filled. Rejecting on an empty pool from the validator would have
rejected the exact card this verb exists for.

Two follow-on traps, both self-inflicted and both closed:

- The Y3 battlefield-arrival check would have stamped `[Not applied]` on a
  **correct** Breach resolution, because opening a picker emits no `MOVE_CARD`.
  Asking counts.
- `CostChoiceModal`'s fallback caption reads *"choose N card(s) from the AI's
  hand"* — right for the request it was written for, a lie over the graveyard
  where enactor requests mostly point. A model that omits `prompt` can no longer
  mislabel the board.

---

## The pre-tag review — seven findings, all executably confirmed, all fixed

A 25-agent adversarial review of the diff ran before the tag (four lenses,
every finding attacked by refuters who executed their claims). Twenty-one
verdicts deduplicated to seven real defects — **every one in the new code**,
and the two worst on the release's own motivating card:

1. **The AI-side `REQUEST_CHOICE` disposed the resolving spell THREE times.**
   The AI arm re-enters `applyMutations`, whose disposal fallback cannot tell
   nested from outer — the Breach shape produced three graveyard copies of the
   sorcery sharing one instanceId, and a permanent would have entered the
   battlefield per nest. The 0.7.9 X6 comment at the fallback *predicted this
   exact hazard*. Fixed: the nested call gets `resolvingCard: null`; disposal
   belongs to the outer call alone.
2. **Two player-side requests in one batch: the second silently clobbered the
   first.** Reachable by following the release's own prompt, which instructs
   "for each player, choose…" as two mutations. Fixed: a request arriving
   while one is open chains onto the `then` tail `handleCompleteCardPick` has
   serviced since 0.6.0 E8c, with a per-link pickId so each question remounts.
3. **An omitted `controller` defaulted to 'player'.** An AI-cast Zombify whose
   model dropped the field handed the picker to the human, who then GAINED the
   reanimated Archon. Every sibling applier already fell back to the
   resolution's controller; now this one does too, and the validator passes
   the field through only when explicit.
4. **`rankForAi` was biggest-first for every pick**, so an AI answering a
   forced sacrifice on its own board fed it the Archon. The 0.6.0 E11b lesson
   was already written down in Tabletop's own onCancel: a destructive pick on
   your OWN pile gives up the least. Now it does.
5. **Animation residue outlived the battlefield.** An animated Sol Ring that
   died mid-turn sat in the graveyard as a creature-typed 4/4 for the rest of
   the game — `freshOnEntry` strips on ENTRY and the end-of-turn sweep reached
   only the two battlefields, so a card at rest was never restored, and
   "return a creature card from your graveyard" offered the rock (CR 121.7).
   Crew's type line had leaked this way since 0.7.0; Y1 widened it to power
   and toughness. Fixed at ONE site: the end-of-turn sweep now walks every
   zone through the same shared teardown.
6. **The Y3 checks false-accused planeswalkers, modal spells, and granted
   abilities.** Loyalty costs are bare `+1:`/`−3:` (no brace symbol, minus is
   U+2212), modal bullets may be the mode that DIDN'T resolve, and quoted text
   is a granted ability's words, not a claim about now. All three shapes are
   now stripped before the unconditional-clause checks read the text.
7. **The grant verbs' liveness check had the snapshot problem pointed the
   other way**: `[reanimate it, then it gains haste]` had the haste REJECTED,
   because the card wasn't on a battlefield in the pre-resolution snapshot.
   The validator now checks existence in ANY zone (the hallucination check);
   battlefield-ness at apply time is the applier's own idSet, which skips
   absentees.

Refuted and left alone, with reasons on file: destroy-through-indestructible
via raw MOVE_CARD (pre-existing, documented class), a pickId React-key
collision (unreachable), and a min-default mismatch (contradicted by
execution at every leg).

## Verification

| gate | result |
|---|---|
| suite | **2416 passed + 1 expected fail, 176 files** (v0.7.9: 2345 / 173) |
| lint | **0 errors**, 2 pre-existing warnings |
| build | clean |
| coverage | 250/310 cards, 435/580 abilities — **unchanged** |
| corpus routing sweep | **0 per-card changes across all 310 cards, 0 bucket drift** |
| gitignored-cache run | `.scryfall-cache` moved out of tree — **identical results** |
| pre-tag adversarial review | 7 confirmed findings, all fixed and pinned above |

The routing sweep and the zero coverage delta are the point: every change here
is *additive to the enactor path*. No scripted rung was touched, so no card
changed which rung serves it.

**Driven live**, because the `Tabletop` refactor is the part the suite cannot
see: Kroxa and Kunoros' chained `exileCards` → `returnToBattlefield` pick, cast
and answered through the real UI. Five cards exiled, Archon of Cruelty returned
to the battlefield, its own ETB trigger firing on arrival.

---

## What is NOT fixed, and why it is here

**Mind's Eye still does nothing.** It is not an enactor problem and no lever in
this release touches it. Diagnosed precisely and left for the next one, because
it is event-bus work with its own risk:

- `EVENT_CATALOG.draw` is `mode: 'scan'` with pattern `/whenever you draw a
  card/i`, and its comment says *"no printed card watches an opponent draw in
  this corpus"* — a population claim Mind's Eye is the counterexample to. The
  fix mirrors the `discard` row directly below it, which is `mode: 'observed'`
  with an `observes` predicate and works (it fired four times in the same game).
- **And a second, older bug found while checking that**: the turn's draw step
  calls `drawCards` directly, so it emits **no draw event at all**. The comment
  at `mutations.js` claims "the turn's own draw is emitted at its step". It is
  not. `Whenever you draw a card` therefore misses the draw step too — for
  Psychosis Crawler and Chasm Skulker as much as for Mind's Eye. Fixing it means
  touching the phase machine, where this project has been bitten before
  ("whichever won the race decided whether the trigger existed").

The compiled layer already reads Mind's Eye perfectly — event `draw`, scope
`opponent`, `payGate {1}` → `ifYouDo` → `draw 1`, and the pay-gate rung that
would prompt has existed since 0.6.0. Only the bus refuses to deliver.

**Lever 4 is untouched**: the enactor still sees a single pre-resolution
snapshot, the opponent's library is not in it, and graveyard listings predate
any mill in the same resolution. `REQUEST_CHOICE` is immune by construction,
but nothing else is.

**Unverified against a live model.** Every verb is proven at the applier,
validator and prompt level, and a test asserts the prompt names every verb the
validator accepts — that is the 0.7.7 W0 failure in one line, where `MILL` had
an applier and a validator for releases and the model was never told the word.
Whether the model *reaches for* these verbs needs a real API key and a game.
