# 0.7.13 — "Stacked"

**Milestone prefix `ZA`–`ZC`. Built 2026-08-30, against `v0.7.12`.**

Three inputs, in the order they arrived: the first live game played against the
0.7.12 build, a "take modal next", and a screenshot of a board that had run out
of room.

---

## What the live game said, which is mostly good news

**The release held.** Across 1260 debug entries and eight turns: zero unapplied
clauses, zero enactor failures, zero illegal AI actions, and exact arithmetic on
life (40→38→35→30→18), commander damage (3/21→6/21) and card conservation on
both sides. Every land-entry condition was right, including three checked
against oracle text expecting a bug.

**But five of the eight 0.7.12 fixes were never exercised.** Both 99-card decks
were scanned against the cache: Mind's Eye and Scrawling Crawler (Z2) were in
the AI's library and never drawn; Damn (Z3) sat in the player's library; no
manland, no counter-gated type change, no named counter appeared at all. So Z2,
Z3, Z6, Z7 and Z8 still rest on unit tests. Z1 and Z5 are confirmed live, and
Z4's builder demonstrably ran with nothing to say.

**What the next game should be built to test**, since this one could not:
Scrawling Crawler or Mind's Eye *on the AI side* (Z2), Damn (Z3), Palantír of
Orthanc (Z4's named counters), Davros on the PLAYER's side (Z5's AI-facing
scorer, rewritten and never run live), Arixmethes (Z7), Creeping Tar Pit (Z8).
All six are already in the cache.

---

## ZA — the four things the game did find

### The one that cost the player the game

> *"you may put a Construct, Robot, or Vehicle card from your hand onto the
> battlefield"*

A villainous choice is printed in the **controller's** second person, and the
player facing it is the one reading. That "your hand" is the AI's.
`ModalChoiceModal` shows labels verbatim — right for a modal SPELL, where "you"
IS the reader, and exactly inverted here. Shown that against *"That player
discards a card"*, the player took it **twice**, handing the AI a free Demonic
Junker and a free 10/10 Metalwork Colossus. The AI board reached 18 permanents
and the player went 30 → 18 life.

Each option is now tagged with who performs it, read off the **atoms** and not
the printed order — Davros prints the AI's benefit FIRST, which is exactly what
was clicked. Prefixed rather than rewritten: every sibling `chooseOne` in the
file hand-writes its labels and can afford to, and arbitrary oracle text cannot
be re-pronouned mechanically.

### Eight permanents were unreachable, and scrolling did not help

Not the grid, not the negative margins, not the fixed scale. The non-land rows
are `flex: 1` — grow **and shrink**, basis 0 — with an explicit `minHeight` that
overrides the `min-height: auto` which would otherwise stop a flex item
shrinking below its content. So the row held 287px of cards in a 237px box, and
`alignContent: center` put half the overflow **above** it, where no browser can
scroll. Measured `maxScroll: 0` at every card count: the lane never became
scrollable at all.

The cliff lands on the first wrap — 9 non-lands at 1920×1080, **four** at
1366×768. `flex: '1 0 auto'` fixes it at every count and both sizes and is
pixel-identical on a small board. The LAND rows are deliberately untouched:
measured non-broken, and changing them is the second failure direction.

### The AI's land lane had no anchor and no blocker branch

The one card wrapper of four missing both. Free before 0.7.12 Z8 and not now: an
animated manland keeps "Land" in its type line, so it renders in that lane while
being a creature — with no DOM anchor for `BlockAssignmentLines` and no way to
click it as a block target.

### Blasphemous Act counted only your own creatures

`SELF_REDUCTION_RE` made `" you control"` optional and then never read it, so
*"for each creature **on the battlefield**"* silently became *"you control"*. In
the reported game the AI had six creatures and the player none. Widened on the
literal words only — over-discounting lets a spell be cast that cannot legally
be paid for, the direction the closed affinity list guards.

**Routing sweep** (this regex is shared with `hasCostModifier`, which makes it a
shared-answer surface): 708 cards, HEAD vs a v0.7.12 worktree, **one row
changed** — Blasphemous Act — and `hasCostModifier` moved for nobody.

### Plus two halves of 0.7.12 that were left undone

`statNote` reached only the ACTOR prompt builder; the judge and enactor still
printed a P/T the engine disagreed with under an anthem. And Z6's retry sat
below the `record()` wrapper, leaving no trace but a doubled `ms` — the first
live log after the fix could not answer whether it had ever fired, which makes
the capture anecdote rather than evidence.

---

## ZB — modal, rescoped

The roadmap line said *"modal abilities, `modalExecutes` 0 in all four decks"*
for five releases and it **mis-aimed the milestone**. The rung EXISTS and already
served six abilities; the 0 is a per-CARD bucket artifact. What actually failed
was individual dead MODES, each taking its whole card down under `classifyModal`'s
all-or-nothing rule — which is correct, because the player could have picked the
unreadable one. **The work unit is atoms, not machinery.**

| Atom | What it needed | What it completes |
|---|---|---|
| `Target player gains N life` | one template, zero targeting work | Titan of Industry |
| compound `wipe` filter | a split in `parseWipeFilter` + one word in the emitter, **nothing** in the applier | Cleansing Nova |
| `Exile target player's graveyard` | no targetSpec, no zone, no picker — only template ORDER | Bojuka Bog, Nautiloid Ship, Rakdos Charm |

Two of those are worth stating precisely, because both look like they need more
than they do:

- **`DESTROY_ALL`'s `filter.types` has been read disjunctively since it was
  written.** The emitter was collapsing it to a one-element array. The applier
  being the authority is the only ground on which widening this filter is
  allowed at all, after 0.3.2's Ruinous Ultimatum shipped as a confident no-op.
- **The graveyard exile was blocked by POSITION, not by a missing picker.**
  Placed beside "exile all graveyards" it is dead, because the loose
  `exile target …` template matches first and returns unparsed. A routing sweep
  of the version placed there came back byte-identical.

Coverage: merged **251 → 252** cards, **436 → 439** abilities. Planar Portal
42→43 / 78→80; Lorehold 51→52 / 97→98. Routing sweep: **5 of 708 changed, every
one intended.**

### Deliberately not shipped, each with its reason

- **Mass bounce** (Perplexing Test, +1 card) is buildable and creates a
  deterministic AI blunder if shipped alone. `resolution.js` and `dummyAi.js`
  both take the first untargeted mode unconditionally, and every untargeted mode
  served so far has been own-side upside. Perplexing Test is the first
  **symmetric** one, so the AI would always pick "Return all creature tokens" —
  a five-mana blank against an opponent with no tokens, every game. It needs a
  board-read guard on mode selection, which changes three existing cards and
  wants its own sweep.
- **`massPump` all-scope**: safe, and moves nothing. Golgari Charm needs its
  regenerate mode too, and regeneration needs a destruction funnel before it
  needs an atom.
- **Escalate as an `additionalCost`**: leave Collective Effort refused.
  Reclassifying escalate WOULD open its modal and would be wrong — escalate
  charges per extra mode and nothing would charge it.
- **The flavour-name strip on a mode**: measured at 0 cards and 0 abilities on
  its own, and its negative probe found a real second failure direction —
  *"Whenever You Attack — Draw a card."* strips to an unconditional draw, because
  a Title-Cased trigger condition passes a name-shape test perfectly.

---

## ZC — identical permanents stack

> *"Tokens of the same kind should be in stacks for example, also the
> battlefield itself could be infinite canvas"* … *"just like what MTG Arena
> does: stacking when possible any permanent to save screen space"*

### A stack is a VIEW, never a game object

`services/stackPermanents.js` is a pure function over the array the lane was
about to render. Every action resolves to exactly ONE member, and the stack then
splits **by itself**, because the field that changed is part of the key. There is
no split code, no merge code, and no new state to keep in sync — which is the
whole reason this is derived at render rather than stored on the battlefield.

### The key is a denylist and must stay one

Collapsing is **subtractive** — it removes something the player could see — so
0.7.12's corollary applies: for a subtractive operation, silence is the confident
wrong answer, and a field we forget to compare is a permanent we hide. The key is
"every field except `instanceId`", never "name, P/T, tapped, counters". A
denylist can only OVER-split, which is the safe failure and looks exactly like
today; an allowlist would silently merge a future `damageMarked` or `tempGrants`
divergence behind a count badge.

That is also what licenses the widening past tokens. The worry about real cards
is that a player tracks them individually — which Equipment is on which, which is
tapped, which is attacking — and every one of those is a FIELD, so every one
splits on its own. A commander splits for free. **Two permanents equal in all
fields are interchangeable in the game as well as on screen.**

### Verified in the running app

On a **freshly restarted** dev server — the standing trap about editing under
live HMR bit here, and the land-lane badge was missing until the restart:

```
12 permanents on the board  ->  6 rendered card elements
Zombie x4 · Forest x2 · Soldier x3, and the ONE tapped Soldier standing alone
```

That last one is the design in miniature: tapping is a difference the player must
see, so it peels off with no code that knows what tapping is.

### The infinite canvas, and why not

Recommended against, and the measurement is the argument. Pan/zoom over a virtual
battlefield in a 9400-line component breaks drag-to-arrange, the targeting
click-capture handlers and the block-assignment lines, which draw between DOM
positions. Against that: the clip fix costs two tokens of CSS and recovers every
unreachable card, and stacking halves the slot count on a real board. A density
control (the scale sweep: an 18-permanent board fits entirely on screen at 0.55)
is the cheaper next step if more room is wanted.

---

## Where this stands

| Gate | Result |
|---|---|
| `npm test` | **2560 passed** + 1 expected fail, 187 files (from 2511 + 1, 184) |
| `npm run lint` | 0 errors, 2 warnings (the standing `exhaustive-deps` pair) |
| `npm run build` | clean |
| Merged corpus | 251 → **252**/310 cards · 436 → **439**/580 abilities |

### Follow-ups, each with its reason

- **Mass bounce needs the mode-selection guard first** (above). That guard is
  the real piece of work, and it is worth doing for its own sake — the AI
  choosing an untargeted mode without reading the board is a general weakness,
  not a Perplexing Test one.
- **No bulk "tap all" on a stack.** `handleCardTapToggle` raises a prompt for a
  multi-colour mana source, so a naive loop over five lands pops five dialogs.
  That hazard has to be handled before any bulk action.
- **The four lane render sites are 251 lines and differ by three things.** They
  are ripe for a shared component and that refactor should NOT ride along with a
  behaviour change — it touches the drag, the targeting capture and the block
  capture at once.
- **Adventure is scoped and not built.** 0.7.12 narrowed nothing: the adventure
  half was never castable, because `manaCost` and `typeLine` have been
  front-face-only since the DFC branch was first written. It is a four-stage
  milestone (layout-aware card data, a cast-time choice of half, exile-on-
  adventure with cast-from-exile, the AI verb), and there are **zero** adventure,
  split or modal-DFC cards in the playtest decks or any preset — so its measured
  corpus value is nil and its real value is cards the user would add.
