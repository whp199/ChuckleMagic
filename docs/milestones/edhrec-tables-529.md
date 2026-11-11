# EDHREC cluster 529 — Twenty-sided tables

Delina, Wild Mage: "Whenever Delina attacks, choose target creature you
control, then roll a d20. 1—14 | Create a tapped and attacking token that's
a copy of that creature, except it's not legendary and it has "At end of
combat, exile this token." 15—20 | Create one of those tokens. You may roll
again." Ancient Brass Dragon: "Whenever this creature deals combat damage to
a player, roll a d20. When you do, put any number of target creature cards
with total mana value X or less from graveyards onto the battlefield under
your control, where X is the result." Wand of Wonder: "{4}, {T}: Roll a d20.
Each opponent exiles cards from the top of their library until they exile an
instant or sorcery card, then shuffles the rest into their library. You may
cast up to X instant and/or sorcery spells from among cards exiled this way
without paying their mana costs. 1—9 | X is one. 10—19 | X is two. 20 | X is
three." Ancient Bronze Dragon: "Whenever this creature deals combat damage
to a player, roll a d20. When you do, put X +1/+1 counters on each of up to
two target creatures, where X is the result." Lae'zel's Acrobatics: "Exile
all nontoken creatures you control, then roll a d20. 1—9 | Return those
cards to the battlefield under their owner's control at the beginning of the
next end step. 10—20 | Return those cards to the battlefield under their
owner's control, then exile them again. Return those cards to the
battlefield under their owner's control at the beginning of the next end
step." The Deck of Many Things: "{2}, {T}: Roll a d20 and subtract the number
of cards in your hand. If the result is 0 or less, discard your hand. 1—9 |
Return a card at random from your graveyard to your hand. 10—19 | Draw two
cards. 20 | Put a creature card from any graveyard onto the battlefield
under your control. When that creature dies, its owner loses the game."
Treasure Chest: "{4}, Sacrifice this artifact: Roll a d20. 1 | Trapped! —
You lose 3 life. 2—9 | Create five Treasure tokens. 10—19 | You gain 3 life
and draw three cards. 20 | Search your library for a card. If it's an
artifact card, you may put it onto the battlefield. Otherwise, put that card
into your hand. Then shuffle."

**Reads.** A d20 table was a roll and rows of plain effects (Hoarding Ogre,
Component Pouch). A table is now *staged* when its roll line chooses or does
something first, changes the result before the table is read, or reads an X
its rows define, or when a row is a decision; the staged table has its own
rung, on an ability or as an instant's first paragraph. The roll is made as
it resolves and logged before anything reads it, each roll is its own
"whenever you roll" event, and a table with a row nobody can run still
refuses whole.

Delina's target is aimed as the trigger goes on the stack, a creature its
controller controls; gone or a new object, the trigger does nothing and no
die is thrown. Each roll makes one token, and on 15—20 the human is asked
whether to roll again; an engine seat aims at its creature of the greatest
power and always rolls again. The tokens enter together, tapped and
attacking the player or planeswalker their controller chooses (an engine
seat's: the player Delina attacks), not legendary, and are exiled at end of
combat.

The two Ancient Dragons roll, and their "When you do" is a reflexive
ability put on the stack with the result written in, so its targets are
chosen with the number known. Brass's are any number of creature cards in
any graveyards whose total mana value fits the roll: the human's picker
refuses a card that would pass the total, and an engine seat takes the
greatest mana values that fit; they enter under its controller's control.
Bronze's are up to two creatures, each given that many +1/+1 counters; an
engine seat picks its own two biggest.

Wand of Wonder digs each opponent's library to an instant or sorcery card,
shuffles the cards passed over back, and opens the free-cast window over the
cards found while the ability resolves; the window closes with the Xth cast,
and a card not cast stays exiled. An engine seat rolls it with {4} to spare
and casts the greatest mana values first.

Lae'zel's Acrobatics exiles its caster's nontoken creatures before the roll.
On 1—9 each returns under its owner's control at the beginning of the next
end step; on 10—20 they return at once and are exiled again in the same
resolution, two entries, then return at that end step. An engine seat holds
it in its own main phase and casts it in response to an opponent's spell
that destroys or exiles its nontoken creatures, one it is aimed at or all of
them.

The Deck of Many Things counts the hand as it resolves and takes it off the
roll; 0 or less discards the hand and reads no row. The 1—9 returns any
card at random, and the 20's creature card is chosen as it resolves, by the
human from every graveyard or the greatest mana value for an engine seat.
When that creature dies its owner loses the game: a delayed trigger of the
Deck's controller on that object, gone if it leaves the battlefield any
other way. A table's row is no longer read as a death trigger of its
permanent (the Deck woke at every creature's death). An engine seat rolls
it only with at most one card in hand.

Treasure Chest's flavour word is no part of its 1. On the 20 the human finds
a card, which must be found, and is asked where an artifact goes; an engine
seat finds by its search policy and puts an artifact onto the battlefield.
A card put into a hand is not named in the log. An engine seat opens the
Chest whenever it has {4} to spare.

Wyll's Reversal is left refusing: its roll adds a power to a spell aimed at
the stack, and its 15+ row copies a spell or an ability with new targets for
the copy after re-aiming the original, more than this cluster's rung reaches.

**Validation.** 58 focused tests at the three engine seats and the human's:
- Delina: the roll line with its target and both rows read; three rolls
  (17, 20, 3) make three Craw Wurm tokens attacking beside her, exiled at
  end of combat, and a Brazen Dwarf hears three rolls; a legend's copy is not
  legendary; the human aims it, is asked after a 15 and a 20, then whom each
  token attacks; a target gone, or a new object, throws no die;
- Ancient Brass Dragon: a 9 takes a Craw Wurm, Grizzly Bears, Llanowar Elves
  and Ornithopter from three graveyards; a target gone from its graveyard
  leaves the rest; the human is refused a total over 9 and may choose none;
- Wand of Wonder: on a 12 an engine seat casts a Divination and a Shock for
  nothing, a library with no such card shuffled back; on a 5 it casts only
  the greater; the human's window closes when finished, or on the first cast
  when X is one;
- Ancient Bronze Dragon: twelve counters on each of an engine seat's two
  biggest creatures; a target gone gets none; the human picks any two, or none;
- Lae'zel's Acrobatics: held in the main phase and cast in response to a
  Wrath of God, a Murder or a Swords to Plowshares, not a Lightning Bolt at
  the face; on a 3 the creatures sit the Wrath out and return at the end
  step; on a 15 an Elvish Visionary draws twice; a stolen creature returns
  to its owner;
- The Deck of Many Things: rolled with an empty hand, not with three cards;
  a 7, a 14, and a 2 with three cards in hand (−1, the hand discarded); the
  20's creature dies and its owner leaves the game; exiled, or bounced and
  replayed, nobody does; no other death wakes the Deck;
- Treasure Chest: a 1, a 7 and a 15; on a 20 an engine seat puts Sol Ring
  onto the battlefield or a Craw Wurm into its hand unnamed; the human finds
  Sol Ring and chooses the battlefield or the hand, and a creature card asks
  nothing more;
- the tables that stay refused: a row nobody reads, "one of those tokens"
  under no token row, an "X is" or a "those cards" row under a plain roll.

The browser drive `scripts/drive-keywords-529-538.mjs` (scenario
`keywords-529-538`) has four flows: the human attacks with Delina, aims the
trigger at their Craw Wurm, rolls a 17, rolls again for a 4 and names AI for
each of the two tokens, which are exiled at end of combat; Ancient Brass
Dragon's combat damage rolls a 9 and the picker refuses AI's Hill Giant on
top of its Craw Wurm; Treasure Chest's 20 finds Sol Ring and puts it onto
the battlefield; The Deck of Many Things' 20 takes AI's Craw Wurm.

The full suite passes 18,031 tests plus one expected failure across 1,091
files. A fresh four-seat Practice game finishes in 128 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,863 to 2,868 executable
buckets and from 5,654 to 5,666 served rows; the supplied corpus goes from 304
to 305 executable buckets and from 560 to 561 served rows; the fixed top 1,000
and the presets are unchanged. The top 5,000 goes from 4,574 to 4,581
executable buckets and from 9,250 to 9,271 served rows.

This is the first of ten clusters toward 0.94.0. Arbitrary valid Commander
deck support remains in progress.
