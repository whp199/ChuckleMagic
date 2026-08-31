# ChuckleMagic 0.3.0 — "Ability Compiler": oracle text becomes executable

> **STATUS (2026-08-10): shipped as v0.3.0.** R1–R5 landed. **R6 (owner/controller
> split) and R7 (extract the AI executor) were deferred to 0.3.1** — user decision:
> the spine plus planeswalkers is a strong release on its own. R8's release steps
> were carried out. Current state lives in `docs/PROJECT_STATE.md`; this file is
> kept as the design record.

## Context

0.2.2 shipped Board Truth — the statics layer, state-based actions, typed counters,
equipment, targeting v2, reanimation, and AI chat. The board is now *honest*: a
creature at 0 toughness dies, anthems feed combat math, counters have types.

What 0.2.2 did not touch — and what `docs/PROJECT_STATE.md` established as the real
distance to the Arena goal — is that **the game cannot read a card**. Verified:

- **Deterministic coverage is ~27 cards.** `engine/effects.js` has 15 entries, 11
  matched by literal card name; `services/triggers.js` has 12 named entries. Every
  other card in a 100-card deck resolves through `queryAiEnactor`.
- **Activated ability costs are substring-matched over the whole card**
  (`Tabletop.jsx:1670`). `includes('sacrifice')` sacrifices the permanent itself —
  so *any* card whose text merely contains the word destroys itself on activation.
  `includes('tap')` fires on *"target creature doesn't untap"*. `pay 1 life`
  charges exactly 1 whatever the printed cost. **No mana is charged at all.**
- **The AI cannot activate abilities.** Its whole vocabulary is 7 verbs
  (`PASS_PHASE`, `TAP_CARD`, `CAST_SPELL`, `PLAY_LAND`, `DECLARE_ATTACK`,
  `CHANGE_LIFE`, `ADD_COUNTER`, `MOVE_ZONE`). There is no `ACTIVATE_ABILITY` in
  `aiValidation.js`, in the executor, or in any prompt. It never uses a sac outlet,
  a pump ability, a tap-to-draw engine, or an equip cost.

The thesis of 0.3.0: **stop implementing cards and start implementing card text.**
Commander oracle text is heavily templated. A parser that turns `cost : effect`
clauses into a structured IR moves deterministic coverage from ~27 cards to a large
fraction of any real deck, and demotes the LLM enactor from *how most cards work* to
*the fallback for genuinely weird ones*.

Structural facts driving the design (verified in code):

- **`equipment.js:22` (`equipCost`) is already a one-off cost parser** — a regex
  pulling `Equip {N}` into `parseManaCost`. The IR subsumes it; equipment keeps its
  behaviour and loses its bespoke parse.
- **`statics.js` sets the house style** for oracle parsing: named registry for
  exactness, regex templates for the common shapes, *silently ignore what won't
  parse*. The ability parser follows it exactly.
- **The effect vocabulary already exists.** `aiValidation.js` bounds 10 enactor
  mutations (`MOVE_CARD`, `CREATE_TOKEN`, `CHANGE_LIFE`, `ADD_COUNTER`,
  `REMOVE_COUNTER`, `DRAW_CARDS`, `TAP_UNTAP_CARD`, `DESTROY_ALL`,
  `SHUFFLE_LIBRARY`, `LOG_MESSAGE`). Per the standing architecture rule — *trigger
  effects emit the enactor mutation vocabulary so there is exactly one state
  applier* — the parser's effect atoms **compile to these same mutations**. No new
  applier, no second source of truth.
- **The 0.2.1 ladder generalises.** Registry → oracle-match → enactor is already
  how the trigger bus resolves. Abilities get the identical three rungs.
- **Mana abilities must not enter the stack.** `rules.js`'s bundle solver already
  owns tapping for mana. The parser tags them `kind: 'mana'` and routes them to the
  existing pre-float path — which is also the rules-correct behaviour (mana
  abilities don't use the stack).

## The IR

One shape, produced by the compiler, consumed by player UI, AI, and resolution:

```js
{
  id,                      // stable per source card + clause index
  source,                  // instanceId of the permanent
  kind,                    // 'activated' | 'mana' | 'triggered' | 'loyalty' | 'spell'
  costs:   [CostAtom],     // parsed from LEFT of the colon only
  effects: [EffectAtom],   // compile to enactor mutations
  timing:  'sorcery' | 'instant',
  targetSpec: {...} | null,   // reuses the 0.2.2 targeting v2 spec shape
  raw,                     // the oracle clause, for logs and the enactor fallback
  confidence: 'exact' | 'parsed' | 'unparsed'
}
```

**Cost atoms:** `tap`, `untap`, `mana{...}`, `life:n`, `sacrifice{filter,count,self}`,
`discard:n`, `removeCounter{type,n}`, `exile{zone,filter}`, `loyalty:±n`.

**Effect atoms** compile 1:1 to the existing mutations — `draw:n` → `DRAW_CARDS`,
`damage{target,n}` → `CHANGE_LIFE`, `counter{type,n,target}` → `ADD_COUNTER`,
`token{...}` → `CREATE_TOKEN`, `destroy{target}` → `MOVE_CARD`, `bounce` →
`MOVE_CARD`, `tapTarget` → `TAP_UNTAP_CARD`, `pump{p,t,duration}` → the existing
temp-buff field, `wipe` → `DESTROY_ALL`.

**Why this structurally fixes the sacrifice bug:** costs are only ever parsed from
the text *left of the colon on the matched clause*. A card that merely mentions
"sacrifice" in a triggered ability contributes no sacrifice cost to anything.

## Milestones

### R1 — The compiler (pure, no behaviour change)
`src/engine/abilities.js`. Split oracle text into clauses (newline, then sentence),
classify each: `<costs> : <effects>` → activated; `+N:`/`−N:`/`0:` → loyalty;
`When/Whenever/At` → triggered; a shape `statics.js` already owns → skip; else
unparsed. Cost templates: mana symbols, `{T}`, `{Q}`, `Pay N life`,
`Sacrifice <filter>`, `Discard a card`, `Remove N <type> counter(s)`, plus the
keyword-cost forms `Equip {N}`, `Cycling {N}`, `Flashback {N}`, `Crew N`. Effect
templates: draw / gain-lose life / damage / counters / tokens / destroy / exile /
bounce / tap-untap / mill / scry / surveil / search, each with its target clause.
Ships behind no caller — `compileAbilities(card)` plus an exhaustive test matrix
over the preset decks' real oracle text, asserting both what parses **and what must
not** (near-miss text yields zero costs). Registry hook for exact overrides.

### R2 — Player activation through the IR
`handlePlayerActivateAbility` (`Tabletop.jsx:1670`) is **deleted**, not patched. A
permanent with >1 ability opens a picker; each ability shows its real cost. Mana
costs route through the existing solver and `ManaPaymentModal`; sacrifice/discard
costs open a chooser; life costs charge the printed amount. Costs are paid on
activation, the effect goes on the stack (mana abilities excepted — they resolve
immediately). Equipment's equip ability becomes an ordinary IR ability;
`equipment.js` keeps `canEquip`/`attach`/`sweepOrphaned` and drops `equipCost`.

### R3 — `ACTIVATE_ABILITY` for the AI
New verb: `{type:'ACTIVATE_ABILITY', cardId, abilityId, payMana, costChoices, targetCardId}`.
Validation in `aiValidation.js` re-derives the ability from the card itself and
verifies affordability — **the model may not describe an ability, only choose one
the compiler found**, which keeps the anti-cheat property. The prompt lists each
permanent's compiled abilities with costs. `dummyAi.js` gets a heuristic (use mana
sinks at end of turn, sac outlets in response to removal, pump in combat).

### R4 — Triggered abilities via the IR
`triggers.js`'s 12 named entries become *overrides* rather than the whole registry;
the compiler supplies the rest, feeding the existing `emitEvent` bus. Closes the
0.2.x backlog item "opponent-cast triggers beyond Rhystic Study" generically.

### R5 — Planeswalkers (cheap once R1 lands)
Loyalty is a counter type (0.2.2 Q1 gives this for free). Loyalty abilities are IR
abilities with a `loyalty:±n` cost and a once-per-turn sorcery-speed restriction.
SBA death at 0 loyalty rides `sba.js`. Attacking a planeswalker and redirecting
damage are the only genuinely new mechanics.

### R6 — Owner/controller split
Every card carries `owner` alongside its battlefield array. Zone moves learn
owner-return semantics; enables mind control / Act of Treason and correct graveyard
destinations. Structural and touches every `MOVE_CARD` path — sequenced last among
the mechanics so it lands on a stable IR.

### R7 — Extract the AI executor
`Tabletop.jsx` is 5,542 lines (26% of `src/`) and R2–R6 each add to it. Surgical
extraction of the action executor (the `case 'CAST_SPELL'` switch) into a pure
module, in the shape the engine modules already use. **The state model, ref mirrors,
and automation effect are not touched** — they are load-bearing for async AI turns.

### R8 — Release 0.3.0
Gates; E2E: activate a real `{2}{G}, {T}, Sacrifice a creature:` ability and confirm
exactly that cost is paid; a card whose text merely says "sacrifice" survives
activation; AI uses a sac outlet unprompted; a planeswalker ticks up, is attacked,
and dies at 0; mind control returns the creature to its owner on death. AppImage CDP
smoke. Tag, then **`gh release edit v0.3.0 --draft=false --latest`** (electron-builder
leaves drafts; publishing an older tag steals the Latest badge — always re-assert it).

## Scope discipline

**R1–R4 are the committed spine.** They are what makes 0.3.0 worth releasing, and
R1 is the only one the others depend on. R5–R7 ride the IR and are included if the
spine lands clean; any of them can slip to 0.3.1 without stranding the release.

## Still out of scope
Full priority/APNAP passing (the next release's headline — see below); the complete
CR 613 layer system; replacement effects; copy effects; multiplayer; macOS builds,
auto-update, code signing.

## 0.4.0 outlook
**Priority.** `rules.js:549` still reads *"We don't model full priority — instants/
flash are allowed any time"*, and the AI only responds when the player clicks "Ask
AI to Respond" (`Tabletop.jsx:1930`). Real priority rounds per stack object, Arena
stops, auto-pass, and an AI that holds up mana on its own initiative. Plus
save/resume a match, and the scenario sandbox editor.

## Verification
Unit per milestone: the R1 parse matrix is the centrepiece — every ability in both
preset decks, positive *and* negative cases, with the near-miss corpus
(`"doesn't untap"`, `"when this dies, sacrifice"`, `"pay 3 life"`) asserted to
produce no spurious costs. R2/R3 assert costs are actually deducted and that the AI
cannot invent an ability the compiler did not find. All 376 existing tests stay
green throughout; commit + gates per milestone.
