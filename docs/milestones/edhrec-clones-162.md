# EDHREC cluster 162 — clones, becoming a copy, and activation conditions

**The clones** (`cloneShapeOf`, applied by `applyCloneOnto`):
- **Subjects and filters.** "this Equipment" / "this Vehicle"; "any artifact
  or enchantment" (Mirrormade), "any Equipment" (Masterwork of Ingenuity),
  "a creature an opponent controls" (Imposter Mech); the card's own short
  name through `selfNamesOf` ("Sakashima" for Sakashima of a Thousand Faces).
- **Riders.** "his name is Chameleon, Master of Disguise" (the copy keeps
  the clone's name — a name's own comma is set aside before the rider list
  is split), "it's legendary in addition to its other types", "it has
  Sakashima's other abilities" (every printed line but the copy line), and
  Imposter Mech's "it's a Vehicle artifact with crew 3 and it loses all other
  card types" (supertypes kept, `Artifact — Vehicle`, Crew 3, the creature's
  power and toughness). A rider list sharing its subject ("it isn't
  legendary, is an artifact …, and has …") is read with "it" restored.

**Becoming a copy.** "This artifact becomes a copy of target artifact,
creature, enchantment, or land until end of turn" (Mirage Mirror) — the
typed list, and "another target".

**Activation conditions** (`activationConditionBody`, checked by
`activationConditionHolds` with the source now handed in): a legendary
creature (Rivendell), an opponent with more lands (Weathered Wayfarer), a
creature died this turn (Barad-dûr, whose "Amass Orcs X" now reads the
activation's X), the source attacking (Glint-Horn Buccaneer), the source's
power (Kitsa), the source entered this turn (Mirrex), three lands with one
name (Endless Atlas, Sceptre of Eternal Glory), a creature type (Mox
Jasper), two permanents of a colour (Leechridden Swamp), seven cards in hand
(Resonating Lute).

**Mana abilities with a restriction.** The mana reader (services/rules.js)
now asks a board-only restriction with the compiler's own vocabulary and the
activation gate (a leaf registry, `engine/manaRestrictionReaders.js`, so
neither module's import changes the module graph's order): Mox Opal's
metalcraft and Mox Jasper's Dragon tap for mana. The coverage report credits
a restricted mana ability only when that reader produces mana on a board
that meets the restriction — so Spire of Industry's "Pay 1 life" line,
Urza's Workshop's count and Glistening Sphere's corrupted line, which the
reader never tapped and the report had credited, now read as the gaps they
are (three rows; the fixed audit's 1,787/1,825 is Spire's).

**Drive.** `scripts/drive-clones-162.mjs`: the human's Chameleon picks
their Serra Angel and enters as a 4/4 flier still named Chameleon; Mirage
Mirror becomes AI's Rhystic Study until end of turn; Rivendell's scry is
refused alone and activates beside Isamaru.

**Not done.** Sakashima the Impostor and Estrid's Invocation (their quoted
abilities are not served), Auton Soldier (myriad), Echoing Deeps (a
graveyard source), Machine God's Effigy, Flesh Duplicate (vanishing),
Saheeli's and Sarkhan's and Gogo's copies, Brudiclad, Likeness Looter,
Mistveil Plains' graveyard-to-bottom.
