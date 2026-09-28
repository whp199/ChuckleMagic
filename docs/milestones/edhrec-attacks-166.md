# EDHREC cluster 166 — attack-declaration triggers

**The qualified declarations.** "Whenever you attack" (cluster 61) fires once
per declaration; its qualified forms now do too, each read off the
declaration's own facts (engine/eventAmount.js `attackDeclarationOf`):
"you attack with two or more creatures" (Firemane Commando, Twenty-Toed
Toad), "another player attacks with two or more creatures" (Firemane's second
clause), "you attack with one or more non-Gnome creatures" (Anim Pakal), "one
or more Dragons you control attack" (The Ur-Dragon), "one or more creatures
you control with power 4 or greater attack" (The Earth King), "an opponent
attacks with creatures" (Mangara), "you attack with this creature and/or your
commander" (Ainok Strike Leader). `declareAttackers` puts each attack's facts
on the event — the attacker's creature types, power, whom it attacks, whether
it is equipped or a commander — so a stacked or saved trigger still knows
them. The plural "one or more … attack" row no longer claims the Dragon and
power-4 forms for a per-creature event its scan could not qualify.

**Attackers at you.** Mangara's "if two or more of those creatures are
attacking you and/or planeswalkers you control" and Firemane Commando's
"they draw a card if none of those creatures attacked you" are one
intervening condition (`attackersAtYou`, `min` or `max`), read off the
declaration.

**Akiri, Fearless Voyager.** "Whenever you attack a player with one or more
equipped creatures": the per-player attack event says whether one of that
player's attackers is equipped.

**The declaration's count.** "Draw that many cards, then you may put a
permanent card from your hand onto the battlefield" (The Ur-Dragon) — the
draw-then-put rung reads the trigger's event count; "search your library for
up to that many basic land cards" (The Earth King) — the search rung sizes
the pick from it.

**The payoffs.** Ainok Strike Leader's "for each opponent, create a … token
that's tapped and attacking that player"; Anim Pakal's counter, then one
attacking Gnome per +1/+1 counter on it (the power rung, counted by
counters); Duelist's Heritage's "you may have target attacking creature gain
double strike" (the causative "have … gain" read as the target's own
sentence).

**Drive.** `scripts/drive-attacks-166.mjs`: The Ur-Dragon draws two and puts
Sol Ring from hand; The Earth King fetches two tapped Forests; Firemane
Commando draws and Ainok Strike Leader makes a Goblin attacking each
opponent.

**Not done.** Choosing a defender for attacking tokens when the declaration
attacked several players (the first defender is used); "attacks you or a
planeswalker you control" qualifiers beyond Mangara's.
