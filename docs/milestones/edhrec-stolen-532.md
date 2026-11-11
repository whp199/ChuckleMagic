# EDHREC cluster 532 — Other players' cards, played from exile

Eleven cards that exile cards — most of them an opponent's — and let a
player play or cast them for a while. The card stays in its owner's exile,
is cast by the player its permission names, enters under that player's
control and goes to its owner's graveyard afterwards; a stolen land uses
that player's land drop.

Grenzo, Havoc Raiser: "Whenever a creature you control deals combat damage
to a player, choose one — • Goad target creature that player controls.
• Exile the top card of that player's library. Until end of turn, you may
cast that card and you may spend mana as though it were mana of any color
to cast that spell."

**Reads.** The mode is chosen as the trigger is put on the stack, and the
goad's target with it: only a creature of the player the damage hit. The
exile takes that player's top card and its controller may cast it this turn
with mana of any color (a land is never stamped); the window closes with
the turn. An engine seat goads when that player has a creature and exiles
otherwise.

Nashi, Moon Sage's Scion: "Whenever Nashi deals combat damage to a player,
exile the top card of each player's library. Until end of turn, you may
play one of those cards. If you cast a spell this way, pay life equal to
its mana value rather than paying its mana cost."

**Reads.** Every player's top card is exiled, its controller's own
included, and one play is shared between them: once one leaves exile the
others may no longer be played. A spell is cast for no mana and for life
equal to its mana value, charged with the cast's other costs and refused
when the life is not there; a land is played as a land. An engine seat pays
the life only while 10 life remain after it.

Party Thrasher: "At the beginning of your first main phase, you may discard
a card. If you do, exile the top two cards of your library, then choose one
of them. You may play that card this turn."

**Reads.** The discard is a pay gate; paid, the top two cards are exiled
and their controller chooses one, which alone may be played this turn. The
human discards, then picks among the two exiled cards; an engine seat keeps
the most expensive spell its lands can pay for, else a land while its land
drop is open, and does not discard into an empty library.

Dragonhawk, Fate's Tempest: "Whenever Dragonhawk enters or attacks, exile
the top X cards of your library, where X is the number of creatures you
control with power 4 or greater. You may play those cards until your next
end step. At the beginning of your next end step, Dragonhawk deals 2
damage to each opponent for each of those cards that are still exiled."

**Reads.** X is counted as the trigger resolves. The cards of each
resolution are linked to it: they may be played until their controller's
next end step begins, and that end step's delayed trigger deals 2 damage to
each opponent for each of them still exiled — by Dragonhawk as it last
existed, if it has left. The cards stay exiled.

Gonti, Night Minister: "Whenever a creature deals combat damage to one of
your opponents, its controller looks at the top card of that opponent's
library and exiles it face down. They may play that card for as long as it
remains exiled. Mana of any type can be spent to cast a spell this way."

**Reads.** Any player's creature triggers it, and the permission is that
creature's controller's, not Gonti's. The card is exiled face down: only
the player who may play it sees it — in their hand fan, their view of the
pile, an engine seat's own prompt — every other seat sees a face-down card,
and no log line names it until it is played. It is cast face up, with mana
of any type.

Mnemonic Betrayal: "Exile all opponents' graveyards. You may cast spells
from among those cards this turn, and mana of any type can be spent to cast
them. At the beginning of the next end step, if any of those cards remain
exiled, return them to their owners' graveyards."

**Reads.** Each opponent's graveyard is exiled, every spell in it stamped
for the caster for this turn, and the cards linked to the spell: at the
next end step those still exiled return to their owners' graveyards, and
with none left the trigger is not put on the stack. An engine seat holds it
while no opponent's graveyard holds a spell.

Tinybones, the Pickpocket: "Whenever Tinybones deals combat damage to a
player, you may cast target nonland permanent card from that player's
graveyard, and mana of any type can be spent to cast that spell."

**Reads.** The target is a nonland permanent card in the damaged player's
graveyard, chosen as the trigger is put on the stack; as it resolves its
controller may cast that card from there for its mana cost, with mana of
any type. An engine seat aims at the card it can pay for and casts it.

Tinybones, Bauble Burglar: "Whenever an opponent discards a card, exile it
from their graveyard with a stash counter on it." and "During your turn,
you may play cards you don't own with stash counters on them from exile,
and mana of any type can be spent to cast those spells."

**Reads.** The discarded card is exiled with a stash counter and may be
played by Tinybones's controller in their own turn, lands too, while they
control a permanent with that ability and the counter is on the card. An
engine seat now activates the discard while an opponent holds a card.
Declared limit: the permission names the player whose trigger exiled the
card, so a second player's Bauble Burglar does not open it.

Cunning Rhetoric: "Whenever an opponent attacks you and/or one or more
planeswalkers you control, exile the top card of that player's library.
You may play that card for as long as it remains exiled, and you may spend
mana as though it were mana of any color to cast it."

**Reads.** One trigger per declaration that attacks its controller or a
planeswalker of theirs; the attacking player's top card is exiled and may
be played for as long as it stays exiled, any color paying its colored
mana (a {C} still needs colorless).

Bloodsoaked Insight: "Target opponent exiles the top three cards of their
library. Until the end of your next turn, you may play those cards. If you
cast a spell this way, mana of any type can be spent to cast it."

**Reads.** The opponent is chosen as the spell is cast; their top three
cards may be played by its caster, with mana of any type, until the end of
that player's next turn.

Thief of Sanity: "Whenever this creature deals combat damage to a player,
look at the top three cards of that player's library, exile one of them
face down, then put the rest into their graveyard. You may cast that card
for as long as it remains exiled, and mana of any type can be spent to cast
that spell."

**Reads.** Its controller looks at the damaged player's top three cards and
exiles one face down, seen as Gonti's is; the other two go to that player's
graveyard. The human picks in the look window; an engine seat takes the
most expensive card.

**Validation.** 97 focused tests at the three engine seats and the human's:
- Grenzo: the two modes read; an engine seat exiles and casts a Lightning
  Bolt with a Forest, which goes to its owner's graveyard; a stolen Hill
  Giant enters under its control; it goads only the damaged player's
  creature; the human is asked the mode, then only that player's creatures;
- Nashi: four cards, one play; the Bolt cast for 1 life and no mana; a
  stolen land played; no cast at 13 life for a 4-drop; 3 life cannot pay 4;
- Party Thrasher: the gate and its payoff read; the Bolt kept over a Giant
  the seat cannot pay for; the human's discard, then the choice of one of
  the two exiled cards;
- Dragonhawk: two cards exiled beside a Craw Wurm, one played, 2 damage to
  each opponent for the other at its own end step and at no other; a second
  resolution keeps its own cards; the damage is dealt with Dragonhawk gone;
- Gonti: another seat's creature gives that seat the face-down card; only
  its holder's prompt names it; a {C} is paid with a Forest; a stolen land
  is played face up; a hit on Gonti's controller exiles nothing;
- Mnemonic Betrayal: three graveyards exiled, two spells cast, the rest
  returned at the end step; held with nothing to cast; no trigger with no
  card left;
- Tinybones, the Pickpocket: only that player's nonland permanent cards are
  targets; the Giant cast with four Forests, the Sol Ring with one; the
  human's cast window at its mana cost;
- Tinybones, Bauble Burglar: three discards stashed, a land played and a
  Bolt cast; nothing playable in another turn, without Tinybones or without
  the counter;
- Cunning Rhetoric: one trigger for two attackers; an attack on its
  planeswalker alone; none for an attack elsewhere;
- Bloodsoaked Insight: three cards exiled, played this turn and the next,
  the stamp gone after that;
- Thief of Sanity: the pick face down and unnamed, the rest in that
  graveyard; a library of one; the human's pick through the look window.

One older test changed: `impulse-exile-cluster.test.js` pinned Gonti, Night
Minister as refused ("THEY may play that card" names a side we cannot fix);
it now pins the read.

The browser drive `scripts/drive-keywords-529-538.mjs` (scenario
`keywords-529-538`) adds five flows: the human chooses Grenzo's exile,
casts AI's Lightning Bolt from their hand fan with a Forest and it resolves
into AI's graveyard, then is offered only AI's Hill Giant to goad; discards
to Party Thrasher and keeps one of the two cards shown; targets AI's Hill
Giant with Tinybones, the Pickpocket and casts it from AI's graveyard;
exiles a card face down with Thief of Sanity, and sees only a face-down
card where an engine seat holds one; and casts a Hill Giant for 4 life
with Nashi.

The full suite passes 18,276 tests plus one expected failure across 1,094
files. A fresh four-seat Practice game finishes in 152 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,880 to 2,887 executable
buckets and from 5,681 to 5,692 served rows; the supplied corpus goes from 561
to 562 served rows; the fixed top 1,000 and the presets are unchanged. The top
5,000 goes from 4,597 to 4,605 executable buckets and from 9,290 to 9,302
served rows.

This is the fourth of ten clusters toward 0.94.0. Arbitrary valid Commander
deck support remains in progress.
