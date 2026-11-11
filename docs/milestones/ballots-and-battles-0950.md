# 0.95.0 — Ballots and Battles

Ten Commander rules clusters serve rows that did nothing before, each a family
of cards that share one mechanism. The first five families come from the 5,000
most-played cards. The last five are the double-faced cards, across every
Commander-legal card, whose other face the engine could not reach.

## 539 — Votes, and a choice for each player

**Wheel of Misfortune**, **Seize the Spotlight**, **Expropriate**, **Master of
Ceremonies**, **Selective Obliteration**, **Council's Judgment**, **Prisoner's
Dilemma**, **Minds Aglow**, **Selvala's Stampede**, **Consuming Tide**,
**Tivit, Seller of Secrets** and **Collective Voyage** ask each player, or
each opponent, in turn for a vote, a secret number or word, a color, a
permanent or an amount of mana, and act on the tally. A vote is public as it
is cast; a secret choice is asked of the human before any engine seat has
chosen and revealed with the rest. Tivit's controller votes twice in any vote.

## 540 — Auras and Equipment that move

**Mantle of the Ancients**, **Ardenn, Intrepid Archaeologist**, **Sunforger**,
**Akiri, Fearless Voyager**, **Halvar, God of Battle**, **Armored Skyhunter**,
**Zack Fair**, **Strong Back**, **Inventory Management**, **Blacksmith's
Talent**, **Gilgamesh, Master-at-Arms** and **Kellan, the Fae-Blooded** return
Auras and Equipment from a graveyard or dig them off a library and attach
them, move them at combat or as a spell resolves, unattach them as a cost or
an effect, and discount or count what is attached. An attachment that would be
illegal does not happen. Toralf's Hammer still refuses.

## 541 — Cards that turn over

**Ojer Axonil // Temple of Power**, **Brass's Tunnel-Grinder**, **Thousand
Moons Smithy**, **Jin-Gitaxias // The Great Synthesis**, **Journey to
Eternity**, **The Emperor of Palamecia** and **Cryptolith Fragment** turn over
under their printed conditions, and their back faces then play. Mana remembers
the permanent that produced it for Tecutlan and Barracks of the Thousand.

## 542 — Extra phases, ended turns and untap limits

**Sphinx of the Second Sun** and **Shadow of the Second Sun** add a second
beginning phase and **Paradox Haze** a second upkeep. **Sundial of the
Infinite** ends the turn on the spot. **Winter Orb** and **Winter Moon** let
each untap step untap a single land, chosen by its controller. **Bumi,
Unleashed** and **Illusionist's Gambit** add a combat phase with rules of its
own, **Ichormoon Gauntlet** gives planeswalkers two loyalty abilities, and
**The Millennium Calendar** counts what untaps. Emrakul, the Promised End
still refuses: no seat can yet take another player's turn.

## 543 — Ultimates, emblems and a second loyalty activation

Planeswalker ultimates resolve at the table: **Tezzeret, Cruel Captain**'s
Robot emblem, **Wrenn and Realmbreaker**'s graveyard plays, **Liliana of the
Veil**'s two piles, **Teferi, Temporal Pilgrim**'s reset, **Ugin, Eye of the
Storms**' free colorless casts, and abilities of **Tamiyo, Field Researcher**,
**Tezzeret, Master of the Bridge**, **Dihada, Binder of Wills**, **Tevesh
Szat, Doom of Fools**, **Sorin, Imperious Bloodlord** and **Tezzeret, Betrayer
of Flesh**. **Oath of Teferi** and **The Chain Veil** give a planeswalker more
than one loyalty activation a turn.

## 544 — Under siege

The game has battles. All thirty-six Sieges — **Invasion of Ikoria**,
**Invasion of Zendikar** and the rest — enter with their defense under a
protector their controller names, are attacked like a player and blocked for
by their protector, and when the last defense counter is removed are exiled
and cast as their other face without paying its mana cost. Twelve Sieges'
enters triggers and thirteen back-face lines still refuse.

## 545 — Craft, and what it was crafted with

Craft works on all twenty-four cards that print it (**Tithing Blade**, **The
Enigma Jewel**, **Altar of the Wretched**): the permanent and its materials,
picked from the battlefield and the graveyard in one picker, are exiled as the
cost and the card returns with its back face up. Four back faces read what
they were crafted with.

## 546 — Flipped for good, and prepared

Eighteen Kamigawa flip cards (**Budoka Gardener**, **Rune-Tail, Kitsune
Ascendant**, **Nezumi Graverobber**) turn upside down for good when their
condition is met, and sixteen creatures become prepared and offer a copy of
the spell on their other face (**Stensian Sanguinist**, **Emeritus of
Truce**). **Henrika Domnathi** transforms.

## 547 — Gone, and back with the other face up

Twenty-three double-faced cards leave the battlefield and return transformed:
creatures that become planeswalkers (**Sorin of House Markov**, **Ajani,
Nacatl Pariah**, **Liliana, Heretical Healer**, **Grist, Voracious Larva**,
**Jace, Vryn's Prodigy**, **Ral, Monsoon Mage**), **Ojer Pakpatiq** and other
cards that return transformed when they die, and four that return by a coin
flip, a flashback, a fight or a sacrifice. Chandra, Fire of Kaladesh still
refuses.

## 548 — Transforming in place

Thirty-five double-faced permanents turn over in place when their printed
condition is met — a count, an offer, a payment, coven, a loyalty ability or
the next upkeep — and their back faces then play: **Sephiroth, Fabled
SOLDIER**, who gives his emblem as he transforms, **Aang, at the Crossroads**,
**The Everflowing Well**, **Archangel Avacyn**, **Wedding Announcement**,
**Arlinn Kord**. Nineteen more, such as Delver of Secrets and Azor's Gateway,
still refuse.

## Every seat

Each mechanic works for the human and the model seats. The practice AI uses
them too, by simple policies: it votes and chooses by a stated rule for each
card, dresses its best creature, names the opponent least able to block as a
Siege's protector and attacks its own Siege with creatures it holds back,
crafts with the materials it misses least, and untaps its most valuable land
under Winter Orb. It never ends its turn with the Sundial, and does not
activate Sunforger, Akiri, Zack Fair or Golden Guardian on its own.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's. The browser driver `scripts/drive-keywords-539-548.mjs` (scenario
`keywords-539-548`) plays 38 flows through the table, and the 53 flows of the
previous batch still pass. Every cluster's fresh four-seat Practice game
finished with zero stalls or validator refusals.

The full suite passes 19,510 tests plus one expected failure across 1,110
files. Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.94.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,890 → 2,901 of 3,000 | 5,701 → 5,738 of 5,888 |
| Presets | 547/553, unchanged | 988/993, unchanged |
| Supplied corpus | 305 → 306 of 310 | 562 → 570 of 583 |

Of the 31 buckets this batch made executable in the top 5,000, 11 rank inside
the top 3,000; the top 5,000 goes from 4,610 to 4,641 executable buckets and
from 9,315 to 9,437 served rows.

Over every Commander-legal card (32,642), executable cards go from 22,103 to
22,285 and served rows from 41,882 to 42,561 of 58,638; 312 cards gained a
served row or became executable, and none lost one. Since 0.93.1 that is
21,630 to 22,285 executable cards.

Several existing misreadings were corrected on the way: "Destroy all
nonlegendary creatures" spared only changelings; "a creature dealt damage by
this creature this turn dies" fired on any death; a hand put of "a Vampire
creature card" took any permanent (Goblin Lackey); "permanent cards" in a
graveyard counted instants and sorceries; and a search by color ignored the
color in the human's search window.

## Remaining scope

Not yet served, among others:
- mutate, and the newest sets' keywords (sneak, teamwork, web-slinging,
  increment, storied, paradigm);
- controlling another player's turn (Emrakul, the Promised End);
- blocking an additional creature (Brave the Sands);
- Invasion of Ikoria's search and Zilortha's damage assignment;
- haunt, ripple, recover, epic, provoke and amplify.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with ten clusters per release, starting with 549–558.
