# EDHREC cluster 109 — the graveyard family

Three cards whose graveyard reads the engine could not make: a return of
several cards of one type, a return sized by X, and a cast window with two
riders — and dredge, the draw replacement that lives in the graveyard.

**Life from the Loam** (rank 949): "Return up to three target land cards
from your graveyard to your hand" rides the grouped graveyard return
(Reconstruct's shape) with one group per card, all lands, and the groups
DISTINCT: a card a slot has taken is not offered to the next (the human's
session hides it; the engine seat skips it; the validator refuses a repeat),
where a multitype card may still fill two typed groups elsewhere. Its
"Dredge 3" is a draw replacement read from the graveyard: while three cards
are in the library, every draw parks the offer — one option per dredge card,
then the draw — a human answers through the choice modal, an engine seat by
policy (it dredges when the library can spare it, more than three times N,
and its hand holds no land — the land drop Loam digs back out — and draws
otherwise); taking it mills N and returns the card, declining draws once
without a second offer, and the draws the loop still owed follow, each with
its own offer. The keyword line compiles as a property, so the spell's own
text stands.

**Agadeem's Awakening // Agadeem, the Undercrypt** (rank 826): "Return from
your graveyard to the battlefield any number of target creature cards that
each have a different mana value X or less." A graveyard X session on the
cast flow: X is paid first (CR 601.2b), then up to X+1 creature cards of
distinct mana values are chosen from the caster's graveyard — the human
through the zone-target choice, none included; an engine seat at its largest
affordable X, one card per mana value from X down — and the validator, the
executor and the rung ask one legality question. The rung returns the
announced cards still in the graveyard, still within X, still of distinct
mana values; none is a legal nothing, not a fizzle. The "any number of
target" refusal no longer applies to a spell this session serves.

**Conduit of Worlds** (rank 856): "{T}: Choose target nonland permanent card
in your graveyard. If you haven't cast a spell this turn, you may cast that
card. If you do, you can't cast additional spells this turn." Emry's cast
window with two riders: the ability resolves to no window for a seat that
has cast a spell this turn (said so in the log), else the chosen card is
stamped castable from the graveyard until the turn ends — a stamp that is
live only while its holder has still cast nothing — and the cast that uses it
records a SELF lock beside Silence's table locks: that seat, and only that
seat, can cast no further spell this turn, on both cast paths. "Nonland
permanent" is a type class the pick and the rung both read. The land-play
line was already served.

Not in this cluster, still on the list: Dusk // Dawn's aftermath face (a
split card's second face cast from the graveyard — no face-casting path
exists), Breach the Multiverse and Tempt with Discovery.

Twenty tests: Loam's compile, its selection rule (three different lands
admitted, a repeat and a non-land refused), each engine seat taking three of
four and two of two with the resolution to hand; dredge's keyword and offer,
the parked draw with an engine seat's dredge and its draw, the applier's
two-card draw, and the human's two answers; Agadeem's compile, candidates,
selection rule and picks at X=2, every seat's resolution (a repeated value
and a departed card skipped, none no fizzle) and the validator; Conduit's
compile, the engine seat's stamp and its closed window, the busy seat's no
window, the human's pick, and the self lock through the cast funnel, the
cast check and its message.

Driven in the browser through the real controls
(`scripts/drive-graveyard-family.mjs`, `scenarios/graveyard-family.json`):
the human's Loam at three lands one slot at a time (the taken land gone from
the next slot), the dredge offer at its draw step taken (three milled, Loam
back), Agadeem at X=2 with two picks of different mana values, and Conduit's
window — Sol Ring cast from the graveyard, a second spell refused that turn,
and no window for a seat that cast first.

The fixed audit after cluster 109: 967 executable buckets, 1,762/1,829
served rows (the dredge line is a property now, one row fewer), 50 gap cards
(965 / 1,759 of 1,830 / 53 after cluster 108); the seven presets and the
supplied corpus are unchanged, with no regressions.

Harness: `src/engine/__tests__/edhrec-graveyard-family.test.js`.
