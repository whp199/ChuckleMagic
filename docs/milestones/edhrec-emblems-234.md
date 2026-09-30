# EDHREC cluster 234 — emblem triggers

Eighty-three Commander-legal cards give their controller an emblem, mostly as
a planeswalker's ultimate. Since cluster 143 an emblem with a quoted ability
is kept in the game as a source the statics and the event bus read. The
compiler took only two trigger shapes, though: "whenever you cast a spell"
and "whenever a creature dies". Every other emblem trigger stayed unread,
so the ultimate itself was dead.

Each shape below was measured through the bus with an emblem in play, and
now compiles:
- the steps: "At the beginning of your end step", "combat on your turn",
  "your upkeep", "your draw step", "each upkeep", "each end step", and
  "each opponent's upkeep" or "end step" (Kiora, the Crashing Wave's 9/9
  Kraken, Basri Ket's Soldiers, Sorin, Solemn Visitor's edict, Tezzeret,
  Artifice Master's search);
- typed casts: "Whenever you cast a creature / noncreature / instant or
  sorcery / creature or planeswalker spell", "an Elf spell", and "Whenever a
  player casts a spell" (Kaito, Cunning Infiltrator's Ninjas);
- "Whenever a creature, artifact, enchantment or land you control enters",
  and a basic land type ("a Mountain", Koth, Fire of Resistance);
- "Whenever you draw a card" (Teferi, Hero of Dominaria) and "Whenever you
  gain life" (Professor Dellian Fel).

"It gains haste until end of turn", said of a spell (Tyvar Kell's emblem on an
Elf spell), now gives the creature it becomes haste that turn.

The practice AI takes an emblem ultimate as soon as the walker has the
loyalty, even when that spends the walker: the emblem outlives it.

**Validation.** 16 focused tests:
- the served shapes, and "becomes tapped" still refused;
- Kiora's end-step Kraken at each of the four seats, and none on another
  player's end step;
- Nissa, Vital Force's land draw at each seat;
- Kaito's Ninjas, Sorin's edict (opponents only), Tyvar's draw and haste,
  Professor Dellian Fel's drain and Koth's Mountain damage;
- each step and enter shape firing for the seats it names, and only those;
- the practice AI's ultimate.

The browser drive activates Kiora, the Crashing Wave's −5 from the card menu:
her emblem shows on the scoreboard, and at the player's end step a 9/9 Kraken
arrives. The full suite passes 13,509 tests plus one expected failure across
761 files. A fresh four-seat Practice game finishes in 120 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The walkers these shapes serve rank below the
audited top 3,000, so those numbers do not move. Measured on the 83 emblem
cards, 19 walkers gain their emblem row (130 → 149 of 300 served rows;
executable cards 65 → 70).

Not yet served:
- "Whenever an artifact you control becomes tapped" (Tezzeret, Betrayer of
  Flesh): the tapped-trigger collector reads permanents only;
- "Whenever a creature you control deals combat damage to a player" (Vraska,
  Golgari Queen; Kaito Shizuki), and emblem effects the compiler does not
  read (Liliana, the Last Hope's X Zombies);
- activated emblems (Karn, Living Legacy; Ob Nixilis of the Black Oath);
- the static and permission emblems, which are cluster 235.

This is the first cluster toward 0.50.0. Arbitrary valid Commander deck
support remains in progress.
