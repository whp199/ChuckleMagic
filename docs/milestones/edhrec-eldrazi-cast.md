# EDHREC cluster 128 — the Eldrazi

The titans' own cast triggers were wired (the spell's "When you cast this
spell" has been the subject's since 0.7.15) but their effects were read as
nothing. In the live top 3,000: Ulamog, the Ceaseless Hunger; Hydroid Krasis;
Kozilek, the Great Distortion; Ulamog, the Defiler; Ugin, Eye of the Storms;
Conduit of Ruin; Emrakul, the World Anew — and Fierce Empath, whose search
for "a creature card with mana value 6 or greater" reads the same new cap.

**Ulamog, the Ceaseless Hunger**: "When you cast this spell, exile two target
permanents" is the fixed-target session's (two permanents, the human picks
them as the trigger goes on the stack, an engine seat picks the opponents'
best); "Whenever Ulamog attacks, defending player exiles the top twenty cards
of their library" reads the defending scope the mill already had.

**Kozilek, the Great Distortion**: "if you have fewer than seven cards in hand,
draw cards equal to the difference" — seven minus the hand as it resolves.

**Hydroid Krasis**: "you gain half X life and draw half X cards. Round down
each time" — the X the spell was cast for.

**Ulamog, the Defiler**: "target opponent exiles the top half of their
library, rounded up" (the opponent is asked as the trigger goes on the stack);
"Ulamog enters with a number of +1/+1 counters on it equal to the greatest
mana value among cards in exile" (every exile, as it enters); "Ulamog has
annihilator X, where X is the number of +1/+1 counters on it" (counted as the
trigger resolves, its last known counters once it has left).

**Ugin, Eye of the Storms**: "exile up to one target permanent that's one or
more colors", on its cast and on "Whenever you cast a colorless spell" — the
fixed-target session learned the colour condition, and the cast matcher now
reads a colour-qualified cast (colorless, multicolored, monocolored, one
colour), which it had ignored.

**Emrakul, the World Anew**: "gain control of all creatures target player
controls" (an engine seat aims at the opponent whose creatures are worth the
most) and "When Emrakul leaves the battlefield, sacrifice all creatures you
control".

**Conduit of Ruin**: the cast search for "a colorless creature card with mana
value 7 or greater" put on top (the search filter learned "N or greater", in
the engine and in the human's picker), and "The first creature spell you cast
each turn costs {2} less to cast" (the seat's creature casts this turn are its
casts less its noncreature casts).

Not read: Kozilek, the Great Distortion's "Discard a card with mana value X:
Counter target spell with mana value X", Ugin's −11, Emrakul, the World Anew's
protection from permanents cast this turn and its madness, Emrakul, the
Promised End, Kozilek, the Broken Reality's manifest, Oblivion Sower and
Genesis Hydra.

Twelve tests (`src/engine/__tests__/edhrec-eldrazi-cast.test.js`, fixture
`edhrec-eldrazi-cast.json`): Ulamog's two targets and its attack, Kozilek's
draw, Krasis's half X, Ulamog, the Defiler's half library, its entry counters
and its annihilator X, Ugin's colour condition and its colorless-cast
trigger, Emrakul's control and departure, Conduit's search and its discount,
the two player-targeted triggers' specs, and the engine seat's aim for
Emrakul. Driven in the browser (`scripts/drive-eldrazi-cast.mjs`,
`scenarios/eldrazi-cast.json`), four scenes: Ulamog's cast trigger with its
two targets picked in the target session; Kozilek drawing to seven; Hydroid
Krasis cast for X=4; Ulamog, the Defiler's opponent asked, half the library
exiled and six counters on entry.
