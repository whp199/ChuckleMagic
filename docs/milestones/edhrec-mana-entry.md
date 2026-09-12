# EDHREC gaps through reflected mana, the entering subject and the wheel

The twentieth pass over the cached top 1,000's unserved rows, chosen by
measuring the remaining rows by shared mechanism: five rows each one
reader short of a seam the engine already had. Five cards, five rows, one
of them in the top 200.

- **Reflecting Pool** — "{T}: Add one mana of any type that a land you
  control could produce." The mana reader reads it off the controller's
  OTHER lands' own production, through itself — one option per type the
  board could make; a land carrying the sentence is skipped (two Pools do
  not read each other), and with no other land it adds nothing. Every
  solver, the autotapper and the AI's planner see the same yield. The
  coverage probe hands the line one Forest, as it hands an effect its board.
  **Incubation Druid**'s first sentence is the same line with a rider — "If
  this creature has a +1/+1 counter on it, add three mana of that type
  instead" — read off the Druid's own counters.
- **Dragon Tempest** — "Whenever a creature you control with flying enters,
  it gains haste until end of turn." The "it gains haste" atom only ever
  rode a control change (Act of Treason's fold); with none to ride it is now
  the trigger's subject's own temporary grant. The event observer read the
  "with flying" qualifier; the MATCHER did not, so a non-flier entering
  would have taken the haste inline — the matcher now reads a keyword word
  or a power, toughness or mana-value comparison, as the observer does.
- **Soul's Attendant** — "Whenever another creature enters, you may gain 1
  life." The may-handler strips "you may" and reads the tail; "gain 1 life"
  names no subject and refused. The tail is re-read with the subject the
  sentence had, the retry the template loop already makes for its
  leftovers. Any seat's creature entering asks the human through the
  may-gate; an AI seat takes it.
- **Wheel of Fortune** — "Each player discards their hand, then draws seven
  cards." The hand-renewal rung's whole-table walk had only the "may" form
  (each seat asked); the mandatory form asks nobody, every seat discards
  and draws in the same walk, and the rung now takes a SPELL, filing it as
  it resolves.

The implementation follows [CR 605.1a, 603.2 and 701.x](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Validation:

- **5 new behavioral tests** (`edhrec-mana-entry.test.js`) cover the Pool
  producing the types its Forest and Island could, nothing alone, nothing
  from a non-land, and two Pools not reading each other; the Druid making
  one of a type without a counter and three with one; Dragon Tempest's
  trigger matching a flier and not a walker, its grant on the subject, and
  the entering flier carrying haste; the Attendant's optional gain read
  whole, matching an opponent's creature and not itself, and an AI seat's
  Attendant gaining on the human's creature; and Wheel of Fortune as the
  mandatory whole-table renewal resolving with no request, both seats at
  seven, the spell filed and the log naming each seat.
- **Four real-browser cases** (`scripts/drive-mana-entry.mjs`,
  `scenarios/mana-entry.json`): the human's Reflecting Pool beside one
  Forest tapped for the Bears; Serra Angel entering with haste under
  Dragon Tempest; Soul's Attendant asking the human through the may-gate
  on the Bears entering and the human gaining 1; and at two seats Wheel of
  Fortune leaving both players at seven cards with the sorcery filed.
- The full suite passes **9,231 tests plus one expected failure across 486
  files**. Lint and the production
  build pass with their standing warnings; `precon-support --check` reports
  zero gaps.
- A fresh four-seat Practice pod with deck D in the player's chair completes
  in **92 seconds** with zero stalls, zero validator refusals and zero
  fallbacks, every game and chat-audit criterion held.
- The cached top 1,000 is **841/1000 executable card buckets** (from 837)
  and **1496/1773 served effect rows** (from 1491), 233 cards with unserved
  rows (from 237): Reflecting Pool, Incubation Druid, Wheel of Fortune and
  Soul's Attendant became executable, and Dragon Tempest's haste row is
  served. The seven presets and the merged corpus (285/310 · 502/574) are
  unchanged; no card or row regressed.

Known limitations, recorded rather than claimed:

- Reflecting Pool reads its neighbours' printed and granted production
  through the same reader, but not a type another Pool would add, nor a
  land's type granted by a static the reader's caller did not stamp.
- Incubation Druid's Adapt is still refused; its card bucket counts on its
  mana line, as every mana source with an unread activation does.
- The may-handler's subject retry reaches only a tail whose "you" was
  stripped; a "may" whose effect costs the controller something still
  refuses, as 0.3.3 decided.
