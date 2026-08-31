# 0.4.1 — "Save/Resume"

**X1–X4 complete · from `main` at v0.4.0 · milestone prefix `X`**

`docs/PROJECT_STATE.md` §3 calls this out plainly: *"No save/resume.
`localStorage` holds AI config, decklists and starting life only. Closing the
app loses the match. This is now the biggest remaining gap."* 0.4.0 was
deliberately scoped to land first so this serialises one state shape that
already includes priority, instead of being written twice.

---

## Why this is tractable now

`initializeGame` (`src/services/gameEngine.js:41`) returns a plain object —
strings, numbers, booleans, arrays, nested plain objects. No functions, no
`Date`/`Map`/`Set`, no circular references, nothing keyed by a React ref. It
already went through this exercise once: `debugLog.js`'s `summarizeState`
proves the shape stringifies cleanly. `gameState` is the *entire* board —
every card object carries its own printed data, so a saved `gameState` is
self-contained. Nothing else needs to be persisted to reconstruct a match.

The complication isn't the engine state, it's everything **around** it:
`Tabletop.jsx` holds ~15 pieces of transient prompt/modal state outside
`gameState` (`targeting`, `manaPayment`, `kickerPrompt`, `commanderChoice`,
`abilityPicker`, `abilityCostChoice`, `attackTarget`, `librarySearch`,
`brainstormState`, `reanimatePick`, `modalChoice`, `castCostChoice`,
`isJudgeModalOpen`, `activeBlockingCreatureId`, `resolvingCard`/
`isResolvingSpell`) plus the async `aiActionQueue`. None of that is
serialisable in any useful sense — a half-open targeting picker doesn't mean
anything after a relaunch. **The fix is not to serialise it — it's to never
save while it's live.**

---

## Scope

**One continuous match, not a save library.** The roadmap says "persist and
restore a match," singular — this is closer to suspend/resume than a save
slot system. Autosave is continuous and silent; there is no "remember to
save" step, because the entire complaint is that closing the app loses
progress the player didn't think to protect. Named multi-slot saves are
explicitly cut — nothing here forecloses adding them later, but a single
current-match slot is the whole stated problem.

**Out of scope:** multi-slot saves, cloud sync, save-file sharing/export as a
user-facing feature (the debug-log export already covers "show ChuckleCorp a
JSON," this doesn't need its own version of that).

---

## Milestones

| | What it does |
|---|---|
| **X1** | `matchPersistence.js` + Electron IPC + the safe-to-save gate + autosave wiring |
| **X2** | Resume UI — App.jsx offers Resume/New on launch; `Tabletop` accepts a pre-built state |
| **X3** | `canRespond` target-awareness (carried item, stretch) |
| **X4** | Real-game verification — resume correctness plus the two gaps carried from 0.4.0 |

### X1 — Persistence backend and the safe-to-save gate

`src/services/matchPersistence.js`, modeled on `debugLog.js` but read-back
matters here, so the browser fallback is `localStorage`, not a download:

- Electron: `window.chuckleNative.writeSave/readSave/deleteSave`, new
  `ipcMain.handle` trio in `electron/main.cjs` writing to
  `userData/saves/current.json` — same directory-scoping discipline as
  `write-debug-log` (no renderer-supplied path, size cap).
- Browser/dev: `localStorage['chucklemagic_save_v1']`.
- Payload: `{ version: __APP_VERSION__, savedAt, gameState }`. Nothing else —
  no API key, no decklists (already inside `gameState`), no UI state.

**The gate**, computed in `Tabletop.jsx` alongside the existing transient
state rather than threaded through `gameEngine.js`:

```
isSafeToSave = !targeting && !manaPayment && !kickerPrompt && !commanderChoice
  && !abilityPicker && !abilityCostChoice && !attackTarget
  && !librarySearch.active && !brainstormState.active && !reanimatePick
  && !modalChoice && !castCostChoice && !isJudgeModalOpen
  && !activeBlockingCreatureId && !isResolvingSpell
  && !isAiExecuting && !isAiThinking && aiActionQueue.length === 0
  && !gameState.mulliganPhase ... (exact field list finalized against the
     live state, not guessed here)
```

Autosave is a debounced effect (~500ms) keyed on `gameState` that only fires
when the gate is true — so it captures the most recent point where nothing
was mid-decision, not necessarily the literal latest tick. That's the correct
trade: saving into a half-drained `aiActionQueue` risks resuming into a state
the priority loop's ownership rules (PROJECT_STATE §4 rule 10) never
anticipated, because the queue — not `gameState` alone — is what's currently
driving the turn forward. Delaying the save a few seconds until the queue
empties is free; resuming into an inconsistent priority handoff is not.

Clear the save (`deleteSave`) when `gameState.gameOver` is set — a finished
match has nothing to resume into.

**Test with a fixture built from a real captured `gameState`**, not a
hand-rolled stub — the project's own lesson (§6): a fixture written from
memory reproduces the assumption, not the shape.

### X2 — Resume UI

- `Tabletop` gains an optional `initialGameState` prop. The mount effect
  (`Tabletop.jsx:417`) branches: if present, `setGameState(initialGameState)`
  directly and skip `initializeGame` entirely. This is additive to the
  existing effect, not a second init path competing with it — `setupData`
  and `initialGameState` are mutually exclusive by construction from `App.jsx`.
- `App.jsx` checks `hasSavedMatch()` on mount. If true, the landing screen
  offers **Resume Match** (loads the save, skips `DeckImporter`, goes
  straight into `Tabletop` with `initialGameState`) alongside **New Game**.
  Starting a new game while a save exists must confirm first — it discards a
  real in-progress match, not a code risk but a real one for the player.
- Nothing changes for the no-save path; first-run and post-game-over behavior
  is identical to 0.4.0.

### X3 — `canRespond` target-awareness (stretch, independent of X1/X2)

Carried from 0.4.0's §3: *"`canRespond` does not know about targets... a
removal instant with no legal creature to hit would still count as 'can
respond' and could cost a wasted model call."* Same instinct as the 0.4.0 W5
mana-hold heuristic — don't spend a round-trip on a decision that has only
one legal answer. Cheap if the targeting-legality check already used for the
player's own targeting UI can be reused read-only; deferred again if it can't
without duplicating that logic.

### X4 — Verification (done)

Driven in a real Practice Mode game (Elvish Empire vs. Reap the Tides),
using `window.__chuckle.state` / `window.__chuckleTrace` to inject
realistic-but-synthetic mid-game states via `localStorage` where grinding
out the real turns would have cost far more than it proved — the same dev
mirrors PROJECT_STATE §6 already documents for diagnosing a live game, used
here to construct one instead of just reading one.

1. **Save → quit → relaunch → resume with a non-empty, two-object stack** —
   exact. `stack`, `priorityPlayer`, and `passedInSuccession` all survived a
   full reload, and the priority loop picked up mid-resolution and continued
   driving forward with no double-resolution and no hang: a sorcery with no
   legal target resolved to its documented "no legal target" no-op and a
   creature spell resolved onto the battlefield, in the same order they
   would have without the reload in between.
2. **Save mid-mulligan** — confirmed the autosave gate does not exclude
   `mulliganPhase`, and a save taken there deserialises correctly (the
   known "appears to hang" state is a UI-input gotcha — click Keep Hand
   first — not a resume defect).
3. **Pass Until Resolved against a real multi-object stack** (carried from
   0.4.0, W3) — with "Full control" stops on, a two-item stack correctly
   held rather than auto-resolving, and one click walked both items to
   resolution without a per-item stop.
4. **Carried from 0.4.0: the AI casts an instant-speed removal spell live.**
   Confirmed: canRespond → the practice AI's response logic → mana payment →
   cast → resolution, end to end — "AI taps 'Island', 'Island' to pay
   {1}{U}." / "AI casts 'Pongify' onto the Stack." / "'Pongify' destroys
   'Ezuri, Renegade Leader'."
   **Finding surfaced along the way:** `aiHasResponseWindow`
   (`Tabletop.jsx:1172`) only opens an AMBIENT (empty-stack) response window
   at the player's `end` step — not during `declareAttackers` or
   `declareBlockers`. An identical synthetic state during declareAttackers
   correctly auto-passed with no model call, per `canRespond`'s whole
   purpose; it took switching the synthetic phase to `end` for the AI to
   actually respond. This is consistent with the code as written, not a bug
   this milestone introduced, but it means removal only interrupts an
   attacker retroactively (at the end step, after combat damage), not before
   it — worth another look before claiming "before damage" in
   `generateDummyResponse`'s own thought-process string.
   **Not demonstrated:** a **combat trick** specifically. The same window
   constraint applies — a trick would need something already on the stack to
   respond to (the ambient end-step window doesn't fit "before blockers/
   damage" either), or a separate code path inside the AI's own
   blocking-decision logic that this session didn't locate. Carried forward
   rather than guessed at.

Re-measured `npm run coverage-report --top 200` after X3: **flat**, as
expected — target-awareness touches `priority.js`, not the compiler, and
this was never a coverage release any more than 0.4.0 was.

---

## What must not be relitigated

- **`gameState` is the only thing that gets serialised.** Transient UI/prompt
  state is not reconstructed on resume — it's prevented from ever being
  mid-flight at save time (the gate), which is simpler and matches "silence
  is the safe answer" (PROJECT_STATE §2b) better than trying to rehydrate a
  half-open modal.
- **No secrets in the save file.** The API key lives in `aiConfig`
  (`localStorage`/existing flow) and must never be copied into the match
  payload — same discipline `debugLog.js` already applies to AI requests.
- **One current-match slot, not a library.** Resist scope creep toward named
  saves until a user actually asks for parallel matches.
