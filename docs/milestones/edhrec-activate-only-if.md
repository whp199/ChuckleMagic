# EDHREC gaps through the "activate only if" conditions and Sensei's Top

The twelfth pass over the cached top 1,000's unserved rows, chosen by
measuring the remaining rows by shared mechanism: four "Activate only if …"
restrictions the engine could not check, and Sensei's Divining Top's two
abilities. Five cards, six rows.

- **Four conditions join `activationCondition`.** The compiler already
  hoists an "Activate only if …" sentence it can read onto the ability and
  drops the atom, and `validateCosts` enforces it on every surface — the
  table, the AI validator, priority's response walk, the practice AI's
  ability pick. The vocabulary gains a board type ("you control an
  artifact", Spire of Industry), a power threshold ("a creature with power
  4 or greater", Bonders' Enclave), and two facts about the TURN the engine
  now tracks: "you created a token this turn" (Idol of Oblivion) and "you
  attacked with two or more creatures this turn" (Minas Tirith). Each
  refuses with its printed reason; a condition nobody can evaluate still
  refuses, never passes.
- **Two per-seat trackers.** `tokensCreatedThisTurn` is counted where
  tokens are minted (`engine/tokenEntry.js`) and `attackedWithThisTurn`
  where attackers are declared (`engine/attackers.js`); both are seeded by
  a fresh game and cleared at the turn change, transpose through the
  four-seat view like the other per-turn maps, and a scenario may state
  them.
- **Spire of Industry's "{T}, Pay 1 life: Add one mana of any color"** is a
  mana ability with a life cost — one the solver never taps on its own —
  and with its condition hoisted it is offered by hand as the orphaned mana
  abilities are, refused until an artifact is controlled.
- **Sensei's Divining Top.** Its "{1}: Look at the top three cards of your
  library, then put them back in any order" already compiled to the reorder
  atom Ponder uses; the reorder rung now takes an ACTIVATED ability on the
  same terms — the same request for a human, the printed order kept for an
  AI seat. Its "{T}: Draw a card, then put this artifact on top of its
  owner's library" is one atom for the pair, matched whole ahead of the
  clause splitter that parted it at "then": the draw, then the source to
  the top of its owner's library.

The implementation follows [CR 602.5, 605.3 and 400.3](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Validation:

- **9 new behavioral tests** cover the compiler hoisting the four
  conditions and keeping the draw (Spire's life-paid tap staying a mana
  ability, offered by hand), Sensei's Top's reorder being a decision the
  activated rung serves and its tap emitting the draw then the self-move,
  the conditions holding and failing on the board and the turn facts with
  their printed reasons (never for the opponent's board or turn),
  `validateCosts` refusing until each holds, minting tokens counting them
  for their controller and declaring attackers counting them for the
  attacking seat, the counts transposing through a four-seat view, the {1}
  asking a human to reorder and an AI seat keeping the printed order, and
  the tap drawing then putting the Top on top of its owner's library. The
  four-seat mirror fixture and the two pinned initial-state key sets gain
  the two trackers.
- **Four real-browser cases** (`scripts/drive-activate-only-if.mjs`,
  `scenarios/activate-only-if.json`): Idol of Oblivion refuses its draw
  with no token this turn and draws once Woe Strider's Goat has arrived;
  Bonders' Enclave refuses beside a 2/2 and draws beside a 4/4; Minas
  Tirith refuses before combat and draws in the second main phase of a
  turn that attacked with two creatures; Sensei's Divining Top's tap draws
  a card and puts the Top on top of its owner's library.
- The full suite passes **9,134 tests plus one expected failure across 478 files**. Lint and the production build
  pass with their standing warnings; `precon-support --check` reports zero gaps.
- A fresh four-seat Practice pod with deck D in the player's chair completes
  in **76 seconds** with zero stalls or validator refusals, every game and
  chat-audit criterion, and no fallbacks at all in its 983-line log.
- The cached top 1,000 is **816/1000 executable card buckets** (from 815) and **1457/1773 served effect rows** (from 1451), 266 cards with unserved rows (from 271): Sensei's Divining Top became executable, and the conditioned abilities on Idol of Oblivion, Spire of Industry, Minas Tirith and Bonders' Enclave are served. The seven presets and the merged
  corpus are unchanged; no card or ability regressed.

Known limitations, recorded rather than claimed:

- Driving the Minas Tirith case end to end exposed a table stall unrelated
  to this work: at four seats, when the HUMAN attacks, the practice
  defender declines to block and then holds priority in the declare-blockers
  step. The browser case therefore states the turn's attacker count on the
  scenario for its after-combat half, while the declaration→count link is
  the unit test's; the stall is filed for its own fix.
- Sensei's Top's reorder is exercised by the human request and the AI's
  printed order in tests, not driven through the table's reorder modal.
