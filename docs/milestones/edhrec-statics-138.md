# EDHREC cluster 138 — static power and toughness counts

Ethereal Armor, Lion Sash, Sage's Reverie, Jarad, Multani, Kor Spiritdancer,
Beanstalk Giant, Haughty Djinn, Daxos, Renata, Karn, Legacy Reforged,
Bruenor Battlehammer, Heroes' Podium, Toxrill, Mirror Box, Jodah, Aettir and
Priwen, Maha, Porcelain Gallery, Wrenn and Seven's Treefolk, Thousand Moons
Smithy's Gnome Soldier and Sakashima's legend rule.

## Counts that stay true

The shared count vocabulary reads four more shapes:

- "instant and sorcery cards in your graveyard": off the battlefield, "A and
  B cards" is either kind (Haughty Djinn); on it a plain "and" stays refused;
- a sum: "land you control and each land card in your graveyard" (Multani);
- "Aura you control that's attached to a creature" (Sage's Reverie's draw and
  static);
- "the greatest mana value among artifacts you control" (Karn).

Four counts only mean something for one creature, so the statics read them
and the atoms never see them:

- the Auras or Equipment attached to it (Kor Spiritdancer, Bruenor);
- counters on it (Toxrill's slime);
- counters on the source (Lion Sash);
- others of its name (Mirror Box).

A card called by its own name ("Jarad gets …", "Beanstalk Giant's power and
toughness …") is read by one rule, shared with the compiler's `namesCard`:
the front face, the short name and a legendary card's first name. A CDA may
define its toughness alone (Daxos) or its power by any readable count
(Renata's devotion). An attach sentence's keywords may follow its count
("gets +1/+1 for each enchantment you control and has first strike").

Every count is read again on every statics pass, so a creature grows and
shrinks as the board changes.

## Per creature, and +X lords

- "Each creature you control gets +2/+0 for each Equipment attached to it"
  (Bruenor), "Each legendary creature you control gets +1/+1 for each other
  legendary creature you control" (Heroes' Podium: "other" than the creature
  getting it), "Creatures you don't control get -1/-1 for each slime counter on
  them" (Toxrill, every other seat), and Mirror Box's same-name count: each
  creature is sized by its own count.
- "Each legendary creature you control gets +1/+1" (Mirror Box) is the
  lord's sentence said per creature.
- "Legendary creatures you control get +X/+X, where X is …" (Jodah).

## Base power and toughness (layer 7b)

Every static that sets a base power or toughness is applied after every
characteristic-defining ability, in timestamp order (CR 613.4). A later set
wins:

- the Equipment and Aura bases: Wrecking Ball Arm and Super State, and
  Aettir and Priwen's X/X, where X is your life total;
- Maha's "Creatures your opponents control have base toughness 1", which sets
  the toughness alone and keeps its own stamp;
- Porcelain Gallery, cast as that half of the Room: "Creatures you control
  have base power and toughness each equal to the number of creatures you
  control".

**A game bug fixed beside it:** "can't be blocked by creatures with power 2
or less" made Wrecking Ball Arm's creature fully unblockable. It now needs a
blocker with power 3 or more, and combat refuses a smaller one for every seat.

## The attach sentence the audit half read

A new check names what an attach sentence says that no arm reads. The audit
now refuses those rows:

- Colossus Hammer's "loses flying";
- Eldrazi Conscription's annihilator;
- Dance of the Dead's "doesn't untap";
- Blade of Selves' myriad, which the engine does not implement.

Each of these was credited while that part did nothing. Bloodthirsty Blade's
"is goaded" now goads, for the Equipment's controller.

## Tokens with a quoted definition

"Create a green Treefolk creature token with reach and "This token's power and
toughness are each equal to the number of lands you control."" (Wrenn and
Seven) and the Smithy's Gnome Soldier make `*/*` tokens that carry the
definition and grow with the board, through a save.

## Also in this cluster

- Toxrill's end step puts its slime counters on every other seat's creatures.
  Archfiend of Ifnir's effect reads the same way, but its "cycle or discard"
  trigger stays unread (see Deferred).
- Mirror Box and Sakashima switch the legend rule off for their controller,
  and only for them.

## The seats

- **Practice seat:** puts a helpful Aura on the creature whose own static
  counts it (Kor Spiritdancer), and weighs attacks and removal by effective
  stats.
- **Model seat:** sees the current size ("currently 7/7") and a BLOCK LIMIT
  line for Wrecking Ball Arm's creature.
- **Human seat:** the card menu says "Blockers need power 3+".

## Approximations

- Lion Sash's Reconfigure and Bloodthirsty Blade's opponent attach are unread,
  so those statics apply only when something else attaches them.
- Room doors are not modelled: Porcelain Gallery works when it is cast as that
  half.

## Found in review

An adversarial review confirmed six defects, all fixed with tests:

- **A Ring-bearer was legendary to the counts but not to the subjects.**
  Jodah counted it and never pumped it, and so did Mirror Box and Heroes'
  Podium. The subjects now read the types the scan has added.
- **An Oko +1 lost to an older base set.** Maha, Wrecking Ball Arm, Super State
  and Aettir overwrote the later 3/3. A base set older than the vanilla stamp
  is now skipped (CR 613.7).
- **Archfiend of Ifnir would have been credited while its trigger never
  fired.** A discard paid as a cost (cycling's) emits no discard event, so the
  "cycle or discard" header is left unread.
- **The practice seat's walker budget still read printed power.** It sent
  every attacker at a 3-loyalty walker when one of them was a 7/7 carrying
  Wrecking Ball Arm.
- **The practice seat put a helpful Aura on an opponent's Kor
  Spiritdancer.** The preference is for its own side only.
- **The blocker floor was checked again at damage**, which could leave a
  legally declared block stuck. It is checked as blockers are declared (CR
  509.1b).

## Validation

Thirty-nine tests (`edhrec-statics-138.test.js`, fixture
`edhrec-statics-138.json`, real Scryfall text). Each fix was reverted once and
a test failed. One pin was flipped on purpose: the 137 test that refused
"instant and sorcery cards in your graveyard" now reads it. 12,165 passing
tests plus one expected failure across 663 files; lint and the vite build
pass.

Driven in the browser (`scripts/drive-statics-138.mjs`,
`scenarios/statics-138.json`), eleven scenes, through the real controls:

- Ethereal Armor with Sage's Reverie.
- Rancor cast on Kor Spiritdancer, through a capture.
- Beanstalk Giant growing with a land.
- Heroes' Podium and a Bolt.
- Toxrill's end step killing an Elf and making a Slug.
- Mirror Box's two Thalias.
- Wrecking Ball Arm unblocked by the practice seat's Elf.
- Super State.
- Wrenn and Seven's Treefolk, through a capture.
- Porcelain Gallery cast as its half.
- Maha.

Fresh four-seat Practice pods passed in 100 s and 114 s with no stalls or
refusals.

The fixed top 1,000 reads 976/1,000 and 1,781/1,825. Colossus Hammer's
"loses flying" is honestly partial. The presets and the supplied corpus are
unchanged. The live top 3,000 reads 2,363/3,000 and 4,683/5,935, up from 2,353
and 4,660: 26 rows gained, less the three honest partials (Colossus Hammer,
Eldrazi Conscription, Dance of the Dead).

A corpus routing sweep named every changed card.

## Deferred

- **Casualty counts** ("for each creature destroyed this way": Fumigate,
  Decree of Pain, Blood Money, Bane of Progress, Terastodon) and a sacrificed
  creature's stats: the next cluster's head.
- **Colossus Hammer's "loses flying":** a static keyword loss read by every
  keyword reader.
- **Eldrazi Conscription's annihilator:** a granted triggered ability.
- **Dance of the Dead's untap restriction.**
- **Druid Class level 3:** an animation carrying a definition.
- **Nighthawk Scavenger:** arithmetic on a card-type count.
- **Starfield of Nyx.**
- **Renata's entry counters.**
- **Myriad.**
- **Archfiend of Ifnir's trigger:** a discard paid as a cost emits no discard
  event.
