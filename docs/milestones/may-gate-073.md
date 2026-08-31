# 0.7.3 — "The May-Gate"

**Milestone prefix `S`. Built 2026-08-26/27, against `v0.7.2`.**

Scoped the way the project's own habit demands: the user approved ONE
milestone (the may-gate) and reported SEVEN things from live play of v0.7.2.
Every report was diagnosed by an adversarially-checked read-only pass before
any code moved, and — as every release since 0.6.3 has found — most reports
named a CLASS, not a card.

---

## Where it stands

| | merged cards | merged abilities |
|---|---|---|
| v0.7.2 | 250/310 (80.6%) | 438/580 (75.5%) |
| **v0.7.3** | **250/310 (80.6%)** | **438/580 (75.5%)** |

The merged corpus is deliberately unmoved — this release is about the game
BEHAVING, not about coverage — and holding it steady was itself the test:
S7's funnel refusal would have flipped 22 rows to "dead" had
`decisionServedTrigger` not been taught in the same commit (the Q2/Q4 trap,
avoided on purpose). Presets: Planar Portal 40→41 cards / 74→78 abilities,
Lorehold 50→51 / 94→95. Nothing anywhere fell.

Gates at tag time: **2149 passed + 1 expected fail, 147 files** (0.7.3 added
7 files / 55 tests); lint 0 errors; build clean. Every milestone below was
ALSO driven in a real game via the scenario harness before it was claimed.

---

## The eight, each one report wide

### S1 — a permanent's ability text is not a cast-time target
*"Casting Unstable Obelisk for 3 mana asked me to select a target."* Three
whole-card-text readers never received the 0.7.0 P2 gate
(`scriptedSpellShapeOk`): the `getEffectTargetSpec` fallback,
`generic-removal.match`, and `blink.match`. The class: Obelisk, Ashen Rider,
Titan of Industry, Nautiloid Ship mis-ASKED (and the phantom target fed the
fizzle gate — the Obelisk itself died when its pointless target left, and an
empty board made a 3-mana rock uncastable); **Reclamation Sage resolved its
optional ETB as mandatory cast-time removal, and casting Y'shtola Rhul
resolved as a blink spell.** Wrappers keep their claims — there the ability
really is what resolves.

### S2 — "whenever this creature attacks" is not an any-creature observer
*"Chaos Channeler's attack trigger fired when only Lorcan attacked."*
`observesAttack`'s lazy noun filler swallowed the binding qualifier, so every
battlefield card carrying the modern self-form fired once per declared
attacker, on either side — 15 cached cards, reminder text included — and
enchanted/equipped observers fired for arbitrary attackers. Now
clause-by-clause: the self form belongs to the subject half, a host-bound
observer fires only for its attached permanent, and a granted-quote self
trigger (Bear Umbra) fires for exactly the host — the statics rung
deliberately drops quoted grants, so the observer arm is the only thing that
fires it. Known remainder, measured and deferred: the UNDER-fire duals
("whenever you attack", type-noun observers, once-per-combat batch forms)
were silent before and are silent still.

### S3 — "enchanted creature" is a host binding, not a board pick
*"Endless Evil on Captain N'ghathrod minted a token of Spellskite."* The
engine had NO representation of "the permanent my source is attached to" at
any layer. Three pieces: a `tokenCopyOfHost` atom (except-P/T rider applied
at the call site — the shared minter stays lean), a `'host'` trigger scope so
compiled "whenever enchanted/equipped creature …" conditions match only the
attached permanent, and the attachment serialized into all three enactor
prompt formatters — closing the guesswork for every host-referencing clause
the compiler still can't read (~19 corpus cards). An orphaned aura mints
nothing. Follow-up left measured: granted-quote DIES triggers (Skullclamp)
are silent today, not wrong — a host arm on the dies observer wins them.

### S4 — Chaos Channeler rolls his d20
*"No D20 to roll — need dice rolling added too."* The dice machinery has
existed since 0.6.2 G3; the Channeler was pinned refused because his rows are
G1's impulse shape and rows resolve as plain mutations. Retired properly: the
rows' second printed templating ("You may play it this turn") now compiles —
matched in its may-stripped inner form — and `diceTable` TAGS an impulse row
for the rung instead of refusing, with the rung handing tagged rows to the
same `selfImpulseMutation` the G1 trigger rung uses. A trigger wrapper's
narrative rulesText parses no atoms, so the rung asks the original card's
compiled trigger for THIS event — and only this event. **A roll fans
one/two/three impulse ghosts into the 0.7.2 ghost hand with an end-of-turn
window.** X rows and Earth-Cult Elemental stay refused, still pinned.

### S5 — Treasures are spendable
*"I can't sac treasure tokens, and the autotapper doesn't know them."* The
Treasure was minted and compiled correctly the whole time; it died at gates a
layer up, and the class was every orphaned mana ability, TRIPLY dead:
UI-invisible (the widget's button predicate asked a narrower question than
the handler wired since 0.4.2 Y1c), autotapper-invisible (the worded-cost
exclusion — load-bearing against eating an Ashnod's Altar creature — had no
carve-out for a TOKEN sacrificing ITSELF), and AI-invisible through the same
solver. The solver now runs TWO passes (only a strict pass that FAILS proves
the cost is otherwise unpayable — ordering alone is a preference), the second
may consume token self-sac sources, dead-last, stamped `sacrifice: true`; ten
applier sites route stamped entries through the one applier so `dies` fires
and the token dissolves. The widget predicate unions the orphan set —
`activatableAbilities` itself untouched, because `canRespond` reads it
(CR 605.3). Driven: Big Score minted two Treasures; Lightning Bolt with zero
untapped lands ate exactly one.

### S6 — visual identity joins the mint contract
*"Tokens should show the copied card's art, real token art for
Treasure/Food/…, and a border saying token."* `CREATE_TOKEN`'s vocabulary was
gameplay-only. Now the shared minter carries the source's art (all five copy
rungs and Squad inherit it), the applier keeps `mut.imageUrl`, and a UI
back-fill fetches art for any artless token by EXACT name — never the
substring matcher ("Beastmaster" must not wear Beast art) — once per name per
session. Every token wears a dashed silver frame and a TOKEN badge even with
real art, so a copy is never mistaken for the original.

### S7 — THE MILESTONE: "you may" is a decision
The emitter never read `optional`, so every may that compiled took itself —
22 abilities measured, two of them rules violations nobody could refuse:
**Frilled Mystic auto-countered (including its controller's own wanted
spell), Vrondiss auto-damaged his own creature on every roll.** Mirrors the
payGate rung end to end, reusing the EXISTING flag (a new wrapper kind would
need RUNG_ONLY membership — the ifYouDo trap): `soleMayGateShape` (the
payGate undeliverable predicate excludes every rung-served family, so the 19
already-served optionals are never double-asked; real targets stay with the
E7 Esc-decline seam — the RAW discriminates, since the parser strips the word
"target" from filters; optionals must form a contiguous tail), ONE funnel
refusal, a resolution rung that asks the player (the label IS the oracle
wording) and answers for the AI by judging the ACTUAL emitted board change —
accept by default, decline own-side damage UNLESS the damaged creature's own
text pays for it (Vrondiss's enrage is his engine), decline an untargeted
counter when the item below is its own spell.

**Known bounds, stated:** registry-served mays (Aesi's landfall draw) still
auto-take — the registry predates the flag; all members are beneficial.
Spell-tier optionals (Ponder's shuffle — which auto-taking actively RUINS)
still auto-take: the spell rung's mid-sequence optional is its own shape,
next on the list. The AI's targeted-optional picks still aim only at the
opponent's board — right for removal, wrong for a beneficial target
(Decree of Savagery would buff an enemy).

### S8 — drag to arrange, drag to play
Pointer-event drag, no dependency; a ~6px threshold keeps click/dblclick
alive; drops resolve through THE SAME handlers as every other surface (ghosts
included by construction); reordering writes through `reorderBattlefield`,
whose file records the invariant everything depends on: **battlefield array
order is presentation-only** — future CR 613/legend-rule work must carry its
own field. `__chuckle.do.reorder` drives the same handler for scripts.
Driven with real pointer sequences: drag-cast (autotapped), drag-land-drop,
drag-reorder — state and DOM agreeing.

---

## What the whole-diff adversarial review added

Three lenses over `v0.7.2..HEAD`, refute-by-default verification; sixteen
findings, thirteen walked to confirmation, all fixed before the tag:

- **The 11th applier site.** The player's attack-tax solve went through
  `playerSolveCtx` — second pass could stamp a Treasure — and the tax applier
  never consumed stamps: free tax mana every combat. Now routed through
  `applyTapPlanSacrifices` like the other ten.
- **The prompt-clobber seam.** The gate prompts are component state,
  invisible to `pendingDecisionOf`, so the auto-resolve loop kept resolving
  the next stack item while a question was open — two stacked may triggers
  (Roaming Throne doubling one) and the second request silently replaced the
  first prompt. The predicate now reads both prompts; every loop consults it.
- **`canPay` answers like the cast path.** The priority auto-pass solved
  strictly, so a Counterspell payable only by eating a Treasure read as
  unpayable and the stop was skipped. Flag added.
- **AI cost-sacrifice ordering.** The AI consumed Treasures BEFORE its stack
  push, stacking their dies triggers under the spell; deferred to after the
  push, matching the player path (CR 601.2h).
- **The back-fill stranded names.** Its own first patch re-ran the effect and
  the cleanup cancelled the loop mid-fetch while the attempted-set blocked
  retries; and a same-name token minted later never patched. Rewritten:
  per-name art cache, patch-from-cache, no cancellation.
- **Drag hygiene.** The click after a cross-element drag lands on the common
  ancestor where no wrapper could clear the suppress flag (next click eaten)
  — a once-capture window listener swallows exactly that click; pointercancel
  now tears the drag down (touch scroll); a drag is single-flight; a
  self-drop is an aborted drag, not a move-to-end.
- **Accepted, recorded:** host-bound MAY triggers ("whenever enchanted
  creature attacks, you may…") stack for exactly the host (S2) but fall to
  the enactor at resolution — the may rung's two subject framings don't
  carry the host; a third framing wins them when a corpus card needs it.
- **Prompt-clear list.** Scenario `load` now clears both gate prompts — a
  question left over from the previous scenario would answer onto a board
  where its source no longer exists.
