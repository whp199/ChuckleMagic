# EDHREC cluster 66 — the card-selection spells

Gitaxian Probe, Expressive Iteration, Valakut Awakening and Sea Gate
Restoration play whole. "Look at target player's hand. Draw a card." is a
player-target spell (the cast names the seat, as Sign in Blood's does): a
human caster sees the chosen hand in the card picker with nothing to pick
and confirms into the draw, a practice seat looks by policy, and the log
records the look by count alone, so an opposing hand is never spelled out
to the table; a target that has left the game makes the spell do nothing
(CR 608.2b). "Look at the top three cards of your library. Put one of them
into your hand, put one of them on the bottom of your library, and exile one
of them. You may play the exiled card this turn." is the library-selection
rung's third form (`src/engine/librarySelectionShape.js`): the hand pick,
then the exile pick from the rest, then the last card under — the exiled
card carries the same play permission the impulse rungs stamp, lands
included, until the turn ends; a practice seat keeps the most expensive
card, exiles a land while its own land drop is still open and the cheapest
nonland otherwise, and does as much as a short library allows. "Put any
number of cards from your hand on the bottom of your library, then draw
that many cards plus one" is the controller's count: a human chooses any
subset of their hand (none is the printed minimum), the chosen cards go
under in that order unrevealed, and a practice seat sheds the lands its
board no longer wants and the spells it could not cast with three more
lands (`src/engine/cardSelectionResolution.js`). "Draw cards equal to the
number of cards in your hand plus one" is sized at resolution, when the
spell is on the stack rather than in the hand, and "You have no maximum
hand size for the rest of the game" is the seat flag the hand-size reader
asked for (`src/engine/handSize.js`): set once by the applier, honoured by
the cleanup discard beside the battlefield scan, mirrored, captured and
saved with a scenario, and never seeded at game start. Rules reference:
[official Comprehensive Rules](https://magic.wizards.com/en/rules).

Twenty-six focused tests (`src/engine/__tests__/edhrec-card-selection.test.js`)
cover the compile of every card and the shapes' refusals, Sea Gate's draw
and flag from every seat with the cleanup count, the other seats' unchanged
maximum, an empty hand, a capture and a save, Valakut's policy from every
seat and against three board sizes, the empty hand, the human's any-number
choice with refused answers and the chosen order across a capture, the
Probe's named and policy targets from a practice seat with the count-only
log, a table with no legal target, the human's player choice into the look
and the confirm across a capture, the one-opponent and empty-hand cases,
Expressive Iteration's policy on its own turn and on another's, short
libraries, and the human's three stages across captures. The Phyrexian-mana
solver test names the Probe's player target now that the spell has one.
