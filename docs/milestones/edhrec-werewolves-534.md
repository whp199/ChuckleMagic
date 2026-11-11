# EDHREC cluster 534 — Day and night

The Werewolves, measured over every Commander-legal card: 79 cards whose dead
rows share one mechanism — the turn's spells decide which face is up.

"Daybound" on the front face and "Nightbound" on the back — 35 cards (Outland
Liberator // Frenzied Trapbreaker, Ill-Tempered Loner // Howlpack Avenger,
Tovolar, Dire Overlord // Tovolar, the Midnight Scourge, Avabruck Caretaker //
Hollowhenge Huntmaster, Howlpack Piper // Wildsong Howler).

**Reads.** The game has a day/night designation (CR 730): none at first, then
exactly one for good. A permanent with daybound makes it day the moment its
controller has one while it is neither, and failing that a nightbound one
makes it night (CR 702.145d, g). As the second part of each untap step the
previous turn's active player's spells decide the change: none, and day
becomes night; two or more, and night becomes day (CR 730.2) — a skipped
untap step skips the check. Whenever it is night a front-face-up daybound
permanent transforms, and whenever it is day a back-face-up nightbound one
does; one that enters while it is night enters transformed; and neither
transforms any other way — Moonmist turns the older Werewolves and leaves
these. A permanent that has lost its abilities does none of it. The header
shows Day or Night beside the turn from the moment the game has one, every
change is logged with whose silent or busy turn caused it, a seat's prompt
says which it is, and the designation is saved with the game. With the back
face reachable, each back-face line is judged as any other line is.

"At the beginning of each upkeep, if no spells were cast last turn, transform
this creature." and, on the back, "… if a player cast two or more spells last
turn, transform this creature." — 32 cards (Duskwatch Recruiter //
Krallenhorde Howler, Scorned Villager // Moonscarred Werewolf, Mayor of
Avabruck // Howlpack Alpha, Huntmaster of the Fells // Ravager of the Fells,
Kruin Outlaw // Terror of Kruin Pass).

**Reads.** A trigger at every player's upkeep with an intervening if on the
previous turn's casts, which the turn wrap now keeps per seat: no spells is
nobody's, and "a player cast two or more" is one player's two — two players
casting one each move nothing, and one spell moves neither face. Its effect
is the transform that was already there. A permanent's own "Whenever this
creature transforms into …" and "… enters or transforms into …" now trigger
on a transform event, so Huntmaster of the Fells makes its Wolf and gains its
2 life again each time it turns back.

The day/night riders — 13 cards (The Celestus, Tovolar, Dire Overlord,
Unnatural Moonrise, Vadrik, Astral Archmage, Into the Night): "If it's
neither day nor night, it becomes day as this creature enters.", "it becomes
day/night", and "Whenever day becomes night or night becomes day, …".

**Reads.** The entry line makes it day as the permanent enters, and nothing
triggers: from neither to day is not day becoming night. "It becomes night"
and "it becomes day" set the designation, turn the daybound and nightbound
permanents over and raise "Whenever day becomes night or night becomes day"
on every permanent that prints it — and on Sunstreak Phoenix from its
graveyard only; a change in the untap step raises them as the upkeep begins.
The Celestus's switch reads whole ("If it's night, it becomes day. Otherwise,
it becomes night."), and its trigger gains the life first and then offers the
draw-and-discard the human answers as any optional loot. Tovolar's upkeep
counts Wolves and Werewolves, brings the night, and then asks a human which
of their Human Werewolves to transform — any number of the older ones, none
included; an engine seat transforms them all. Into the Night brings the
night, then asks Valakut Awakening's question with the cards discarded.

**Validation.** 53 focused tests at the three engine seats and the human's:
- the keyword on each face; the game has neither until Outland Liberator
  enters, one spell keeps the day, a turn without one brings night and
  Frenzied Trapbreaker, and the state, a seat's view and a scenario capture
  carry all of it;
- at night one spell is not enough, the turn's own player's two bring the
  day back, and an opponent's two instants in that turn do not;
- cast at night, Kessig Naturalist enters as Lord of the Ulvenwald; a
  nightbound permanent alone makes it night; Moonmist and the applier leave
  a daybound creature alone; under Darksteel Mutation it does nothing;
- Duskwatch Recruiter turns at anyone's upkeep after a silent turn and back
  after a player's two spells; two players casting one each leave Howlpack
  Alpha; Huntmaster of the Fells makes its Wolf entering and turning back;
- The Celestus makes it day entering and its switch brings night: the
  daybound creature turns, Vadrik, Firmament Sage, Brimstone Vandal and The
  Celestus trigger; the human is asked its draw and gains the life either
  way; entering at night it changes nothing;
- what the untap step turned triggers at upkeep (Wildsong Howler's look,
  Firmament Sage's card); Tovolar with three Werewolves, and not with two;
  the human picks which Human Werewolves transform; Into the Night for an
  engine seat and for the human; Sunstreak Phoenix from the graveyard only;
- outside the family, Voldaren Pariah's Abolisher of Bloodlines triggers as
  it transforms and its target opponent sacrifices three creatures.

On the family list (79 cards): 30 → 71 executable, 0 → 57 with every row
served, and 56 → 345 of 372 rows served.

Not served: Unnatural Moonrise (its quoted trigger granted until end of turn
needs a temporary quoted-ability grant the engine does not have); the looks
at the top of the library on Gavony Dawnguard and Celestus Sanctifier; and
the odd back-face lines — Ravager of the Fells' two-target damage, Curse of
Leeches' "attach it to a player", Vadrik's cost reduction among them — keep
refusing.

The fixture of `src/engine/__tests__/s2b-transposition.test.js` is extended
with the three new state fields, as the mirror's registration rule asks. A
targeted edict trigger ("target opponent sacrifices …": Abolisher of
Bloodlines, Shrike Harpy, Custodi Lich) used to resolve without anyone
sacrificing; it is the edict walk's now, and an engine seat names the
opponent.

The browser drive `scripts/drive-keywords-529-538.mjs` (scenario
`keywords-529-538`) adds three flows: the human casts Outland Liberator
beside Duskwatch Recruiter and the header shows Day, the day holds through
the next upkeep, and after an opponent's turn without a spell night falls —
Frenzied Trapbreaker in the untap step, Krallenhorde Howler at the upkeep;
at the human's upkeep Tovolar brings the night and the table asks which
Human Werewolves to transform, and only the chosen Mayor of Avabruck turns;
and The Celestus makes it day entering, its switch brings night, and the
human takes its draw and discards.

The full suite passes 18,420 tests plus one expected failure across 1,096
files. A fresh four-seat Practice game finishes in 225 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 is unchanged: 4,608
executable buckets and 9,312 served rows.

This is the sixth of ten clusters toward 0.94.0. Arbitrary valid Commander
deck support remains in progress.
