# Annihilator and combat trigger timing

Printed Annihilator now creates a separate, counterable attack trigger. The
original defending player chooses exactly the required number of permanents,
or as many as remain available. All chosen permanents are sacrificed together
before blockers. This does not target; player protection and shroud do not
exclude choices, and indestructible does not prevent sacrifice. Tokens, lands
and other permanent types participate; phased-out permanents do not.

The defending player is recorded with the attack and retained through source
removal and copied abilities, including a copy with another controller.
Multiple printed instances and applicable trigger doublers create separate
triggers. The human choice uses the shared saved resolution-choice path and
blocks priority until answered. Paid stack responses, exact captures and
ordinary Resume are verified. Named scenarios can carry a trigger's defending
player, and Annihilator's trigger index survives a named round trip.

Guiltfeeder no longer produces an extra declaration-time attack trigger. Its
actual “attacks and isn't blocked” trigger still waits for blocker declarations
and resolves before combat damage. Printed Annihilator is compiled from the
keyword itself, so its reminder text cannot create a second generic fallback.
The keyword-list reader also handles numeric Annihilator alongside the supported
simple keyword-list forms; this does not implement abilities that grant
Annihilator to other creatures.

This follows [CR 702.86 and 509.5](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).
It That Betrays' separate ability to return opponents' sacrificed nontoken
permanents was still unserved at this checkpoint. It is implemented in the
[following milestone](sacrifice-return.md).

Validation:

- **23 new behavioral tests**, plus the six existing Guiltfeeder blocker tests,
  pass. The full suite passes **8,828 tests plus one expected failure across
  455 files**.
- Six human browser cases verify a saved opposing-player sacrifice choice,
  ordinary Resume, the mandatory selection count, Stifle, zero/one available
  permanent, a real attack on the third opponent and Guiltfeeder's absence of
  an early trigger. The new sacrifice screen was inspected visually.
- A fresh four-seat Practice pod completes in **83 seconds** with zero stalls,
  validator refusals or dynamic fallbacks in its full live log. Every game and
  chat-audit criterion passes. Annihilator does not appear in that random game;
  its behavior is verified by the targeted scenarios.
- Lint passes with the two standing Tabletop hook warnings; the production
  build passes with its existing bundle-size advisory.
- The supplied corpus reaches **278/310 executable card buckets** and remains
  at **486/576 served effect rows**, with 69 cards retaining unserved rows.
  Deck D reaches **89/100 card buckets**, with **149/177 effect rows** and 21
  cards retaining unserved rows. The other decks, presets and cached top 1,000
  are unchanged. All five included precons retain zero classified gaps.

The row count does not increase because the old report already credited
Annihilator as a bare keyword without a working trigger. It now credits the
actual decision resolver. This is another reason to use coverage as triage,
with behavioral evidence required for support claims.

Continue the remaining sacrifice and reanimation mechanics, then supplied decks
C and A, then the EDHREC gaps. Arbitrary Commander support remains in progress.
