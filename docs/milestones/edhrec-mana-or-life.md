# EDHREC gaps through the mana-or-life additional cost

The eighth pass over the cached top 1,000's unserved rows: "As an additional
cost to cast this spell, pay 5 life or pay {2}." (Redirect Lightning), the
one card the change-the-target checkpoint recorded as refusing whole because
of its cost line. The cluster is one card, worked because the user asked for
it by name — and because the shape underneath it is general.

- **The "or" was already a cost CHOICE.** Bitter Triumph's "discard a card or
  pay 3 life" compiles to a `choice` cost whose branches the cast flow asks
  for (the additional-cost modal for a human, an announced index for an AI
  seat, validated and never repaired). What was missing was a branch that is
  MORE MANA: `parseCostAtoms` only knows mana written bare ("{2}, {T}:"), so
  "pay {2}" left the whole clause unparsed and the card with it.
- **A "pay {…}" branch is now a mana atom**, accepted when it is plain mana
  (no X, no hybrid, no Phyrexian), and `additionalCastManaCost` folds the
  chosen branch into the spell's cost BEFORE the reducers, exactly where
  kicker is added (CR 601.2f: additional costs, then reductions) — on the
  player's path, the AI executor's and the practice planner's. An
  alternative cost waives the printed mana, never this. The payment
  validators ignore the atom because the mana solver charges it.
- **The practice seat announces the branch it can pay.** A response spell
  with a cost choice (the change-target and counter answers) is cast with
  the first plan the seat can pay in full — the mana when the mana is there,
  the life when it is not and the life is — and kept when it can pay
  neither. Without the announcement the executor refuses the cast, so a
  seat that could not plan the choice would have held the spell forever.
- The option list carries the mana a branch adds (`manaCost`), for the modal,
  the model's prompt and the planner; the life branch is withdrawn, with its
  reason, when the caster cannot spare the life.

The implementation follows [CR 601.2b, 601.2f and 601.2h](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Validation:

- **13 new behavioral tests** cover the compiled shape (a two-branch choice,
  the second a mana atom; the spell rung seeing one effect), the chosen
  branch as the cost (the life as a life atom, the mana as extra mana, null
  without it), the option list with prices and the withdrawn life, the AI
  executor paying {2} more with three lands and no life then resolving the
  redirect, paying the life with one land, refusing the mana branch with the
  mana short and nothing paid, refusing the life below five, a missing choice
  and an unprinted one, the practice seat announcing the mana branch, the
  life branch and neither, its announced cast being one the executor
  accepts, and at four seats a third seat paying its chosen branch through
  the seat transposition. The change-target test's pin on the old refusal is
  repinned to the served shape.
- **Four real-browser cases** (`scripts/drive-mana-or-life.mjs`,
  `scenarios/mana-or-life.json`): the practice opponent's Feed the Swarm
  aims at the human's creature; the human casts Redirect Lightning and the
  additional-cost modal offers both branches — "Pay {2}" taps all three lands
  for {2}{R} and keeps the life, "Pay 5 life" taps only the Mountain and
  costs five, and either way the new-target modal sends Feed the Swarm at the
  third seat's creature; then the human's Murder aims at the opponent's
  creature and the opponent's own Redirect Lightning pays {2} from three
  lands, or five life with only a Mountain, and its creature survives.
- The full suite passes **9,093 tests plus one expected failure across 474 files**. Lint and the production build
  pass with their standing warnings; `precon-support --check` reports zero gaps.
- A fresh four-seat Practice pod with deck D in the player's chair completes
  in **82 seconds** with zero stalls or validator refusals, every game and
  chat-audit criterion, and no fallbacks at all in its 1,099-line log.
- The cached top 1,000 is **804/1000 executable card buckets** (from 803) and **1434/1773 served effect rows** (from 1433/1774 — the cost line is no longer counted as an effect row), 285 cards with unserved rows: Redirect Lightning became executable. (The previous checkpoint's "288" was read off the planning list; by the report's own per-card tally that baseline is 286.) The seven presets and the merged
  corpus are unchanged; no card or ability regressed.

Known limitations, recorded rather than claimed:

- The practice planner adds the chosen mana AFTER its reducers, so it can
  only over-estimate a cost the executor (which adds it before) would
  discount further — never propose a cast that is then refused. No top-1000
  card pairs a mana branch with a reducer today.
- Hybrid, Phyrexian and X mana branches are not accepted; none is printed
  in the top 1,000.
