# EDHREC cluster 530 — Modes bought with a budget

Great Train Heist: "Spree — + {2}{R} — Untap all creatures you control. If
it's your combat phase, there is an additional combat phase after this
phase. + {2} — Creatures you control get +1/+0 and gain first strike until
end of turn. + {R} — Choose target opponent. Whenever a creature you control
deals combat damage to that player this turn, create a tapped Treasure
token."

Smuggler's Surprise: "Spree — + {2} — Mill four cards. You may put up to two
creature and/or land cards from among the milled cards into your hand.
+ {4}{G} — You may put up to two creature cards from your hand onto the
battlefield. + {1} — Creatures you control with power 4 or greater gain
hexproof and indestructible until end of turn."

Lively Dirge: "Spree — + {1} — Search your library for a card, put it into
your graveyard, then shuffle. + {2} — Return up to two creature cards with
total mana value 4 or less from your graveyard to the battlefield."

Final Showdown: "Spree — + {1} — All creatures lose all abilities until end
of turn. + {1} — Choose a creature you control. It gains indestructible
until end of turn. + {3}{W}{W} — Destroy all creatures."

Season of Gathering: "Choose up to five {P} worth of modes. You may choose
the same mode more than once. {P} — Put a +1/+1 counter on a creature you
control. It gains vigilance and trample until end of turn. {P}{P} — Choose
artifact or enchantment. Destroy all permanents of the chosen type.
{P}{P}{P} — Draw cards equal to the greatest power among creatures you
control."

Season of Weaving: "Choose up to five {P} worth of modes. … {P} — Draw a
card. {P}{P} — Choose an artifact or creature you control. Create a token
that's a copy of it. {P}{P}{P} — Return each nonland, nontoken permanent to
its owner's hand."

Season of the Burrow: "Choose up to five {P} worth of modes. … {P} — Create
a 1/1 white Rabbit creature token. {P}{P} — Exile target nonland permanent.
Its controller draws a card. {P}{P}{P} — Return target permanent card with
mana value 3 or less from your graveyard to the battlefield with an
indestructible counter on it."

Season of Loss: "Choose up to five {P} worth of modes. … {P} — Each player
sacrifices a creature of their choice. {P}{P} — Draw a card for each
creature that died under your control this turn. {P}{P}{P} — Each opponent
loses X life, where X is the number of creature cards in your graveyard."

Tooth and Nail, outside the family and served by the same steps: "Choose
one — • Search your library for up to two creature cards, reveal them, put
them into your hand, then shuffle. • Put up to two creature cards from your
hand onto the battlefield. Entwine {2}"

**Reads.** The modes are chosen as the spell is cast, and a modal spell
with a mode that chooses as it happens, or with a budget of modes, now
carries its chosen modes out one after another in printed order, each read
against the board the modes before it left. A step with a choice in it asks
a human then, one question a step, with the rest of the spell waiting behind
the question; an engine seat answers by policy. A practice seat weighs such
a spell's modes together, the dearest first, keeping each mode that fits its
mana or its budget and leaves the board better than without it.

**Reads.** Great Train Heist: the untap brings an additional combat phase
only in a step of its controller's own combat phase; the third mode targets
an opponent as it is cast, and for the rest of the turn each of its
controller's creatures that deals combat damage to that player makes a
tapped Treasure. A practice seat casts one mode, the untap while its
creatures are tapped and the pump otherwise.

**Reads.** Smuggler's Surprise: the four milled cards are the only ones
offered, their creature and land cards, up to two to the hand; then up to
two creature cards from the hand, the ones just taken among them, onto the
battlefield; then hexproof and indestructible for the creatures with power 4
or greater as the mode happens. An engine seat takes creature cards first
and puts its dearest two.

**Reads.** Lively Dirge: the search must find a card (the human picks from
their library), and the return then reads the graveyard with that card in
it: up to two creature cards whose mana values total 4 or less, a larger
total asked again. An engine seat searches for a creature card the return
can take and returns the most mana value that fits.

**Reads.** Final Showdown: abilities are lost first, so the creature chosen
next keeps its indestructible and a creature that lost its own is destroyed.
The human is asked which creature (with one, nothing is asked); an engine
seat keeps its strongest.

**Reads.** The Seasons: one modal each, five {P} to spend, a mode as often
as the budget buys it. The human spends it in a picker with a count for
each printed mode; a validator and the cast refuse more than five {P}, and
at least one mode is chosen. Season of Gathering asks for a creature each
time a counter is bought and draws for the power the counters made; its
type is chosen as the mode happens, by an engine seat the one that costs its
opponents more. Season of Weaving copies an artifact or creature its
controller chooses, and the token stays when every nonland, nontoken
permanent returns to its owner's hand. Season of the Burrow takes a target
for each exile bought and a permanent card of mana value 3 or less from its
caster's own graveyard, which returns with an indestructible counter; the
exiled permanent's controller draws. Season of Loss has the players choose
in turn order and sacrifice at once, a human with two creatures asked which;
its draw counts the creatures that died under its controller's control this
turn, the ones just sacrificed among them.

**Reads.** Tooth and Nail: entwined, the search for up to two creature
cards is revealed and its finds are in hand for the put that follows. A
practice seat pays the entwine when it can.

"Its controller draws a card" after a target is now that target's
controller's draw, not the caster's (Ob Nixilis, the Hate-Twisted, Dream
Fracture and Ertai Resurrected read it too).

**Validation.** 79 focused tests at the three engine seats and the human's:
- each card reads: the spree costs, the steps, the Seasons' budget of five
  {P} with a price on every copy of a mode;
- Great Train Heist's three modes in combat, the Treasure only for damage to
  the chosen opponent, and no combat added in a main phase or an opponent's
  turn;
- Smuggler's Surprise and Lively Dirge at an engine seat and, question by
  question, for the human; three milled cards and a total of 5 are refused;
- Final Showdown: the chosen creature survives, the Darksteel Myr does not;
- six {P} of modes are refused; a Season on the stack without modes keeps to
  its budget;
- each Season at an engine seat; the human's creature, type, copy and
  sacrifice questions; a returned card gone before it resolves is skipped,
  and with every target gone the spell does nothing;
- Zulaport Cutthroat's triggers for two sacrifices wait until the Season
  has finished;
- a practice seat's modes for each card, and two exiles at two permanents;
- the steps outside a modal spell, a modal trigger with one, and Mystic
  Confluence still refuse.

Three older tests changed. `edhrec-modal-130` and `edhrec-modal-135` pinned
Lively Dirge and Tooth and Nail as refused and now expect them served; the
fixture of `s2b-transposition` gains the turn's per-seat creature deaths,
registered with the mirror now that a seat reads it through its view.

The browser drive `scripts/drive-keywords-529-538.mjs` (scenario
`keywords-529-538`) adds seven flows. The human pays for all three modes of
Great Train Heist and is offered only opponents, and in combat the untap
creates a combat phase; takes two of the four milled cards and puts two
creatures from hand with Smuggler's Surprise; searches for Lively Dirge and
is refused a total of 5; chooses the creature Final Showdown spares; spends
five {P} of Season of Gathering in the budget picker, which refuses a sixth,
and answers its three creature questions and its type; aims Season of the
Burrow at a permanent and at a card in their graveyard; and is asked which
creature to sacrifice to AI's Season of Loss.

Mystic Confluence stays refused: its repeated mode is a tax its payer
answers, which no step serves yet. No card of the family was skipped.

The full suite passes 18,110 tests plus one expected failure across 1,092
files. A fresh four-seat Practice game finishes in 195 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,868 to 2,875 executable
buckets and from 5,666 to 5,673 served rows (Great Train Heist, Smuggler's
Surprise, Lively Dirge, Final Showdown, Season of Gathering, Season of
Weaving, Season of the Burrow, Season of Loss, Tooth and Nail); the fixed top
1,000, the presets and the supplied corpus are unchanged. The top 5,000 goes
from 4,581 to 4,590 executable buckets and from 9,271 to 9,280 served rows.

This is the second of ten clusters toward 0.94.0. Arbitrary valid Commander
deck support remains in progress.
