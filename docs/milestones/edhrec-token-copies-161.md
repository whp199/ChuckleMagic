# EDHREC cluster 161 — token copies

The "create a token that's a copy of …" sentences the copy vocabulary did not
read, and what they needed around them.

**A copy of the source itself.** "Create a token that's a copy of this
creature / this Equipment" (Giant Adephage, Homunculus Horde, Bloodforged
Battle-Axe): the source as it is now, or as it last existed.

**A copy of a target.** "Target token you control" (Caretaker's Talent's
level 2 — `legalForFilter` learns "token", read off the object as "nontoken"
is) and "target noncreature permanent" (Astral Dragon, "except they're 3/3
Dragon creatures in addition to their other types, and they have flying").

**A copy of what died or was exiled.** Ratadrabik of Urborg's "except it's
not legendary and it's a 2/2 black Zombie in addition to its other colors and
types"; The Scarab God's "Exile target creature card from a graveyard. Create
a token that's a copy of it, except it's a 4/4 black Zombie" — an OVERLAY
(`setColors`/`setSubtypes`: that colour and that creature type only), served
by the graveyard-exile rung, which hands the exiled card to the copy as its
subject (the drive caught the ability fizzling before the rung knew the
rider).

**Wedding Ring.** "When this artifact enters, if it was cast, target opponent
creates a token that's a copy of it" — "if it was cast" reads the `wasCast`
stamp as "if you cast it" does.

**The tokens that entered this turn.** "For each token you control [of the
chosen type] that entered this turn, create a token that's a copy of it"
(Renewed Solidarity; Ocelot Pride behind "Then if you have the city's
blessing", a condition the static reader already held).

**Whenever you draw your second card each turn** (Homunculus Horde, Alandra,
Jolrael, Emrakul's Messenger, Mischievous Mystic): the second draw of the
turn, the controller's own.

**The Scarab God's other rows.** "Each opponent loses X life and you scry X,
where X is the number of Zombies you control" (the "… and you …" split now
carries a trailing "where X is" to both halves when the first is a life
change, and reads "you scry X" as the imperative; `scry X` resolves its X);
"When The Scarab God dies, return it to its owner's hand at the beginning of
the next end step" (a delayed record, `SCHEDULE_DELAYED_DEPARTURE`, action
`handFromGraveyard`: the same card in a graveyard) — The Locust God too.

**Drive.** `scripts/drive-token-copies-161.mjs`: the human's Scarab God
exiles AI's Llanowar Elves from its graveyard and gets a 4/4 black Zombie
"Llanowar Elves"; the human's Divination with Homunculus Horde out makes a
second Horde.

**Not done.** Mirror Room (Rooms are not implemented), Lazotep Quarry (a
graveyard target bound to X), Kambal, Profiteering Mayor (an opponent's token
batch), Twinflame and Doppelgang (several targets), Rionya, Thousand-Faced
Shadow, Mimic Vat, Saw in Half, Twilight Diviner.
