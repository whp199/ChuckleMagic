# 0.4.2 — "Reach"

**SHIPPED as v0.4.2 · from `main` at v0.4.1 · milestone prefix `Y`**

This release takes the item that was scoped and measured: **the 28 non-land
cards in the EDHREC top 200 that the engine still cannot execute.**

The scenario sandbox editor was deferred a third time at the start of this
release (its roadmap entry was a bare heading with no pass condition) — and
then **brought back in as Y2 on 2026-08-16**, once it had an actual user and
therefore an actual scope. That user is the harness driving the game, not a
player: the goal is to set up and *play* a scenario against a live model
without clicking anything. See Y2 below.

---

## The number this release is scoped from

Baseline at v0.4.1, re-measured with `npm run coverage-report -- --top 200`:

| | v0.4.1 |
|---|---|
| **executable, non-land** | 83/111 (74.8%) ← steer by this |
| executable, all 200 | 162/200 (81.0%) |
| rank 1–50 / 51–100 / 101–200 | 94% / 88% / 71% |
| instants & sorceries executing | 11 |

Unlike 0.4.0 and 0.4.1, **this IS a coverage release** and is expected to move
these numbers. A flat result here is a failure, not a structural trade.

`docs/PROJECT_STATE.md` §5 warns that "nothing left is a 3-for-1," and that is
true — but measuring the clusters first (0.3.4's habit (b)) found something the
roadmap did not know: **three of the 28 are blocked by parser defects, not by
missing features.** Those come first, because a defect that makes the compiler
misread text it already understands is cheaper and lower-risk than any new
mechanic, and because they are the exact failure class this project keeps
finding — *a card that falls between two rungs and is owned by nobody.*

### What the measurement actually found

Probing the compiler directly against real Scryfall text (`compileAbilities`,
`compiledSpellEffects`, `activatableAbilities`, `getManaProduction`):

**1. An ability-word prefix breaks trigger detection entirely.**

```
'Landfall — Whenever a land you control enters, create a Food token…'
   → kind=spell  conf=unparsed        ← WRONG
'Whenever a land you control enters, create a Food token…'
   → kind=triggered conf=parsed effects=[token]   ← correct
```

The italic ability word (`Landfall —`, `Magecraft —`, `Imprint —`,
`Constellation —`) is reminder flavor with no rules meaning, and the trigger
regexes anchor on `Whenever`/`When`/`At the beginning`. With the prefix in
front, nothing matches, the clause is misfiled as an unparsed *spell*, and the
card goes silent. Confirmed on Landfall, Magecraft and Constellation wordings.
**Top-200 cards affected: 3** (Tireless Provisioner #180, Storm-Kiln Artist
#200, Chrome Mox #142) — and every future ability-word card for free.

**2. A mana ability with a non-mana cost is owned by nobody.**

Lotus Petal and Ashnod's Altar compile to `kind=mana`, so the ability compiler
correctly recognises them — then `activatableAbilities` deliberately excludes
mana abilities (they resolve immediately and never use the stack, which is
right), while `rules.js getManaProduction` only knows sources whose cost is
`{T}` or nothing. Neither rung claims them, so both cards do nothing at all.
**Top-200 affected: 2 non-land** (Lotus Petal #115, Ashnod's Altar #128), plus
Phyrexian Tower and Mana Confluence among the lands.

**3. An unreadable additional cost sinks a spell whose payload parses fine.**

```
Village Rites  → [UNPARSED("As an additional cost… sacrifice a creature"), draw]
Deadly Dispute → [UNPARSED("As an additional cost… sacrifice an artifact"), draw, token]
```

0.3.3 U2b built additional cast costs, but taught the parser only `life` and
`discard`. A compiled spell is all-or-nothing (architecture rule 9 — correctly
so), and the `sacrifice` variant is unreadable, so both cards fall through
despite their payload compiling perfectly. The cost *atom* already exists
(`abilities.js` parses `sacrifice` for activated-ability costs) and
`payNonManaCosts` already knows how to charge it — this is wiring two halves
that were built separately, not new machinery.
**Top-200 affected: 2** (Deadly Dispute #125, Village Rites #194).

**4. The search rung refuses a tutor with a rider.**

Vampiric Tutor compiles to `[search, life]` and is then refused, because the
search rung requires a *sole* search clause (`soleSearchSpec`). 0.3.4 V1's rule
— "a search atom is serviceable only by the search rung; if that rung declines,
nobody may" — is right and stays; the fix is to let the rung *accept* a search
plus a simple non-interactive rider rather than to let another rung claim it.
**Top-200 affected: 1** (Vampiric Tutor #106).

---

## Scope

**Milestone order follows the measurement, not this list.** Y7 (Overload) was
added and taken ahead of Y5 because it is rank **48** — the highest-ranked card
the release could still reach — while Y5 and Ponder each measure at exactly one
top-200 card. Scope from measurement, not from the order things were written
down.

**0.4.2 is coverage plus one tooling milestone.** Every *card* milestone must
move the non-land number and re-measures before and after (§1a). The one
exception is **Y2, which moves zero cards and declares that up front** — the
same structural exemption 0.4.0 and 0.4.1 took, and it is only legitimate
because it is stated in advance rather than discovered afterwards.

Replacement effects (Doubling Season, Hardened Scales) and copy effects stay
out — both are CR 614/706 structural work that would eat the whole release for
3 cards and belong in their own.

---

## Milestones

| | What it does | Cards | Status |
|---|---|---|---|
| **Y1a** | Ability-word prefixes (`Landfall —`, `Magecraft —`) | 1 | **done** |
| **Y1b** | Sacrifice as an additional cast cost | 2 | **done** |
| **Y1c** | Orphaned mana abilities (Lotus Petal, Ashnod's Altar) | 2 | **done** |
| **Y2** | **Scenarios** — the sandbox editor, as a spec format + loader + panel | **0** | **done** |
| **Y3** | Search with riders; the tutor rung stops being all-or-nothing about its own clause | 1 | **done** |
| **Y4** | Attack taxes — Propaganda, Ghostly Prison. A combat-rules change at declare-attackers, NOT a resolution prompt | 2 | **done** |
| **Y5** | "Unless that player pays" interventions, generalised off the registry | 1 | **done** |
| **Y6** | Library manipulation — Frantic Search, Windfall done; **Ponder outstanding** | 3 | partial |
| **Y7** | **Overload** — Cyclonic Rift (#48, the highest-ranked card left) | 1 | **done** |

### Measured so far

| | v0.4.1 | Y1a | Y1b | Y1c | Y3 | Y4 | Y6 | Y7 |
|---|---|---|---|---|---|---|---|---|
| **non-land executable** | 83/111 (74.8%) | 84 | 86 | 88 | 89 | 91 | 94 | **95/111 (85.6%)** |
| all 200 | 162 (81.0%) | 163 | 165 | 168 | 169 | 171 | 174 | **175 (87.5%)** |
| rank 1–50 | 94% | | | | | | | **96%** |
| rank 51–100 | 88% | | | | | | | **90%** |
| rank 101–200 | 71% | 72% | 74% | 77% | 78% | 80% | 82% | **82%** |
| instants/sorceries executing | 11 | 11 | 13 | 13 | 13 | 13 | 16 | **17** |

**+12 non-land cards, 74.8% → 85.6%.** Vampiric Tutor counts under the search
rung rather than the instant/sorcery line, which is why that column is flat
at Y3.

Regression floor also moved: preset Elvish **66 → 68**/78, Simic 56/78.

One of Y6's +3 is a **measurement correction, not new work** — Flawless
Maneuver was always executable, but `coverage-report` probed `toMutations`
against no state at all, so any atom that reads the BOARD (a mass grant's
creatures, Windfall's count, the untap's lands) emitted nothing and scored as
"parses but does nothing". The probe is now a small plausible board, and
`parse-no-emit` went 2 → 0. Under-counting is the same failure as
over-counting, just in the direction that flatters nobody.

Y2 (tooling) is absent from this table on purpose: it moves zero cards and
said so up front.

Y1a's estimate of 3 cards was wrong — it is 1. The prefix strip is necessary
for all three but not sufficient for two of them: Tireless Provisioner still
cannot read "a Food token **or** a Treasure token" (a choice between two token
types) and Chrome Mox's imprint-exile is its own shape. Both stay honestly
silent, which is the correct outcome, and the fix is still right for every
ability-word card that follows.

Y1 is defect work and landed first. **Y2 is tooling and comes next, before the
remaining card work** — it pays for itself across Y3–Y6, and Y4 (attack taxes)
is combat work that needs exactly the repeatable combat setups Y2 provides,
including the open `aiHasResponseWindow` end-step finding carried from 0.4.1.
Y3–Y6 are features in the roadmap's own priority order.

**If the release has to stop early, it stops after a completed milestone with
gates green** — this is explicitly a "get as far as you can" release, so
partial progress is a valid outcome as long as every landed milestone is whole.

### Y1 — the three parser defects

- **Ability words.** Strip a leading `<Word(s)> — ` before classifying a
  clause, where the remainder begins with a trigger keyword. Must NOT eat
  modal `Choose one —` (which is a real rules structure that 0.3.4 V4 owns) —
  the guard is that an ability word is followed by `Whenever`/`When`/`At the
  beginning`, and `Choose one/two/one or more` never is.
- **Orphaned mana abilities.** Give a mana ability whose cost is not merely
  `{T}` a rung that will actually run it. The cost atoms and the payment path
  both already exist; what is missing is the decision about *which* rung owns
  it. Prefer teaching the existing activation path over inventing a fourth
  mana route — architecture rule 2 (one state applier) and rule 6a (mana is
  conserved; `solveManaPayment` owns both halves of a payment) both apply, and
  a sacrifice-for-mana source that mints mana without paying its cost would be
  the 0.4.0 double-spend bug wearing a different hat.

  **Investigated 2026-08-16; not yet built.** The two halves are further apart
  than they look, and the gap is deliberate on one side:

  - `compileAbilities` files these under `kind: 'mana'`, and
    `abilities.js:1621` exports `manaAbilities()` to read them — **which
    nothing in the app calls.** It is dead code. `activatableAbilities` filters
    to `activated`/`loyalty` only, so the compiler's correct read of Lotus
    Petal reaches no consumer at all.
  - `rules.js getManaProduction` — the rung that actually feeds the auto-tapper
    — explicitly skips any activation containing
    `sacrifice|pay|discard|exile|remove`. **That exclusion must stay.** It is
    what stops `solveManaPayment` from silently sacrificing a creature to
    Ashnod's Altar to pay for a spell the player was merely trying to cast.
    Auto-tapping a Lotus Petal is arguably fine; auto-sacrificing a creature
    is not, and the solver cannot tell the two apart.

  So the fix is **not** to loosen `getManaProduction`. It is to make these
  manually activatable: the player clicks the permanent, pays the cost through
  the picker that already exists, and the mana lands in the pool. The
  complication to design around is CR 605.3 — a mana ability uses no stack and
  resolves immediately — so it cannot reuse the activation path's stack push
  unchanged. `ADD_MANA` (0.3.4 V2, `mutations.js:512`) is the applier verb it
  should emit.

  Deferred rather than rushed: this is rule-6a territory, where the last bug
  minted mana for both sides and passed nine tests that only ever asked
  whether a cost *could* be paid. Test the pool after.
- **Additional cost: sacrifice.** Extend 0.3.3 U2b's additional-cost parser
  from `life`/`discard` to `sacrifice <filter>`. Reuse `payNonManaCosts` so
  the sacrifice fires `dies` for free (architecture rule 2 — this is exactly
  why that rule exists).

### Y2 — Scenarios (the sandbox editor)

**This milestone moves ZERO cards, and says so up front** — §1a permits that
only for structural work that declares it in advance, exactly as 0.4.0 and
0.4.1 did. It is scoped from a different question: *how long does it take to
put the game in the state a bug lives in, and can it be done without clicking?*

Deferred three times (0.3.0, 0.4.0, 0.4.2) because "scenario sandbox editor"
was never scoped. It is now, by its actual user: **the harness driving the
game.** The user does not play Practice Mode much any more — real testing is
against a live model over OpenRouter — and a model round-trip is slow,
costs money, and is nondeterministic, so the setup has to be exact and the
play has to be scriptable.

Measured friction from the 0.4.1/0.4.2 driven-game sessions, in cost order:

1. Reaching a board state took 6–10 tool calls (launch → decks → commanders →
   start → keep hand → inject synthetic state via `localStorage` + reload).
2. **Clicking.** `.click()` sometimes worked and sometimes needed a dispatched
   `MouseEvent`; casting needs `dblclick`; the card root is 3 DOM ancestors up;
   and the same card name on the battlefield *and* in a modal had to be
   disambiguated by z-index.
3. Reads lag renders — clicking then reading `innerText` in the same call
   returns pre-render text.
4. Card text was hand-typed into fixtures, which §6 explicitly warns against.
5. Hand-forged stack items produced duplicate `instanceId`s and React key
   errors that polluted the console for a whole session.

| | |
|---|---|
| **Y2a** | The spec format + loader — `src/services/scenario.js` |
| **Y2b** | The action API — drive play without clicking |
| **Y2c** | The panel, and committed `scenarios/` fixtures |

**Y2a — spec and loader.** A scenario is a small JSON document: turn, phase,
active player, `priorityPlayer`, `passedInSuccession`, then per side life,
mana pool, commander, and each zone as a list of card **names** (a bare string,
or an object carrying `tapped` / `counters` / `attacking` / `summoningSickness`),
plus a `stack` list with controller and target. The loader:

- resolves every name through **`fetchCardDetails`** — the same cache →
  Scryfall → `cardDatabase` path the real importer uses. Oracle text is never
  written into a scenario file, which keeps §4 rule 12's two-templatings
  problem out of the fixtures entirely.
- **mints its own `instanceId`s** and stamps `owner` (rule 8: owner is
  stamped, never inferred). Hand-written ids are ignored — that is the
  duplicate-key bug above, designed out.
- sets `mulliganPhase: false`, or the phase automation halts and the game
  looks hung (the standing gotcha in `chucklemagic-verification-tricks`).

**Y2b — the action API.** `window.__chuckle.do.*`, dev-only, addressing cards
by **name** rather than instanceId: `cast`, `playLand`, `pass`, `activate`,
`attack`, `block`, `target`, `payCost`, `chooseModes`, `nextStep`.

> **The load-bearing rule: every one of these calls the handler the UI already
> calls** — `handlePlayerCastSpell`, `passPriorityFor`, `handleDeclareAttacker`,
> `handleCompleteCastCost` and friends. It is a remote control, never a second
> implementation. A parallel cast path would verify code no player ever runs,
> and this release already found a bug (Y1b's `resolvingCard`) that lived
> *only* in the `Tabletop` cast flow and that every unit test missed.

**Y2c — panel and fixtures.** A minimal dev panel to load/save the current
board as scenario text, and `scenarios/*.json` retrofitted for the bugs this
project found the hard way — the combat priority deadlock, the pre-floated
mana double-spend, Village Rites' premature graveyard, Scute Swarm's
"instead". §6's standing complaint is that unit tests keep missing shipped
bugs and only a driven game catches them; today that driving is artisanal and
thrown away after each session. This makes it repeatable.

Out of scope for v1: an assertion/expected-outcome DSL (the unit suite is
already that), and more than two players.

### Y3 — search with riders

Let the search rung accept a search clause plus riders it can service
deterministically (life payment, a draw), rather than only a lone search. The
0.3.4 rule stands — nobody but the search rung may service a search atom — so
this widens what that rung accepts, and does not hand the clause to anyone
else. Vampiric Tutor and Demonic Tutor have near-identical text with opposite
destinations; the existing destination parsing is not to be loosened.

### Y4 — attack taxes

Propaganda and Ghostly Prison share one clause verbatim. This is **not** a
resolution prompt — it is a rule that applies at declare-attackers, to the
attacking player, per attacking creature. It needs a real cost check in the
combat flow for both sides (the player's declare-attackers UI and
`validateAiAction`), which is why the roadmap lists it separately from the
interventions despite the similar "unless … pays" wording.

### Y5 — interventions

Esper Sentinel's "draw a card unless that player pays {X}" is the same prompt
shape the registry hand-writes today for Rhystic Study. Generalise it off the
named entries. §3's note stands: this needs a choice UI the *opponent*
answers, and for the AI a deterministic pay/decline policy.

### Y6 — library manipulation

- **Ponder** — "look at the top three, put them back in any order, you may
  shuffle, draw." `ScrySurveilModal` already exists and is the natural home
  for a 3-card reorder; the shuffle and draw halves already parse.
- **Frantic Search** — draw 3, discard 2, untap up to three lands.
- **Windfall** — each player discards their hand and draws that many.

---

## Verification

Gates (`npm run lint && npm test && npm run build`) green at every milestone,
a real commit per milestone, and **`npm run coverage-report -- --top 200`
re-measured at each one** — a coverage milestone that does not move the
non-land number was mis-scoped, and unlike 0.4.0/0.4.1 there is no structural
exemption available here.

Plus the standing habit that has caught something every release since R2:
**drive a real game.** Y1's mana-ability work in particular must be checked on
a live board rather than in tests alone — the 0.4.0 double-spend bug passed
nine unit tests that all asked "can this be paid?" and none that asked "what
is in the pool afterwards?" (architecture rule 6a). Test the pool after.

Carried from 0.4.1 X4 and still open: **`aiHasResponseWindow` only opens an
ambient response window at the player's `end` step**, so AI removal never
interrupts an attacker before damage, and a combat trick has still never been
demonstrated live. Not this release's headline, but it is the honest next
question about combat and Y3 touches that code.
