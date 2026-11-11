# EDHREC cluster 531 — Free off the top

Ten triggers that find a card and let their controller cast it without
paying its mana cost while the trigger resolves (CR 608.2g): whatever its
type's timing, with X as 0, its targets chosen and its additional costs
paid, a land never cast, the spell waiting on the stack above everything.
All ten go through the cast window cascade and discover already use; what
differs is the search and what becomes of the cards not cast. A random
bottom order is never logged.

Malcolm, Alluring Scoundrel: "Whenever Malcolm deals combat damage to a
player, put a chorus counter on it. Draw a card, then discard a card. If
there are four or more chorus counters on Malcolm, you may cast the
discarded card without paying its mana cost."

**Reads.** The counter goes on the Malcolm that triggered, then the draw,
then the discard: the human picks the card, and with four counters is
offered it from their graveyard. An engine seat with the counters discards
the spell of the greatest mana value in its hand and casts it; without
them it sheds the card it values least. A Malcolm that has left is counted
as it last existed; a discarded land, or a card the discard did not put
into a graveyard, is not cast.

Sunbird's Invocation: "Whenever you cast a spell from your hand, reveal the
top X cards of your library, where X is that spell's mana value. You may
cast a spell with mana value X or less from among cards revealed this way
without paying its mana cost. Put the rest on the bottom of your library in
a random order."

**Reads.** X is the spell's mana value on the stack, its {X} counted. The
cards are named as they are revealed; the window offers the spells within
the cap, the biggest first, and every card not cast goes to the bottom. A
spell cast from exile or a graveyard does not trigger it, and neither does
the spell it casts.

The Key to the Vault: "Whenever equipped creature deals combat damage to a
player, look at that many cards from the top of your library. You may exile
a nonland card from among them. Put the rest on the bottom of your library
in a random order. You may cast the exiled card without paying its mana
cost."

**Reads.** The human is shown the cards and may exile one nonland card (a
land is refused); the rest go to the bottom, and the exiled card is then
offered, staying exiled when it is not cast. An engine seat exiles the
card it casts, the nonland card of the greatest mana value it can cast, or
none. The cards looked at are never named to the table.

Descendants' Path: "At the beginning of your upkeep, reveal the top card of
your library. If it's a creature card that shares a creature type with a
creature you control, you may cast it without paying its mana cost. If you
don't cast it, put it on the bottom of your library."

**Reads.** A creature card sharing a type with a creature its controller
controls (a changeling shares every type) is offered; any other card, a
kindred sorcery and a land among them, goes to the bottom, as does one the
controller declines.

Powerbalance: "Whenever an opponent casts a spell, you may reveal the top
card of your library. If you do, you may cast that card without paying its
mana cost if the two spells have the same mana value."

**Reads.** The human is asked whether to reveal; an engine seat always
does. The opponent's spell is measured on the stack and the revealed card
with X as 0; equal, the card is offered and is cast above the opponent's
spell. Not cast, or not equal, it stays on top of the library.

Mind's Dilation: "Whenever an opponent casts their first spell each turn,
that player exiles the top card of their library. If it's a nonland card,
you may cast it without paying its mana cost."

**Reads.** The caster exiles their own top card; a nonland card is offered
to Mind's Dilation's controller, enters under their control and stays its
owner's. Not cast, or a land, it stays exiled.

Jodah, the Unifier: "Whenever you cast a legendary spell from your hand,
exile cards from the top of your library until you exile a legendary
nonland card with lesser mana value. You may cast that card without paying
its mana cost. Put the rest on the bottom of your library in a random
order."

**Reads.** Only a legendary spell cast from the hand triggers it. Cards
are exiled past legendary lands and legends that cost as much or more; the
legend found is offered, and every other exiled card goes to the bottom.
With none to find, the whole library is exiled and put back.

Silent-Blade Oni: "Whenever this creature deals combat damage to a player,
look at that player's hand. You may cast a spell from among those cards
without paying its mana cost."

**Reads.** The human is shown the whole hand, then offered its spells; an
engine seat casts the one of the greatest mana value it can. The spell is
cast from that player's hand (no cast from exile, none from the caster's
own hand) and stays its owner's; the cards not cast are back in that hand
in their places, and the table's log names none of them.

Gríma, Saruman's Footman: "Whenever Gríma deals combat damage to a player,
that player exiles cards from the top of their library until they exile an
instant or sorcery card. You may cast that card without paying its mana
cost. Then that player puts the exiled cards that weren't cast this way on
the bottom of their library in a random order."

**Reads.** The damaged player's library is exiled down to its first
instant or sorcery, which Gríma's controller may cast; every other exiled
card goes to the bottom of the damaged player's library.

Geode Golem: "Whenever this creature deals combat damage to a player, you
may cast your commander from the command zone without paying its mana
cost."

**Reads.** Each commander waiting in the command zone is offered. Its mana
cost is waived and its commander tax, an additional cost (CR 903.8), is
still paid, and the cast counts toward the tax; an engine seat that cannot
pay the tax leaves its commander where it is.

Two trigger conditions are now read: "a spell from your hand" and "a
legendary spell" narrow every cast trigger that prints them (Reki, the
History of Kamigawa no longer draws for a nonlegendary spell). An engine
seat casts a free counterspell only at an opponent's spell, never at its
own and never with no spell on the stack, in every cast window. A
commander cast for free from the command zone pays its tax on the engine
seat's path too.

**Validation.** 69 focused tests at the three engine seats and the
human's:
- each of the ten effects reads as one search, on the trigger whose event
  it needs;
- Malcolm: the fourth counter, the biggest spell discarded and cast from
  the graveyard; three counters cast nothing; the human's discard, then a
  sorcery cast in the combat damage step or left; a land, a one-card hand,
  Blaze with X = 0, Malcolm gone before it resolves;
- Sunbird's Invocation: four cards for a Hill Giant, the Grizzly Bears
  cast, three to the bottom unlisted; the human offered only the spells
  within the cap; Blaze with X = 3; casts from exile, a graveyard and an
  opponent's ignored; a short and an empty library;
- The Key to the Vault: three cards for 3 damage, the Craw Wurm cast, the
  others unnamed; only lands seen; the human's exile pick, a land refused,
  the card cast or left exiled, or none exiled; an unattached Key;
- Descendants' Path: an Elf cast beside Llanowar Elves; a Bear, an Elf
  sorcery and a land to the bottom; a changeling cast; the human declines;
- Powerbalance: Grizzly Bears for Grizzly Bears, cast first; another mana
  value and a land stay on top; X counted for the spell, 0 for the card;
  the human declines to reveal, reveals and casts, reveals and declines;
- Mind's Dilation: the opponent's Craw Wurm cast, their second spell
  ignored; a land stays exiled; the human casts or leaves the Lightning
  Bolt, which goes to its owner's graveyard;
- Jodah: Isamaru found past Eiganjo Castle and Jedit Ojanen; nonlegendary,
  exile-cast and opposing spells ignored; nothing to find; Reki draws for
  a legendary spell and not for a Hill Giant;
- Silent-Blade Oni: the Craw Wurm cast from the opponent's hand, the hand
  restored and unnamed; lands, a Counterspell with nothing to counter, an
  empty hand, a player who has left; the human's look, window and decline;
- Gríma: the Divination cast and two cards to the damaged player's bottom;
  no instant or sorcery; a Lightning Bolt aimed; the human declines;
- Geode Golem: the commander cast for nothing, then for {2}; a tax it
  cannot pay; a commander already on the battlefield; two commanders
  offered to the human;
- an engine seat counters an opponent's spell with a revealed Counterspell
  and never its own.

The browser drive `scripts/drive-keywords-529-538.mjs` (scenario
`keywords-529-538`) adds five flows: Malcolm's fourth counter, where the
human draws Craw Wurm, discards it and casts it from their graveyard; The
Key to the Vault, where they look at Forest and Hill Giant, the land is
refused, and the Giant is exiled and cast; Powerbalance, where they choose
to reveal and cast their Grizzly Bears above AI's; Silent-Blade Oni, where
they look at AI's hand and cast its Hill Giant, the Forest and Lightning
Bolt going back unnamed; and Geode Golem, where they cast Jasmine Boreal
from the command zone for its {2} tax alone.

The full suite passes 18,179 tests plus one expected failure across 1,093
files. A fresh four-seat Practice game finishes in 180 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,875 to 2,880 executable
buckets and from 5,673 to 5,681 served rows (Malcolm, Alluring Scoundrel,
Sunbird's Invocation, The Key to the Vault, Descendants' Path, Powerbalance,
Mind's Dilation, Jodah, the Unifier, Silent-Blade Oni, Gríma, Saruman's
Footman, Geode Golem); the fixed top 1,000, the presets and the supplied
corpus are unchanged. The top 5,000 goes from 4,590 to 4,597 executable
buckets and from 9,280 to 9,290 served rows.

This is the third of ten clusters toward 0.94.0. Arbitrary valid Commander
deck support remains in progress.
