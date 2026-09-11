# EDHREC gaps through the "can't be countered" statics

The sixth pass over the cached top 1,000's unserved rows: the sentences that
shield a spell from a counter. Three static printings and one one-shot
share a single reader the counter applier asks at the moment a counter
would apply.

- **The statics.** "Spells you control can't be countered" (Chimil, the
  Inner Sun; Hexing Squelcher), "Creature spells you control can't be
  countered" (Rhythm of the Wild) and "Creature and enchantment spells you
  control can't be countered" (Destiny Spinner) are read by
  `engine/uncounterableShape.js` as a closed list of spell types (any-of; a
  null list is every spell) and claimed by the statics scan. The state
  reader (`engine/uncounterable.js`) matches them against the spell's type
  line on its CONTROLLER's battlefield only — a third seat's Rhythm shields
  nobody else — and skips a source that has lost its abilities or is
  phased out.
- **The printed property** ("This spell can't be countered") is read as
  its own line. Until this checkpoint the counter applier tested the whole
  rules text of the spell being countered, so a PERMANENT spell whose text
  grants the shield to other spells — Rhythm of the Wild, Destiny Spinner
  — could not itself be countered. It can now.
- **Mistrise Village** ("{U}, {T}: The next spell you cast this turn can't
  be countered") compiles to a per-seat one-shot the applier writes on
  state; the cast funnel stamps the seat's next spell as it is cast, spends
  the grant, and says so; the turn change clears an unspent one. The stamp
  is the third answer the reader gives.
- **The counter applier** logs the shield with its source and leaves the
  spell on the stack; a counter's own rider (a life loss on Nix-style
  cards) still applies. The practice opponent no longer spends a counter on
  a shielded spell.

The implementation follows [CR 608.2b, 702.100 and the "can't be countered" static rule of 608.2](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Validation:

- **12 new behavioral tests** cover the three sentence readers and the
  printed property, the statics claim, Mistrise Village's compiled grant,
  the shield at two seats (creature versus noncreature, an opponent's
  permanent, a silenced source, every spell for Chimil) and at four (a third
  seat's Rhythm shields nobody; the caster's own does), the applier leaving
  a shielded spell and countering an open one, the fix that Rhythm of the
  Wild itself can be countered, the printed property, the one-shot's whole
  life (written, stamped on the next spell, spent, not spent on an
  opponent's cast, surviving a counter), and the practice opponent keeping
  its counter for an open spell.
- **Three real-browser cases** (`scripts/drive-uncounterable.mjs`,
  `scenarios/uncounterable.json`): with Rhythm of the Wild out the human's
  creature resolves past an opponent holding two Counterspells with mana;
  Mistrise Village activated through the real control stamps the human's
  next spell, which resolves unchallenged; the same creature cast with no
  shield is countered by the same opponent.
- The full suite passes **9,069 tests plus one expected failure across 472 files**. Lint and the production build
  pass with their standing warnings; `precon-support --check` reports zero gaps.
- A fresh four-seat Practice pod with deck D in the player's chair completes
  in **84 seconds** with zero stalls or validator refusals, every game and
  chat-audit criterion, and four fallbacks in its 944-line log, all on a precon seat's Wulfgar of Icewind Dale attack trigger — its trigger-doubling clause, a shape untouched here.
- The cached top 1,000 is **800/1000 executable card buckets** (from 798) and **1430/1774 served effect rows** (from 1425), 291 cards with unserved rows (from 296): Rhythm of the Wild and Hexing Squelcher
  became executable; Chimil, Destiny Spinner and Mistrise Village gained
  their rows. The seven presets and the merged corpus are unchanged; no card
  or ability regressed.

Known limitations, recorded rather than claimed:

- Cavern of Souls' "that spell can't be countered" rides on the mana it
  makes, which the mana rules do not track through to the cast; it is not
  claimed.
- Force of Negation's "if that spell is countered this way, exile it
  instead" is a counter's own rider, another shape.
- The statics read the spell's type line as printed on the stack; a type
  granted by another effect while the spell is on the stack is not seen.
