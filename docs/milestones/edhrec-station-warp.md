# EDHREC cluster 119 — Station and Warp

Third cluster past the fixed top 1,000, from the live top-3,000 survey: the two
Edge of Eternities mechanisms, sixteen cards between them (Evendo, Waking
Haven is rank 930, inside the fixed set).

**Station** (`engine/station.js`, a leaf every reader can import). The keyword
line compiles as an activated ability — tap another untapped creature you
control, put charge counters equal to its power on this permanent, as a
sorcery. The power is read at resolution, and as the creature last existed if
it has left (the payment records `costPaid.tappedPowers`). The engine seat
taps its biggest creature for it, in its own second main phase while a
threshold is still ahead.

Each "N+ |" band, and every line after it until the next band, is a stage
(`{ kind: 'station', n }`) — the Class-level precedent: `abilityIsLive` reads
the charge counters, so the band's triggers, activated and mana abilities
exist only from N. The readers that go by text read the reached bands only
(`liveStationText`): the statics scan (on a local view, so the card itself
never changes), `hasKeyword` for a band keyword ("8+ | Flying"), the mana
reader, the extra-land reader and the replacement collector. A Spacecraft whose
reminder says "It's an artifact creature at N+." gains the Creature type
through the statics layer from N — derived, so a copy (no counters) and the
card in any other zone are what they print, and every legality check that reads
the derived type line (attack, block, the state-based actions, targets) sees
it.

**Warp.** "Warp {cost}" is an alternative cost offered from the hand only: the
human chooses Warp or Cast normally in the dash/evoke choice, the engine seat
warps a card when it cannot afford to cast anything outright, and a model seat
names `"warped": true` (the prompt lists every warp and dash card in hand). The
entry — only one that resolved from the cast — stamps a `warpId` and a
delayed-departure record; at the beginning of the next end step the same
object is exiled and its owner may cast it from exile, for its mana cost, from
the next turn on for as long as it stays there (`castPermission.notBeforeTurn`,
no expiry). Records and stamps survive a capture.

**The cards' other lines.** Dawnsire's "up to one target creature or
planeswalker" (a damage atom with `targetMin: 0`); The Seriema's tutor for "a
legendary creature card" (a supertype qualifier on the search filter); Uthros
Research Craft's "This Spacecraft gets +1/+0 for each artifact you control";
Adagia's legendary token copy of "target artifact or enchantment you control";
The Eternity Elevator's "X mana of any one color, where X is the number of
charge counters on" it; Haliya's "draw a card if you've gained 3 or more life
this turn"; Loading Zone's doubling of every counter kind on "a creature,
Spacecraft, or Planet you control"; and Anticausal Vestige's leave trigger —
draw, then put a permanent card with mana value up to its controller's land
count from hand onto the battlefield tapped (the human picks among exactly the
legal cards of the drawn hand, or declines).

**A tutor over-serve found on the way.** A "card with …" restriction the
search filter could not hold was dropped: Imperial Recruiter found any
creature, Recruiter of the Guard any creature, Protean Hulk any number of
creatures with no total, Waterlogged Teachings only instants, Moonsilver Key
any artifact and no basic land. Now read: the printed power and toughness
caps, "legendary", Protean Hulk's "total mana value 6 or less" (a rule on the
whole pick, in `searchSelectionLegal`, which both the human's picker and the
engine seat's policy consult), and the two either-of phrases ("an instant card
or a card with flash", "an artifact card with a mana ability or a basic land
card"). Any other unread "card with …" restriction refuses the search. The
human's picker keeps its own copy of the filter (`librarySearchFilter.js`),
which learns the same qualifiers.

A d20 table prints "15+ | …" rows too (Wyll's Reversal): a band is a band only
on a card that prints the Station keyword.

Thirty-seven tests (`src/engine/__tests__/edhrec-station-warp.test.js`,
fixture `edhrec-station-warp.json`), through the executor, the stack, the end
step, the statics layer, combat legality and a scenario capture, per seat
where the path is seat-relative; the tutor filters in `v1-tutors.test.js`,
engine and picker side by side.

Driven in the browser through the real controls
(`scripts/drive-station-warp.mjs`, `scenarios/station-warp.json`), three
scenes: the human stations Evendo from seven to twelve with a Shivan Dragon
(picked in the cost picker) and its 12+ ability appears; Exploration Broodship
is stationed to eight and attacks as a flying artifact creature; Exalted
Sunborn is warped for {1}{W} from the Warp / Cast normally choice, exiled at
the end step, and cast from exile for {3}{W}{W} on the human's next turn.

Audits: the fixed top 1,000 gains Evendo's two rows (973 cards, 1,774/1,825
rows); the presets and the corpus are unchanged; the live top 3,000 reads
2,231/3,000 cards and 4,405/5,964 rows (the warp lines are casting properties,
like dash, so the denominator shrinks by seven); no regressions. A fresh
four-seat Practice pod passed in 87 s with zero stalls or validator refusals.

Left: Exploration Broodship's "Once during each of your turns, you may cast a
permanent spell from your graveyard by sacrificing a land" (a graveyard cast
with a sacrifice cost and a once-per-turn window).
