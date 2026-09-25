# EDHREC cluster 146 — the Nth time an ability resolves

"If this is the second time this ability has resolved this turn, draw a
card." An ability that counts its own resolutions this turn: Rumor Gatherer,
Tannuk, Memorial Ensign, Scythecat Cub, Nissa, Resurgent Animist, Ashling,
Flame Dancer and Sephiroth, Fabled SOLDIER. Ashling's other line — "You don't
lose unspent red mana as steps and phases end." — came with it, and with it
Leyline Tyrant, Electro, Upwelling and Kruphix.

## The count

The compiler reads the clause without its branches and each branch beside it
(`engine/nthResolution.js`): "If this is the second time … , draw a card"
joins the ability's effects the second time; "… , draw a card instead"
replaces them; "If it's the third time, add {R}{R}{R}{R}" is a third branch.
A branch that does not read leaves the whole ability unread.

The count is the source object's: a permanent that leaves and comes back is
a new object and starts again, while a trigger still waiting keeps the count
— from the source as it triggered, and from its siblings as they resolve. A
resolution that fizzles is not counted, nor is one handed back to the table
for a target still to choose; one resolved by the enactor or with "Resolve It
Myself" is (and the enactor is told which time it is). A count decided before
a question is asked (the human's colour for Nissa) lands with the answer.

The counting rung stamps the count and hands the ability as it resolves this
time back to the rungs, so each branch is served by whatever serves its
effects: Rumor Gatherer's scry or its draw instead, Tannuk's ping and its
draw, Scythecat Cub's counter or "double the number of +1/+1 counters on
that creature" (its own target), Nissa's mana and her dig for an Elf or
Elemental, Ashling's rummage, her 2 damage to each opponent and each
creature they control, and her {R}{R}{R}{R}, and Sephiroth's drain and, the
fourth time, his transformation.

## Also

- "Discard a card, then draw a card" (Ashling, Fear of Missing Out): the
  rummage, the discard first — for the human, everything after the discard
  (the draw, and Ashling's damage or mana) waits for the discard being chosen
  on the picker.
- "… deals N damage to each opponent and each creature they control" (and
  "… creature and planeswalker"): every opponent's face and their permanents
  of those kinds (End the Festivities, Tectonic Hazard, Sarkhan's Unsealing's
  second trigger, which had emitted nothing).
- "Add one mana of any color. Then …" (Nissa's second landfall): the colour
  asked of the human, chosen by policy for the practice seat, and the rest
  applied with it — `toMutations` refuses any-colour mana, so it had been
  lost.
- Mana kept as steps and phases end (`engine/manaRetention.js`, read at every
  pool reset in `services/gameEngine.js`): a colour kept (Ashling, Leyline
  Tyrant, Electro, Omnath), all of it for every player (Upwelling), or the
  rest turned colorless (Kruphix), restricted mana keeping its restriction;
  between the two combat damage steps too. A permanent that lost its
  abilities keeps nothing.
- Pools now empty as the upkeep ends: the draw step's own branch had skipped
  it, so mana made in the upkeep survived into the draw step.
- The practice seat aims Scythecat Cub at its creature with the most +1/+1
  counters.

## The three seats

- The human: a target asked as always (Scythecat Cub), the colour asked
  (Nissa), the discard picker before the draw (Ashling). A count decided
  before a question is asked lands with the answer.
- The practice seat and a model seat are answered by the rungs, as for any
  other trigger.

## The review

Two reviewers (the engine and the audit; the seats and the live paths)
found:

- the chosen resolution falling off the stack rung when its trigger had not
  been forced onto the stack — Sephiroth's deaths, Rumor Gatherer's second
  creature, Tannuk's lands put by effects did nothing, and the audit credited
  them;
- the count lost when the source died with a later trigger waiting, when the
  resolution went through the enactor or "Resolve It Myself", and when the
  human's colour was asked first;
- retention missing at the step between the two combat damage steps and
  dropping restricted mana;
- a modal mode losing its target read as the whole ability fizzling, the
  human's Ashling dealing her damage before the discard, a saved scenario
  forgetting the counts, the model's prompt calling floating mana always
  lost, and the practice seat doubling the Cub over a creature with more
  counters.

All are fixed, each with a test except the narrowed fizzle line (the modal
mode case) and the prompt's wording, which its prompt snapshots pin.

## Not done

- Omnath, Locus of Mana's "+1/+1 for each unspent green mana you have".
- "Until end of turn, you don't lose this mana" (Rousing Refrain, Karn,
  Legacy Reforged) and The Last Agni Kai's one-turn retention.
- A count carried by a question rides its option and pre-mutations only; a
  future branch asked through another picker would lose it.

## Validation

The live top 3,000 reads 2,434/3,000 and 4,798/5,933 (+8 cards, +12 rows;
the six, Electro's and Leyline Tyrant's retention, End the Festivities,
Tectonic Hazard and Fear of Missing Out); the fixed top 1,000 (978/1,000,
1,784/1,825), the supplied corpus and the presets are unchanged. Five scenes
were driven through the table (`scripts/drive-nth-146.mjs`): Tannuk's two
landfalls, Scythecat Cub's counter then doubling on the human's target,
Nissa's mana and Elf, Ashling's rummage on the real discard picker with her
red mana kept past the step, and Rumor Gatherer's scry then draw off two
resolving creature spells. 12,409 passing tests plus one expected failure
across 671 files. Four-seat Practice pods passed in 102 s, 88 s and 94 s
before the review fixes and in 135 s, 124 s and 166 s after them, with no
stalls, refusals or fallbacks.
