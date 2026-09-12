# Combat damage creates usable tokens

Old Gnawbone creates Treasures for each creature’s combat damage to a player.
The Reaver Cleaver grants the equipped creature its own trigger, including
combat damage to planeswalkers. The creature’s controller receives the tokens,
even when another seat controls the Equipment. Trample counts only the damage
that reaches the recipient. First strike and double strike use separate events.

Observers and granted abilities are read before simultaneous combat deaths;
removing their sources afterwards does not erase triggers already on the stack.
Token and trigger doublers apply normally. The generated Treasures have real
mana abilities, and a browser scenario spends one to cast Sol Ring.

Validation: 18 focused tests and four browser scenarios pass, including paid
cast/equip, pending-trigger capture/resume, cross-controller Equipment and an
actual lethal planeswalker attack. The full suite passes 9,796 tests plus one
expected failure across 524 files after the related combat-priority follow-up.
The fixed top-1000 report is 887 executable card buckets and 1,562/1,764 served
ability rows, with 164 cards retaining unserved rows. These counts do not prove
all behavior on cards already credited by the classifier.

A fresh four-seat Practice game completed in 99 seconds with zero stalls or
validator refusals and passed its game/chat audit. Its full 1,716-line log exposed
three false Ogre Slumlord token-death triggers and an unresolved Eldrazi Monument
upkeep. Those follow-ups remain open at this checkpoint. Release stays 0.14.0.
