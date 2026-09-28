# 0.38.0 — Loyalty and Locks

This release adds five more rules families for arbitrary Commander decks:

- planeswalker abilities and turn-long "can't be countered" shields;
- attack and combat-damage payoffs;
- casting permissions and board statics;
- spell sentences, among them Orim's Chant's cast lock and attack ban;
- combat restrictions and small triggers.

Running copies of 0.37.0 are offered this release by the in-app updater.

## Planeswalker abilities and turn shields ([cluster 174](edhrec-loyalty-174.md))

- Loyalty searches (Liliana of the Dark Realms, Tezzeret, Cruel Captain),
  Tyvar's untap, Tezzeret's artifact-creature counter, and Jace, Wielder of
  Mysteries' win when the library is empty after the draw.
- "Can't be countered this turn" for a seat's spells (Domri, Anarch of
  Bolas; Veil of Summer).

## Attack and combat-damage payoffs ([cluster 175](edhrec-combat-175.md))

- Drana's counter on each attacker, Nature's Will, Generous Plunderer,
  Otharri's Rebels, The Goose Mother's Food sacrifice, Ancient Gold
  Dragon's flying Faerie Dragons.

## Casting permissions and board statics ([cluster 176](edhrec-permissions-176.md))

- One with the Multiverse and Traveling Chocobo cast from the top of the
  library; Liberator and Gandalf the White give flash.
- Folio of Fancies, Meekstone, Zombie Master, Halvar.

## Spell sentences ([cluster 177](edhrec-spells-177.md))

- Price of Progress, Disdainful Stroke, Loran's Escape, Blacksmith's Skill,
  Chart a Course, Beacon of Immortality, Gift of the Viper, Temur Battle
  Rage's Ferocious rider.
- Orim's Chant locks one player's spells for the turn; kicked, no creature
  attacks that turn.

## Combat restrictions and small triggers ([cluster 178](edhrec-restrictions-178.md))

- Wayward Swordtooth and Topiary Stomper attack and block only when their
  conditions hold; Skrelv can't block.
- City of Traitors, Exemplar of Light, Magda, Brazen Outlaw (a tapped
  Dwarf makes a Treasure), Baral's loot when a counter lands, Mikaeus, the
  Unhallowed's undying lord, Ghostly Pilferer, Witch's Clinic.

## Validation

12,809 passing tests plus one expected failure across 704 files. The fixed
top 1,000 reads 981/1,000 and 1,791/1,823 (unchanged from 0.37.0). The live
top 3,000 reads 2,615/3,000 and 5,131/5,916 (2,599/3,000 and 5,091/5,916 at
0.37.0). The supplied corpus reads 297/310 and 541/584 and the included
decks are unchanged. Each cluster was driven through the table, and a
four-seat practice game ran to its end on the finished release.
