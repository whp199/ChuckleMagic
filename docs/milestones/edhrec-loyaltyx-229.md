# EDHREC cluster 229 — X loyalty abilities

Seventeen Commander-legal planeswalkers print a "−X:" loyalty ability
(Ugin, the Spirit Dragon; Chandra, Awakened Inferno; Jace, the Perfected
Mind). The compiler did not read "−X:" as a loyalty ability at all, so each
of those lines was dead. It now compiles as a loyalty ability whose cost
removes X loyalty, and the ability's bare X is the X chosen when it is
activated (CR 606.4, 107.3k).

The activator names X, from 0 up to the walker's loyalty:
- the human, in a loyalty prompt ("Choose X — remove X loyalty") that opens
  from the card menu before targets are chosen;
- a model seat, through `xValue` on ACTIVATE_ABILITY. The validator refuses
  an X above the loyalty, and the seat's ability list names `xValue` and its
  range;
- the Practice seat picks X for itself. A damage −X aims lethal damage at the
  best opposing creature or planeswalker it can kill, and outranks a plus
  ability when it can. A sweep takes the X that removes the most from its
  opponents over its own, and is held when no X helps. Anything else uses
  one less than the loyalty, so the walker survives.

The cost removes that much loyalty, and the X rides the stack item. The
effects that read it:
- damage to one target (Chandra Nalaar, Chandra, Awakened Inferno with its
  exile rider, Nahiri, Storm of Stone), and Sorin, Grim Nemesis's damage and
  life gain;
- damage to each creature (Chandra, Flamecaller);
- Ugin's exile of each colored permanent with mana value X or less;
- "mills three times X cards" (Jace, the Perfected Mind);
- Kasmina, Enigma Sage's 0/0 Fractal, which enters with its X +1/+1 counters;
- a tap and X stun counters (Chandra, Chill of Compliance);
- Tezzeret the Seeker's search for an artifact with mana value X or less.

The coverage probe now gives an X loyalty cost an X, as it already did for an
{X} mana cost; the game always supplies one.

**Validation.** 21 focused tests:
- the compiled shape;
- Chandra, Awakened Inferno, Ugin, Nahiri, Chandra, Chill of Compliance and
  Tezzeret at each of the four seats;
- the loyalty cap and the X on the stack (Jace);
- Kasmina, Sorin and Chandra, Flamecaller;
- the Practice seat's X and target choices, and the model seat's prompt row.

The browser drive activates Chandra Nalaar's −X from the card menu with X = 2
at an opponent's Grizzly Bears. The Bears die and Chandra goes from 6
loyalty to 4. The full suite passes 13,433 tests plus one expected failure
across 756 files. A fresh four-seat Practice game finishes in 95 seconds
with zero stalls or validator refusals.

Coverage has no regressions. In the top 3,000, Ugin, the Spirit Dragon
(2 → 3 of 3 rows) and Tezzeret the Seeker (1 → 2 of 3) gain their −X rows
(5,253 → 5,255 of 5,911 served rows; executable buckets stay at 2,662).
The other walkers rank below the audited top 3,000. Of the 17 surveyed, the
report scores the −X row as executing on nine of the ten named above.
Nahiri's works in play too, but the probe's target is untapped, so the
report still scores it dead.

Not yet served:
- X damage to "each of up to two targets" or three (Chandra, Hope's Beacon;
  Jeska, Thrice Reborn), and divided X damage (Huatli, Warrior Poet);
- a mana-value-X card from the graveyard or from exile (Sorin, Vengeful
  Bloodlord; Tamiyo, Compleated Sage; Ashiok, Nightmare Weaver);
- the −X on a transformed back face (Liliana, Defiant Necromancer).

This is the first cluster toward 0.49.0. Arbitrary valid Commander deck
support remains in progress.
