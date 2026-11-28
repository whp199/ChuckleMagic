# EDHREC cluster 549 — Watches until your next turn, and an opponent's cards

A family measured over every Commander-legal card, led by one that is not:
Tasha, Unholy Archmage, the Arena planeswalker a table may now lead a deck
with under Rule 0, whose three loyalty abilities all refused. Each of her
lines has kin in the pool, and the reader built for her line serves them.

- "Until your next turn, whenever <event>, <effect>" — 5 of 9 cards
  (Tamiyo, Inquisitive Student // Tamiyo, Seasoned Scholar, Jace, Architect
  of Thought, Vraska the Unseen, Jace, Reality Sculptor, Tamiyo Meets the
  Story Circle), and Tasha's +1.
- An opponent's card put onto the battlefield under your control: "Target
  opponent puts a creature card of their choice from their graveyard onto
  the battlefield under your control" and "that player reveals cards … until
  they reveal a creature card. Put that card onto the battlefield under your
  control" — 2 of 5 cards (Curse of Unbinding, Visions of Dread), and
  Tasha's −2.
- "Reveal(s) cards from the top of <a> library until <they> reveal N <kind>
  cards" — 6 of 13 cards (Open the Way, Mind Grind, The Ring Goes South,
  Skyserpent Seeker, Mirko Vosk, Mind Drinker, U.S.S. Voyager, Lone
  Wanderer), and Tasha's −6.

**Reads.** "Until your next turn, whenever …" is a delayed triggered
ability the resolving ability creates (CR 603.7), which triggers each time
its event happens until its controller's next turn begins (CR 611.2b). It is
held as a quoted emblem whose quote is the trigger without its duration,
ended as that player's turn begins (the holder cluster 543 built for Tamiyo,
Field Researcher's watch), so the existing trigger and effect readers compile
the quote and the bus delivers it: an attack on the controller or a
planeswalker of theirs (now also read for Revenge of Ravens and Search the
Premises, which before matched only their controller's own attackers), any
opponent's creature attacking (Jace, Architect of Thought), and combat
damage to one planeswalker (Vraska). An attack on a battle the controller
protects is neither (CR 310), though they are its defending player; so too
for every "attacks you" (MacCready, Lamplight Mayor). It is not the
source's: Tasha may die and it stands. Where the line names the
planeswalker itself ("attacks you or Tasha, Unholy Archmage", "deals combat
damage to Vraska") the trigger is bound to that object as it resolved,
whoever controls it now (CR 201.5); an attack on another planeswalker of
theirs, or the card back as a new object, is not hers. The delayed
trigger's text is no longer read as a trigger of the permanent that prints
it.

**Reads.** "Target opponent puts a creature card of their choice from their
graveyard onto the battlefield under your control" — the opponent chooses as
it resolves: a human is shown the creature cards in their own graveyard, an
engine seat gives the one worth least. The card enters under the effect's
controller's control and stays its owner's; with none, nothing happens.
Tasha's "That creature gains ward {2}" has no duration: the creature has
ward {2} for as long as it stays, and loses it as a new object. An engine
seat aims at the opponent whose least creature card is worth most, and holds
the −2 while no opponent has one. Visions of Dread's flashback costs {X}
less, X the greatest mana value among its caster's commanders on the
battlefield or in the command zone.

**Reads.** The reveal-until dig (cluster 134) now counts: it reveals through
the Nth card of the kind, or the whole library when it holds fewer (CR
701.20a), and puts those cards where the line says and the rest where the rest
go. X comes from the spell (Open the Way — whose "X can't be greater than the
number of players in the game" is checked as X is announced, CR 601.2b — and
Mind Grind) or a count read as the dig resolves, after what the spell did
first (The Ring Goes South's legendary creatures, the Ring-bearer the tempt
just made legendary among them). The dig may read an opponent's library — the
target opponent's (Tasha's −6) or "that player's" (Curse of Unbinding, at the
enchanted player's upkeep): what it puts onto the battlefield enters under its
controller's control and stays its owner's, and the rest go to that player's
graveyard. Mind Grind's and Mirko Vosk's "until they reveal N land cards, then
puts those cards into their graveyard" is the reveal-to-graveyard atom,
counted, for each opponent or for the player Mirko hit. The cards are revealed
to all; the ones put on the bottom in a random order are not named in that
order.

**Validation.** 72 focused tests at the three engine seats and the human's:
- Tasha's +1 puts a -1/-1 counter on attackers of her controller and of
  Tasha, not of another planeswalker of theirs; it outlives her, lasts
  through the other players' turns, survives a save and ends at her
  controller's next turn; it watches Tasha under another player's control
  too, and Vraska's +1 likewise; Tasha as a new object is not watched;
- Jace, Reality Sculptor's −3 and Tamiyo Meets the Story Circle's chapter I
  weaken attackers until end of turn; Jace, Architect of Thought's +1 any
  opponent's attacker; Vraska's +1 destroys only a creature that hits her;
  Revenge of Ravens drains and Search the Premises investigates for each
  attacker; an attack on a battle their controller protects fires none of
  them, nor MacCready, Lamplight Mayor;
- Tasha's −2 and Visions of Dread: an engine opponent gives its least
  creature card, a human opponent chooses among their own creature cards,
  the card keeps its owner and ward {2} until it leaves; nothing with none;
  only an opponent may be targeted; the flashback costs 8, 2 or 0 generic;
- Tasha's −6 puts three creatures under her controller's control and the
  rest in that player's graveyard, two when the library runs out;
- Skyserpent Seeker, Open the Way (X above four refused), Mind Grind (X = 0
  does nothing), Mirko Vosk and Curse of Unbinding; The Ring Goes South
  counts the creature the Ring just tempted as legendary (one land for a
  lone Grizzly Bears; two when the Bears is made the Ring-bearer beside the
  legendary Mirko Vosk, one when Mirko is; none with no creature).

Over the family's 28 cards, executable cards go from 6 to 16, cards with
every row served from 0 to 10, and rows served from 18 to 36 of 60.

The browser drive `scripts/drive-keywords-549-558.mjs` (scenario
`keywords-549-558`) adds four flows: the human casts Tasha, Unholy Archmage
as their commander from the command zone, uses her +1, and on AI's turn
AI's attacking Grizzly Bears gets a -1/-1 counter; the human's −2 names AI,
which gives its least creature card, entering under the human's control
with ward {2}; the human casts Open the Way for X = 2 and two lands
enter tapped; and the human's −6 names AI, whose three creature cards among
six revealed enter under the human's control while the other three go to
AI's graveyard.

Not served: "becomes tapped" is not delivered to a delayed trigger (Don't
Move), and the inner effects of Garruk, Curse Breaker's −4, Nightmares and
Daydreams and Kang Dynasty ("those creatures") are not read. Jhoira,
Weatherlight Corsair's life loss, Telemin Performance's rest put first,
Thought Dissector's "or X cards" and the reveals sized by exiled creatures
(Synthetic Destiny, Mass Polymorph), by colors (Aurora Awakener, Sanar), or
split among opponents (Dack Fayden, Helping Hand), Will Riker's sacrifice and
Fathom Trawl's nonland filter keep refusing.

The full suite passes 21,844 tests plus one expected failure across 1,144
files. A fresh four-seat Practice game finishes in 204 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,901 to 2,902 executable
buckets and from 5,738 to 5,740 served rows (Open the Way); the fixed top
1,000, the presets and the supplied corpus are unchanged. The top 5,000 goes
from 4,641 to 4,642 executable buckets and from 9,437 to 9,439 served rows.

This is the first cluster after 0.97.0. Arbitrary valid Commander deck
support remains in progress.
