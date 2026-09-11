# Read Ahead and Saga chapter sequencing

Read Ahead now asks for a starting chapter before a Saga enters. The prompt
includes each chapter's rules text and participates in the shared entry
transaction: casts, graveyard returns, library entries and token copies can
wait for the choice without exposing a provisional permanent. Each copy makes
its own choice. Exact captures and ordinary Resume retain the pending choice.

The selected lore count goes through counter replacements. On the entry turn,
only a chapter matching the actual count triggers, including when Doubling
Season changes that count. On later turns, all chapter numbers crossed by a
counter instruction can trigger. Ordinary Sagas follow that interval rule on
entry too. Added counters and proliferation now emit chapter events; removing
counters does not. Combined Roman chapter symbols compile into separate
abilities, and symbols beyond chapter V are recognized. Humans order chapters
that trigger together before choosing their targets.

Precombat-main-phase counters remain a turn-based action and are not doubled
by Doubling Season. Phased-out Sagas and Sagas without chapter abilities do not
advance. A completed Saga waits for its own triggered chapter to leave the
stack; copied chapters, unrelated abilities and a previous battlefield visit
cannot keep it alive. Countering the final chapter now settles state-based
actions immediately. Named scenarios preserve the Read Ahead entry-turn stamp.

The Cruelty of Gix now has working Read Ahead and all three chapter paths.
Chapter II also fixes an older tutor approximation: its mandatory search
happens before shuffling and losing three life. The choice is serializable,
requires a card if the library is nonempty, and still loses life if the library
is empty. The public log does not disclose the chosen card. This exact
search-then-life reader does not change other legacy tutors with different
wording or riders.

Rules follow [the current Saga and Read Ahead rules, CR 714 and 702.155](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt)
and [Dominaria United's Read Ahead and Gix notes](https://magic.wizards.com/en/news/feature/dominaria-united-release-notes-2022-08-26).

Validation:

- **46 new behavioral tests** cover four seats, entry transactions, copies,
  counter changes, saved choices, source removal and tutor ordering. Full
  suite: **8,766 passed plus one expected failure across 453 files**.
- Seven human browser scenarios cover starting at each chapter, exact capture
  and ordinary Resume for both Read Ahead and the tutor, doubled entry counters,
  skipped chapters, Stifle and Copy Enchantment. Both new dialogs were inspected
  visually. The five earlier reanimation browser scenarios also pass with
  the new starting-chapter choice.
- A fresh four-seat Practice regression pod completes in **92 seconds** with
  zero stalls, validator refusals or dynamic fallbacks in its full live log.
  Every game/chat-audit criterion passes. Gix does not appear in that random
  game; the targeted browser scenarios verify its behavior.
- Lint: no errors and the two standing Tabletop hook warnings. The production
  build passes with the existing bundle-size advisory.
- The supplied corpus reaches **277/310 executable card buckets and 484/576
  served effect rows**. Deck D reaches **88/100 and 148/177**, with 22 cards
  retaining unserved rows. The comparison changes only Gix's Read Ahead row;
  other supplied decks, the seven presets and the cached top 1,000 are unchanged.

Continue Unearth and the remaining supplied-deck reanimation and creature-entry
mechanics, then decks C and A, then the EDHREC gap list. Arbitrary Commander
support remains in progress.
