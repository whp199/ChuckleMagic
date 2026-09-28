# EDHREC cluster 169 — target-gated grants, keyword loss, player hexproof

**Grants gated on the target.** One reader (`qualifiedGrantOf`) serves the
statics scan and the audit alike: "Each creature you control with a +1/+1
counter on it has trample" (Duskshell Crawler, Abzan Falconer), "Creatures
you control with +1/+1 counters on them have reach and trample" (Sphere
Grid) or "can't be blocked" (Herald of Secret Streams), "Other creatures you
control with flying have indestructible" (Sephara), "Creatures you control
with power or toughness 1 or less can't be blocked" (Tetsuko Umezawa), and
every player's creatures: "All creatures have haste" (Concordant Crossroads).

**Keywords a static takes away.** "… and loses flying" (Colossus Hammer) and
"Creatures your opponents control lose flying and can't have or gain flying"
(Archetype of Imagination, Aggression, Endurance) stamp `lostKeywords`,
which the keyword check reads before any grant.

**A player's hexproof.** "You have hexproof." (Crystal Barricade) and
Shalai's "You, planeswalkers you control, and other creatures you control
have hexproof" — the player half through the player-target check, the
permanents half through the statics scan.

**Drive.** `scripts/drive-grants-169.mjs`: a Grizzly Bears cast beside
Concordant Crossroads attacks the same turn.

**Not done.** Eldrazi Conscription's annihilator grant, Cover of Darkness's
fear, Mikaeus' and Death Baron's compound subjects, Leyline of the
Guildpact's colours, Brave the Sands' extra block.
