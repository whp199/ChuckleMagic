# 0.7.14 — "Played It"

**Milestone prefix `ZD`–`ZF`. Built 2026-08-30, against `v0.7.13`.**

This release is named for how it was found. Three of its four defects came from
**driving a real game against Gemini Flash**, not from reading code — and the
fourth was found by a compile-level sweep that could not, by construction, have
seen any of the other three.

It also closes the question `docs/NEXT_SESSION.md` §1 had been asking for two
releases: **the fixes that had never met a card have now met one.**

---

## What the live games proved

The user provided an OpenRouter key (`or-key`, gitignored) and standing
permission to build test decks. Two games were played against
`google/gemini-3.7-flash`, with decks built to make specific things happen.

| Fix | First proved in play | Evidence |
|---|---|---|
| **0.7.12 Z2** the `draw` event | 0.7.14 | `[Trigger] "Mind's Eye" draw trigger(s) pushed onto the Stack` → `AI pays {1} and draws a card`. Fired 4×, **including on the DRAW STEP** — the half that had never worked in any release |
| **0.7.12 Z3** Damn's overload | 0.7.14 | The cast prompt offered `Overload {2}{W}{W}` / `Cast normally` |
| **0.7.12 Z7** Arixmethes | 0.7.14 | Entered with `{slumber: 5}`; fell to `{slumber: 3}` as its own cast-trigger removed them |
| **0.7.13 ZB** the `life` modal atom | 0.7.14 | The AI cast Titan of Industry and went to 45 life |
| **0.7.13 ZC** stacking | 0.7.14 | 22 permanents rendered as 20 cards: `Goblin Token ×2` and `Forest ×2` |
| **0.7.13 Z5** the AI-facing villainous scorer | 0.7.14 | See ZD below — it took the discard |
| **0.7.14 ZE** proactive instants | 0.7.14 | The AI cast Fact or Fiction, a card it could not cast before this release |

Zero `[Not applied]` lines and zero "cannot read" lines across both games.

**Still unproven: Cleansing Nova's mode veto.** The AI drew the card and never
had a board where casting it was right — which is arguably the veto working, and
is not the same as observing it work. It is the one row left.

---

## ZD — the AI stops choosing a mode that does nothing, or one that hurts it

`dummyAi.js` took the first mode needing no target, **unconditionally**. Every
untargeted mode the engine served before 0.7.13 was own-side upside, so that was
accidentally right and nobody noticed. Two cards made it visibly wrong, and they
fail in different ways:

- **Cleansing Nova** — a regression *0.7.13 introduced* by making the card
  compile for the first time. Mode 0 is a symmetric wipe. Measured: with the AI
  holding a 5/2 and a 4/2 against the player's lone 1/2, it cast the Nova and
  destroyed all three, **trading two of its own for one**. Mode 1 was never
  considered.
- **Rip Apart** — older, and nobody had noticed. Mode 0 is *"deals 3 damage to
  target creature or planeswalker"*, and `damage` is deliberately outside
  `TARGETING_KINDS` since 0.6.3 H7a — so the mode scores untargeted, no target is
  supplied, and the emitter produces **zero mutations**. Two mana for nothing,
  every game, with mode 1 unreachable behind it.

### A veto, not a ranking — and that is the design decision

It was built as a ranking first and cut, for two measured reasons. A ranking
needs **weights**, and weights rot. And reordering modes *arms* two landmines
that printed order currently keeps out of reach:

- **Boros Charm mode 2**, *"Target creature gains double strike"* — the caster's
  target loop aims every targeted mode at the **opponent's** board without asking
  whether a mode is removal or a gift.
- **Rakdos Charm mode 2**, *"Each creature deals 1 damage to its controller"* —
  compiles to a single `CHANGE_LIFE` against the caster.

Printed order is untouched, so a mode is only reached when everything before it
was refused for a stated reason. Both landmines are themselves vetoed if ever
reached, and tests pin that.

### Why it simulates instead of counting mutations

`resolution.js` has guarded blanks with `if (muts.length > 0)` since before
0.7.13, and that test is **structurally blind** to the family that matters:
`DESTROY_ALL` and `EXILE_ZONE` emit unconditionally, so a wipe with nothing to
wipe and a graveyard-exile against an empty graveyard both look busy.
`applyMutations` is pure, so applying a mode to a throwaway copy and diffing uses
the **real appliers** — it cannot drift from them, and it sees an empty wipe for
what it is.

### A body count is not a valuation

The first implementation scored permanents one apiece and therefore traded an
**8/8 for a 1/1** quite happily. Adversarial review caught it. A permanent is
worth one card plus its power, which exists for exactly that question. An **even
trade is refused too**: a card spent to break even is a card behind.

### Proved live

`scenarios/davros-villainous-ai-facing.json` puts Davros on the **player's**
side, so `villainousCostToFacing` is what decides — the path 0.7.13 rewrote and
that had never run. Against Gemini Flash:

```
Combat: PLAYER declares attacking "Davros, Dalek Creator"   -> AI 40 -> 37
[Trigger] "Davros, Dalek Creator" end-step trigger(s) pushed onto the Stack.
PLAYER creates 1 "Dalek" token(s) on the Battlefield.
AI discards 1 card(s): "Grizzly Bears".
```

The Dalek appearing needs the **trailing intervening-if** that used to make the
whole trigger unreadable. And Davros prints *"You draw a card"* FIRST — the old
take-the-first-option code would have handed the player a card.

---

## ZE — the practice AI holds the instants it can USE, not all of them

0.4.0 W4 stopped the AI firing instants at sorcery speed into an empty stack (a
driven game logged four Counterspells in a row, each *"resolves, but there was no
spell to counter"*). Its reasoning is exactly right about counters and about
removal saved for an attacker. It was implemented as **"hold every instant"**,
and that is exactly wrong about everything else.

`generateDummyResponse` spends an instant on precisely two shapes. An instant
matching neither was not being *held*, it was being **buried**.

| | before | after |
|---|---|---|
| Castable in a main phase | **0** | **30** |
| Held for the response rung | 65 | 30 *(W4, unchanged)* |
| X-cost — a pre-existing gap | — | 5 |
| Unexplained | — | **0** |

The predicate is defined **from the response rung's own two patterns**, so the
two policies cannot drift: whatever that rung learns to spend, this one starts
holding.

### The deadlock it surfaced

`cheapestHeldInstant` scans every respondable spell in hand — **including the one
being considered**. Unreachable by construction while all instants were filtered
out. The moment the filter narrowed it closed: asked whether to cast Heroic
Intervention, the AI answered *"no, I am holding two mana for Heroic
Intervention"*, every turn, forever.

---

## ZF — the land-drop gate read a stale render

Found by playing. Turn 6 of the validation run logged:

```
PLAYER plays land: "Mountain"
PLAYER plays land: "Celestial Colonnade"
```

Every other turn, both sides, shows exactly one. Sandbox was off.

`handlePlayerPlayLand` gated on `gameState.landsPlayedThisTurn` — *this render's
snapshot*. Two plays dispatched before React re-renders both read the same
pre-play count, so the second sails through a gate doing its job perfectly
against stale data. A harness dispatching quickly is one way in; **a fast
double-click is the human one**.

`gameStateRef.current` is the value the rest of that handler already trusts — the
landfall read eight lines below has used it since 0.6.2. The gate was the one
part still on the closure.

**No test pins this.** It is a React timing defect, and a unit test would have to
fake the double-dispatch to catch it. What found it was playing the game.

---

## A negative result worth keeping: do NOT suppress provider reasoning

Recorded so nobody spends the afternoon on it twice.

`google/gemini-3.7-flash` is a reasoning model, and the app sends no `reasoning`
parameter. On a **toy** prompt (`{"ok":true}`), `reasoning:{effort:"minimal"}`
looked like a 26× completion-cost win: 84 tokens → 5, of which 79 → 0 were
reasoning. It also reproduced a `content: null` response under a tight
`max_tokens`, which is the 0.7.12 Z6 failure class.

**Measured on the three real prompts captured from a game (40 calls, $0.17), the
conclusion inverts.**

| actor prompt, turn 1, nothing castable | played the correct tapped land |
|---|---|
| baseline (what the app sends) | **7/7** |
| `effort: minimal` | 1/7 |
| `effort: low` | 1/7 |

Fisher one-sided **p = 0.0003**. Every action was legal and every response
parsed, so the rules validator would never flag it — the degradation is purely in
**play strength**, which is the one thing a playtest harness exists to provide.

Three further findings:

- **The toy result does not transfer.** On real 13–16k-char prompts `minimal`
  leaves reasoning at 0–240 tokens for the actor and barely moves chat. It is a
  nudge, not a switch — so it would not have fixed Z6 either.
- **The savings are smaller than the toy implies**, because prompt tokens
  dominate. The enactor, the most expensive caller, gives up only 19%.
- **There is a mechanical reason it backfires.** The prompt *demands* a rules
  audit inside `thoughtProcess`, so suppressing provider reasoning moves it into
  billable output content. Completion tokens fall 61% while reasoning falls 100%.

Z6 did not reproduce at all in 39 scored calls, so this experiment says nothing
about the empty-response rate; a ~5% defect sits inside the noise.

**No change was made. Do not revisit without a play-strength measurement.**

---

## `decks/` — a committed home for test fixtures

Two releases of fixes went unverified because the decks never contained the
cards. `decks/` fixes that: small, colour-greedy, deliberately illegal lists
built so the card under test arrives in the opening hand. **Not gitignored** —
the point of a fixture is that the next session gets the same board. The README
covers loading a pair through `localStorage` and driving the game with the DEV
`window.__chuckle.do` API.

---

## Where this stands

| Gate | Result |
|---|---|
| `npm test` | **2589 passed** + 1 expected fail, 189 files (from 2560 + 1, 187) |
| `npm run lint` | 0 errors, 2 warnings (the standing `exhaustive-deps` pair) |
| `npm run build` | clean |
| Merged corpus | **252**/310 cards · **439**/580 abilities — unmoved, deliberately |

Coverage is unmoved because nothing here is a coverage fix: three defects are in
how the AI *chooses*, and one is React timing. That class is invisible to the
instrument by construction, which is the standing argument for live games.

### Follow-ups, each with its reason

- **Cleansing Nova's mode veto is still unobserved in play.** Build a scenario
  that forces the board — the AI ahead on creatures with the Nova in hand.
- **Mass bounce (Perplexing Test) stays unshipped** behind the AI's
  untargeted-mode selection, which is now vetoed but still not *ranked*. Ranking
  needs the two landmines in ZD closed first.
- **The AI aims every targeted mode at the opponent's board** without asking
  whether the mode is removal or a gift (`dummyAi.js`'s `threats` list). Latent
  today; it is the landmine ZD's veto is protecting.
- **Five X-cost instants** the practice AI still cannot cast (Blue Sun's Zenith,
  Magmaquake, Pull from Tomorrow, Commune with Lava, Klauth's Will). Pre-existing.
- **The four lane render sites** (251 lines, differing by three things) want a
  shared component — on its own, never riding a behaviour change.
- **Adventure** remains scoped and unbuilt (`docs/milestones/stacked-0713.md`).
