# ChuckleMagic 0.2.2 — "Board Truth": Statics, SBA, Counters, Equipment + AI Banter

## Context

0.2.1 shipped the unified trigger bus (registry → oracle-match → enactor ladder for etb/landfall/upkeep/endStep/combat-damage/dies/cast/attack), intervention taxes (Rhystic-class), player trigger targeting, and Aura attachment. What it deliberately did NOT ship is now the core of 0.2.2: the game still has **no notion of continuous effects** (`getStats` = printed + one numeric counter + temp), **no state-based actions** (a creature at 0 toughness survives until something manually kills it), and **one counter type**. Those three foundations unlock most of the user's new asks; the rest of the list splits between this release and 0.3.0 per user decision (2026-07-20): **split releases; AI chat & banter makes 0.2.2; scenario editor, planeswalkers, and mind-control/theft go to 0.3.0.**

Structural facts driving the design (verified in code):
- `getStats(card)` (rules.js:17) reads `card.counters` as a single +1/+1 number; no battlefield context.
- `ADD_COUNTER` mutations already carry a `counterType` field that is **ignored** — free migration hook.
- Attachment model from 0.2.1 P4 (`attachedTo`/`attachedToName` + orphan sweep) generalizes to Equipment with one behavioral fork (equipment detaches instead of dying).
- AI dialogue is one-way (`aiThoughts.dialogue` rendered in the sidebar); all LLM roles route through `callLlmForJson` with personality prompts — a chat role slots in cleanly.
- SBA deaths must route through `MOVE_CARD` so the 0.2.1 `dies` event fires for free.

## Milestones

### Q1 — Counters framework (foundation)
`card.counters` becomes a map `{ '+1/+1': n, '-1/-1': n, time: n, charge: n, fade: n, … }` with a `normalizeCounters(card)` shim accepting the legacy number (old saves, enactor output). `getStats` nets +1/+1 against −1/−1. `ADD_COUNTER`/new `REMOVE_COUNTER` mutations honor `counterType` (validator bounds them; enactor schema documents them). CardWidget renders per-type chips (green +1/+1, amber time, purple charge…). Registry: **vanishing/fading** upkeep entries (remove a time/fade counter; sacrifice at none — via Q2's SBA). Deep Forest Hermit finally works end to end.

### Q2 — Statics layer (anthems/lords) + state-based actions
**`computeStatics(state)`** → per-card derived `{powerDelta, toughnessDelta, grantedKeywords}` from battlefield scans:
- Named registry entries (Dwynen, Deep Forest Hermit's Squirrel anthem, preset lords) for exactness.
- Oracle patterns for the common shapes: "(other )?<subtype>? creatures you control get +X/+Y( and have <keyword>)?", "equipped/enchanted creature gets +X/+Y( and has …)". Unparseable statics are ignored (continuous effects can't be delegated to the enactor).
- `getStats(card, ctx)` / `hasKeyword(card, kw, ctx)` accept a statics ctx; call sites that matter (combat resolver, CardWidget badges, attack legality, wipe toughness filters) pass it. Memoize per state change.

**`runStateBasedActions(state)`** — called after every `applyMutations`, combat resolution, and counter change: creatures with effective toughness ≤ 0 die (through MOVE_CARD → `dies` fires), orphaned auras die / equipment detaches, tokens outside the battlefield cease. This makes −1/−1 counters, anthem loss, and toughness-reducing effects actually kill things — the largest single correctness win available.

### Q3 — Equipment
Reuse the attachment model: equip `{N}` as a sorcery-speed activated ability (player: click equipment → "equip mode" targeting a creature you control → pay via the mana solver; AI: heuristic — equip best creature on its main phase). Host leaves → equipment **detaches and stays** (fork in the sweep). Stat/keyword grants ride Q2's statics ("Equipped creature gets +3/+3 and has trample"). Registry entries for the presets' equipment + generic oracle patterns.

### Q4 — Targeting v2
- **Legal-target highlighting**: while targeting, legal permanents glow / illegal dim (drives from targetSpec + canEnchant + the new protection checks).
- **Ward {N}**: intervention-style — targeting player pays or the spell/ability is countered (reuses the P3 taxChoice plumbing). **Protection from <color>** and **shroud** block targeting outright (hexproof already enforced).
- **Multi-target**: `targetCardIds` array on stack items; scripted effects declare `targetCount` ("destroy up to two target creatures"); sequential click UX with a running banner count.
- **Fizzle on resolution**: if all chosen targets are gone/illegal when a targeted spell resolves, it fizzles to the graveyard with a log (rule-correct, replaces silent enactor guessing).

### Q5 — Zone casting + reanimation
- **Castable-from-elsewhere strip** (0.2.1 backlog): cards flagged castable from exile/graveyard (Nightveil Specter steals, Hostage Taker exiles, flashback) render at the end of the hand fan with an origin-zone border (purple = exile, grey = graveyard) and cast through the normal pipeline; flashback-lite: cast from graveyard → exile after resolution.
- **Reanimation**: registry + oracle patterns for "return target creature card from your graveyard to the battlefield" (Reanimate, Animate Dead lite — no aura baggage, just reanimate + life cost where printed); ZoneBrowserModal gains a pick-a-card selection mode for these effects; AI reanimates the highest-MV creature.
- **LTB/exile-return trigger rows** in the event catalog (cheap now; was a 0.2.1 scope guard).

### Q6 — AI chat & banter (user-decided into 0.2.2)
- **Chat panel** in the sidebar (extends the one-way dialogue box): scrollable history, input, typing indicator.
- New LLM role `queryAiChat(apiKey, gameState, history, playerMessage)`: personality prompt + condensed board/log context; freeform smack talk, teasing, and table politics. Hard guard in the prompt AND the app: chat has **zero rules authority** — no mutations, deals are flavor.
- **Event taunts**: hooks on big moments (board wipe, commander cast, life < 10, winning combat) fire a short taunt request; rate-limited (≤1 per turn cycle) and OFF-able in settings (token cost).
- **Practice Mode**: canned response pools per personality/event, zero network.

### Q7 — Setup options + paper cuts
- **Starting life** inputs on the deck screen (per side, default 40; persists).
- Token art backfill (Scryfall token fetch for registry-created tokens — 0.2.1 backlog).
- Deck-import stale preset label fix (0.2.1 backlog).
- README refresh.

### Q8 — Release 0.2.2
Gates; E2E script: lord anthem visibly buffs (Dwynen), −1/−1 SBA death fires Blood Artist, equip + host dies + equipment survives, vanishing hermit sacrifices, ward tax modal, reanimate from zone browser, chat exchange + taunt; AppImage CDP smoke; tag; **publish the release (`gh release edit --draft=false` — electron-builder leaves drafts)**.

## 0.3.0 outlook (committed direction, not yet planned in detail)
- **Owner/controller split + mind control/theft** (structural: every zone move learns owner-return semantics)
- **Planeswalkers** (loyalty counters/abilities ride Q1; passives ride Q2; SBA death at 0 loyalty)
- **Scenario sandbox editor** (search any card into any zone, set life/counters/tapped, save/load scenario JSON)

## Still explicitly out of scope (both releases)
Full priority/APNAP passing; replacement effects (Doubling Season "instead"); the full layers system (Q2 is a pragmatic statics subset); copy effects; multiplayer (>2 players); macOS/code signing.

## Verification
Unit: counters normalization + net stats; statics pattern matrix (lords/anthems/equipment grants, near-miss statics ignored); SBA (0-toughness dies → bus event, token cease, equipment detach vs aura death); ward/protection/shroud targeting; multi-target + fizzle; reanimation patterns; chat role returns text-only (no mutation leakage). E2E per Q8. Existing 300+ tests stay green throughout; commit + gates per milestone.
