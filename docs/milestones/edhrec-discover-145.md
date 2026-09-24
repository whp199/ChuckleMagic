# EDHREC cluster 145 — discover and granted cascade

Discover N (CR 701.57): exile cards from the top of your library until you
exile a nonland card with mana value N or less; you may cast it without
paying its mana cost, and if you don't, it goes into your hand; the rest go
to the bottom in a random order. Chimil, the Inner Sun, Trumpeting
Carnosaur, Hit the Mother Lode, Monstrous Vortex, Pantlaza, Sun-Favored,
Quintorius Kand's −3 and Buried Treasure; and the cascade Imoti, Celebrant
of Bounty and Zhulodok, Void Gorger grant.

## Discover

Cascade's walk with the limit inclusive (`engine/discover.js`): the same
free-cast window, so the practice seat casts the card when it can (and it
goes to its hand when it cannot), and the human chooses between casting it
free and putting it into their hand. N is printed, or read off the event:
Monstrous Vortex's cast creature spell's mana value, Pantlaza's entering
Dinosaur's toughness as it is now (counters and anthems), or as it last
existed. A trigger, an activated ability (Quintorius Kand's −3, Buried
Treasure from the graveyard) and a spell or its copy discover alike.

Pantlaza: every Dinosaur triggers, and "Do this only once each turn" limits
the discover, spent only when one is taken. The once belongs to the object
that triggered: its other triggers still waiting keep it if Pantlaza leaves.
The human is asked the "you may"; the practice seat takes it unless a larger
discover from the same Pantlaza still waits below.

Hit the Mother Lode discovers 10, and "if the discovered card's mana value is
less than 10" makes that many tapped Treasures less, whether the card was
cast or put into the hand; the sorcery goes to the graveyard when the window
closes. The mana value is the card's as it was exiled (a split card's
combined, an adventurer's creature face), whichever half is then cast — its
last known information in exile (CR 608.2h); the rulings do not say
otherwise. The Treasures come after the discover, as the rulings say.

## Granted cascade

"Spells you cast with mana value 6 or greater have cascade." (Imoti) and
"Colorless spells you cast from your hand with mana value 7 or greater have
"Cascade, cascade."" (Zhulodok) are counted as the spell is cast, beside the
spell's own cascade: Zhulodok's two for a colorless spell from the hand, none
from a graveyard or for a coloured spell.

## Also

- "Whenever you cast a creature spell with power 5 or greater" (Monstrous
  Vortex) reads the spell's power: a 4/4 cast free off the discover does not
  trigger it again. The same gate reads "with mana value N or greater", "N or
  less" and a list, "with mana value 4, 5, or 6" (Kozilek's and Sarkhan's
  Unsealing, whose list had been cut at its first comma).
- "When this enchantment enters and whenever you cast a spell with mana value
  5 or greater" (Up the Beanstalk) is one trigger on two events: its own
  entry, and its controller's spells of mana value 5 or more.
- "Whenever you cast a permanent spell" observes only spells of a permanent
  type (it had observed every spell).
- "Whenever Pantlaza or another Dinosaur you control enters": a card's own
  name beside "another <type>" is the card (it had been read only as "this
  creature").
- The audit counts a card whose only lines are keywords and cascade grants
  (Imoti, Zhulodok, and Wild-Magic Sorcerer's "The first spell you cast from
  exile each turn has cascade", which had been served and scored silent).

## The three seats

- The human's window offers "Cast <card> without paying its mana cost" and
  "Put <card> into your hand"; Pantlaza's "you may discover N" is asked first
  ("Discover N" or "Decline").
- The practice seat and a model seat are answered by the engine, as cascade
  is: it casts the card when it can, and puts it into the hand otherwise.

## Not done

- Brass's Tunnel-Grinder // Tecutlan (mana produced by a permanent) and Rain
  of Riches (mana from a Treasure spent to cast): the trigger is not read,
  so its discover is the enactor's.
- Digsite Conservator's "you may pay {4}. If you do, discover 4.": the pay
  gate pays before the discover rung could open its window, so the trigger
  is refused whole rather than paying into nothing.

## The review

Two reviewers (the engine and the audit; the seats and the live paths)
found:

- Pantlaza's once a turn limiting the trigger instead of the discover (a
  second Dinosaur never triggered), its "you may" taken for the human, the
  practice seat spending the once on a smaller discover while a larger one
  waited, and the once lost when Pantlaza left with triggers still waiting;
- Pantlaza's X read off the printed toughness, not the Dinosaur as it is;
- a copy of Hit the Mother Lode doing nothing;
- Tecutlan's discover firing on every permanent spell (its "using mana
  produced by Tecutlan" unread);
- the human's decline of the cast window, and the automatic answer, not
  waking the AI seats' queue;
- Digsite Conservator's pay gate paying {4} into a discover the gate cannot
  deliver, and the audit crediting it;
- routing the cast qualifiers through the matcher silencing Up the
  Beanstalk's cast half (a compound the matcher did not know) and stacking
  Kozilek's Unsealing's misread "mana value 4" line on every creature spell;
- an activated discover (Quintorius Kand, Buried Treasure) reading as success
  and doing nothing;
- the statics computed on every cast for the cascade grants, the Treasures
  made without the resolution's context, and the colourless test ignoring
  colour-setting effects.

All are fixed, Digsite by refusing it whole (above); each has a test
except the last item's three, which change cost and context rather than
what happens.

## Validation

The live top 3,000 reads 2,426/3,000 and 4,786/5,933 (+8 cards, +6 rows; the
two cascade grants became properties); the fixed top 1,000 gains Chimil
(978/1,000, 1,784/1,825); the supplied corpus is unchanged; a preset gains
Wild-Magic Sorcerer. Three scenes were driven through the table
(`scripts/drive-discover-145.mjs`): Trumpeting Carnosaur's discover with the
found card put into the hand, Hit the Mother Lode casting its found card free
beside nine tapped Treasures, and Pantlaza asking the human for Regisaur
Alpha and its Dinosaur token — one declined, one taken. 12,379 passing tests
plus one expected failure across 670 files. Four-seat Practice pods passed
in 139 s, 81 s and 132 s before the review fixes and in 96 s, 145 s and
61 s after them, with no stalls, refusals or fallbacks.
