# EDHREC cluster 541 — Cards that turn over

Seven double-faced permanents whose front face turns over under a printed
condition, and the back faces behind them. A permanent that transforms is
the same object and keeps its counters; one that is exiled and returned, or
returned from a graveyard, transformed is a new one.

Ojer Axonil, Deepest Might // Temple of Power: "{2}{R}, {T}: Transform this
land. Activate only if red sources you controlled dealt 4 or more noncombat
damage this turn and only as a sorcery."

**Reads.** The noncombat damage each player's sources deal is counted for
the turn by the source's colors, to players and permanents alike, as it is
dealt (after replacements and prevention); combat damage, life loss and a
source the event does not name add nothing. The Temple turns back into Ojer
Axonil — the same permanent — at sorcery speed once red sources its
controller controlled have dealt four, and a refusal says how much they have
dealt. With the death trigger already working, every line of the card is
served.

Brass's Tunnel-Grinder // Tecutlan, the Searing Rift: "At the beginning of
your end step, if you descended this turn, put a bore counter on Brass's
Tunnel-Grinder. Then if there are three or more bore counters on it, remove
those counters and transform it." and, on the back, "{T}: Add {R}." and
"Whenever you cast a permanent spell using mana produced by Tecutlan,
discover X, where X is that spell's mana value."

**Reads.** A player has descended once a permanent card has been put into
their own graveyard from anywhere this turn — a death, a discard, a mill —
never a token or an instant. The end step trigger is an intervening "if":
it puts a bore counter on, and the third is removed with the others as the
Grinder becomes Tecutlan. Every mana Tecutlan produces remembers it, tapped
by the payment or floated first; a permanent spell that spent some of it
puts Tecutlan's trigger on the stack above itself, which discovers that
spell's mana value. An instant, or a spell other lands paid for, triggers
nothing.

Thousand Moons Smithy // Barracks of the Thousand: "At the beginning of your
first main phase, you may tap five untapped artifacts and/or creatures you
control. If you do, transform Thousand Moons Smithy." and, on the back,
"{T}: Add {W}." and "Whenever you cast an artifact or creature spell using
mana produced by Barracks of the Thousand, create a white Gnome Soldier
artifact creature token with "This token's power and toughness are each
equal to the number of artifacts and/or creatures you control.""

**Reads.** The tap is a cost paid as the trigger resolves: exactly five of
its controller's untapped artifacts and creatures, or none. The Smithy may
be one of them, a creature that arrived this turn may be tapped, and a land
does not count. The human picks the five; an engine seat pays whenever it
can, tapping first what it loses least by — a creature that cannot attack
this turn, an artifact that makes no mana, its smallest creatures, the
Smithy itself, and a mana artifact last. Barracks' trigger reads its own
mana as Tecutlan's does.

Jin-Gitaxias // The Great Synthesis: "{3}{U}: Exile Jin-Gitaxias, then
return it to the battlefield transformed under its owner's control. Activate
only as a sorcery and only if you have seven or more cards in hand." and, on
the back, "I — Draw cards equal to the number of cards in your hand. You have
no maximum hand size for as long as you control this Saga.", "II — Return
all non-Phyrexian creatures to their owners' hands." and "III — You may cast
any number of spells from your hand without paying their mana costs. Exile
this Saga, then return it to the battlefield."

**Reads.** Chapter I draws the hand's size as it resolves and lifts the
maximum hand size for the player who controlled the Saga then, for as long
as it is that object under that player. Chapter III is one cast window over
the spells in hand, kept open after each cast until its controller is done;
then the Saga is exiled and returns as Jin-Gitaxias, before the spells cast
resolve. An engine seat casts every spell it would cast for mana.

Journey to Eternity // Atzal, Cave of Eternity: "When enchanted creature
dies, return it to the battlefield under your control, then return this card
to the battlefield transformed under your control." and, on the back, "{T}:
Add one mana of any color." and "{3}{B}{G}, {T}: Return target creature card
from your graveyard to the battlefield."

**Reads.** The creature card returns from the graveyard it was put into
under the trigger's controller, then the Aura returns from its own as
Atzal, a land enchanting nothing. A token is no card and only Atzal
returns; a card that has left its graveyard stays where it is.

The Emperor of Palamecia // The Lord Master of Hell: "Whenever you cast a
noncreature spell, if at least four mana was spent to cast it, put a +1/+1
counter on The Emperor of Palamecia. Then if it has three or more +1/+1
counters on it, transform it." and, on the back, "Starfall — Whenever The
Lord Master of Hell attacks, it deals X damage to each opponent, where X is
the number of noncreature, nonland cards in your graveyard."

**Reads.** The mana spent is the cast's own record: a spell cast without
paying, or whose cast never said what it spent, adds no counter. The third
counter turns the Emperor, which keeps them.

Cryptolith Fragment // Aurora of Emrakul: "At the beginning of your upkeep,
if each player has 10 or less life, transform this artifact." and, on the
back, "Flying, deathtouch" and "Whenever this creature attacks, each
opponent loses 3 life."

**Reads.** Every player still in the game is counted, as the trigger is put
on the stack and again as it resolves.

**Validation.** 77 focused tests at the three engine seats and the human's:
- Temple of Power: the condition and its sorcery timing read; a Lightning
  Bolt alone is refused, a Shock on a creature makes five and the Temple
  turns, its counter kept; only as a sorcery; a green source, another
  player's red one and an unnamed source add nothing; the ledger is seen
  from each seat's chair, kept by a scenario capture and gone with the turn;
- Brass's Tunnel-Grinder: no trigger without a descent; a third bore counter
  turns it and a second does not; a discarded land and a milled creature
  card descend, an instant and a dying token do not; Tecutlan's mana on a
  Hill Giant discovers 4 past a Craw Wurm and casts a Grizzly Bears; an
  instant, or a Giant other lands paid for, discovers nothing; the human is
  shown what was found and may keep it;
- Thousand Moons Smithy: the seat's five of seven; with exactly five the
  Smithy taps itself; with four nothing is tapped; the human's choice of
  exactly five or none, never a tapped creature or a land; Barracks' Gnome
  Soldier counts Barracks itself, an artifact land;
- Jin-Gitaxias: six cards refuse, seven turn it into a new object; chapter I
  draws seven and lifts the maximum for that player only, until the Saga
  leaves; chapter II spares a Phyrexian; chapter III casts a creature and an
  artifact free, keeps a land, and exiles and returns the Saga even with
  nothing to cast; the human's window stays open after each cast;
- Journey to Eternity: the creature and the land return; a token, a creature
  card exiled in response and a Journey gone from the graveyard; Atzal pays
  for a red spell and returns a creature card from its controller's
  graveyard only;
- The Emperor of Palamecia: three mana, a creature spell and a free cast add
  no counter; the third counter turns it; Starfall counts noncreature,
  nonland cards;
- Cryptolith Fragment: one player at 11 and nothing triggers; a player
  healed above 10 in response and it stays; a player who has left is not
  counted; Aurora's attack.

Four older tests changed. `edhrec-transform-136` pinned Temple of Power's
condition as unread and `edhrec-discover-145` pinned Tecutlan's trigger as
the enactor's; both now pin the read. `seats-mutations` compares a whole
state after a sweep and gains the descent it now records; the fixture of
`s2b-transposition` gains the turn's two new per-seat ledgers and the
Saga's hand-size stamp, registered with the mirror because a seat reads
them through its view. A scenario may now state a permanent with its back
face up (`transformed: true`), and a capture writes one that way.

The browser drive `scripts/drive-keywords-539-548.mjs` (scenario
`keywords-539-548`) adds three flows. The human's Temple of Power is
refused with no red damage dealt, and after their Lightning Bolt at AI and
Shock at AI's Craw Wurm it is paid for and turns back into Ojer Axonil; at
their first main phase the table offers the six untapped artifacts and
creatures for Thousand Moons Smithy, will not confirm four, and with five
tapped the Smithy becomes Barracks of the Thousand; and a Hill Giant cast
with Tecutlan and three Mountains puts Tecutlan's trigger above it, which
discovers 4 and lets the human cast a Grizzly Bears without paying.

Four cards of the family were skipped and stay refused. Invasion of Ikoria:
the engine does not play battles — a Battle spell is not put onto the
battlefield, so neither its enters trigger nor its defeat can happen. Ojer
Pakpatiq, Deepest Epoch: Temple of Cyclical Time's mana ability removes a
time counter as it produces mana, which no payment carries yet, and without
it the land would never turn back. Vorinclex // The Grand Evolution:
chapter I picks up to two of the milled cards and chapter II divides seven
counters among its targets, two choices no rung asks. Elesh Norn // The
Argent Etchings: its damage tax, its five incubations and its sweep are
three more.

The full suite passes 18,916 tests plus one expected failure across 1,103
files. A fresh four-seat Practice game finishes in 222 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,712 to 5,721 served
rows; the supplied corpus goes from 565 to 569 served rows; the fixed top
1,000 and the presets are unchanged. The top 5,000 goes from 4,628 to 4,629
executable buckets and from 9,343 to 9,368 served rows.

This is the third of ten clusters toward 0.95.0. Arbitrary valid Commander
deck support remains in progress.
