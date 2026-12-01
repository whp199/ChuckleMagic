# 0.99.1 — Brew to Go

A deck built at Brew Night could be saved to the Deck Box or played on the
spot, and that was all. The list itself — the thing you would paste into a
deck site to keep tinkering, or into a shop's paste box to price it up and
buy it — stayed in the app. This point release lets the list out.

Nothing about a match changed, and nothing in the rules engine.

## Take the list elsewhere

**Finish…** has a new panel under the deck's summary, **Take the list
elsewhere**. Pick where it is going, then **Copy the list** or **Save as
.txt**:

- **Moxfield · Archidekt** — the layout deck sites read: the command zone
  under a `Commander` heading, the other ninety-eight (or ninety-nine) under
  `Deck`, one `quantity name` line a card. The heading says who leads, so no
  line carries the `*CMDR*` tag this app's own lists use; a partner or a
  Background sits under the heading beside the commander. A Rule 0
  commander — Tasha, Unholy Archmage, say — is named the same way. ChuckleMagic
  reads this layout back too, so the same text can be pasted on the home
  screen.
- **Card Kingdom · TCGplayer** — what a shop's paste box wants: a quantity
  and a name on every line and nothing else, commanders first. **Leave out
  basic lands** (on by default) drops the plain Plains, Islands, Swamps,
  Mountains, Forests and Wastes most players already own; snow-covered basics
  are bought like any other card, so they stay.

Both are made from the same lines the Deck Box keeps, so the three can never
disagree about what is in the deck: two printings of one card are one line,
a two-faced card goes by its front name, names sort as a reader would sort
them. The panel is there for a deck that is not finished or not legal yet as
well — a list to keep working on somewhere else is still a list — and is
hidden only while the deck is empty.

When the clipboard cannot be reached, or the window cannot hand over a file,
the panel says so and shows the text to copy by hand, as the Rule 0 ask
already does. The saved file is named after the deck (`The-Burn-Hour.txt`,
or `…-shopping-list.txt` for a shop).

## For developers

`exportText(room, { format, basics })` and `exportFileName(room, format)`
in `src/services/deckRules.js` (formats in `EXPORT_FORMATS`), and
`saveTextFile(name, text)` beside `copyText` in
`src/components/hangout/briefModel.js`. The panel is `ExportList` in
`FinishDialog.jsx`. `scripts/drive-hangout.mjs` now catches the clipboard in
the real app, copies both shapes off a finished hundred and checks them line
by line.

## Validation

The full suite passes 22,416 tests plus one expected failure across 1,154
files. Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

`scripts/drive-hangout.mjs` plays a whole night through the real app in
Practice Mode against the live Scryfall, now with the export step (a
hundred cards under `Commander` / `Deck` for a deck site; quantity-and-name
lines with no basics and no tags for a shop), and `scripts/drive-rule0.mjs`
still plays the Rule 0 night unchanged, both with no console error. The
packaged build opens the room, switches Rule 0 on, saves and resumes the
night through its own file, and copies the list through its own clipboard. The engine is the 0.99.0 engine and the
coverage reports are unchanged, card for card.
