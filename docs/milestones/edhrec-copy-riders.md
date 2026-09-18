# EDHREC cluster 67 — the self-copy riders

Sevinne's Reclamation, Chain of Vapor and Mizzix's Mastery play whole. "If
this spell was cast from a graveyard, you may copy this spell and may choose
a new target for the copy" rides Sevinne's graveyard return
(`src/engine/graveyardReturns.js`): a spell cast by flashback carries its
origin on the stack item, and when it resolves from a graveyard the other
legal cards in the caster's graveyard are the copy's targets — the returned
card is leaving, and a copy aimed there would fizzle — a human choosing one
or none, a practice seat copying at the most expensive. The copy is minted
while the original is still on the stack (the spell-copy applier reads it
there, and now follows a graveyard target by its object identity), lands
above it, the return follows with its entry triggers above the copy, and the
original is exiled by its flashback; a copy was never cast, so it never
copies again. "Return target nonland permanent to its owner's hand. Then
that permanent's controller may sacrifice a land of their choice. If the
player does, they may copy this spell and may choose a new target for that
copy" is read whole (its middle sentence would otherwise reach the generic
may-handler first) and served by `src/engine/copyRiders.js`: the bounce,
then the decision of the bounced permanent's controller — a human answers a
land picker (none declines) and then the copy's target, a practice seat
gives up a land (a tapped one first) when it controls four or more and an
opposing nonland permanent worth three or more is there to bounce — and the
copy, under the copier's control at the new target, runs the same rung when
it resolves, so the chain goes on until a controller declines or has no
land. "Exile target card that's an instant or sorcery from your graveyard.
For each card exiled this way, copy it, and you may cast the copy without
paying its mana cost. Exile Mizzix's Mastery" is the copy-cast the
graveyard-spell rung already ran for the any-graveyard printing, from the
caster's own pile, with the self-exile read off the same line; overloaded,
every instant and sorcery card in that graveyard is exiled and copied into
one cast window, and the spell exiles itself either way. Rules reference:
[official Comprehensive Rules](https://magic.wizards.com/en/rules).

Twenty-one focused tests (`src/engine/__tests__/edhrec-copy-riders.test.js`)
cover the compile of every card and the chain shape's refusal of a lone
rider, Sevinne's cast from hand and from its graveyard for every seat (the
copy above the return, its graveyard target, the flashback exile, the copy
resolving and ceasing), the lone legal card, and the human's ask with a
refused answer, a decline and a copy across a capture; the chain policy's
land threshold and target choice, a practice controller sending the copy on
and the next ending the chain, an illegal target fizzling the spell and a
copy, and the human's two pickers with a decline across captures; Mizzix's
copy-cast from every seat with the self-exile, the human's window and its
decline, and the overload's two copies and empty graveyard.
