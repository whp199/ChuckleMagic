# 0.37.0 — Moons and Umbras

This release adds five more rules families for arbitrary Commander decks:

- grants gated on the creature that receives them, keywords a static takes
  away, and a player's own hexproof;
- land and turn-structure statics — Blood Moon among them;
- keyword mechanics: Umbra armor, Living weapon, Offspring, Outlast,
  Afflict;
- activated abilities whose sentences were unread;
- entry and step triggers.

Running copies of 0.36.0 are offered this release by the in-app updater.

## Target-gated grants, keyword loss, player hexproof ([cluster 169](edhrec-grants-169.md))

- Duskshell Crawler and Abzan Falconer (a +1/+1 counter), Herald of Secret
  Streams and Tetsuko Umezawa (can't be blocked), Sephara (flying),
  Concordant Crossroads (every creature has haste).
- Colossus Hammer's "loses flying" and the Archetypes' "lose … and can't
  have or gain …".
- Crystal Barricade's "You have hexproof" and Shalai.

## Land and turn-structure statics ([cluster 170](edhrec-lands-170.md))

- Spelunking and Horizon Explorer: lands enter untapped, even a shock land
  (no life asked) or one put onto the battlefield tapped.
- Thalia, Heretic Cathar's nonbasic lands; Blood Moon and Magus of the Moon.
- Twenty-Toed Toad's hand size, Jin-Gitaxias, Core Augur's opponents' hand
  size, Rites of Flourishing, Dazzling Theater.

## Keyword mechanics ([cluster 171](edhrec-keywords-171.md))

- Umbra armor (a destroy, a wipe or lethal damage), Living weapon and For
  Mirrodin!, Offspring, Outlast, Afflict.

## Activated abilities ([cluster 172](edhrec-activations-172.md))

- Thassa, Resplendent Angel, Lord of the Accursed, Contagion Engine, Dark
  Depths, Mutavault, Elixir of Immortality, Soul-Guide Lantern, Freed from
  the Real. A mass grant naming "Zombies" matched no Zombie before.

## Entry and step triggers ([cluster 173](edhrec-phases-173.md))

- Annie Joins Up and Skysovereign now aim at an opponent's creature or
  planeswalker; Titania, Forge Anew and Starfield of Nyx return their card
  types; Brokers Ascendancy, Font of Mythos, Sunspine Lynx.

## Validation

12,767 passing tests plus one expected failure across 699 files. The fixed
top 1,000 reads 981/1,000 and 1,791/1,823 (981/1,000 and 1,789/1,825 at
0.36.0). The live top 3,000 reads 2,599/3,000 and 5,091/5,916 (2,583/3,000
and 5,044/5,926 at 0.36.0; keyword lines such as Offspring and Umbra armor
are properties now, outside the ability count). The supplied corpus reads
297/310 and 541/584 and the included decks are unchanged. Each cluster was
driven through the table, and a four-seat practice game ran to its end on
the finished release.
