# EDHREC cluster 376 — Card draw variants

Draw spells and abilities that did nothing, or only half:
- Visions of Beyond: "Draw a card. If a graveyard has twenty or more cards in
  it, draw three cards instead.";
- Tezzeret, Artifice Master's 0: "Draw a card. If you control three or more
  artifacts, draw two cards instead.";
- Flow of Knowledge: "Draw a card for each Island you control, then discard
  two cards.";
- Keep Watch: "Draw a card for each attacking creature.";
- Soul's Majesty: "Draw cards equal to the power of target creature you
  control.";
- Kaito, Bane of Nightmares's 0: "Surveil 2. Then draw a card for each
  opponent who lost life this turn.".

**Reads.** "Draw a card. If <condition>, draw N cards instead." is one draw or
the other, the condition read as it resolves: any player's graveyard
holding the count, or the controller's own board. "Draw …, then discard …"
is the draw, then the discard. "Each attacking creature" is anyone's
attacker. Soul's Majesty draws its target's power as the spell resolves.
Kaito counts the opponents who lost life this turn, after its surveil.

**Validation.** 18 focused tests at three engine seats:
- Visions of Beyond drawing one, and three beside an opponent's twenty-card
  graveyard;
- Tezzeret's 0 drawing one with two artifacts and two with three;
- Flow of Knowledge drawing three for three Islands and discarding two;
- Keep Watch drawing two for an opponent's two attacking creatures;
- Soul's Majesty drawing six off a Craw Wurm;
- Kaito's 0 drawing two for two opponents who lost life.

The browser drive `scripts/drive-keywords-369-378.mjs` adds two flows:
- the human's Visions of Beyond drawing three beside the AI's twenty-card
  graveyard;
- the human's Soul's Majesty drawing six off their Craw Wurm.

The full suite passes 16,375 tests plus one expected failure across 933 files.
A fresh four-seat Practice game finishes in 175 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,391 to 4,395
executable buckets and from 8,878 to 8,884 served rows.

Not yet served: Highway Robbery's discard-or-sacrifice gate, Witch's Mark's
discard gate on a sorcery, Kaito's turn-time creature form, and Brainstorm's
"put two cards from your hand on top" (Jace, the Mind Sculptor; Brainstone).

This is the eighth of ten clusters toward 0.78.0. Arbitrary valid Commander
deck support remains in progress.
