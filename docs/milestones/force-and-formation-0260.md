# 0.26.0 — Force and Formation

Three more rules families for arbitrary Commander decks: Edge of Eternities'
Station and Warp, the pitch costs of Force of Will and its family, and — at a
user's request — banding. Running copies of 0.25.0 are offered this release by
the in-app updater.

## Station and Warp ([cluster 119](edhrec-station-warp.md))

- **Station**: tap another creature you control, as a sorcery, and the Planet
  or Spacecraft gets charge counters equal to its power. Each "N+ |" band's
  abilities work from N counters — mana abilities, triggers, activated
  abilities, statics, keywords and the extra land drop — and a Spacecraft is a
  creature from its creature band (Exploration Broodship flies and attacks at
  8+). Evendo, Uthros, Adagia, Susur Secundi, The Eternity Elevator, Uthros
  Research Craft, Dawnsire and The Seriema are served; Exploration Broodship's
  graveyard cast is still to come.
- **Warp**: cast a card from your hand for its warp cost ("Warp" beside "Cast
  normally"); it is exiled at the beginning of the next end step and you may
  cast it from exile, for its mana cost, from your next turn on. Exalted
  Sunborn, Weftstalker Ardent, Haliya, Starfield Vocalist, Anticausal Vestige
  (its leave trigger too), Starwinder and Loading Zone.
- Tutors stop dropping restrictions they could not read: Imperial Recruiter
  and Recruiter of the Guard find only small creatures, Protean Hulk keeps to
  its total of six, Waterlogged Teachings finds instants and flash cards,
  Moonsilver Key mana rocks and basic lands.

## The pitch costs ([cluster 120](edhrec-pitch-costs.md))

- Choose **Pay alternative cost** to cast Force of Will for 1 life and a blue
  card from your hand, Force of Negation, Force of Vigor and Force of Despair
  on another player's turn, Misdirection and Commandeer by exiling blue cards,
  Snuff Out for 4 life with a Swamp, Mindbreak Trap for {0} after an
  opponent's third spell, Blasphemous Edict for {B} at thirteen creatures,
  Baleful Mastery for {1}{B} (an opponent draws a card), and the Flares by
  sacrificing a creature of their colour. Until now these could only be cast
  for their mana cost.
- Solitude, Endurance and Fury can be evoked by exiling a card of their colour,
  and their enters abilities work.
- The practice opponent answers your big spells with Force of Will when its
  lands are tapped, and AI seats are told which alternative costs they have.

## Banding ([cluster 121](edhrec-banding.md))

- Mark attackers and press **Band**: any creatures with banding and up to one
  without attack as a band, blocked as a group.
- If a creature with banding is blocking or being blocked by a creature, its
  controller divides that creature's combat damage — you in the damage window,
  which opens on the split that loses the least.

## Validation

11,649 passing tests plus one expected failure across 642 files; lint and the
vite build pass with the standing warnings. The fixed top-1,000 audit gains
Evendo's two rows (973 executable buckets, 1,774/1,825 served rows) with no
regressions; the seven presets and the supplied corpus (289/310, 521/586) are
unchanged. The live top 3,000 reads 2,235/3,000 cards and 4,409/5,961 rows, up
from 2,226 and 4,381. Every new choice was driven in the dev browser through
the real controls; fresh four-seat Practice pods passed with zero stalls or
validator refusals.
