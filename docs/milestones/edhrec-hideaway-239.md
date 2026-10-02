# EDHREC cluster 239 — hideaway

Fifteen Commander-legal cards print hideaway. Three of the lands (Mosswort
Bridge, Windbrisk Heights and Spinerock Knoll) are top-1,000 cards. Since
0.7.7 the keyword hid a card only when the engine could read the payoff
that gives it back: Mosswort Bridge and Spinerock Knoll, Cemetery
Tampering, Fight Rigging and a few others. The hidden card was exiled face
up, and the log named it.

- **Face down.** The hidden card is now exiled face down. Only the seat
  that hid it can see it: the human's exile pile and zone browser show it
  to them, and an AI's prompt lists it as its own hidden card. Every other
  seat sees a face-down card, and no log line names it until it is played.
  A hidden card that is cast or played turns face up.
- **The other land conditions.** The three remaining lands and Clive's
  Hideaway now read their conditions:
  - Windbrisk Heights: three or more creatures attacked this turn;
  - Shelldock Isle: some library has twenty or fewer cards;
  - Howltooth Hollow: every player's hand is empty;
  - Clive's Hideaway: you control four or more legendary creatures.

  A false condition says so in the log and the card stays hidden.
- **The other payoffs.**
  - Watcher for Tomorrow's leave trigger puts its hidden card into its
    owner's hand, without naming it.
  - Evercoat Ursine's "Hideaway 3, hideaway 3" is two hideaway triggers.
    Its combat-damage trigger, which fires only while it has hidden cards,
    lets its controller play one of them; the other stays hidden once one
    is played.
  - Smuggler's Buggy casts its hidden card while its combat-damage trigger
    resolves (the human picks or declines). If the card was cast, the
    Vehicle returns to its owner's hand. A hidden land cannot be cast, so
    it stays.
  - Rabble Rousing makes one Citizen per attacking creature, and plays its
    card once you control ten or more creatures.
  - Collector's Cage plays its card with three or more creatures of
    different powers.
  - Wiretapping now triggers on the first draw of its controller's own
    draw step (the trigger never fired before), and plays its card with
    nine or more cards in hand.
- **The practice AI** activates a hideaway land's payoff in its own main
  phase when the condition holds and the land still has a card hidden.

The play is still a permission until end of turn, the declared limit of
0.7.7: the printed rule plays the card while the ability resolves. Normal
timing applies to the cast, so a sorcery hidden under a land activated on
another player's turn cannot be cast that turn. Smuggler's Buggy is the
exception, cast during the resolution as printed.

Saves keep the link: a scenario capture records which permanent hid each
card, and a reload re-keys it to the permanent's new id.

**Validation.** 15 focused tests:
- every payoff's compiled form;
- the face-down hide at each of the four seats, masked for the others;
- Windbrisk Heights below and at three attackers, and the free Wrath of
  God from exile;
- Shelldock Isle, Howltooth Hollow and Clive's Hideaway, each both ways;
- Watcher for Tomorrow's return to hand;
- Evercoat Ursine's two cards and its one play;
- Smuggler's Buggy at two seats, and with a hidden land;
- Rabble Rousing's Citizens and its ten-creature play;
- Collector's Cage and Wiretapping, both ways;
- Wiretapping's draw-step trigger in a real draw (and not outside the
  draw step, or on a second draw);
- the practice AI's activation, and the mirror swapping the hider.

The browser drive plays Windbrisk Heights from the hand and hides Wrath of
God through the picker, face down and unnamed. A second board, with three
attackers this turn, activates the land from the card menu, casts the Wrath
from the ghost hand for free, and destroys the AI's Serra Angel.
The full suite passes 14,034 tests plus one expected failure across 796
files. A fresh four-seat Practice game finishes in 168 seconds with zero
stalls or validator refusals.

Coverage has no regressions. Windbrisk Heights is now fully served, which
raises the fixed top 1,000 to 1,810/1,822 served rows and the top 3,000 to
5,261/5,911 (executable buckets unchanged: 988 and 2,663). Measured on the
15 hideaway cards, all 15 execute (13 before) and all 45 of their ability
rows are served (27 of 44 before; Evercoat Ursine's double keyword is now
two rows).

Not yet served: the permission window is the turn, not the resolution (see
above); a card hidden by a permanent whose control changed is still seen
only by its first hider.

This is the first cluster toward 0.52.0. Arbitrary valid Commander deck
support remains in progress.
