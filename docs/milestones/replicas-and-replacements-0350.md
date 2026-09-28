# 0.35.0 — Replicas and Replacements

This release adds five more rules families for arbitrary Commander decks:

- the replacement effects on counters, tokens and entering permanents;
- the replacement effects on mills, draws, life, damage and proliferate;
- token copies of a permanent, of what died, or of a card in a graveyard;
- clones that keep something of their own, becoming a copy, and abilities
  that can be activated only under a condition;
- copies of spells and abilities on the stack.

Running copies of 0.34.0 are offered this release by the in-app updater.

## Counter, token and entry-counter replacements ([cluster 159](edhrec-replacements-159.md))

- Winding Constrictor (every kind of counter, and on its controller),
  Benevolent Hydra, Primal Vigor, Lae'zel, Vlaakith's Champion, and
  Vorinclex, Monstrous Raider halving an opponent's counters — a
  planeswalker's starting loyalty included.
- Chatterfang's Squirrels, Stridehangar Automaton's Thopter, Divine
  Visitation's Angels, Primal Vigor's doubled tokens.
- Creatures entering with extra +1/+1 counters from Renata, Giada, Arwen,
  Dragonstorm Globe and Grumgully.

## Mill, draw, life, damage and proliferate replacements ([cluster 160](edhrec-replacements-160.md))

- Bruvac the Grandiloquent and The Water Crystal on an opponent's mill.
- Notion Thief takes an opponent's extra draws.
- Cleric Class and Angel of Vitality ("that much life plus 1"), Sulfuric
  Vortex.
- Dictate of the Twin Gods, Artist's Talent, Fated Firepower, Uncivil
  Unrest, Ojer Axonil.
- Tekuthal, Inquiry Dominus proliferates twice.

## Token copies ([cluster 161](edhrec-token-copies-161.md))

- Giant Adephage, Homunculus Horde and Bloodforged Battle-Axe copy
  themselves; Caretaker's Talent copies a token; Astral Dragon makes two
  flying Dragon copies of a noncreature permanent.
- Ratadrabik of Urborg's Zombie copies of legendary creatures; The Scarab
  God's 4/4 black Zombie copy of a card from a graveyard, its upkeep drain
  and scry, and its return to hand.
- Wedding Ring, Ocelot Pride with the city's blessing, Renewed Solidarity.
- "Whenever you draw your second card each turn" (Homunculus Horde,
  Alandra, Jolrael, Emrakul's Messenger, Mischievous Mystic).

## Clones, becoming a copy, and activation conditions ([cluster 162](edhrec-clones-162.md))

- Mirrormade, Masterwork of Ingenuity, Chameleon (keeps its name),
  Sakashima of a Thousand Faces (keeps its other abilities), Imposter Mech
  (a crew 3 Vehicle copy of an opponent's creature); Mirage Mirror.
- "Activate only if …" for Rivendell, Weathered Wayfarer, Barad-dûr,
  Glint-Horn Buccaneer, Kitsa, Mirrex, Endless Atlas, Sceptre of Eternal
  Glory, Mox Jasper, Leechridden Swamp and Resonating Lute.
- Mox Opal and Mox Jasper now tap for mana when their condition holds.

## Spell and ability copies ([cluster 163](edhrec-spell-copies-163.md))

- Echoes of Eternity, Thousand-Year Storm, Jin-Gitaxias, Progress Tyrant
  (both triggers), Twinning Staff, Weaver of Harmony.

## Validation

12,678 passing tests plus one expected failure across 689 files. The fixed
top 1,000 reads 980/1,000 and 1,787/1,825 (the same at 0.34.0: The Locust
God's return is new, and Spire of Industry's life-paid mana line, which the
mana reader never tapped, is no longer credited). The live top 3,000 reads
2,552/3,000 and 4,989/5,926 (2,516/3,000 and 4,926/5,926 at 0.34.0; three
restricted mana lines the reader never tapped are no longer credited). The
supplied corpus reads 296/310 and 539/585 and the included decks are
unchanged. Each cluster was driven through the table, and a four-seat
practice game ran to its end on the finished release.
