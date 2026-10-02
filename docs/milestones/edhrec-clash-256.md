# EDHREC cluster 256 — clash

One mechanic, on 29 Commander-legal cards: "Clash with an opponent. (Each
clashing player reveals the top card of their library, then puts that card
on the top or bottom. A player wins if their card had a higher mana value.)"
Most clash cards follow it with "If you win, …". Before this cluster, two
clash cards counted as working.

**The clash.** A clash is now one instruction (`engine/clash.js` and the
mutation it drives):
- Its opponent is the one the text names (Marvo, Deep Operative's
  "defending player"), else the next live opponent in turn order. Nobody is
  asked to pick, so no seat can read anything into the pick.
- Both players reveal the top card of their library, and the log names
  both cards and their mana values. The clash's controller wins only with
  the higher mana value; a player with an empty library reveals nothing,
  which has no mana value. A tie is not a win.
- Each player then keeps their card on top or puts it on the bottom. A
  human is asked ("Keep it on top" or "Put it on the bottom"), and the
  rest of the effect waits for the answer. An engine seat keeps a land
  while it has fewer than five, keeps a spell it could cast within a turn
  (mana value at most its lands plus one), and puts anything else on the
  bottom.

**"If you win, …"** reads the clash just made. It is checked as the
instruction is carried out, after the clash, not when the spell's
instructions are first laid out. The engine now serves:
- Paperfin Rascal's +1/+1 counter, and the other creatures whose entry or
  attack clashes;
- Research the Deep's "return Research the Deep to its owner's hand": a
  spell that returns itself goes to its owner's hand instead of the
  graveyard, once it has finished resolving;
- the clash spells whose win adds a plain instruction (Recross the Paths,
  Spring Cleaning, Gilt-Leaf Ambush, Titan's Revenge, Release the Ants).

**"Whenever you win a clash"** is a trigger. Marvo, Deep Operative clashes
with the player it attacks, and its trigger goes on the stack only on a
win.

Revive the Fallen's "Return target creature card from a graveyard to its
owner's hand" had been read as returning a creature from the battlefield.
That sentence is now refused instead.

**Validation.** 7 focused tests:
- the reads, with the refused graveyard return;
- Paperfin Rascal at three engine seats: a win, a loss and a tie;
- Research the Deep, won and lost, and the engine seat's top-or-bottom
  choice;
- a human's top-or-bottom choice, with "If you win" waiting for it;
- Marvo's defending-player clash and its win trigger.

The browser drive casts Research the Deep, wins with Shivan Dragon, puts
the Dragon on the bottom from the Clash choice and finds Research the Deep
back in hand.

The full suite passes 14,214 tests plus one expected failure across 813
files. A fresh four-seat Practice game finishes in 104 seconds with zero
stalls or validator refusals.

Coverage has no regressions, and the top 3,000 is unchanged (2,678
executable buckets; no clash card is in it). Measured on their own, 13 of
the 29 clash cards execute (2 before), with 19 of 36 rows served (7
before).

Not yet served:
- Hoarder's Greed's "repeat this process";
- the win riders that point at another object: Broken Ambitions' mill,
  Scattering Stroke's delayed mana, Whirlpool Whelm's "instead", Lash
  Out's damage to that creature's controller, Fire Juggler's damage to its
  blockers, Fistful of Force's additional pump, Weed Strangle's life by
  toughness and Pollen Lullaby's untap lock;
- "Otherwise, …" after a clash (Captivating Glance, Pulling Teeth);
- Ringskipper's return from the graveyard, Woodland Guidance's Forest
  untap, Sentry Oak's pump and lost defender, and Redeem the Lost's color
  choice;
- Marvo's free cast after its draw.

This is the third cluster toward 0.55.0. Arbitrary valid Commander deck
support remains in progress.
