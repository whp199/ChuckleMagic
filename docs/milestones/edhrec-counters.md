# EDHREC cluster 108 — the counters family

Four cards whose counters the engine placed but could not read the shape of.

**The Earth Crystal** (rank 927): "Distribute two +1/+1 counters among one or
two target creatures you control." The target count decides the split — both
counters on a lone target, one each on two — so no division is asked: the
sentence compiles to a distribution atom read only when the counters equal the
target range ("three among one or two" would leave a 2/1 or 1/2 choice this
shape cannot express, and stays unread). The activation collects one or two of
the controller's creatures: the human through the zone-target choice, which
now takes an ability whose one spec allows several targets, and the engine
seat by putting everything on its most valuable creature; the validator and
the executor check the list as a whole (its size within the printed range,
distinct, each a legal choice on the named side); the rung places the share on
each target still the controller's creature and skips one that left, its share
not redistributed (CR 601.2d). The Crystal's own second line then doubles
every counter it places. Its discount and its doubling were already read.

**Midnight Clock** (rank 792): "When the twelfth hour counter is put on this
artifact, shuffle your hand and graveyard into your library, then draw seven
cards. Exile this artifact." Counters of every kind are an event now (the bus
carried only +1/+1 counters); the ordinal trigger fires when the total of that
kind reaches the ordinal in the placement that crossed it, and its effect is
read whole: every card of the hand and the graveyard into the library, a
shuffle, the draw, and the Clock's own exile with the same object-identity
rule as a self-sacrifice. The hour counter's activation and upkeep placement
were already read.

**Innkeeper's Talent** (rank 803): level 2's "Permanents you control with
counters on them have ward {1}" is a keyword grant gated on the target
carrying a counter of any kind, read live each time the statics map is built
and gated on the Class level upstream; level 3's "If you would put one or more
counters on a permanent or player, put twice that many of each of those kinds
of counters on that permanent or player instead" is a counter replacement
keyed on the PUTTER — the seat whose batch places the counters — for every
kind, on a permanent of any controller and on a player, and gated on the
line's Class level (the replacement layer had no level gate; a Class's level 3
text used to be live at level 1). Counters on players pass the same layer now.
The combat trigger and both level costs were already read.

**Terrasymbiosis** (rank 995): "Whenever you put one or more +1/+1 counters
on a creature you control, you may draw that many cards. Do this only once
each turn." The counters-placed event is observed, not subject-only: the
listener's controller must be the seat that placed them, on a creature it
controls; the draw's number is the event's amount, carried into the may — a
human's may-gate request and the engine seat's yes alike; "Do this only once
each turn" is the once-per-turn rider in its imperative wording, stamped when
the trigger stacks.

Fifteen tests: the Crystal's compile, its two-target, one-target, departed-
target and no-target resolutions, the engine seat's aim, the validator's
refusals and the executor's list; the Clock's compile and, at every seat, the
quiet eleventh and the loud twelfth; the Talent's ward at level 2 and not at
level 1, and its doubling of what its controller puts (its own creature, an
opponent's, a player) and not of what another seat puts, and not at level 2;
Terrasymbiosis's compile, each engine seat's draw and the quiet second
placement, the human's may with its number, and the two placements that
trigger nothing.

Driven in the browser through the real controls (`scripts/drive-counters.mjs`,
`scenarios/counters.json`): the human's Crystal at two creatures (one counter
each, doubled), Midnight Clock's eleventh-to-twelfth hour (hand and graveyard
shuffled away, seven drawn, the Clock exiled), and with Innkeeper's Talent at
level 3 and Terrasymbiosis out, the Crystal at one creature — two counters
doubled twice to eight — then the may-draw of eight on the human's yes.

Not in this cluster, still on the list: Forgotten Ancient's upkeep movement
of any number of counters onto other creatures (a division session for
counters), Elspeth, Storm Slayer's "those creatures gain flying until your
next turn" (no duration outlives the turn today), Ripples of Potential and
Promise of Loyalty.

The fixed audit after cluster 108: 965 executable buckets, 1,759/1,830
served rows, 53 gap cards (964 / 1,754 / 57 after cluster 107); the seven
presets and the supplied corpus are unchanged, with no regressions.

Harness: `src/engine/__tests__/edhrec-counters.test.js`.
