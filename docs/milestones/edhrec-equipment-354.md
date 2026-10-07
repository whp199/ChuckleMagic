# EDHREC cluster 354 — Equipment

Equipment lines that did nothing, or that made a card's other lines read as
dead:
- Mjölnir, Hammer of Thor: "Double all damage equipped creature would
  deal." and "Equip worthy {1}";
- Inquisitor's Flail: "If equipped creature would deal combat damage, it
  deals double that damage instead." and "If another creature would deal
  combat damage to equipped creature, it deals double that damage to
  equipped creature instead.";
- Wizard's Staff: "Equipped creature has prowess.", "If a triggered ability
  of equipped creature triggers, that ability triggers an additional time."
  and "Equip Wizard {1}";
- Infantry Shield: "Equipped creature has menace and mobilize X, where X is
  its power.";
- Caduceus, Staff of Hermes: "As long as you have 30 or more life, equipped
  creature gets +5/+5 and has indestructible and "Prevent all damage that
  would be dealt to this creature."";
- Black Mage's Rod: "Equipped creature gets +1/+0, has "Whenever you cast a
  noncreature spell, this creature deals 1 damage to each opponent," and is
  a Wizard in addition to its other types.";
- Nim Deathmantle: "Equipped creature gets +2/+2, has intimidate, and is a
  black Zombie."

**Reads.** The damage doublers apply while the Equipment is attached:
Mjölnir to all of its creature's damage, the Flail to combat damage only.
The Flail's second line doubles combat damage another creature deals to its
creature. "Equip Wizard {1}" may target only a Wizard you control. "Equip
worthy {1}" may target only a legendary creature that is red and/or white
and isn't a Villain. A granted prowess or mobilize triggers for the creature
that has it. Each grant of prowess is its own instance. Mobilize X counts
the creature's power as the trigger goes on the stack. Wizard's Staff
doubles every triggered ability of its creature, a granted prowess
included. Caduceus checks its controller's life as each grant is read. The
quoted prevention stops all damage to the creature. The Rod's quoted
trigger fires for the creature's controller's noncreature spells, only
while the Rod is attached. The creature deals that damage, so its lifelink
and Mjölnir apply. "Is a black Zombie" sets the creature's colour to black
and its creature type to Zombie; its card types stay. Intimidate is now
enforced in combat: only artifact creatures and creatures that share a
colour with the attacker may block it.

**Validation.** 25 focused tests, most at three engine seats:
- the reads;
- Mjölnir doubling combat and noncombat damage, and nothing unattached;
- the Flail doubling its Hill Giant's combat damage, and a blocking
  Grizzly Bears' damage to it;
- Wizard's Staff giving a Grizzly Bears +2/+2 and a Monastery Swiftspear
  +4/+4 from one noncreature spell, and nothing for a creature spell or
  unattached;
- the Wizard equip refusing a Bear, and worthy taking only Thalia;
- Infantry Shield's Hill Giant making three tapped, attacking Warriors,
  sacrificed at the end step;
- Caduceus at 40 life (7/7, indestructible, no damage taken) and at 29
  life (2/2 with lifelink);
- the Rod's creature dealing 1 damage to each opponent, with Caduceus's
  lifelink, and nothing unattached or for an opponent's spell;
- Nim Deathmantle's 4/4 black Zombie, blocked by a black creature and an
  artifact creature but not by a green one.

The browser drive `scripts/drive-keywords-354-358.mjs` adds two flows:
- the human's Grizzly Bears with Wizard's Staff gets +2/+2 from one Sol
  Ring;
- the human's Hill Giant with Black Mage's Rod and Mjölnir deals 2 damage
  to each opponent for one Sol Ring.

The full suite passes 15,956 tests plus one expected failure across 911 files.
A fresh four-seat Practice game finishes in 120 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,795 to 2,796 executable
buckets and from 5,515 to 5,518 served rows; the supplied corpus goes from 554
to 556 served rows; the fixed top 1,000 and the presets are unchanged. The top
5,000 goes from 4,325 to 4,326 executable buckets and from 8,712 to 8,723
served rows.

Not yet served: Nim Deathmantle's paid return-and-attach trigger, Dragonfire
Blade's hexproof from monocolored, and Thornbite Staff's quoted abilities.

This is the first cluster toward 0.75.0. Arbitrary valid Commander deck
support remains in progress.
