# EDHREC cluster 295 — discard batches and the next end step

"Whenever you discard one or more cards" triggers once for each discard,
however many cards it discards; the engine only had a discard event per
card, and these were dead:
- Inti, Seneschal of the Sun: "Whenever you discard one or more cards,
  exile the top card of your library. You may play that card until your
  next end step.";
- Magmakin Artillerist: "Whenever you discard one or more cards, this
  creature deals that much damage to each opponent.";
- Cryptcaller Chariot: "Whenever you discard one or more cards, create that
  many tapped 2/2 black Zombie creature tokens."

And "until your next end step" was an unread window:
- Haste Magic: "Target creature gets +3/+1 and gains haste until end of
  turn. Exile the top card of your library. You may play it until your next
  end step."

**A discard.** Each discard instruction (a spell's, an ability's or a cost's,
the cleanup step's, a human's pick as well as an engine seat's) is one event
for each player who discarded, carrying how many cards they discarded:
"that much" and "that many" read it. "Whenever you discard a card" still
triggers for each card.

**The next end step.** "Until your next end step" closes as its player's
next end step begins: this turn's when it is their turn and the end step has
not begun, else their next turn's.

**Validation.** 16 focused tests:
- the reads;
- at three engine seats: Faithless Looting's two discards triggering
  Magmakin Artillerist once, for 2 to each opponent, and Cryptcaller
  Chariot's two tapped Zombies;
- at three engine seats: Inti's batch exiling one card, playable until its
  controller's end step begins;
- at three engine seats: Haste Magic's +3/+1 and haste, its card playable
  through another seat's end step when cast on that seat's turn, and closed
  as its caster's own end step begins when cast on their turn.

The browser drive `scripts/drive-keywords-294-298.mjs` adds two flows:
- the human's Faithless Looting discards two cards in one choice, and
  Magmakin Artillerist triggers once, for 2 to each opponent;
- the human attacks with Inti out and pays the discard: the reflexive
  counter and trample go on the Grizzly Bears, and the discard exiles the
  top card, playable until the human's next end step.

The full suite passes 14,773 tests plus one expected failure across
852 files. A fresh four-seat Practice game finishes in 154
seconds with zero stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,391 to 5,392 served
rows (Inti, Seneschal of the Sun); the fixed top 1,000, the presets and the
supplied corpus are unchanged. The top 5,000 goes from 4,092 to 4,093
executable buckets and from 8,269 to 8,273 served rows across the four cards
above.

Not yet served: Conspiracy Theorist's "one or more nonland cards … exile one
of them", Rakdos, the Muscle's and Dragonhawk's exiles, and Ob Nixilis,
Captive Kingpin's "lose exactly 1 life".

This is the second cluster toward 0.63.0. Arbitrary valid Commander deck
support remains in progress.
