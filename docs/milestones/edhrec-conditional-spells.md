# EDHREC cluster 65 — the conditional spells

Flare of Fortitude, Unbreakable Formation, Tragic Slip, Culling Ritual, All
Is Dust and Approach of the Second Sun play whole. "Until end of turn, your
life total can't change, and permanents you control gain hexproof and
indestructible" is the life lock Teferi's Protection stamps, with a clock of
its own (`src/engine/playerProtection.js`): a row whose whole clock is the
turn lapses at the cleanup step's teardown, a next-turn row keeps its other
halves, and the lock alone grants no protection from everything. Two riders
printed as their own clause of an instant or sorcery fold onto the clause
before them across the card's clauses (`foldSpellRiders` in
`src/engine/abilities.js`): "Morbid — That creature gets -13/-13 until end
of turn instead if a creature died this turn" onto Tragic Slip's pump, read
at resolution off the turn's death flag, and "Addendum — If you cast this
spell during your main phase, put a +1/+1 counter on each of those creatures
and they gain vigilance until end of turn" onto Unbreakable Formation's
grant, read off a fact every cast now records on its stack item
(`castDuringOwnMain`, stamped by the table and the executor alike and
carried by a capture); a rider with no partner re-reads unparsed. "Destroy
each …" is the wipe reader's other verb and "with mana value N or less" its
cap; "Add {B} or {G} for each permanent destroyed this way" rides the sweep
as Deadly Tempest's life loss does, one colour added outright and a choice
parked as the mana allocation the table asks (or answers for a practice
seat). "Each player sacrifices all permanents they control that are one or
more colors" is a sacrifice sweep by colour: nothing regenerates or survives
by indestructible, tokens cease to exist. Approach of the Second Sun reads
"cast from your hand" as a cast with no other origin stamped and "another
spell named … this game" off the seat's casts by name this game, a map the
cast bookkeeping keeps and never clears (`spellsCastThisGame`, mirrored and
captured); the second such cast wins, any other puts the card seventh from
the top of its owner's library and gains the life. Rules reference:
[official Comprehensive Rules](https://magic.wizards.com/en/rules).

Thirteen focused tests (`src/engine/__tests__/edhrec-conditional-spells.test.js`)
cover the compile of every card and the rider's refusal alone, the Flare
from every seat (the locked life total, the granted keywords, the teardown
that drops the turn's row and keeps Teferi's), the addendum in and out of
the main phase, Tragic Slip quiet and morbid, Culling Ritual's cap with the
caster's colour choice (an off-colour answer refused, a legal split in the
pool), the single-colour and the empty sweep, All Is Dust across seats with
an indestructible casualty and a token, Approach's first cast tucked seventh
with the life and its second cast winning, a cast from the graveyard that is
not a cast from hand, and the captures of the cast map and the stack item's
cast facts.
