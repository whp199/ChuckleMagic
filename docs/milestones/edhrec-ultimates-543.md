# EDHREC cluster 543 — Ultimates, emblems and a second loyalty activation

Thirteen cards whose dead rows were a planeswalker's loyalty ability, the
emblem it leaves, or a rule about how often loyalty abilities may be
activated. An emblem is its controller's for the rest of the game: it is no
permanent, nothing removes it, it is shown with its owner and saved with the
game.

Tezzeret, Cruel Captain: "−7: You get an emblem with "At the beginning of
combat on your turn, put three +1/+1 counters on target artifact you
control. If it's not a creature, it becomes a 0/0 Robot artifact
creature.""

**Reads.** The two sentences are one quote. At the beginning of its
controller's combat the emblem's trigger targets an artifact that player
controls and puts three +1/+1 counters on it; one that is not a creature as
the trigger resolves becomes a 0/0 Robot artifact creature for as long as
it stays on the battlefield, keeping its other types, subtypes and
abilities (CR 205.1b) — an Equipment falls off its creature. The human
names the artifact; an engine seat gives the counters to an artifact
creature before it makes a Robot.

Ugin, Eye of the Storms: "−11: Search your library for any number of
colorless nonland cards, exile them, then shuffle. Until end of turn, you
may cast those cards without paying their mana costs."

**Reads.** One search: every colorless nonland card is offered and any
number may be taken; those taken are exiled face up, each free for its
searcher to cast until the turn ends. What is not cast stays exiled. An
engine seat takes them all.

Wrenn and Realmbreaker: "−7: You get an emblem with "You may play lands and
cast permanent spells from your graveyard.""

**Reads.** The graveyard permissions read the emblem: every permanent card
in its controller's graveyard may be cast for its mana cost, with no count
and in every turn, and a land may be played from there as one of the turn's
land plays. An instant or sorcery is never offered.

The Chain Veil: "{4}, {T}: For each planeswalker you control, you may
activate one of its loyalty abilities once this turn as though none of its
loyalty abilities have been activated this turn."

**Reads.** Each planeswalker its controller has as the ability resolves may
activate once more this turn, once for each time it resolves; a
planeswalker that arrives later, or the same card back as a new object,
gets nothing from it, and the grant ends with the turn. The practice seat
pays for it once one of its planeswalkers has spent its activation.

Tamiyo, Field Researcher: "+1: Choose up to two target creatures. Until
your next turn, whenever either of those creatures deals combat damage, you
draw a card."

**Reads.** Up to two creatures of any player are targeted, none included.
Until its controller's next turn begins, each time one of them deals combat
damage — to a player, a creature or a planeswalker, once however many it is
dealt to — that player draws a card. The watch follows the objects chosen
and is shown as an emblem named for Tamiyo until it ends. An engine seat
watches its own creatures that can attack, then an opponent's strongest.

Oath of Teferi: "You may activate the loyalty abilities of planeswalkers
you control twice each turn rather than only once."

**Reads.** A planeswalker's mark counts its activations; under its
controller's Oath the limit is two, two Oaths are still two, and The Chain
Veil adds one more to it. The human's card menu, the validator, the
executor and the practice seat read the same limit.

Liliana of the Veil: "−6: Separate all permanents target player controls
into two piles. That player sacrifices all permanents in the pile of their
choice."

**Reads.** The ability's controller separates every permanent the target
player controls — a pile may be empty — and that player chooses one pile
and sacrifices all of it at once. The human separating picks the first
pile; the human targeted is offered the two piles by name. An engine seat
separates as evenly as the permanents allow and gives up the pile worth
less, and aims at the opponent whose permanents are worth the most.

Tezzeret, Master of the Bridge: "−8: Exile the top ten cards of your
library. Put all artifact cards from among them onto the battlefield."

**Reads.** A library dig whose cards are exiled: every artifact card among
the ten enters together and the rest stay exiled. Nothing is chosen.

Teferi, Temporal Pilgrim: "−12: Target opponent chooses a permanent they
control and returns it to its owner's hand. Then they shuffle each nonland
permanent they control into its owner's library."

**Reads.** The opponent chooses as the ability resolves and must choose if
they control a permanent; then every nonland permanent they still control
goes into its owner's library, which is shuffled. A token ceases to exist
and a commander goes to the command zone instead. The human is shown their
permanents and picks exactly one; an engine seat keeps the dearest nonland
permanent it owns.

Dihada, Binder of Wills: "−3: Reveal the top four cards of your library.
Put any number of legendary cards from among them into your hand and the
rest into your graveyard. Create a Treasure token for each card put into
your graveyard this way." and "−11: Gain control of all nonland permanents
until end of turn. Untap them. They gain haste until end of turn."

**Reads.** The −3 is one dig: the human chooses which legendary cards to
take, the rest go to the graveyard, and a Treasure is made for each card
that arrived there. The −11 takes every nonland permanent until end of
turn, untapped and with haste, its controller's own untapped too; lands
stay where they are.

Tevesh Szat, Doom of Fools: "−10: Gain control of all commanders. Put all
commanders from the command zone onto the battlefield under your control."

**Reads.** Control of every commander on a battlefield, with no duration,
then every commander in a command zone — its controller's own, and both of
a pair — enters under that player's control. Each stays its owner's card
and commander.

Sorin, Imperious Bloodlord: "−3: You may put a Vampire creature card from
your hand onto the battlefield."

**Reads.** The words of one type are all required: the card must be a
creature and a Vampire. The human is offered only those cards and may put
none.

Tezzeret, Betrayer of Flesh: "−2: Target artifact becomes an artifact
creature. If it isn't a Vehicle, it has base power and toughness 4/4." and
"−6: You get an emblem with "Whenever an artifact you control becomes
tapped, draw a card.""

**Reads.** The −2 is the same becoming with no duration as the Robot's: any
artifact, a 4/4 unless it is a Vehicle, which keeps its own power and
toughness. The −6's emblem is read by the tapped collector: each artifact
of its controller's that becomes tapped — for mana, for a cost, to attack —
draws that player a card.

Not served: Tezzeret, Betrayer of Flesh's static, "The first activated
ability of an artifact you activate each turn costs {2} less to activate."
It needs a count of every artifact ability a player activates in a turn —
mana abilities included, through every activation and payment path — and
its row still refuses.

**Validation.** 132 focused tests at the three engine seats and the
human's:
- Tezzeret, Cruel Captain: the quote read whole; the emblem outlives him; a
  Sol Ring becomes a 3/3 Robot that keeps its mana ability, grows again the
  next combat and is a Sol Ring again in the graveyard; an Ornithopter takes
  the counters first; a Bonesplitter falls off; no trigger in another
  player's combat or with no artifact; the human's target, never an
  opponent's artifact;
- Ugin: every colorless nonland card exiled, the lands and colored cards
  left, one cast for no mana, the permission gone next turn; an empty
  search; the human's request and a search that takes two of three;
- Wrenn and Realmbreaker: two permanent spells in one turn and Wrenn
  herself later, never the instant; a land as the turn's land play, a second
  with a second play; the emblem is its controller's alone and gone with a
  player who leaves;
- The Chain Veil: a second activation and no third; nothing for a walker
  that arrives later or is a new object; one more for each resolution; gone
  next turn; the validator and the card menu before and after; the practice
  seat's timing;
- Tamiyo: draws for a hit on a player, on a creature, from an opponent's
  watched creature, once for a split hit; none for another creature or
  noncombat damage; the watch through other turns and gone at her
  controller's own; the engine's choice; the human's none, one and two;
- Oath of Teferi: two activations and no third; an opponent's Oath, a
  second Oath, a phased-out one; three with The Chain Veil;
- Liliana of the Veil: the even split and the lesser pile sacrificed whole;
  the aim; a human target's two piles, a phased-out permanent in neither;
  the human's separation, a lopsided pile and an empty one; a target who
  left the game;
- Tezzeret, Master of the Bridge: four artifacts enter, six cards stay
  exiled, the eleventh untouched; no artifact; a short library; nothing
  asked;
- Teferi: the dearest owned permanent kept, the lands kept, the rest
  shuffled; a token, a commander, a borrowed and a phased-out permanent; a
  board of lands; the human's one pick, a land allowed;
- Dihada: two legendary cards and two Treasures; four and none; the
  human's choice of one; every nonland permanent taken, untapped and hasty,
  and returned as the turn ends;
- Tevesh Szat: a fielded commander taken and four from three command
  zones, each still its owner's; a taken commander dies to its owner; a
  player who left;
- Sorin: a Vampire put, never the bigger creature; none in hand; the
  human's two candidates;
- Tezzeret, Betrayer of Flesh: a 4/4 Sol Ring, a 4/4 Ornithopter, a 3/3
  Smuggler's Copter; no duration; the engine's aim; the human's legal
  targets; a card for each of its artifacts that taps and for nothing else.

Two older tests changed: `edhrec-grants-143.test.js` pinned Tezzeret, Cruel
Captain's and Wrenn and Realmbreaker's ultimates as unread, and
`edhrec-emblems-234.test.js` pinned Tezzeret, Betrayer of Flesh's "becomes
tapped" emblem as not served; both now pin the reads.

Three readings changed outside the family. A hand put whose type is two
words ("a Goblin permanent card", Goblin Lackey) read either word as
enough and let any permanent be put; both are now required, with a test
for Goblin Lackey. The human's search window did not read a search's
colour, so a card of any colour could be taken for "colorless nonland
cards"; it now reads it as the engine's own filter does. The validator now
checks an "up to N" ability's list of targets when it is passed without a
first target.

The browser drive `scripts/drive-keywords-539-548.mjs` (scenario
`keywords-539-548`) has three flows: the human takes Tezzeret, Cruel
Captain's emblem and at their combat names Sol Ring, which becomes a 3/3
Robot — AI's Mind Stone is not offered; aims Liliana of the Veil's −6 at
AI, separates its six permanents into two piles and AI sacrifices the
lesser; and searches with Ugin for any number of colorless nonland cards,
exiles two of the three — a click on the Island or the Grizzly Bears takes
nothing — and casts Sol Ring from exile for no mana.

The full suite passes 19,124 tests plus one expected failure across 1,105
files. A fresh four-seat Practice game finishes in 197 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,726 to 5,732 served
rows; the supplied corpus goes from 569 to 570 served rows; the fixed top
1,000 and the presets are unchanged. The top 5,000 goes from 9,379 to 9,394
served rows; its 4,636 executable buckets are unchanged.

This is the fifth of ten clusters toward 0.95.0. Arbitrary valid Commander
deck support remains in progress.
