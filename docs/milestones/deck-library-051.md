# 0.5.1 — "Deck Box"

**C1–C5 complete on `main` · from v0.5.0 · milestone prefix `C`**

C4 and C5 were not planned here: they are the fix batches from the
architecture review of the 0.5.0 CR 614 layer and the 0.4.4 step funnel,
run in the same session. Both choices held up ("sound with caveats" on all
six lenses); eleven confirmed defects at the edges were fixed and pinned —
see `docs/PROJECT_STATE.md` §2j for the full table. The coverage floor was
re-measured after the engine fixes: Elvish 67 / Simic 58, exactly flat.

User decision, end of 2026-08-16 (recorded in `docs/PROJECT_STATE.md` §5):
the next release is **not coverage work**. Two things, both about getting into
a game:

1. **The home screen should remember previous decks.** Today every game starts
   by pasting a decklist or picking a preset; the only memory is
   `localStorage['last_player_deck_v2']`, which holds exactly one list per
   side and silently overwrites it every game.
2. **Remove Moxfield direct-URL import entirely.** Dead since Cloudflare began
   403ing the app (0.3.1 S2 made the failure honest; this removes the
   feature). It is still in the UI offering something that cannot work.

These pair: saved decks are what makes losing the URL import painless.

**This is a non-coverage release and says so up front** (§1a's condition):
the pass condition is every coverage number exactly flat — non-land 102/111,
presets Elvish 67 / Simic 58 — with `npm run lint && npm test && npm run
build` green at every milestone.

---

## Scope

A **deck library**, not a deck *builder*: named decklist texts that reload
into the importer, nothing more. The import pipeline (parse → fetch → fix →
commander) is untouched; the library sits in front of it.

- Storage follows `matchPersistence.js` exactly — Electron IPC to
  `userData/decks/library.json`, `localStorage` fallback in the browser,
  **kept separate from the match slot** (a corrupt library must not eat a
  saved match, and vice versa).
- Decks are **auto-remembered when a match starts**, deduplicated by
  normalized decklist text — "a library of decks the user has already
  imported" should fill itself, not depend on remembering to press Save.
  Loading a saved deck touches `lastUsedAt` rather than duplicating.
- Explicit delete in the UI. Rename is cut: the default name (commander, else
  preset name) is right nearly always, and a wrong name costs a delete plus
  one more game.

**Out of scope:** deck editing UI, folders/tags, import/export of the library
file, cloud sync, any change to the import pipeline or to what a "deck" is
in-game.

## Milestones

| | What it does |
|---|---|
| **C1** | Remove Moxfield URL import: the UI row, `services/moxfield.js`, the `moxfield-fetch` IPC handler and preload bridge |
| **C2** | `services/deckLibrary.js` + Electron IPC (`read-decks`/`write-decks` to `userData/decks/library.json`), localStorage fallback, unit tests mirroring `matchPersistence.test.js` |
| **C3** | Home screen UI: auto-save on match start (deduped), a Saved Decks shelf with Load as Player / Load as AI / Delete; browser-driven verification |

### C1 — Remove the dead URL import

Delete rather than hide — a button that always fails is worse than no button
(`docs/PROJECT_STATE.md` §5). Removal sites, confirmed by grep (only
`DeckImporter.jsx` imports the service; no test does):

- `src/components/DeckImporter.jsx`: `renderMoxfieldRow`,
  `handleMoxfieldImport`, the `moxfieldUrls`/`moxfieldBusy`/`moxfieldBlocked`
  state, the `Link2`/`Loader` icons, the `importMoxfieldDeck` import.
- `src/services/moxfield.js`: the whole file.
- `electron/main.cjs`: the `moxfield-fetch` handler.
- `electron/preload.cjs`: `fetchMoxfieldDeck`.

The header copy already names the surviving route ("Paste any decklist
(Moxfield → Export → Copy)") and stays.

### C2 — The library backend

`src/services/deckLibrary.js`, modeled on `matchPersistence.js` (same two
backends, same corrupt-file-is-empty-not-a-crash posture):

- Payload: `{ app, version, decks: [{ id, name, decklistText, cardCount,
  savedAt, lastUsedAt }] }` under `userData/decks/library.json` /
  `localStorage['chucklemagic_decks_v1']`. No API key, no game state.
- API: `listDecks()`, `rememberDeck({name, decklistText})` (dedupe on
  normalized text — same cards, same deck), `touchDeck(id)`,
  `deleteDeck(id)`.
- IPC: `read-decks` / `write-decks` in `electron/main.cjs` with the standing
  discipline — no renderer-supplied path, a size cap, ENOENT reads as empty.
- Tests mirror `matchPersistence.test.js`: localStorage stub round-trip,
  bridge-preferred-when-present, corrupt payload → empty library, dedupe.

### C3 — The shelf

In `DeckImporter.jsx`, where the URL rows were:

- **Auto-remember on Start the Match**: both sides' lists are `rememberDeck`ed
  with a default name — the chosen commander's name, else the matching
  preset's name. Preset lists ARE remembered (they are decks the user plays);
  dedupe keeps them to one entry each.
- **A Saved Decks shelf** between the preset cards and the textareas, one row
  per deck — name, card count, last used — with Load as Player / Load as AI /
  Delete. Loading replaces the textarea text and touches `lastUsedAt`; most
  recently used sorts first. Empty library renders nothing at all (no empty
  state to explain a feature the user hasn't met yet).
- Verification: driven in the browser — save via a started match, reload the
  page, load both sides from the shelf, delete an entry, confirm the
  localStorage payload shape.

## Verification

- Gates green per milestone; one commit per milestone.
- `npm run coverage-report -- --top 200` and `--presets` before tagging:
  every number exactly flat (non-land 102/111; Elvish 67, Simic 58).
- C3 driven in a real browser session against the dev server.
