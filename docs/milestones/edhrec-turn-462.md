# EDHREC cluster 462 — Triggers for the rest of the turn

Two delayed triggers that last the turn (CR 603.7):
- Vizkopa Guildmage: "{1}{W}{B}: Whenever you gain life this turn, each
  opponent loses that much life.";
- Rite of Harmony: "Whenever a creature or enchantment you control enters
  this turn, draw a card.".

**Reads.** "Whenever X this turn, Y" gives its controller an emblem whose
quote is "Whenever X, Y" (the quoted emblems of cluster 143), marked for
this turn and gone as the turn ends. Its trigger is heard as an emblem's
is. The emblem's entry trigger reads "a creature or enchantment you control
enters" as either type.

**Validation.** 6 focused tests at three engine seats:
- Vizkopa Guildmage's ability making the emblem, 3 life gained draining
  each opponent for 3, and the emblem gone at the next turn;
- after Rite of Harmony, Grizzly Bears entering under its caster's control
  drawing a card, an opponent's Grizzly Bears drawing nothing.

The browser drive `scripts/drive-keywords-459-468.mjs` (scenario
`keywords-459-468`) adds one flow: the human casts Rite of Harmony, then
Grizzly Bears, and draws a card as the Bears enter.

The full suite passes 17,294 tests plus one expected failure across 1,019
files. A fresh four-seat Practice game finishes in 140 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,534 to 4,535
executable buckets and from 9,163 to 9,165 served rows.

Not yet served: Summon: Good King Mog XII's "Whenever you cast a
noncreature spell this turn" token copies, and Dalkovan Encampment's
attacking tokens for the turn.

This is the fourth of ten clusters toward 0.87.0. Arbitrary valid Commander
deck support remains in progress.
