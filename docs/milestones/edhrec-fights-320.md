# EDHREC cluster 320 — Fights and bites with riders

A fight or bite spell was served only when the fight was all it did; these
did nothing:
- Prizefight: "Target creature you control fights target creature you
  don't control. Create a Treasure token.";
- Smell Fear: "Proliferate. Target creature you control fights up to one
  target creature you don't control.";
- Primal Might: "Target creature you control gets +X/+X until end of turn.
  Then it fights up to one target creature you don't control.";
- Ancient Animus: "Put a +1/+1 counter on target creature you control if
  it's legendary. Then it fights target creature an opponent controls.";
- Tail Swipe: "If you cast this spell during your main phase, the creature
  you control gets +1/+1 until end of turn. Then those creatures fight each
  other.";
- Windswift Slice: a bite that creates a 1/1 Elf Warrior for each point of
  excess damage;
- The Last Agni Kai: a fight whose excess damage to the opponent's creature
  adds that much {R}, and "Until end of turn, you don't lose unspent red
  mana as steps and phases end."

**Reads.** A fight spell may have paragraphs that aim at nothing before or
after its fight — a token, a proliferate, kept mana — and they resolve
around it in printed order; what follows the fight happens even when the
fight does not (Prizefight's Treasure after its creature left, and the same
for Infectious Bite's poison counter). A fight printed after a proliferate
is sized as it applies, so the counters it grew count, a human's proliferate
choice included. The pump may be the spell's X, a pump only when cast in
the controller's main phase (a spell cast then resolves in that main
phase), or a +1/+1 counter only on a legendary fighter. Excess damage is
what a creature is dealt beyond lethal, deathtouch making one lethal; it
becomes tokens or mana. A spell's "until end of turn" mana retention lasts
for that turn. The practice opponent sizes a fight with its pump, the X it
casts for and a legendary fighter's counter included, and now casts a fight
whose pump is its X (Primal Might) for the largest X it can pay.

**Validation.** 27 focused tests, most at three engine seats:
- the reads and the two announced targets of each spell;
- Prizefight's kill and Treasure, and the Treasure with its fighter gone;
- Smell Fear's grown Grizzly Bears surviving the Hill Giant, and its
  proliferate alone with no second target;
- Primal Might's 5/5 Bears for X=3;
- Ancient Animus's counter on Isamaru, Hound of Konda only;
- Tail Swipe's pump in its controller's main phase and not in the end step;
- Windswift Slice's four Elf Warriors and The Last Agni Kai's four red mana,
  kept for the turn;
- the practice policy's targets for Primal Might's X and Ancient Animus,
  and its Primal Might cast for X=3 with four Forests;
- a human's Smell Fear: their proliferate choice, then the fight.

The browser drive `scripts/drive-keywords-319-323.mjs` adds two flows:
- the human's Smell Fear proliferates their Grizzly Bears to a 4/4, which
  kills the AI's Hill Giant and survives;
- the human's Primal Might for X=3 makes their Bears a 5/5 that kills the
  AI's Hill Giant.

The full suite passes 15,216 tests plus one expected failure across 877 files.
A fresh four-seat Practice game finishes in 411 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,765 to 2,766 executable
buckets and from 5,449 to 5,451 served rows (The Last Agni Kai); the fixed top
1,000, the presets and the supplied corpus are unchanged. The top 5,000 goes
from 4,198 to 4,205 executable buckets and from 8,470 to 8,478 served rows.

Not yet served: a fight mode of a modal spell (Bushwhack, Decisive Denial),
a fight or bite on a trigger with two targets (Hunter's Talent, Gimli's
Reckless Might), and a bite to any target (Soul's Fire).

This is the second cluster toward 0.68.0. Arbitrary valid Commander deck
support remains in progress.
