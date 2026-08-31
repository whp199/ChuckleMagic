# 0.5.2 — "Verdicts" (in progress): three reported bugs, and the review that followed

Scoped from one live session's bug report (debug log
`debug-2026-08-21T02-24-42-275Z.json`), diagnosed by a three-way adversarially
verified investigation before any code was touched, then reviewed the same way
after. Every diagnosis and every review finding below was confirmed by an
independent probe before being acted on.

## D1 — Multi-target modal casting (Casualties of War)

**Reported:** "casualties of war did not allow multiple targets." The log
showed it cast `(Targeting "Commander's Sphere")` — one target — and fizzling
whole when that one target was sacrificed in response.

**Root cause, two halves.** The modal rung compiled the card perfectly (five
parsed destroy modes, choose one-or-more), but (a) `getEffectTargetSpec`'s
removal fallback read the FIRST bullet of the flattened text and claimed the
whole card as single-target *artifact-only* removal — the player could not
have aimed it at a creature or land at all; and (b) modes were chosen at
RESOLUTION (CR 601.2b wants cast time), after the lone cast-time target could
die, so the mode picker never even opened in the reported game. This was the
roadmap's known "Victimize structural gap".

**The shape now.** `executeCastSpell` opens the mode choice FIRST
(`castModalChoice`, same `ModalChoiceModal`); each targeted mode then collects
its own click through a `targeting.modal` session (per-mode spec from
`modalTargetSpecs`, distinct permanents enforced — CR 601.2c and the printed
Casualties ruling); the stack item carries `chosenModes` / `modeTargets` /
`targetCardIds` (scalar `targetCardId` = first id for legacy readers);
`resolution.js` applies per mode, dropping only a mode whose target died
(CR 608.2b) and whole-fizzling only when every target is gone. The choice
rides the CARD through the cost/X/mana-payment re-entry walk the way
`isKicked` rides opts, and is stripped off the card again at the stack push so
a recast (Eternal Witness) re-asks everything.

**AI path, per architecture rule 4** (the AI only chooses; validation
re-derives): the CAST_SPELL schema gains `chosenModes` + `targetCardIds`;
`aiValidation` re-derives the modal shape and rejects bad counts, wrong-type
targets, duplicate targets, and strips a stray scalar `targetCardId` (which
would have let one sacrifice fizzle a Farewell); `aiExecutor` aligns ids to
targeted modes and logs modes + target names; `dummyAi` builds a legal modal
cast in its main phase (or holds the card); the modeless legacy heuristic in
`resolution.js` now aims each mode at its own first-legal target instead of
one shared id — the probe had shown it "destroying" the same Sphere five
times. The enactor prompt renders the full per-mode choice when the
smart-resolution toggle bypasses the deterministic path.

## D2 — "Each upkeep" triggers on both sides (Koma, Cosmos Serpent)

**Reported:** "koma cosmos serpent failed to make tokens on upkeeps."

**Root cause, two layers.** The upkeep/end-step scan read only the battlefield
of the player whose step it is — correct scoping for "your upkeep",
structurally impossible for "each upkeep" — so Koma never even existed on the
opponent's upkeep. And `parseTokenSpec` refused the trailing "named Koma's
Coil", so even own-upkeep tokens fell to the LLM enactor.

**The shape now.** A cross-side pass in `events.js` selects "each …
upkeep/end step" cards on the non-active side (`each of your` excluded);
`parseTokenSpec` carries a printed token name into `CREATE_TOKEN`. The review
then found the pass selected CARDS while scoping is per ABILITY — a card
carrying both a "your upkeep" and an "each opponent's upkeep" ability
(Sheoldred, Whispering One) fired the wrong half on the wrong step, in both
directions. Whose-step scoping now lives in `triggerMatches` per ability
wording, the enactor fallback stacks only the applicable clause lines, and
Verdant Force's registry entry — which fired on half its upkeeps AND credited
the Saproling to the upkeep player — was deleted in favor of the compiled
rung. Simic preset floor moved 58 → 59 (Koma executes).

## D3 — The autotapper (solveManaPayment)

**Reported:** "autotapper taps creature first like llanowar elves even if I
manually tap lands for a spell." The log's payment line tapped SEVEN sources
for a six-mana cost, both dorks included, with a stray {G} left floating.

**Three defects, one probe-replayed board.** (a) The source comparator had no
land-vs-creature term — battlefield order decided, so a dork ahead of a land
got tapped; (b) a manually pre-floated source re-entered the search with no
priority, so hand-floated mana was stranded while fresh lands tapped; (c) the
"useless tap" guard admitted pure-surplus taps with generic already covered —
the literal 7-for-6 line, reproducible as `[Forest, Swamp]` paying `{B}`
tapping both.

**The shape now.** Comparator: pre-floated → free before costed → non-creature
before creature → least-flexible. Options that cover pips are tried before
pure-surplus ones; a pure-surplus tap is skipped unless an activation cost
(ahead or already chosen) could use it. The review then found the
activation-order realizability check was numeric only — the new ordering could
pick a Gruul Signet whose `{1}` could only be fronted by the exact `{G}` the
pips needed, executing an unsequenceable payment. Realizability is now a
color-aware simulation judged at DFS accept time, so a bad plan backtracks
instead of failing the payment (rule 6a: the solver owns both halves, and the
pool is tested AFTER, not just `ok`).

## Verification

- 1261 unit tests green (77 files; 30 new), lint 0 errors, build clean.
- Driven browser games via `scenarios/casualties-multitarget.json` and
  `scenarios/koma-each-upkeep.json`: 6-tap payment line, both targets named
  and destroyed, Coils on both upkeeps on the right side, pre-floated Swamp
  consumed first with a dork left untapped, graveyard card free of stamps.
- Preset floor: Elvish 67 (held) / Simic **59** (+1, Koma).

## Deliberate limits, stated here so they are not rediscovered

- A mode with TWO targeting atoms is unsupported (`modalTargetSpecs` reads the
  first); no compiled card has one today.
- The resolution-time modal request survives only for legacy/modeless items
  (older saves, a model that omits `chosenModes`).
- "Enchanted player's" compiled scoping falls back to `attachedToPlayer` when
  present, permissive when not — curses are otherwise owned by the curse
  branch.
- The one-sided unknown-stack path strips `each opponent's` clauses per line;
  other cross-clause combinations still hand the enactor the full text.
