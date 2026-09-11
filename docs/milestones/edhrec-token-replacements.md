# EDHREC gaps through the token-creation replacements

The eleventh pass over the cached top 1,000's unserved rows, chosen by
measuring the remaining rows by shared mechanism: the token-creation
replacements beyond the doublers the CR 614 layer already ran (Doubling
Season, Parallel Lives, Anointed Procession). Four cards, four rows, each
on the whole printed sentence:

- **Ojer Taq, Deepest Foundation** — "If one or more creature tokens would
  be created under your control, three times that many of those tokens are
  created instead." A multiplier on CREATURE tokens only; an artifact token
  is untouched, and under a Doubling Season the two compound.
- **Xorn** — "If you would create one or more Treasure tokens, instead
  create those tokens plus an additional Treasure token." One more of the
  same kind, once per source, on Treasures only.
- **Peregrin Took** — "If one or more tokens would be created under your
  control, those tokens plus an additional Food token are created instead."
  One OTHER token beside them, once per source per creation event; the Food
  runs through the amount arm (a Doubling Season doubles it) but never
  through this shape again, because it is part of the replaced event.
- **Academy Manufactor** — "If you would create a Clue, Food, or Treasure
  token, instead create one of each." One recipe becomes three of the same
  count; two Manufactors give three of each, which is the printed ruling.

The first two ride the amount arm of `replaceMutation` with a recipe
FILTER (`tokenRecipeMatches`: creature by type line, a named artifact token
by name); the last two change the LIST of recipes one event mints, which
only `replaceTokenRecipes` — asked by `normalizeCreation` in
`engine/tokenEntry.js`, the one place tokens are minted, for the whole
batch at once — can express. The synthesized Clue, Food and Treasure
recipes carry only a name; the token drafter fills their printed rules text
from the game's definitions, so a Manufactor's Treasure taps for mana and
its Food gains life.

The implementation follows [CR 614.1a, 616.1 and 111.4](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Validation:

- **8 new behavioral tests** cover the four sentence readers (and the
  doublers staying the doublers), Ojer Taq tripling Goats but not Treasures
  and compounding with Doubling Season, never for the opponent; Xorn adding
  one Treasure, two Xorns two, and touching no Clue or Goat; Peregrin Took
  adding one Food beside any tokens, once per event (a batch) and once per
  creation (two creations, two Foods), nothing beside nothing and nothing
  for the opponent, two Tooks two Foods, the Food doubling under Doubling
  Season; Academy Manufactor turning a Clue into a Clue, a Food and a
  Treasure with their real rules text, two of them into three of each, a
  Goat untouched; the three together (a Manufactor's Treasure taking Xorn's
  extra, Took's Food beside the set); and the batch reader answering for
  three seats' recipes side by side.
- **Four real-browser cases** (`scripts/drive-token-replacements.mjs`,
  `scenarios/token-replacements.json`): Woe Strider's Goat arrives beside a
  Food under Peregrin Took and as three Goats under Ojer Taq; Giant Growth
  on Goldspan Dragon mints two Treasures under Xorn, and a Clue, a Food and
  a Treasure under Academy Manufactor — each with its replacement line in
  the log.
- The full suite passes **9,124 tests plus one expected failure across 477 files**. Lint and the production build
  pass with their standing warnings; `precon-support --check` reports zero gaps.
- A fresh four-seat Practice pod with deck D in the player's chair completes
  in **116 seconds** with zero stalls or validator refusals, every game and
  chat-audit criterion, and no fallbacks at all in its 1,103-line log.
- The cached top 1,000 is **815/1000 executable card buckets** (from 812) and **1451/1773 served effect rows** (from 1447), 271 cards with unserved rows (from 274): Academy Manufactor, Ojer Taq and Xorn became executable, and Peregrin Took's replacement row is served (its "Sacrifice three Foods" ability is another row). The seven presets and the merged
  corpus are unchanged; no card or ability regressed.

Known limitations, recorded rather than claimed:

- Two separate token creations in one resolution (a spell that creates
  "two Goats and a Clue" as two mutations rather than one batch) are two
  events to the engine, so Peregrin Took adds a Food to each; a batch is one.
- The affected player's choice of order among simultaneous token
  replacements (CR 616.1) is fixed: one-of-each first, then the amount arm,
  then the extra token.
