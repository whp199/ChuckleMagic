# EDHREC cluster 539 — Votes, and a choice for each player

Twelve cards that ask each player — or each opponent — for an answer and
act on the tally. One poll serves them all: the listed players answer in
turn order, "starting with you" from the controller (CR 701.32a) and
otherwise from the active player (CR 101.4); the answer is a word from a
fixed list, a permanent, a number, a color or an amount of mana; a player
who has left the game is not asked. A vote or a public choice is logged as
it is made, and the seats after it — a human in the question itself — see
the ones before. A secret choice is asked of the human before any engine
seat has chosen, an engine seat's policy is never shown another seat's
answer, and nothing is logged until all are revealed together. A human is
asked through the table's choice window — never a question with one answer,
one permanent to name or no mana to pay with — and an engine seat answers
by a deterministic policy that reads only what its seat may know.

Wheel of Misfortune: "Each player secretly chooses a number 0 or greater,
then all players reveal those numbers simultaneously and determine the
highest and lowest numbers revealed this way. Wheel of Misfortune deals
damage equal to the highest number to each player who chose that number.
Each player who didn't choose the lowest number discards their hand, then
draws seven cards."

**Reads.** A secret number from every player. The highest is dealt as
damage to each player who named it, then every player who did not name the
lowest discards their hand and draws seven; one number from every seat
deals it to all and renews no hand. The human picks from 0 up to the
highest life total at the table. An engine seat names one for each card its
hand is short of seven, never a number that could kill it: a full hand
names 0 and keeps its cards.

Seize the Spotlight: "Each opponent chooses fame or fortune. For each
player who chose fame, gain control of a creature that player controls
until end of turn. Untap those creatures and they gain haste until end of
turn. For each player who chose fortune, you draw a card and create a
Treasure token."

**Reads.** Each opponent chooses in public, in turn order. For each fame
its caster then chooses one of that player's creatures — a choice, not a
target — and gains control of it until end of turn, untapped and with
haste; a player with no creature lends none. Each fortune is a card and a
Treasure. A human caster is asked once per player who chose fame; an engine
caster takes the creature with the greatest power. An engine opponent
chooses fame with no creature or with none of power 4 or more, else
fortune.

Expropriate: "Council's dilemma — Starting with you, each player votes for
time or money. For each time vote, take an extra turn after this one. For
each money vote, choose a permanent owned by the voter and gain control of
it. Exile Expropriate."

**Reads.** Every player votes, the caster first. Each time vote is an extra
turn; for each money vote the caster chooses a permanent that voter owns,
whoever controls it, and gains control of it for good; a voter who owns
none gives none. The spell is exiled. The engine caster votes time and
takes the voter's most valuable permanent it does not already control;
another engine seat votes money only while the most expensive permanent it
owns has mana value 2 or less.

Master of Ceremonies: "At the beginning of your upkeep, each opponent
chooses money, friends, or secrets. For each player who chose money, you
and that player each create a Treasure token. For each player who chose
friends, you and that player each create a 1/1 green and white Citizen
creature token. For each player who chose secrets, you and that player each
draw a card."

**Reads.** The upkeep trigger uses the stack and asks each opponent as it
resolves; the controller and the chooser each get what the word names. An
engine opponent chooses secrets while it holds fewer than four cards, else
money while it has fewer than six lands, else friends.

Selective Obliteration: "Each player chooses a color. Then exile each
permanent unless it's colorless or it's only the color its controller
chose."

**Reads.** A color from every player, then every permanent that has a color
other than only its controller's choice is exiled — two-colored permanents
always, colorless ones and lands never. An engine seat names the color that
keeps the most of its own one-colored permanents by value, white first on a
tie.

Council's Judgment: "Will of the council — Starting with you, each player
votes for a nonland permanent you don't control. Exile each permanent with
the most votes or tied for most votes."

**Reads.** A vote names a permanent and does not target it: hexproof and
shroud are no shield. Each permanent with the most votes, or tied for it,
is exiled; with no nonland permanent outside the caster's control no vote
is cast. The engine caster votes for the most valuable permanent in scope;
another engine seat joins the leading vote that is not on a permanent of
its own, else votes for the most valuable permanent it does not control,
else for the least valuable of its own.

Prisoner's Dilemma: "Each opponent secretly chooses silence or snitch, then
the choices are revealed. If each opponent chose silence, Prisoner's
Dilemma deals 4 damage to each of them. If each opponent chose snitch,
Prisoner's Dilemma deals 8 damage to each of them. Otherwise, Prisoner's
Dilemma deals 12 damage to each opponent who chose silence."

**Reads.** A secret word from each opponent and the three damages; a
flashback cast is exiled as any is. Among several opponents an engine seat
snitches (0 or 8 rather than 4 or 12); the only opponent keeps silence.

Minds Aglow: "Join forces — Starting with you, each player may pay any
amount of mana. Each player draws X cards, where X is the total amount of
mana paid this way."

**Reads.** Each player in turn, the caster first, is offered every amount
their pool and untapped sources can pay; what they choose is paid at once,
and every player draws the total. The engine caster pays all it can while
its library can still give it the cards; another engine seat pays nothing —
the cards are shared and the mana is its own.

Selvala's Stampede: "Council's dilemma — Starting with you, each player
votes for wild or free. Reveal cards from the top of your library until you
reveal a creature card for each wild vote. Put those creature cards onto
the battlefield, then shuffle the rest into your library. You may put a
permanent card from your hand onto the battlefield for each free vote."

**Reads.** After the votes the caster reveals from the top until a creature
card has shown for each wild vote — the whole library if it holds fewer —
puts those onto the battlefield and shuffles (with no wild vote too, CR
701.20d); then puts up to one permanent card from hand per free vote, a
human asked with the reveal already on the table. The engine caster votes
free while it holds more permanent cards of mana value 4 or more than free
votes already cast, else wild; another engine seat votes free once the
caster holds no more cards than free votes cast, else wild.

Consuming Tide: "Each player chooses a nonland permanent they control.
Return all nonland permanents not chosen this way to their owners' hands.
Then you draw a card for each opponent who has more cards in their hand
than you."

**Reads.** Each player keeps one nonland permanent of their own; every
other nonland permanent returns to its owner's hand, lands stay, and the
caster then draws for each opponent holding more cards, counted after the
return. An engine seat keeps its most valuable nonland permanent.

Tivit, Seller of Secrets: "Council's dilemma — Whenever Tivit enters or
deals combat damage to a player, starting with you, each player votes for
evidence or bribery. For each evidence vote, investigate. For each bribery
vote, create a Treasure token." and "While voting, you may vote an
additional time."

**Reads.** One trigger on two events, its own entering and its own combat
damage to a player. The static gives its controller one more vote in any
vote — its own, another player's Expropriate, a Council's Judgment — cast
as their turn to vote comes (CR 701.32d), and none in a choice that is not
a vote; a human may pass it up, an engine seat always casts it, and a Tivit
that has lost its abilities gives none. Its engine controller votes for
Treasures, or for Clues while it holds two or fewer cards; another engine
seat votes for the Clue. The Valeyard prints the same sentence and now
votes twice as well.

Collective Voyage: "Join forces — Starting with you, each player may pay
any amount of mana. Each player searches their library for up to X basic
land cards, where X is the total amount of mana paid this way, puts them
onto the battlefield tapped, then shuffles."

**Reads.** The payments as Minds Aglow's; then every player searches for up
to the total in basic land cards, a human choosing how many of theirs to
take, and puts them onto the battlefield tapped. The engine caster pays for
as many basic lands as its library holds.

**Validation.** 72 focused tests at the three engine seats and the human's:
- Wheel of Misfortune: the hands' numbers, the damage and the renewals; the
  human asked with no answer recorded or logged; the same number from every
  seat; no number that could kill; a seat that left names none;
- Seize the Spotlight: fame from small boards, fortune from a big one; a
  human opponent's word either way, with the earlier choice in the
  question; a human caster's pick from each fame player's creatures;
- Expropriate: the votes, two extra turns, a permanent taken for good and
  the exile; a human voter reading the votes before theirs; a human caster
  choosing among what the voter owns, and given unasked the one permanent a
  voter owns under another player's control;
- Master of Ceremonies: the three words at three seats, on the controller's
  upkeep only; the human's word; a seat that left is not asked;
- Selective Obliteration: each seat's color, the colorless, the lands and
  the two-colored; the human's color after the seats before;
- Council's Judgment: a hexproof Plated Slagwurm voted out; a tie exiles
  both; nothing in scope casts no vote; the human's vote among every
  permanent in scope, and as the caster;
- Prisoner's Dilemma: 8 to each of three snitches, 4 to a lone silence; the
  human silent among snitches takes 12; a flashback cast is exiled;
- Minds Aglow: the caster pays what its library can give, the others
  nothing; the human's amounts, paid from pool and lands, and no question
  with no mana;
- Selvala's Stampede: three creatures revealed in, the rest shuffled, the
  dearest permanent put from hand; a library short of creatures; the
  human's vote, then the hand put asked after the reveal, or none taken;
- Consuming Tide: one permanent kept each, a borrowed one home to its
  owner, the draw counted afterwards;
- Tivit: both events, no other creature's; two votes for its controller;
  the human's additional vote cast or passed up; two votes in another
  player's Expropriate and in Council's Judgment, one in Seize the
  Spotlight, one under Darksteel Mutation; The Valeyard's vote;
- Collective Voyage: the lands found and tapped; the human's payment, then
  their search for fewer than the total; nothing paid;
- the poll: the order of the walk; a parked question the same after a JSON
  round trip and a change of chair; a human who leaves mid-question; the
  practice seat's cast; a trigger's poll never applied inline; other
  per-vote effects, a majority vote, more text after a poll and an
  activated poll stay refused.

One older test changed: `pod-valeyard.test.js` pinned The Valeyard's "While
voting, you may vote an additional time." as unserved; it now pins the
read.

The browser drive `scripts/drive-keywords-539-548.mjs` (scenario
`keywords-539-548`) has ten flows. The human casts Wheel of Misfortune, is
asked for a secret number with nothing logged, names 3, and the reveal
deals 4 to AI and renews three hands; casts Seize the Spotlight and picks
which of AI's creatures to borrow; votes time on their own Expropriate and
takes the Grizzly Bears AI's money vote gives up; is asked for one of three
words by AI's Master of Ceremonies at AI's upkeep; names a color for AI's
Selective Obliteration; votes AI2's hexproof Plated Slagwurm out with
Council's Judgment; keeps silence under AI's Prisoner's Dilemma and takes
12; pays {4} into Minds Aglow; keeps a Sol Ring through Consuming Tide; and
casts Tivit, votes, and casts the additional vote.

Declared limits: the human names Wheel of Misfortune's number from 0 up to
the highest life total at the table, and pays into join forces up to 40
mana, the engine choosing which sources pay. The practice seat casts these
spells whenever it can pay for them, as it casts any spell with no forecast
of its own.

The full suite passes 18,745 tests plus one expected failure across 1,101
files. A fresh four-seat Practice game finishes in 143 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,890 to 2,893 executable
buckets and from 5,701 to 5,704 served rows; the supplied corpus goes from 305
to 306 executable buckets and from 562 to 563 served rows; the fixed top 1,000
and the presets are unchanged. The top 5,000 goes from 4,610 to 4,622
executable buckets and from 9,315 to 9,328 served rows.

This is the first of ten clusters toward 0.95.0. Arbitrary valid Commander
deck support remains in progress.
