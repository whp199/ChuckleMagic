# EDHREC: targeted recursion spells

Noxious Revival and Unearth announce graveyard targets before payment and priority, track the target's visit to the graveyard, and recheck legality on resolution. Noxious Revival accepts any card in a live player's graveyard and puts it on its owner's library. Unearth admits only its controller's creature cards with mana value three or less, while retaining its separate cycling ability. Copies and flashback retain their normal disposal rules.

Twenty-three new tests cover all seats' AI payments, Phyrexian life payment, target filters, ownership, exile and return responses, counters, retargeted copies, flashback, and refusing unknown sibling instructions. Browser controls verify both spells, explicit payment of two life, a captured announced target, the bounded graveyard picker, and cycling. Full suite: 9,368 passing tests plus one expected failure; lint/build pass with two standing hook warnings.

The fixed top-1000 audit now has 856 executable card buckets and 1,516/1,772 served effect rows; 213 cards have unserved rows. The bucket and row measures are distinct, and neither alone certifies that every interaction works. Release remains pending the remaining mechanisms and behavior checks.
