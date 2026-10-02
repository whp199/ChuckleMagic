# EDHREC cluster 243 — casualty and conspire

Two keywords add an optional cost to a spell, and paying it copies the
spell. Fifteen Commander-legal cards print casualty: "As you cast this
spell, you may sacrifice a creature with power N or greater. When you do,
copy this spell." Eleven print conspire: "you may tap two untapped
creatures you control that share a color with it. When you do, copy it."
Neither keyword line was read, and an unread line kept the whole spell
from compiling. Light 'Em Up, Join the Maestros, Illicit Shipment, Burn
Trail and the rest did nothing in Practice Mode.

- **The choice.** Each is an optional additional cost, the same choice as
  bargain's. The human picks the branch and then the creatures:
  - for casualty, only creatures with power N or greater are offered;
  - for conspire, only untapped creatures that share a color with the
    spell.

  An engine seat that names nothing declines.
- **The copy.** A cast that paid it puts a reflexive trigger on the stack
  above the spell, "When you do, copy this spell", the same shape as
  replicate. As it resolves, the copy is made and its controller may
  choose a new target for it. The human gets the copy-target prompt, and
  the practice AI aims the copy at another opponent's permanent or player.
  The stamp belongs to the cast: a spell that leaves the stack forgets it.
- **The practice AI** pays casualty when the copy is worth more than the
  creature (a token or a small creature). It conspires outside its own
  pre-combat steps, so the tapped creatures were not going to attack.
- **The spells themselves now compile.** With the keyword line read, their
  own sentences run: Join the Maestros' Ogre, Light 'Em Up's damage,
  Illicit Shipment's search, Burn Trail's damage, Gleeful Sabotage's
  destroy, and the rest the compiler can read.

**Validation.** 7 focused tests:
- the compiled choices;
- Join the Maestros at three engine seats, with the Bears as the casualty,
  declined, and a 1/1 that cannot pay casualty 2;
- Light 'Em Up's copy on a new target;
- Burn Trail conspiring with two red creatures (and green ones that
  cannot);
- the practice AI's casualty, and the stamps leaving with the spell.

The browser drive casts Light 'Em Up at the AI's Serra Angel. It chooses
casualty in the additional-cost dialog and picks the Grizzly Bears to
sacrifice. It then aims the copy at the AI's Hill Giant from the copy
prompt, and both creatures take 2 damage. The full suite passes 14,070
tests plus one expected failure across 800 files. A fresh four-seat
Practice game finishes in 116 seconds with zero stalls or validator
refusals.

Coverage has no regressions; these cards rank below the audited top 3,000.
Measured on the 26 cards, 19 execute (1 before). Their served ability rows
went from 17 of 54 to 20 of 29: the keyword lines now read as casting
costs, so they leave the row count, as bargain's did.

Not yet served:
- Casualty X (Ob Nixilis, the Adversary's token copy);
- the sentences of seven spells: Audacious Swap, Dig Up the Body, Xander's
  Pact, Flawless Forgery, Grisly Sigil's noncombat-damage branch,
  Aethertow and Traitor's Roar.

This is the fifth cluster toward 0.52.0. Arbitrary valid Commander deck
support remains in progress.
