# EDHREC cluster 113 — Dusk // Dawn's aftermath half

One card, and the first split card this engine casts as a face.

**Dusk // Dawn** (rank 843): "Destroy all creatures with power 3 or greater.
// Aftermath — Return all creature cards with power 2 or less from your
graveyard to your hand." A split card is one physical object with two
faces. This engine keeps the front face's characteristics on the card (the
front text, both costs joined in one string, the summed mana value) and the
faces beside it, so until now the card was cast as a nine-mana Dusk and
Dawn was never reachable. Casting is now casting ONE face
(`engine/splitFaces.js`): from the hand the front, Dusk, for {2}{W}{W}; from
the graveyard the aftermath half, Dawn, for {3}{W}{W}, exiled afterwards
(CR 702.127). The face goes on the stack as the card — its own name, cost,
text and keywords, so every reader of the stack item (the resolution rungs,
the fizzle checks, the prompts, the log) sees the spell that was cast — with
the physical card kept whole underneath, and every filing of a spell off the
stack restores it: the card that reaches the graveyard after Dusk resolves is
Dusk // Dawn again with Dawn still to cast, a countered Dawn is exiled as the
whole card, a Dusk bounced from the stack is the whole card in hand. Both
cast paths swap the face in — the human's at the one entry every cast takes,
the engine seat's after the executor finds the card — so the cost, the
timing check and the targets all read the face.

The aftermath half is a graveyard-cast option beside flashback, escape and
retrace: its own cost, exiled on resolution, an alternative cost, naming the
face and its text so a model reading its graveyard knows what it would cast.
The ghost hand lists the card, the executor accepts the option, the practice
seat weighs it with the others. "Aftermath" itself compiles as a casting
property (as dredge and splice do), so the half's own text stands and its
row leaves the audit's denominator. Dawn's "Return all creature cards with
power 2 or less from your graveyard to your hand" is a new mass return read
live by its applier, the power ceiling reading the printed power.

The audit's face rows learn the access path: an aftermath half is reached by
casting it from the graveyard, and its rows are measured as that face. A
split card WITHOUT aftermath is still cast as its front face for the joined
cost; the choice of half is not offered yet and is the next split-card step.

Eight tests: the faces (which half each zone casts, each for its own cost;
a card without an aftermath half is itself), the physical card restored
whole from a face with the face's identity, Dawn's compile (the property
line, the one return effect) and Dusk's, the graveyard option and the ghost
hand, Dusk resolving as the wipe with the whole card filed, Dawn resolving
as the return with the whole card exiled and the other seat's graveyard
untouched, nothing to return, and a countered or bounced face landing as the
whole card.

Driven in the browser through the real controls
(`scripts/drive-dusk-dawn.mjs`, `scenarios/dusk-dawn.json`): the human casts
the card from hand — the stack shows Dusk at {2}{W}{W}, four Plains pay it,
the Angel and Craterhoof die, the graveyard holds the whole card; then casts
Dawn from the graveyard — five Plains, the Bears and the Elves return to
hand, the card is exiled; then an engine seat casts its own Dawn by the
aftermath option.

The fixed audit after cluster 113: 971 executable buckets, 1,770/1,828
served rows, 43 gap cards (971 / 1,768 of 1,829 / 44 after cluster 112 —
the Aftermath line is a property, one row fewer); the seven presets and the
supplied corpus (289/310, 520/586) are unchanged, with no regressions.

Harness: `src/engine/__tests__/edhrec-dusk-dawn.test.js`.
