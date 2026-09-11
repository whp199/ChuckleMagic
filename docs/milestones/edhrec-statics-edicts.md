# EDHREC gaps through statics vocabulary, power wipes and edicts

The third pass over the cached top 1,000's unserved rows. Three vocabularies
were each one word short of a family of cards, and none of the words was
about a card:

- **Anthem subjects the type line cannot carry.** The statics scan matched a
  lord's subject only against the type line, and refused every other word
  outright — a colour ("Colorless creatures you control", Forsaken Monument;
  Murkfiend Liege's green and blue), a combat state ("Attacking creatures you
  control have deathtouch", Ohran Frostfang), any `non` prefix
  ("Nonlegendary creatures you control", Flowering of the White Tree). The
  subject matcher now reads colours off the card (`engine/colors.js`, the
  colour helper moved out of targeting.js so statics.js can reach it without
  a cycle), combat and tap states and token-ness off the permanent, and
  negates whatever a `non` word reads. Two shapes joined the lord regex:
  **"of the chosen type|color"** (Vanquisher's Banner, Patchwork Banner,
  Caged Sun, Heraldic Banner), read against the choice the source made as it
  entered and granting nothing without one — the Herald's Horn rule — and
  the **opponents' anthem** ("Creatures your opponents control get -2/-2",
  Elesh Norn, Grand Cenobite), applied to every other live seat's creatures.
  A lord's tail now takes the keyword-grant path's split rule, so Flowering's
  "ward {1}" is carried as a parameter instead of refusing the sentence. The
  coverage claim mirrors every one of these, in the same function.
- **A power floor on the wipe** ("Destroy all creatures with power 3 or
  greater": Dusk; Elspeth, Sun's Champion's −3), carried as the applier's
  live-power threshold, so counters and anthems count — the Fell the Mighty
  rule.
- **The edict's count, pool and rungs.** "Each player sacrifices THIRTEEN
  creatures of their choice" (Blasphemous Edict) reads every printed number
  word; "a NONTOKEN creature" (Accursed Marauder) narrows the pool the walk
  offers, on every seat and in the human's modal. The keep-sacrifice walk —
  until now reachable only from a trigger — is one shared function, reached
  from a spell (Blasphemous Edict) and from a loyalty ability (Liliana,
  Dreadhorde General's −4) as well. A spell that parks mid-walk at a wider
  table rides its own card on the request, so the settle files it to the
  graveyard whichever path answers.
- **Massacre Wurm's entry** ("creatures your opponents control get -2/-2
  until end of turn"): the mass pump's opponents' form, every other live
  seat's creatures.

The implementation follows [CR 613.1c, 613.4c, 702.21, 704.5f and 701.17](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Validation:

- **15 new behavioral tests** cover each subject word with its positive and
  negative case and its coverage claim, the opponents' anthem at four seats
  and two, the chosen type and colour with and without a choice stamped, a
  sentence the vocabulary still refuses, the wipe's live-power floor, the
  edict from a spell (every seat by policy; a human seat asked, at two seats
  and parked mid-walk at four, the spell filed on settle), the nontoken pool
  and request, the loyalty edict, and Massacre Wurm's entry. Two standing
  tests that pinned the old refusals (a colour subject, a negated subject)
  are repinned to the served shapes.
- **Two real-browser cases** (`scripts/drive-edict-vocabulary.mjs`,
  `scenarios/edict-vocabulary.json`): the human casts Blasphemous Edict at
  four seats, the AI seats sacrifice by policy, and the human's own choice
  goes through the sacrifice modal with the count clamped to their board;
  then Dusk destroys by live power with nothing to ask.
- The full suite passes **9,029 tests plus one expected failure across 469 files**. Lint and the production build
  pass with their standing warnings; `precon-support --check` reports zero gaps.
- A fresh four-seat Practice pod with deck D in the player's chair completes
  in **132 seconds** with zero stalls or validator refusals, every game and
  chat-audit criterion, and no fallback in its 1,188-line log.
- The cached top 1,000 is **793/1000 executable card buckets** (from 789) and **1415/1775 served effect rows** (from 1400), 306 cards with unserved rows (from 313): Accursed Marauder,
  Blasphemous Edict, Flowering of the White Tree and Dusk // Dawn became
  executable; Elesh Norn, Forsaken Monument, Ohran Frostfang, the three
  Banners, Caged Sun, Massacre Wurm, Elspeth and Liliana gained rows. The
  seven presets gained Murkfiend Liege whole and Vanquisher's Banner's anthem
  (Simic Ramp 73 → 74 card buckets, Golgari Elves 106 → 107 rows); the
  merged corpus is unchanged; no card or ability regressed.

Known limitations, recorded rather than claimed:

- Kindred Dominance and Raise the Palisade ("Choose a creature type" at
  resolution, then a wipe or bounce of everything else) need a resolution-
  time type choice the wipe does not carry yet.
- Plaguecrafter's "creature or planeswalker … Each player who can't
  discards a card", Liliana's −9, All Is Dust and Promise of Loyalty are
  edict shapes the walk does not read.
- Coat of Arms, Shared Animosity, Moraug and Champion of Lambholt are not
  claimed: a per-creature count, an attack trigger's self-pump and a
  blocking restriction are other rungs' questions.
- A colour subject reads the permanent's colours as the game knows them
  (printed, set or temporary); a colour-changing effect nothing writes into
  those fields is not seen.
