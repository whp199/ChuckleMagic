# Targeted opponent sequences

Archon of Cruelty now announces one opposing player on entry or attack and
executes its whole ability through the shared ordered-resolution system. That
opponent chooses a creature or planeswalker to sacrifice, then chooses a card
to discard. Life loss follows, then the controller draws and gains life. An
opponent with no eligible permanent or no hand still follows the remaining
instructions. An illegal target stops the whole ability, including the benefits.

The sacrifice finishes before discard observers are checked. Death and discard
triggers wait until the sequence ends, and an opponent eliminated by the life
loss does not leave their triggers on the stack. Source removal does not stop
resolution; copies can choose a different opponent. A first-draw reveal can
pause before the life gain without repeating the earlier instructions.

Human choices, Practice opponents, exact captures and ordinary Resume use the
same sequence. The target, chooser and compiled effect are validated when
restoring a saved choice. The existing untargeted Dusk Mangler sequence keeps
its multiplayer instruction order.

Rules follow the [official Archon of Cruelty notes](https://magic.wizards.com/en/news/feature/modern-horizons-2-release-notes-2021-06-04).

Validation:

- 29 new tests, including the complete Kroxa-to-Archon reanimation chain.
  Full suite: **8,682 passed plus one expected failure across 451 files**.
- Five human browser scenarios cover planeswalker sacrifice, discard after
  Resume, casting and attacks, empty opposing zones, Stifle, and returning
  Archon through a separate reflexive trigger. Both choice dialogs were
  inspected visually.
- A fresh four-seat Practice pod with supplied deck D and three precons
  completes in **110 seconds**, with zero stalls or validator refusals and
  every game/chat-audit criterion satisfied. Its trace contains one existing
  dynamic fallback for The Cruelty of Gix. Neither new trigger occurred in
  that random game; their behavior is verified by the targeted scenarios.
- Lint: no errors and the two standing Tabletop hook warnings. Production
  build passes with the existing bundle-size advisory.
- Only Archon changes in the coverage comparison: the merged supplied corpus
  reaches **277/310 executable card buckets and 482/576 served effect rows**.
  Deck D reaches **88/100 and 146/177**, with 23 cards having unserved rows.
  The seven presets and cached top 1,000 are unchanged; the five included
  precons retain zero classified gaps.

Broader supplied-deck support remains in progress. Continue the remaining
graveyard activations, reanimation targets and creature-entry damage effects.
