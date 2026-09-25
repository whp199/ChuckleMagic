# EDHREC cluster 148 — statics that hold "as long as"

"As long as you have 30 or more life, this creature gets +5/+5 and has
flying." A static that holds only while something is true: Bloodghast,
Serra Ascendant, Tendershoot Dryad, Dragon's Rage Channeler, Thunderfoot
Baloth, Righteous Valkyrie, Elvish Reclaimer, Angel of Vitality, Paradise
Druid, Illustrious Wanderglyph, Jetmir, Primordial Hydra, Shimmer Dragon,
Fecund Greenshell and Syr Ginger.

## The condition

The reader (`engine/staticConditions.js`) takes the leading form ("As long
as C, S") and the trailing one ("S as long as C"), and reads C: your life,
an opponent's life, the city's blessing, the card types or the cards of a
type in your graveyard, your life over your starting life total, the source
untapped, the counters on it, the permanents of a type you control, your
commander under your control, an opponent's permanent of a type. The statics
map asks it each time it is built, so the grant comes and goes with the
board. A condition it cannot read leaves the line as it was.

## The static behind it

An anthem the map already reads ("Saprolings you control get +2/+2",
"Other artifact creatures you control get +2/+2", Jetmir's "Creatures you
control also get +1/+0 and have trample"), or a static about the source
itself, new here: "this creature gets +5/+5 and has flying", "Syr Ginger has
trample, hexproof, and haste", and Dragon's Rage Channeler's "… and attacks
each combat if able", which the attack declaration obeys like any printed
requirement. Thunderfoot Baloth's lieutenant line is its two statics, itself
and the others. A keyword the map cannot express refuses the whole sentence
(Stormsurge Kraken's quoted trigger is not granted, and not credited).

## The three seats

- The human sees the size in the card's hover preview ("now 6/6"), with a
  "Has now: flying" line for what a static gives it and "Attacks each combat
  if able." while it must; a granted haste lets a creature that just arrived
  attack.
- The practice seat and a model seat read the same statics map; the model's
  battlefield line says "Has now: …" and "MUST ATTACK each combat if able"
  (`grantedKeywordsNow` in services/rules.js, shared with the preview).
- A creature a requirement compels attacks however the declaration is
  reached: an AI seat that passes in its declare-attackers step declares (for
  every seat now, not only the human's), and the human's ribbon jump or End
  Step walk declares at that step and stops there if anything attacked. The
  log says why ("… attacks each combat if able.").

## The review

Two reviews; seven defects fixed, each with a test that fails without it:

- A sentence with a condition of its own is no self static: Tromokratis's
  "has hexproof unless it's attacking or blocking", Hellkite Hatchling's
  "… if it devoured a creature" ("if able" stays the requirement's wording).
- "Has …" is keywords and nothing else: Slippery Scoundrel's "has hexproof
  and can't be blocked" is refused whole.
- An Aura's or an Equipment's "enchanted/equipped creature … as long as" is
  left to the attach path (Spectral Cloak was credited and never applied).
- A split card in a graveyard counts both halves' types (CR 709.4):
  `cardTypeLinesOf` in engine/cardTypes.js, read by delirium here and by
  Shifting Woodland's activation gate.
- A forced attacker never pays an attack tax (CR 508.1d): a seat behind
  Propaganda is not one it must attack.
- The two undeclared paths above (the AI's pass, the ribbon walk).
- The parse of the conditional grants and of the self statics is kept per
  text, so the map's build pays for it once.

## Not done

- Caduceus, Staff of Hermes: an Equipment's condition with a quoted
  prevention ability (the attach path still applies its line at any life).
- A count condition reads printed type lines: a god below its devotion still
  counts toward Jetmir's creatures (the older count form has the same gap).
- A trigger that asks for "a creature with flying" reads printed keywords,
  not a static's.

## Validation

The live top 3,000 reads 2,442/3,000 and 4,821/5,933 (+4 cards, +16 rows);
the fixed top 1,000 (979/1,000, 1,785/1,825), the supplied corpus and the
presets are unchanged, before and after the review. Four scenes were driven
through the table (`scripts/drive-conditional-148.mjs`): Serra Ascendant's
preview at 29 and 30 life ("now 6/6", "Has now: flying"), a summoning-sick
Bloodghast attacking while an opponent is at 10, ai3's Channeler held back
from three 5/6 fliers without delirium and made to attack with it, and the
human's delirious Channeler declared by End Step, which stops in combat and
plays it out. 12,450 passing tests plus one expected failure across 673
files. Four-seat Practice pods passed in 97 s, 146 s and 131 s before the
review fixes and in 136 s, 113 s and 81 s after them, with no stalls,
refusals or fallbacks.
