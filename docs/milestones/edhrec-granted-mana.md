# EDHREC gaps through the granted mana abilities

The ninth pass over the cached top 1,000's unserved rows, chosen by
measuring the remaining 339 rows by shared mechanism: the quoted MANA
ability a static grants to a class of its controller's permanents.
"Creatures you control have '{T}: Add one mana of any color.'" (Cryptolith
Rite, Enduring Vitality), "Tokens you control have '{T}: Add {G}.'"
(Jaheira, Friend of the Forest), "Treasures you control have '{T},
Sacrifice this artifact: Add two mana of any one color.'" (Goldspan
Dragon), "Each creature you control with a counter on it has '{T}: Add
{G}.'" (Rishkar, Peema Renegade) and The World Tree's "As long as you
control six or more lands, lands you control have '{T}: Add one mana of any
color.'" — six cards, six rows, and the general form of 0.7.21 ZL's
Chromatic Lantern.

- **The quoted line is carried verbatim.** `manaGrantOf` (statics.js) reads
  the five subjects — creatures, tokens, Treasures, lands, and a creature
  with a counter on it — and claims only a "{T}[, Sacrifice this artifact]:
  Add …" quote; any other quoted ability stays refused. The statics scan
  stamps the line on each matching permanent of the source's side
  (`manaGrants`), and `getManaProduction` reads it as one more oracle line
  of that permanent. So the solver on both sides, the human's manual float,
  the AI executor and the practice planner all see it without learning a
  new vocabulary; a summoning-sick creature is still no source (CR 302.6),
  and the opponent's permanents are never granted.
- **The World Tree's condition** goes through `conditionalGrants` in its
  LEADING form ("As long as you control six or more lands, …"), so the
  grant exists only while the count holds — on six lands every land of that
  side taps for any colour, on five each taps only for what it prints.
- **"Add two mana of any one color"** now yields the written amount (a
  Treasure under Goldspan Dragon sacrifices for two of one colour beside its
  own one), and an option's self-sacrifice flag joins the de-duplication
  key: a Treasure under Jaheira taps for {G} AND may still be sacrificed for
  {G}, where the key without the flag kept only the first.

The implementation follows [CR 113.3a, 302.6, 605.1a and 613.1f](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Validation:

- **9 new behavioral tests** cover the sentence reader on the printed forms
  with and without their closing punctuation and its refusals (a keyword
  grant, a quoted trigger, a quoted non-mana ability, the opponent's
  creatures), the six cards owning their sentence clause by clause, my
  creatures tapping for any colour under the Rite while a summoning-sick
  one is no source and the opponent's never, the solver paying {W}{U} off
  two green bears, Enduring Vitality granting itself, Rishkar's counter
  gate, Jaheira's token gate beside a Treasure's own line, Goldspan
  Dragon's two-mana Treasure paying {R}{R} (and a lone Treasure failing
  to), and The World Tree at six lands and at five. The four-seat statics
  snapshot is extended with the new record field.
- **Two real-browser cases** (`scripts/drive-granted-mana.mjs`,
  `scenarios/granted-mana.json`): with no lands at all the human casts
  Grizzly Bears by tapping two creatures for {1}{G} under Cryptolith Rite;
  then on the practice opponent's turn its own Rite lets it cast its
  Grizzly Bears off two creatures, with the payment in the log.
- The full suite passes **9,103 tests plus one expected failure across 475 files**. Lint and the production build
  pass with their standing warnings; `precon-support --check` reports zero gaps.
- A fresh four-seat Practice pod with deck D in the player's chair completes
  in **147 seconds** with zero stalls or validator refusals, every game and
  chat-audit criterion, and four fallbacks in its 1,200-line log, all on precon seats' Arixmethes cast trigger and Wulfgar of Icewind Dale attack trigger, shapes untouched here.
- The cached top 1,000 is **806/1000 executable card buckets** (from 804) and **1440/1773 served effect rows** (from 1434), 280 cards with unserved rows (from 285): Cryptolith Rite and Jaheira became executable, and the grant rows on Enduring Vitality, Goldspan Dragon, Rishkar and The World Tree are served. The seven presets and the merged
  corpus are unchanged; no card or ability regressed.

Known limitations, recorded rather than claimed:

- A granted mana ability is tapped through the card's tap toggle and by the
  solver, not listed in the card menu's ability list.
- Goldspan Dragon's attack-and-target Treasure trigger and The World Tree's
  God search are other rows, untouched here.
