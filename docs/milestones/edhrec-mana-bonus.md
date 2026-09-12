# EDHREC gaps through the board mana bonuses

The twenty-first pass over the cached top 1,000's unserved rows, chosen by
measuring the remaining rows by shared mechanism: the "whenever you tap …
for mana, add an additional …" triggers the engine has no tap event for,
served the way the Wild Growth and Caged Sun families already are — as a
bonus on the tap's own production, stamped by the statics scan and read
where every mana option is minted. Two cards, two rows.

- **Crypt Ghast** — "Whenever you tap a Swamp for mana, add an additional
  {B}." A board bonus: the scan stamps `{B: 1}` on every Swamp its
  controller controls, by EFFECTIVE type (a Forest under Urborg is a Swamp
  and taps for its green plus the black), and the mana reader adds it to
  every option the land produces — so the autotapper, both solvers, the
  AI's planner and the manual float path see two black from one Swamp. An
  opponent's Swamp, a Forest, a phased-out Ghast or one that has lost its
  abilities get nothing. The subject vocabulary is the five basic types,
  "land" and "permanent".
- **Forsaken Monument** — "Whenever you tap a permanent for {C}, add an
  additional {C}." A typed echo on every permanent the seat controls: the
  reader adds it only when the tap itself produced that type (Caged Sun's
  arithmetic), so Sol Ring taps for three and a Swamp for its one black. The
  echo family was lands-only; this pass runs after the land-type grants and
  stamps permanents too.
- **Underneath.** Both sentences are trigger lines the compiler files as
  unparsed; `manaBonusServed` claims them for the report through the same
  no-drift predicate the Aura bonus uses, and the scan's pass runs after
  the land-type grants so the effective type it reads is the final one.

The implementation follows [CR 605.1a and 106.3](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Validation:

- **5 new behavioral tests** (`edhrec-mana-bonus.test.js`) cover the two
  readers (a mismatched typed echo refuses) and both claims; the Ghast
  stamping every Swamp its controller controls and no Forest, opponent's
  Swamp or phased-out source, the Swamp tapping for two black and the
  Forest for its green, and a Forest under Urborg tapping for green plus
  black; the Monument stamping every permanent, Sol Ring tapping for three
  and a Swamp for its one black; and the two beside each other giving the
  Swamp the black bonus without the colourless echo.
- **Two real-browser cases** (`scripts/drive-mana-bonus.mjs`,
  `scenarios/mana-bonus.json`): the human's two Swamps under Crypt Ghast
  paying {1}{B}{B}{B} for Bloodletter of Aclazotz through the autotapper
  and the same two Swamps unable to without the Ghast; Sol Ring and one
  Forest under Forsaken Monument paying for Walking Ballista at X=2 through
  the payment modal, and the modal's Pay & Cast staying disabled without it.
- The full suite passes **9,237 tests plus one expected failure across 487
  files**. Lint and the production
  build pass with their standing warnings; `precon-support --check` reports
  zero gaps.
- A fresh four-seat Practice pod with deck D in the player's chair completes
  in **85 seconds** with zero stalls, zero validator refusals and zero
  fallbacks, every game and chat-audit criterion held.
- The cached top 1,000 is **841/1000 executable card buckets** (unchanged —
  both cards already counted on their other rows) and **1498/1773 served
  effect rows** (from 1496), 231 cards with unserved rows (from 233): Crypt
  Ghast's and Forsaken Monument's tap rows are served. The seven presets and
  the merged corpus (285/310 · 502/574) are unchanged; no card or row
  regressed.

Known limitations, recorded rather than claimed:

- The bonus is the tap's own production, not a triggered ability: nothing
  goes on the stack, no "whenever you tap" listener elsewhere hears it, and
  a mana ability activated without tapping (a sacrifice-for-mana Treasure)
  is a tap for this purpose as it is for the multipliers.
- High Tide's "Until end of turn, whenever a player taps an Island for
  mana …" is a per-turn effect on every seat's Islands and stays refused;
  Forbidden Orchard's and City of Brass's tapped triggers, which target or
  deal damage, need a tap event and stay refused.
