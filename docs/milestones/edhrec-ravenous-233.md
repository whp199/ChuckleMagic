# EDHREC cluster 233 — ravenous and training

Two small keywords that the compiler left unread.

**Ravenous** (twelve Commander-legal Tyranids): "This creature enters with X
+1/+1 counters on it. If X is 5 or more, draw a card when it enters." Most
ravenous creatures are printed 0/0, so an unread keyword was not a missing
bonus but a dead card. Tervigon cast for X = 5 entered as a 0/0 and died to
the state-based check at once. Now:
- the entering creature gets X +1/+1 counters, X being the cast's X,
  through the same entry seeding as the other "enters with X counters"
  cards;
- its enters trigger draws a card when that X was 5 or more.

**Training** (eleven cards): "Whenever this creature attacks with another
creature with greater power, put a +1/+1 counter on this creature." The
trigger is checked after the whole declaration, against the controller's
other attackers' current power, so an attacker of equal or smaller power
trains nothing. A token made "with training" (Torens, Fist of the Angels)
gets the keyword as a line of its text, and trains too.

**Validation.** 12 focused tests:
- the compiled trigger;
- Tervigon cast for X = 5 at each of the four seats (a 5/5 and a card);
- X = 3 drawing nothing, and Zoanthrope's counters;
- training at each seat, beside a bigger attacker and alone;
- an attacker of equal power, and Torens's token.

The browser drive casts Tervigon for X = 5 through the mana payment: it
enters with five +1/+1 counters and the player draws a card. Hopeful
Initiate then attacks beside a Serra Angel and trains. The full suite passes
13,492 tests plus one expected failure across 760 files. A fresh four-seat
Practice game finishes in 102 seconds with zero stalls or validator
refusals.

Coverage has no regressions. In the top 3,000, Jacked Rabbit now executes
whole (1 → 2 of 2 rows; 5,257 → 5,258 of 5,911 served rows). Measured on
their own, all 23 ravenous and training cards execute (43 of 55 served
rows); the rows left are their other abilities.

Not yet served:
- "Whenever this creature trains" (Savior of Ollenbock);
- the ravenous cards' other X readers the report still scores dead
  (Zoanthrope's damage, Broodlord's distributed counters, Exocrine's damage
  to each player, Mawloc's fight);
- living metal, the Transformers' Vehicle back faces.

This is the fifth cluster toward 0.49.0. Arbitrary valid Commander deck
support remains in progress.
