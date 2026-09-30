# EDHREC cluster 218 — blitz and encore

Blitz (about 17 Commander-legal cards) and encore (about 26) were unread
keywords that put temporary attackers on the table.

**Blitz.** "If you cast this spell for its blitz cost, it gains haste and
'When this creature dies, draw a card.' Sacrifice it at the beginning of the
next end step." It is an alternative cost in the same form as dash. The human
is asked Blitz or Cast normally when the blitz payment solves. Model seats add
`"blitzed": true` to CAST_SPELL, and the validator refuses it on a card
without blitz or together with dash. The practice AI blitzes on its own
precombat main phase when it cannot cast anything for its printed cost. The
permanent that enters has haste and carries the death draw. A delayed record
sacrifices that same object at the beginning of the next end step, and its
death trigger draws a card for its controller alongside its own "when this
creature dies" abilities. A blitzed creature that is blinked comes back as a
new object: it is not sacrificed and does not draw. The blitz stamps leave
with the object. Only mana blitz costs are served.

**Encore.** "Exile this card from your graveyard: For each opponent, create a
token copy that attacks that opponent this turn if able. They gain haste.
Sacrifice them at the beginning of the next end step. Activate only as a
sorcery." It is a graveyard ability like embalm and eternalize. Its
resolution makes one hasty token copy for each opponent, each bound to its
seat. In the declaration, a token that was not named attacks its own
opponent, and one aimed elsewhere is re-aimed there. The binding lapses when
that opponent cannot be attacked or when attacking them costs anything. The
tokens are sacrificed at the next end step, and their own "when this creature
dies" abilities trigger. The practice AI uses encore only before its combat.
The binding survives a named scenario and a capture.

Not served: non-mana blitz costs ("Blitz—{2}{B}{B}, Pay 2 life."), casting
blitz from the graveyard, blitz granted by other cards (Riveteers
Provocateur), and encore granted by Sliver Gravemother.

**Validation.** 14 focused tests cover all four seats: the blitz cost and its
cast, haste, the end-step sacrifice with the draw and the card's own Treasure,
a normal cast that stays, the blinked new object, validator refusals, the
practice AI's blitz, encore's cost and timing, a copy for each opponent
attacking that opponent, a re-aimed declaration, the end-step sacrifice, the
practice AI's timing and the scenario round trip. The browser drive casts
Riveteers Requisitioner from the Blitz prompt, restores a capture and passes
to the end step for the sacrifice, draw and Treasure, then encores Impulsive
Pilferer and declares the three copies against their three opponents. The
full suite passes 13,319 tests plus one expected failure across 745 files. A
fresh four-seat Practice game finishes in 202 seconds with zero stalls or
validator refusals.

Coverage has no regressions. Impulsive Pilferer is fully served. The blitz
keyword line joins the alternative-cast rows that are counted outside the
ability total, so the top 3,000 moves to 5,238/5,907.

This is the fifth cluster of 0.46.0. Arbitrary valid Commander deck support
remains in progress.
