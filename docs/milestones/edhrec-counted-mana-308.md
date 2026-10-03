# EDHREC cluster 308 — Counted mana

Mana sized by the game, restricted, or kept did nothing:
- Neheb, the Eternal: "add {R} for each 1 life your opponents have lost
  this turn";
- Karn, Legacy Reforged: "add {C} for each artifact you control. This mana
  can't be spent to cast nonartifact spells. Until end of turn, you don't
  lose this mana as steps and phases end";
- Rousing Refrain: "Add {R} for each card in target opponent's hand", kept
  until end of turn, and "Exile Rousing Refrain with three time counters on
  it";
- Shrine of the Forsaken Gods: "{T}: Add {C}{C}. Spend this mana only to
  cast colorless spells. Activate only if you control seven or more lands";
- Astral Cornucopia: "Choose a color. Add one mana of that color for each
  charge counter on this artifact";
- Vivi Ornitier: "{0}: Add X mana in any combination of {U} and/or {R},
  where X is Vivi Ornitier's power. Activate only during your turn and only
  once each turn";
- Axebane Guardian: "Add X mana in any combination of colors, where X is
  the number of creatures you control with defender";
- Mirrex's "Activate only if this land entered this turn" and Glistening
  Sphere's "Activate only if an opponent has three or more poison
  counters".

**Reads.** A count may be the life the opponents lost this turn. A rider
after the mana restricts it to artifact spells (abilities may still spend
it) or keeps it through the turn; a spell may exile itself with time
counters, suspended. "Colorless spells" is a restriction the spender
checks. A mana ability without {T} is activated by hand, and the engine
seats use a free one when it pays for a spell their lands cannot. Splits of
one amount are offered by every symbol ({U}{U}{R}, {U}{R}{R}). A restriction
that reads the game rather than the board is stamped open by the statics
scan.

**Validation.** 26 focused tests, most at three engine seats:
- Neheb's five {R} for five life lost; Karn's three {C} kept as the steps
  end, refused to Hill Giant, spent on Sol Ring and on Mind Stone's
  ability; Rousing Refrain's four {R} kept, and the card exiled with three
  time counters;
- Shrine's {C}{C} at seven lands only, for Sol Ring and not Lightning Bolt;
  Astral Cornucopia's three of one colour; Mirrex's colours the turn it
  entered; Glistening Sphere's three at three poison; Axebane Guardian's
  three in any combination for three defenders;
- Vivi Ornitier's four splits at power 3, once a turn and only on its
  controller's turn, and the practice seat tapping it for Shivan Dragon.

The browser drive `scripts/drive-keywords-304-308.mjs` adds two flows:
- at power 3 the human activates Vivi Ornitier for {U}{U}{R};
- Karn's upkeep mana lasts into the human's main phase and casts Mind
  Stone.

The full suite passes 14,983 tests plus one expected failure across 865 files.
A fresh four-seat Practice game finishes in 104 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,745 to 2,747 executable
buckets and from 5,410 to 5,418 served rows (Vivi Ornitier, Neheb, the
Eternal, Shrine of the Forsaken Gods, Astral Cornucopia, Karn, Legacy
Reforged, Rousing Refrain, Mirrex and Glistening Sphere); the fixed top 1,000,
the presets and the supplied corpus are unchanged. The top 5,000 goes from
4,141 to 4,146 executable buckets and from 8,377 to 8,388 served rows.

Not yet served: mana a trigger or spell adds in a chosen colour (Coalition
Relic, Carpet of Flowers, Manamorphose, Burnt Offering), Orcish Lumberjack's
sacrificed Forest, Wall of Roots's -0/-1 counter, Mage-Ring Network's
storage counters, and Metalworker's reveal.

This is the fifth cluster toward 0.65.0. Arbitrary valid Commander deck
support remains in progress.
