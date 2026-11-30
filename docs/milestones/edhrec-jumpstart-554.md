# EDHREC cluster 554 — Six smaller old keywords

A family measured over every Commander-legal card: six smaller old keywords,
each with a fixed rule, printed on many cards, most of them ranked past
5,000. One reader per keyword serves every card that prints it.

- "Cumulative upkeep—<an action>", "Cumulative upkeep {W} or {U}" and
  "—Pay {B} and 1 life" — 15 of 20 cards (Braid of Fire, Phyrexian
  Soulgorger, Wall of Shards, Karplusan Minotaur, Sheltering Ancient).
- "Learn." — on 19 of 20 cards (First Day of Class, Eyetwitch, Poet's
  Quill, Sparring Regimen, Hunt for Specimens).
- Storage lands: "{T}, Remove any number of storage counters from this
  land: Add {C} for each storage counter removed this way" and "{1}, Remove
  X storage counters from this land: Add X mana in any combination of {B}
  and/or {R}" — all 16 cards (Mage-Ring Network, Molten Slagheap, Dreadship
  Reef, Calciform Pools, Saltcrusted Steppe).
- "Jump-start" — on all 12 cards (Quasiduplicate, Chemister's Insight,
  Risk Factor, Radical Idea, Gravitic Punch).
- "Kinship — At the beginning of your upkeep, you may look at the top card
  of your library. If it shares a creature type with this creature, you may
  reveal it. If you do, …" — 10 of 12 cards (Wolf-Skull Shaman, Nightshade
  Schemers, Wandering Graybeard, Mudbutton Clanger, Kithkin Zephyrnaut).
- "Forecast — {cost}, Reveal this card from your hand: …" — 6 of 11 cards
  (Skyscribing, Pride of the Clouds, Spirit en-Dal, Piercing Rays, Plumes of
  Peace).

**Reads.** Cumulative upkeep (CR 702.24a) already priced a mana or a life
cost by the age counters; its action costs are now done once per age
counter: add {R}, sacrifice a creature or a land, discard, draw, flip a
coin, put a -1/-1 counter on the creature itself, an opponent gains 1 life,
an opponent creates a 1/1 Survivor, a +1/+1 counter on a creature an
opponent controls. A payment is all or nothing (CR 118.3): N sacrifices or
discards need N cards, and a counter for an opponent's creature needs one to
exist. The human is asked to pay or let it go with the total shown — the
exact cards to sacrifice or discard in one pick, or, for a payment that
names an opponent or their creature, one pick per age counter. An engine
seat pays what is free, and a growing cost while it is small (two cheaper
creatures, keeping five lands, a creature that survives its counters); the
life it gives goes to the opponent with the least. "{W} or {U}" is a hybrid
pip per counter; "Pay {B} and 1 life" pays both. An older test pinned the
old refusal of "—Sacrifice a creature" and now reads it as an action.

**Reads.** Learn (CR 701.48a) reveals a Lesson from outside the game or
discards a card to draw one; a Commander game has no cards outside it to
fetch, so learn is the optional rummage alone, as an instruction that asks
mid-resolution: after the spell's other text, on a death or entry trigger,
on an activated ability. The human picks the card or none; an engine seat
sheds a surplus land once it has five, or a card it is more than two lands
from casting. Study Break's taps and Igneous Inspiration's damage are aimed
as they are cast and the learn follows them. Divide by Zero ("target spell
or permanent") and Rise of Extus (two exiles aimed into two zones) now
refuse as whole cards: a spell's one target spec could aim at only one
zone.

**Reads.** A storage land's mana ability removes the number of storage
counters its controller chooses, as a cost, and adds that much mana in the
printed colours only — {C}, one colour, or a split of two. The "{1}" form
pays its {1} as the counters are removed (the land's own {T}: Add {C} may
pay it) instead of tapping. The human picks the number and the split in the
storage-counter dialog; an engine seat spends counters when they make a
spell castable that otherwise is not.

**Reads.** Jump-start (CR 702.133) casts the card from its owner's graveyard
for its mana cost and a card discarded as an extra cost, and exiles it as it
leaves the stack — retrace's route with flashback's exile, countered or
resolved. The human names the card to discard; an engine seat discards the
card its policy values least. Sonic Assault's "deals 2 damage to that
creature's controller" now reads the controller of the creature it targets;
Gravitic Punch's "deals damage equal to its power" (a second, creature
target) now refuses instead of dealing the spell's power.

**Reads.** Kinship looks at the top card as its controller's upkeep begins;
the look is private, the reveal public. A changeling is every creature type
on either side (CR 702.73a). The human is shown the card alone and picks it
to reveal, or none; an engine seat reveals what fits — unless the payoff is
a sweep that would take more of its own creatures than the table's — and
leaves the same log line whether the card did not fit or it chose not to
reveal it. The payoffs are read by the ordinary readers.

**Reads.** Forecast (CR 702.57) is an ability of the card in its owner's
hand: its mana cost and "Reveal this card from your hand", only during that
player's upkeep and only once each turn, the card staying in hand. The
human's upkeep, with no upkeep stop set, waits while a forecast they can pay
and aim is in hand. An engine seat's own upkeep is a window the table asks
it in while it holds such a forecast — the step walk waits, as it does for
the human — and it forecasts when it can pay and aim it, but holds
Skyscribing's draw for every player; a model seat sees the forecast listed
with its rule.

**Reads.** The new questions survive a save: kinship's look, learn's
discard parked mid-resolution, and cumulative upkeep's plain, hybrid, card
and per-payment questions are rebuilt from the board and the stack item as
they load, and an altered one is refused.

**Validation.** 73 focused tests at the three engine seats and the human's:
- Braid of Fire adds {R} then {R}{R}; Phyrexian Soulgorger sacrifices the
  cheaper creature, never itself, and with none to give is sacrificed; Polar
  Kraken gives lands while five stay; Wall of Shards' life goes to the
  opponent with the least; Varchild's Survivors to that opponent; Sheltering
  Ancient's counter on the weakest opposing creature, or it is sacrificed;
  Aboroth pays while it survives; Karplusan Minotaur flips per counter; the
  human picks exactly N creatures or none, an opponent per age counter, a
  creature for the counter;
- First Day of Class, Igneous Inspiration, Pop Quiz and Hunt for Specimens
  do their text, then learn; Eyetwitch learns as it dies, Sparring Regimen
  as it enters; Study Break taps two creatures and learns; the human picks
  the card or none, after the spell resolved;
- Mage-Ring Network spends three of four counters for {C}{C}{C}, tapped;
  Bottomless Vault's mana is black only; Molten Slagheap pays {1} from its
  own {C} and adds a split; the practice seat spends counters to cast a
  Craw Wurm; the auto-payer never counts the storage ability as a plain tap;
- Quasiduplicate is cast from the graveyard, discards, copies and is exiled;
  with an empty hand there is no jump-start; a countered jump-start is
  exiled; Sonic Assault hits the target's controller;
- Wolf-Skull Shaman reveals an Elf for a Wolf; a card that fits nothing
  leaves the declined line; a changeling fits Nightshade Schemers; Pyroclast
  Consul keeps a sweep that costs it more; the human sees the card alone;
- Pride of the Clouds forecasts in its upkeep and stays in hand; a second
  forecast, one in a main phase and one in another seat's upkeep are
  refused; Piercing Rays taps; Spirit en-Dal grants shadow; the human's
  upkeep waits for a payable forecast with a legal target, not for one with
  none; an engine seat's own upkeep opens for a forecast it can use, and
  only then; an executor asked to forecast at nothing refuses;
- kinship, Braid of Fire, Jötun Owl Keeper, Phyrexian Soulgorger, Wall of
  Shards between its two payments, and learn after Arcane Subtraction each
  survive a save and reload and answer the same; an altered question does
  not load.

Over the family's 91 cards, executable cards go from 32 to 75, cards with
every row served from 0 to 68, and rows served from 97 to 176 of 207.

The browser drive `scripts/drive-keywords-549-558.mjs` (scenario
`keywords-549-558`) adds five flows: the human jump-starts Quasiduplicate
from their graveyard, discards Hill Giant and copies their Craw Wurm, the
spell exiled; pays Wall of Shards' cumulative upkeep by naming AI2 and then
AI3; sees Llanowar Elves alone on top for Wolf-Skull Shaman's kinship,
reveals it and makes a Wolf; with the table's own stops, their upkeep
waits for Pride of the Clouds' forecast, which they activate from their
hand for a Bird, the card staying in hand; and AI, holding Pride of the
Clouds in its own upkeep, is asked there and forecasts for a Bird before
its draw step.

Not served: Herald of Leshrac's "Gain control of a land you don't control"
(its two other lines return the lands), Thought Lash's "Exile the top card of
your library" (with its "When a player doesn't pay" trigger), Jötun Grunt's
two cards from a single graveyard and the {S} snow pip (Glacial Plating, Cover
of Winter: the engine has no snow mana) keep refusing; so does Retriever
Phoenix's "if you cast it, learn" and its learn replacement, Leaf-Crowned
Elder's free play of the revealed card and Sensation Gorger's wheel, Sky
Hussar's tap of two creatures, Writ of Passage's power filter, Govern the
Guildless' colour choice, Proclamation of Rebirth's graveyard target and
Paladin of Prahv's damage watch. An engine seat whose deck holds a forecast
card shows the same upkeep pause and pass line every turn, whether or not its
hand can forecast, so the pause tells only what the deck contains (the
release's follow-up; as this cluster landed, the window opened only while the
hand held a usable forecast).

The full suite passes 22,160 tests plus one expected failure across 1,150
files. A fresh four-seat Practice game finishes in 464 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,649 to 4,651
executable buckets and from 9,455 to 9,458 served rows.

This is the fourth of eight clusters toward 0.99.0. Arbitrary valid Commander
deck support remains in progress.
