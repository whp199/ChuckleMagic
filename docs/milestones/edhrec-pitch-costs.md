# EDHREC cluster 120 — the pitch costs

The alternative costs paid with something other than the printed mana. Until
now every "… rather than pay this spell's mana cost" line compiled as a bare
casting property, so Force of Will and its family could only be hard-cast —
safe, never what the card is played for, and invisible to the audits (an
alternative cost is not a row). Six of these cards are in the fixed top 1,000:
Force of Will, Force of Negation, Blasphemous Edict, Mindbreak Trap, Snuff Out
and Flare of Fortitude.

**The shape** (`parsePitchCost`, abilities.js): `{ condition, mana, costs }`.
`mana` replaces the printed cost (none is {0}); `costs` are cast-cost atoms the
additional-cost machinery already pays — life, a filtered sacrifice — plus
`pitchExile`, cards of a colour exiled from the hand (never the spell itself;
an exile, not a discard, so no discard trigger sees it). Conditions: "it's not
your turn", "you control a Swamp", "an opponent cast three or more spells this
turn", "there are thirteen or more creatures on the battlefield". A payment or
condition outside the vocabulary leaves the card hard-cast only (Sephara's
"tap four untapped creatures you control with flying").

- Force of Will: 1 life and a blue card. Force of Negation, Force of Vigor,
  Force of Despair: a card of the colour, only on another player's turn.
  Misdirection: a blue card. Commandeer: two blue cards.
- Snuff Out: 4 life, with a Swamp. Mindbreak Trap: {0}, after an opponent's
  third spell this turn. Blasphemous Edict: {B}, at thirteen creatures.
- Baleful Mastery: {1}{B}, and its rider "If the {1}{B} cost was paid, an
  opponent draws a card" — a condition on the resolving card's `pitched`
  stamp; the opponent is the controller's choice, and the engine seat hands
  the card to the one least able to use it (a gift, the Wishclaw ranking).
- The Flares: a nontoken creature of the colour (the sacrifice atom learns
  `nontoken` and `color`).
- The evoke elementals pay evoke by pitching ("Evoke—Exile a white card from
  your hand"): Solitude, Endurance, Fury. Their entries are served too —
  Solitude's "exile up to one other target creature" with the life for its
  power, Endurance's graveyard onto the bottom of the target player's library
  (the engine seat aims at the fullest opposing graveyard), and Fury's four
  damage divided among creatures and planeswalkers only.

**Every seat.** The human is offered "Pay alternative cost" beside "Cast
normally" (the dash/warp choice) while the condition holds and the payments
can be made, then picks the card to exile in the cost picker. The engine seat
lists a pitch-castable spell as a response with its lands tapped
(`respondableOptions`), pitches Force of Will at a spell of mana value three or
more, uses Snuff Out's life against an attacker, and falls back on a pitch
cost in its main phase when it can cast nothing outright. A model seat names
`"pitched": true` — and optionally `"pitchIds"` — or `"evoked": true`; the
prompt lists each available alternative cost with the cards it may pitch.

Twenty-two tests (`src/engine/__tests__/edhrec-pitch-costs.test.js`, fixture
`edhrec-pitch-costs.json`): each printed shape, Force of Will per seat through
the executor and the stack, the named and refused pitches, each condition on
and off, Baleful Mastery's gift and its absence on a normal cast, the Flares'
sacrifice filter, the three elementals' entries, the practice response, the
model prompt and a scenario capture.

Driven in the browser through the real controls
(`scripts/drive-pitch-costs.mjs`, `scenarios/pitch-costs.json`), two scenes:
the human, lands tapped, answers an engine seat's Shivan Dragon with Force of
Will — Pay alternative cost, Brainstorm exiled in the picker, 1 life, no mana
— and the Dragon is countered; the human evokes Solitude by exiling Swords to
Plowshares and its entry exiles an opposing Dragon, whose controller gains 5.

Also: a trigger or ability aimed at a PLAYER keeps its seat target at
resolution (Endurance's fizzled before), and the player-target rung accepts
an up-to-one choice of none.
