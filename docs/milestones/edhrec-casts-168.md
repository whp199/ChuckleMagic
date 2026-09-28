# EDHREC cluster 168 — graveyard-leave and cast triggers

**Cards leaving a graveyard.** "Whenever one or more [creature] cards leave
your graveyard" (Teval, the Balanced Scale; Insidious Roots; Teval's
Judgment) is a new event, `graveyardLeft`. Cards leave graveyards through a
dozen appliers, so the outermost `applyMutations` batch compares each seat's
graveyard before and after and announces one event per seat that lost cards
(a nested batch announces nothing — the outer comparison covers it); a spell
cast from a graveyard announces it too. The comparison runs only while a
permanent on the battlefield listens.

**A token, then a sweep.** "Create a 0/1 green Plant creature token, then put
a +1/+1 counter on each Plant you control" (Insidious Roots): the sweep is
emitted live (`EMIT_ATOMS_LIVE`) after the token, so the new Plant gets its
counter.

**Cast qualifiers.** "Their first spell each turn" (The Lord of Pain, Mind's
Dilation — the trigger fired on every cast before), "their first
multicolored spell each turn" (Zenith Chronicler; the cast event now tallies
multicolored spells), "a spell they don't own" (Gonti, Night Minister), and
Liberator's "if the amount of mana spent to cast that spell is greater than
Liberator's power".

**Effects.** "That player creates a Treasure token" (Gonti), "each other
player draws a card" (Zenith Chronicler), "Untap those creatures" (Jeskai
Ascendancy, Virtue of Loyalty), and "No. 3" in a card name no longer ends a
sentence (Black Waltz No. 3).

**Drive.** `scripts/drive-casts-168.mjs`: Black Waltz No. 3 burns each
opponent when Sol Ring is cast; Think Twice flashed back beside Teval makes a
Zombie Druid.

**Not done.** The Lord of Pain's "choose another target player" damage,
Mind's Dilation's free cast, Ancient Cellarspawn's mana difference,
Nalfeshnee's copy riders.
