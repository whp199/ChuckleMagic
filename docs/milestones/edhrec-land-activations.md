# EDHREC land activations

City of Brass now creates a separate damage trigger whenever it becomes tapped,
including manual taps and automatic mana payments. Damage waits on the stack,
can be countered, and still resolves after the land leaves or changes controller.
The former immediate mana-damage shortcut is removed to avoid charging twice.

War Room pays life from the union of both commanders’ color identities, even
when a commander is outside the command zone. The shared cost validator and
mana-payment life budget use the same amount. Castle Locthwain draws first and
then loses life for the resulting hand. Cephalid Coliseum checks threshold before
payment, announces its player target, sacrifices as a cost, then draws and
asks that player to discard. Both draw sequences wait through replacement and
first-draw reveal choices. Their continuations survive capture and restore.

Validation: 18 behavioral tests and four real browser scenarios. The full suite
has 9,485 passing tests and one expected failure; lint/build pass with standing
warnings. The fixed top-1000 report has 1,527/1,764 served effect rows, with 194
cards retaining gaps. Version remains 0.14.0; completion precedes release.
