# EDHREC cluster 309 — Chosen mana

Mana of a chosen colour was served only by mana abilities, which the tap
flow and the mana-colour prompt answer; a spell, a trigger or a loyalty
ability that adds it did nothing:
- Manamorphose: "Add two mana in any combination of colors. Draw a card.";
- Burnt Offering: "Add X mana in any combination of {B} and/or {R}, where X
  is the sacrificed creature's mana value.";
- Coalition Relic: "remove all charge counters from this artifact. Add one
  mana of any color for each charge counter removed this way.";
- Carpet of Flowers: "if you haven't added mana with this ability this
  turn, you may add X mana of any one color, where X is the number of
  Islands target opponent controls.";
- Chandra, Hope's Beacon: "+2: Add two mana in any combination of colors.";
- Dark Petition's spell mastery: "If there are two or more instant and/or
  sorcery cards in your graveyard, add {B}{B}{B}.";
- Orcish Lumberjack's "{T}, Sacrifice a Forest: Add three mana in any
  combination of {R} and/or {G}." (a mana ability, activated by hand).

**Reads.** The choice is made as the effect resolves: a human picks the
split from the resolution choice ("Add nothing" too for a "may"), and the
rest of the effect waits on the answer; an engine seat takes the split that
covers the most coloured pips its hand still needs. Coalition Relic counts
the counters it removes. Carpet of Flowers targets an opponent (an engine
seat the one with the most Islands), and "if you haven't added mana with
this ability this turn" is its intervening if, the turn stamped on the
Carpet when it adds mana. Spell mastery counts instants and sorceries in
the graveyard.

**Validation.** 24 focused tests, most at three engine seats:
- the reads;
- Manamorphose's {U}{U} for a Counterspell in hand, then its draw; Burnt
  Offering's six for a sacrificed Shivan Dragon; Coalition Relic's two
  charge counters as two mana;
- Carpet of Flowers' three for the opponent with three Islands, and nothing
  in the second main phase; Orcish Lumberjack's {R}{R}{G} for a Forest;
  Chandra's two; Dark Petition's {B}{B}{B} with spell mastery only;
- a human choosing Manamorphose's split, with the draw after the answer,
  and declining Carpet of Flowers' mana.

The browser drive `scripts/drive-keywords-309-313.mjs` (scenario
`keywords-309-313`) adds two flows:
- the human picks {U}{R} from Manamorphose's fifteen splits and draws;
- at the human's first main phase, Coalition Relic's two charge counters
  become {G}{G}.

The full suite passes 15,008 tests plus one expected failure across 866 files.
A fresh four-seat Practice game finishes in 147 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,747 to 2,749 executable
buckets and from 5,418 to 5,421 served rows (Carpet of Flowers, Manamorphose
and Orcish Lumberjack); the fixed top 1,000, the presets and the supplied
corpus are unchanged. The top 5,000 goes from 4,146 to 4,150 executable
buckets and from 8,388 to 8,396 served rows.

Not yet served: Chandra, Hope's Beacon's +1 and −X, Wall of Roots's -0/-1
counter, Mage-Ring Network's storage counters, and Metalworker's reveal.

This is the first cluster toward 0.66.0. Arbitrary valid Commander deck
support remains in progress.
