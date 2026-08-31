# 0.4.3 — "Choices"

**SHIPPED as v0.4.3 · from `main` at v0.4.2 · milestone prefix `Z`**

Every release so far has asked *can the engine read this card?* (0.3.x) or
*can the side holding it ever cast it?* (0.4.0). This one asks a third
question, and it is the one the remaining corpus keeps answering "no" to:

> **When the rules say a player chooses, does anyone get asked?**

Today, mostly not. The engine picks for you, silently, and the places it does
that are exactly the places the top-200 corpus is still stuck.

---

## The number this release is scoped from

Baseline at v0.4.2, re-measured with `npm run coverage-report -- --top 200`:

| | v0.4.2 |
|---|---|
| **executable, non-land** | 93/111 (83.8%) ← steer by this |
| executable, all 200 | 173/200 (86.5%) |
| rank 1–50 / 51–100 / 101–200 | 94% / 90% / 81% |
| instants & sorceries executing | 22 |

Regression floor (`--presets`): Elvish 68/78, Simic 56/78.

**This IS a coverage release. A flat result is a failure**, with exactly one
declared-in-advance exception (Z2 — see below), which is the same structural
exemption 0.4.0, 0.4.1 and 0.4.2's Y2 took, and is only legitimate because it
is stated here rather than discovered afterwards.

---

## What the measurement actually found

18 non-land cards remain. Probing the compiler directly against real oracle
text — `splitClauses` → `compileAbilities` → `toMutations`, per 0.4.2's habit —
shows that **each one fails on exactly one clause, and the rest of the card
already parses and emits.** These are not unreadable cards. They are cards one
clause short.

```
Path to Exile   [exileTarget ✓] [UNPARSED "Its controller may search their library…"]
Ponder          [UNPARSED "…put them back in any order"] [shuffle ✓] [draw ✓]
Feed the Swarm  [destroy ✓]     [UNPARSED "You lose life equal to that permanent's mana value"]
BMC             [UNPARSED "choose one or more —"]
                [UNPARSED "• Sell Contraband — Create a Treasure token"] [life -1 ✓]
                [UNPARSED "• Sell Secrets — Draw a card"]                [life -2 ✓]
                [UNPARSED "• Sell Protection — Create a 3/2 Demon…"]     [life -3 ✓]
Victimize       [UNPARSED "Choose two target creature cards…"] [UNPARSED "Sacrifice a creature"]
                [UNPARSED "If you do, return the chosen cards…"]
Tireless Prov.  [UNPARSED "you may create a Treasure token or a Food token"]
```

And with one exception, **every one of those unparsed clauses is a decision**:

| Clause | Who decides | Card |
|---|---|---|
| "**Its controller** may search **their** library" | the *opponent* | Path to Exile **#10**, Assassin's Trophy #117 |
| "put them back **in any order**" | you, over N cards | Ponder #138 |
| "choose **one or more** —" | you, 1..N of 3 | Black Market Connections #126 |
| "a Treasure token **or** a Food token" | you, 1 of 2 | Tireless Provisioner #180 |
| "Choose **two** target creature cards" | you, 2 targets at once | Victimize #123 |

The exception is Feed the Swarm #84 — "lose life equal to **that permanent's**
mana value" is a dynamic amount read off the target, not a choice. It is in
scope anyway because it is the last of the three cards 0.4.2 Y9 deliberately
gave back, and it lands in the same code.

### The same failure exists in combat, and it is the top carried item

`services/combat.js:142` already confesses it, in a comment written while
fixing a reported game:

> CR 510.1c gives the **ATTACKING** player the damage assignment order, and
> this engine never asked for it … That is still the engine choosing — **the
> real fix is to ask**.

Lathril, 2 power, double-blocked by a 0/4 Wall and a 1/1: both points went into
the Wall, nothing died, and the player was never offered the choice. 0.4.2
replaced declaration order with ascending-lethal order, which is defensible and
still wrong. It is the same defect as Path to Exile, wearing armour.

### What already exists, and what is actually missing

More than the roadmap suggests. `engine/effects.js` has carried a
`{ mutations?, requests? }` contract since 0.2.x, and five request types are
live today — `search`, `fetchSearch`, `graveyardPick`, `modal`, `brainstorm` —
serviced by an if/else chain at `Tabletop.jsx:2477`. Thirteen modals exist,
including a reorder-N picker (`BrainstormModal`), `ScrySurveilModal`,
`ModalChoiceModal` and `LibrarySearchModal`.

Two things are missing, and they are the whole release:

1. **A request has no audience.** Every request is implicitly addressed to the
   spell's *controller*. "Its controller may search their library" addresses
   the **victim**, and there is no way to say that.
2. **The AI's answer is hardcoded per request type, inside `resolution.js`.**
   `resolveAiSearch` is a good deterministic policy and the right idea; it is
   also a bespoke function that a sixth request type cannot reuse. Every new
   decision would need its own copy.

So this release is not thirteen new modals. It is **one channel** — audience +
policy — and then six cards falling out of it.

---

## Scope

| | What it does | Cards | Status |
|---|---|---|---|
| **Z1** | The decision channel; **opponent-directed search** — Path to Exile (**#10**), Assassin's Trophy (#117) | 2 | **done** |
| **Z2** | **CR 510.1c damage assignment order.** Declared **0 cards** up front | **0** | **done** |
| **Z3** | Reorder-N — Ponder (#138); finishes 0.4.2 Y6 | 1 | **done** |
| **Z5** | Trigger choices — Tireless Provisioner (#180) | 1 | **done** |
| **Z7** | Amounts read off the target — Feed the Swarm (#84) | 1 | **done** |
| **Z4** | `choose one or more` — Black Market Connections (#126) | 1 | **cut** |
| **Z6** | Multi-target + a resolution-time cost — Victimize (#123) | 1 | **cut** |
| **Z8** | *Stretch.* As-enters choices — Herald's Horn (#143) | 1 | **cut** |

Plus two features scoped from live play rather than the corpus: **Arena-style
block assignment lines** and the **illegal-block fix** (both from reported
games — see §2g of `docs/PROJECT_STATE.md`).

### Shipped result

| | v0.4.2 | v0.4.3 |
|---|---|---|
| **non-land executable** | 93/111 (83.8%) | **98/111 (88.3%)** |
| all 200 | 173 (86.5%) | **178 (89.0%)** |
| rank 1–50 / 51–100 / 101–200 | 94 / 90 / 81% | **96 / 92 / 84%** |
| instants & sorceries executing | 22 | **23** |

Regression floor: Elvish **67**/78 (held), Simic **56 → 58**/78 — the landfall
fix below moved it.

### Why Z4, Z6 and Z8 were cut

Scoped honestly once Z5 exposed what they actually cost:

- **Z4** needs three things, not one: a `precombatMain` event that **does not
  exist on the bus at all**, a modal head that tolerates a trigger prefix, and
  named-bullet stripping. Three pieces for one card at rank #126.
- **Z6** is the one item that could pull on `getEffectTargetSpec`'s
  single-target assumption in the cast flow. The plan said take it last or drop
  it; it was dropped.
- **Z8** was always a stretch. Its finding is recorded instead: Cavern of
  Souls, Nykthos and Three Tree City score `landEntry` = executable while their
  actual abilities do nothing, because each begins "choose a color / creature
  type". That is a genuine **over-count** and belongs in the next release's
  scoping, not in a footnote.

**Order is deliberate.** Z1 takes the highest-ranked failing card in the entire
corpus (#10) and proves the channel against its *hardest* case — an audience
that is not the controller — rather than building infrastructure blind against
an easy one. Z2 cashes in the top carried item immediately after, while the
channel is still warm. Z3–Z7 are then small and independent, in descending
card rank.

**If the release has to stop early it stops after a completed milestone with
gates green.** Z1+Z2 alone is a defensible release.

### Deliberately out

Each of these is one card behind its own structural machine, and every one of
them would eat the release:

| Left out | Cards | Why |
|---|---|---|
| Replacement effects (CR 614) | Doubling Season #185, Hardened Scales #181, Roaming Throne #127 | Its own release. Deferred twice already, correctly |
| Phasing (CR 702.25) | Teferi's Protection #102 | 1 card, a whole new permanent state |
| Delayed triggers | Mana Drain #112 | 1 card. Deferred three times; still right |
| Rewriting a spell's targets | Deflecting Swat #70 | 1 card, mutating a stack object in flight |
| Reveal-and-maybe-play | Chaos Warp #24 | High rank, but a different machine and no choice in it |
| Restricted mana (`spend this only to…`) + imprint | Chrome Mox #142, Delighted Halfling #150 | Rule 6a territory — mana conservation. Both are `abilityCostOnly` today, i.e. honestly half-working |
| Dynamic mana + impulse draw | Jeska's Will #98 | Two mechanics, one card |

---

## Milestones

### Z1 — the decision channel, and its hardest case

**The channel.** A request gains an audience and a policy:

```js
{ type: 'search', who: 'opponent', … }     // who: 'controller' | 'opponent' | 'player' | 'ai'
```

- `who` resolves against the *request's source controller*, not the active
  player, and is stamped at emit time in `engine/effects.js` / `resolution.js`
  where the controller is known. Defaults to `'controller'`, so all five
  existing request types keep working untouched.
- **One dispatcher, not an if/else chain.** `Tabletop.jsx:2477` grows a sixth
  branch and then a seventh; instead the request types get a table mapping
  `type → { modal, complete }`. This is refactor-in-place, not a rewrite —
  architecture rule 3 stands, `Tabletop`'s state model and automation effect
  are not to be restructured.
- **A policy registry for the AI**, generalising `resolveAiSearch` rather than
  replacing it: `type → (state, request, ctx) => answer`. Deterministic, stated
  in a comment, never a model call. A decision the AI cannot answer must make
  the whole request **decline**, not guess — silence is the safe answer
  (architecture rule 9's sibling), and a request nobody can service must fall
  to the enactor with nothing mutated.

> **The rule to write down before building it:** *a request that reaches an
> audience with no policy must resolve to "the whole clause was not serviced",
> and that must be distinguishable from "serviced, and the answer was nothing".*
> This is 0.3.3's known-false-conditional lesson exactly. Zero mutations reads
> as "fall through to the enactor" at every rung, and the enactor would then do
> the thing the player just declined to do.

**The card work.** Teach the search parser the third-person templating:

```
search your library for …      ← anchored at ^, works today
Its controller may search their library for a basic land card, put that
card onto the battlefield tapped, then shuffle
```

Both cards are a `search` atom with `who: 'opponent'`, `optional: true`,
`filter: basic land`, and differing destinations (**tapped** for Path,
**untapped** for Trophy — 0.3.4 V1's rule that the destination is parsed and
never assumed is load-bearing here and is not to be loosened).

Two things this must not break:

- **0.3.4 V1 stands: a `search` atom is serviceable only by the search rung.**
  Path to Exile pairs a search with an `exileTarget`, which `soleSearchSpec`
  refuses today. This is the **Y3 move, not the Y3 rule** — widen what the rung
  *accepts* (a search plus a rider it can service itself) without letting any
  other rung claim the clause. Here the rider is the exile, which the rung
  applies before issuing the request.
- **`optional` is real.** "*may* search" — the opponent may decline, and a
  decline is a serviced request, not a failure. Path to Exile that ramps an
  opponent who *wants* the land is the card working correctly.

AI policy for an opponent-directed search: take the basic land it is missing
from its commander's colours if it is behind on lands, else decline. Stated
plainly because a policy that is merely clever is worse than one that is
predictable.

### Z2 — damage assignment order (CR 510.1c)

**This milestone moves ZERO cards and says so up front.** It is the top carried
item in `PROJECT_STATE.md` §2f, from a reported game with a debug log.

`resolveCombatSide` currently decides the order internally (`combat.js:154`).
Split it:

- a pure `multiBlockedAttackers(attackers, defenders)` → the attackers with
  more than one living blocker, i.e. the ones that need an order at all;
- `resolveCombatSide(…, { damageOrder })` where `damageOrder` is
  `{ [attackerInstanceId]: [blockerId, …] }`;
- **when no order is supplied, keep today's ascending-lethal sort.** That
  guarantees the milestone cannot regress a single existing test, and it stays
  the AI's policy — the AI is the attacking player half the time and needs an
  answer without a prompt.

The prompt fires between declare-blockers and combat damage, only when
`multiBlockedAttackers` is non-empty, only for attackers the *player* controls.
A no-op in every other case, which is most cases.

Trample interacts (`isLast && !hasTrample` at `combat.js:159`) and deathtouch
changes `lethalPer` to 1 — both already handled; the order is the only new
input. **Drive this one**: a scenario with a 2/2 double-blocked by a 0/4 and a
1/1 is precisely the reported bug, and `scenarios/` is where it belongs
permanently.

### Z3 — reorder-N

Ponder: "Look at the top three cards of your library, then put them back **in
any order**. You may shuffle. Draw a card." The shuffle and draw halves already
emit (`SHUFFLE_LIBRARY`, `DRAW_CARDS`) — only the reorder is missing.

`BrainstormModal` is already a select-N-in-order picker and its doc comment
says 0.3.3 U2 reused it for discard "which is the same interaction with
different words." This is a third use, and the ordering is the *selection
order* it already tracks. `ScrySurveilModal` is the alternative; pick whichever
needs less coercion, and do not build a fourteenth modal.

Ordering matters for sequencing: the reorder resolves **before** the draw, or
Ponder draws the card the player just chose to put second.

### Z4 — `choose one or more`

Two independent defects, both visible in the probe above:

1. `groupModalClauses` recognises `Choose one —` / `Choose two —` but not
   **`choose one or more —`**, so the header compiles as a triggered ability
   with an unparsed body and the three bullets become separate top-level
   clauses. `modalChoiceRange` already models a range (min/max), so the data
   model is there — this is a header pattern and a `max = modes.length`.
2. A **named** bullet (`• Sell Contraband — Create a Treasure token.`) keeps
   its flavour name, so `parseEffectAtoms` sees `Sell Contraband — Create a
   Treasure token` and refuses. The life riders parse *because they are in a
   second sentence*. Strip a leading `<Name> — ` inside a bullet, which is the
   same shape as 0.4.2 Y1a's ability-word strip and should reuse it.

Guard from Y1a applies unchanged: the strip must never eat `Choose one —`
itself.

Note BMC is a **triggered** modal ("At the beginning of your precombat main
phase, choose one or more"), where 0.3.4 V4 built modal for *spells*. Check
whether the modal request reaches the trigger path before assuming it does —
this is the missing-rung shape that has now bitten this project four times.

### Z5 — pick-one-of-N

"you may create a Treasure token **or** a Food token." Both token specs already
parse (`parseTokenSpec`, and Treasure/Food are predefined since 0.3.3 U2b). The
missing piece is a two-option choice, which is Z1's channel with a trivial
payload — and `you may` makes declining legal.

Smallest card milestone in the release; if the channel is right this is an
afternoon, and if it is not, this is where that shows up.

### Z6 — multi-target selection + a resolution-time cost

Victimize is three unparsed clauses and the hardest card here:

```
Choose two target creature cards in your graveyard.   ← 2 targets, one zone, at CAST time
Sacrifice a creature.                                 ← a cost paid ON RESOLUTION
If you do, return the chosen cards to the battlefield tapped.
```

- Targeting is chosen at cast time (CR 601.2c), so this touches the cast
  targeting flow, not just resolution. `getEffectTargetSpec` reads one target
  today.
- "Sacrifice a creature. **If you do**" is a cost on resolution that can fail
  (no creature to sacrifice → the return does not happen). `payNonManaCosts`
  already knows how to sacrifice and fires `dies` for free (architecture rule
  2); what is new is paying it mid-resolution and branching on the result.
- The graveyard-pick request already exists (`graveyardPick`); it picks one.

**Take this milestone last of the card work, or drop it.** It is the one item
here that could uncover a targeting-flow rewrite, and it is rank #123. If it
starts pulling on `getEffectTargetSpec`'s single-target assumption harder than
expected, stop — a half-resolving Victimize is worse than an honest enactor
delegation (architecture rule 9).

### Z7 — amounts read off the target

"You lose life equal to **that permanent's** mana value." The `life` atom takes
a fixed number; it needs to take a reference resolved at resolution time
against the effect's target.

Do this **carefully and narrowly.** 0.4.2 Y10 is the cautionary tale: a life
amount that was the string `"X"` produced `playerLife - "X"` → NaN, shipped
from 0.3.3, and `Math.max(0, NaN)` is NaN too. Any non-numeric amount must be
resolved to a number *before* arithmetic, and the resolution must be
**testable in isolation**. Assert the life total afterwards, not merely that
the spell resolved — that is architecture rule 6a's habit applied to life.

`sideFor` was taught in Y9 to resolve "its controller" from a battlefield
permanent rather than the stack; "that permanent" is the same lookup, and this
should reuse it rather than add a second.

### Z8 — as-enters choices *(stretch — only if the release still has room)*

"As Herald's Horn enters, choose a creature type", and the chosen value is read
by two later clauses (a cost reduction, and an upkeep peek). Needs a choice at
ETB and a value persisted on the permanent.

Worth naming even if it is cut, because it exposes an **over-count** worth
recording: Cavern of Souls, Nykthos and Three Tree City all score
`landEntry` = executable today while their actual abilities do nothing, since
each begins "choose a color / creature type". That is the §1a trap in its
familiar direction. If Z8 is cut, note the over-count in `PROJECT_STATE.md`
rather than leaving it discovered-and-forgotten.

---

## Verification

Gates (`npm run lint && npm test && npm run build`) green at every milestone, a
real commit per milestone, and **`npm run coverage-report -- --top 200`
re-measured at each one.** A card milestone that does not move the non-land
number was mis-scoped; only Z2 has an exemption and it is declared above.

Regression floor re-checked with `--presets` at the end: Elvish must not fall
below 68/78, Simic below 56/78.

**Drive a real game** — the habit that has caught at least one bug every
release since R2, five in 0.4.2 against 946 green tests. As of 0.4.2 this is
scripted: `scenarios/*.json` + `window.__chuckle.do`. Two scenarios this
release must leave behind permanently:

- **the double-block** (Z2) — a 2/2 attacker, a 0/4 Wall and a 1/1 blocker,
  which is the reported bug exactly;
- **an opponent-directed search** (Z1) — Path to Exile on the AI's creature,
  which is the first request in this codebase whose audience is not the
  caster, and the first place `who` can be wrong in a way tests will not see.

**Against a live model, not Practice Mode** (§6). Z1's decline path is
specifically a place where a real model's latency matters: an opponent-directed
request that arrives while the AI is mid-decision is a new interleaving, and the
0.4.2 log-clobber bug is what that class of failure looks like — invisible
except under a real round-trip. Architecture rule 11 applies to anything the
new dispatcher reads to decide control flow: **committed state, never
`gameStateRef`.**
