# Bane of Bala Ged — defending-player verification

Bane's attack trigger correctly follows the creature's defending player,
including a pod reduced to two surviving players. It exiles two permanents
before blockers. Another creature attacking a different opponent does not
change Bane's defender.

The reviewed combat had eight defending permanents, including two Plains.
The trigger exiled Bojuka Bog and one Plains, leaving six permanents and the
other Plains. Bane and The Beamtown Bullies then dealt eleven damage, changing
the defender's life from 37 to 26. All five Bane attacks in the reviewed game
had one trigger and two corresponding battlefield departures. No Bane rules
change was needed; the log cannot establish how apparent the changes were
on screen.

`bane-defender-routing.test.js` now covers this declaration and resolution
from every seat position, plus split attacks. The anonymous
`bane-defender-routing` scenario and browser drive reproduce the final combat
through the table: the exile precedes blockers, the second Plains remains,
and the combat damage is eleven. Five tests and the browser drive pass.

A subsequent visual replay also shows the opponent's exile pile at two and
the named departures in the visible game log. The lands sit low in the
opponent's lane and the other Plains remains, so the change can be subtle.
This reproduction does not establish what was visible in the original game.
