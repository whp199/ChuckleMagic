# Archfiend of Despair and Piru, the Volatile

Deck D's two observed fallbacks are now printed behavior, through three
shared mechanisms rather than two card entries.

**"Your opponents can't gain life."** is a continuous prohibition read by
every life-gain writer: the `CHANGE_LIFE` applier, the lifelink hit writer
for non-combat damage, and the combat ledger. A gain for a forbidden seat
does not happen and the log names the permanent that forbade it; a loss,
a life payment and the turn's loss tracker are untouched, so a blocked gain
never shrinks the end-step drain. The same reader serves "Players can't
gain life." and "You can't gain life.", so Erebos, God of the Dead,
Everlasting Torment, Forsaken Wastes and Leyline of Punishment's first
sentence execute with it. A phased-out source or one that has lost all
abilities forbids nobody; a departed seat's permanents left with it.

**The end-step drain** is the Warlock Class level-3 atom with Archfiend's
"that player" wording. It triggers on every seat's end step, stacks, and
drains each live opponent for that opponent's own losses this turn, read at
resolution.

**The upkeep ransom** ("sacrifice Piru unless you pay {R}{W}{B}") is a new
rung-only atom, the pay-gate's mirror image. A human seat gets the ordinary
pay-gate prompt whose decline option reads "Sacrifice Piru, the Volatile";
an unaffordable ransom declines itself. An AI seat pays from its pool or by
tapping lands whenever it can and otherwise sacrifices. The sacrifice goes
through the shared `MOVE_CARD`, so `dies` fires and the death trigger
stacks. A Piru that left, or changed hands, before resolution is nothing to
sacrifice and nothing to pay for. The subject must name the source (its
name, short name or a self reference); a clause ransoming another permanent
re-reads as unparsed. Token copies are ransomed by name like the card.

**Mass damage** grew a closed noun-phrase vocabulary on the existing
`massDamage` atom: `non-<word>` type exclusions read against the board's
statics (nonlegendary, non-Dragon, nontoken; a changeling is every type),
"other", and the controller scopes. Colour negations and every other
qualifier refuse whole. A triggered sweep now uses the stack, where a
response can still save a creature, instead of landing at the moment of
death. The source snapshot rides every hit, so Piru's last known lifelink
gains 7 per creature damaged after it has died, and gains nothing under an
opponent's prohibition.

The implementation follows [CR 119.7, 603.3, 702.15b and 113.7a](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Validation:

- **50 new behavioral tests** across four files cover the sentence reader
  and its coverage claim, every audience on a four-seat board, the applier,
  non-combat and combat lifelink, both drain wordings and every seat's end
  step, departed seats, the ransom's parse, subject check, AI payment from
  pool and lands, sacrifice, departed and stolen sources, the human request
  shape, the sweep's vocabulary, scopes, changelings, phased-out and departed
  objects, last-known lifelink, and the two-seat regressions for each.
- The full suite passes **8,919 tests plus one expected failure across 460
  files**. Lint and the production build pass with their standing warnings.
- **Five human browser cases** (`scripts/drive-piru-ransom.mjs`,
  `scenarios/piru-ransom.json`) pass through the real controls: the prompt
  and its two labels, paying by tapping exactly Mountain, Plains and Swamp,
  declining into the stacked sweep with 14 life from last-known lifelink, the
  unaffordable ransom declining itself, and the sweep under an opponent's
  Erebos gaining nothing.
- A fresh four-seat Practice pod with deck D in the player's chair completes
  in **125 seconds** with zero stalls or validator refusals; every game and
  chat-audit criterion passes. Neither card was drawn before that seat left
  on turn 12, so their live evidence is the browser cases above. The full
  1,133-line log records one remaining fallback: Out of the Tombs' upkeep
  trigger, already on the deck D list.
- Deck D is **91/100 executable card buckets** (from 89) and **154/177 served
  effect rows** (from 150), with 18 cards retaining unserved rows (from 20).
  The merged corpus is **280/310 card buckets** and **491/576 effect rows**,
  66 cards with unserved rows (from 68). The only changes in all three
  comparisons are the two cards' four rows; the seven presets and the cached
  top 1,000 are unchanged, with no regressions.

Known limitations, recorded rather than claimed:

- The pay-gate prompt is table state, and the trigger is popped before the
  question opens (the existing pay-gate behavior). A capture taken while the
  ransom prompt is open loses the trigger: neither paid nor sacrificed.
- Damage from one sweep is applied one hit at a time, so a nonlegendary
  prohibition source killed by the same sweep stops forbidding gains for the
  hits after its own. The tests use a legendary Erebos, which the sweep
  never touches.
- Exchanging life totals, and life gain that replacement effects turn into
  other results, are not read by the prohibition.
