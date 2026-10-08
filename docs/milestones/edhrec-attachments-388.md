# EDHREC cluster 388 — Attachments and animations

Equipment and Auras attached by triggers and abilities, and Vehicles animated
without crew:
- Sword of the Squeak: "Whenever a Hamster, Mouse, Rat, or Squirrel you
  control enters, you may attach this Equipment to that creature.";
- Shielded by Faith: "Whenever a creature enters, you may attach this Aura to
  that creature.";
- Blacksmith's Talent: "When this Class enters, create a colorless Equipment
  artifact token named Sword with "Equipped creature gets +1/+1" and equip
  {2}.";
- The Aetherspark: "+1: Attach The Aetherspark to up to one target creature
  you control. Put a +1/+1 counter on that creature." and "−10: Add ten mana
  of any one color.";
- Mech Hangar: "{3}, {T}: Target Vehicle becomes an artifact creature until
  end of turn.";
- Peacewalker Colossus: "{1}{W}: Another target Vehicle you control becomes
  an artifact creature until end of turn.";
- Ajani's Chosen: "Whenever an enchantment you control enters, create a 2/2
  white Cat creature token. If that enchantment is an Aura, you may attach it
  to the token.".

**Reads.** An Equipment's attach to "that creature" reads a list of creature
types its controller controls. An Aura moves onto an entering creature only
where it could enchant it; an engine seat moves it only onto its own
creature, and a human is asked. An Equipment token named Sword carries its
quoted line and its equip as its own text. A permanent attaches itself to
its target by its name, and a loyalty ability's ten mana of any one color is
its controller's choice of color. A Vehicle can become an artifact creature
with no one crewing it, and "another target Vehicle" is never the source. An
entering Aura can be offered the token made beside it; an engine seat leaves
it where it was cast.

**A trigger with no target.** A human's "you may attach this Equipment to
it" trigger (Hero's Blade) was asked for a target it does not have. The
entering creature is the host, and only the attach is asked.

**Validation.** 21 focused tests at three engine seats:
- Sword of the Squeak onto an entering Heartfire Hero, never a Grizzly Bears;
- Shielded by Faith onto its controller's entering Hill Giant, never an
  opponent's;
- Blacksmith's Talent's Sword token equipped for {2} at +1/+1;
- The Aetherspark attached to a Grizzly Bears with its counter, and its −10
  adding ten mana of one color;
- Mech Hangar animating a Smuggler's Copter as a 3/3;
- Peacewalker Colossus animating another Vehicle and refusing itself;
- Ajani's Chosen's Cat for an entering Pacifism, the Aura left on its host by
  an engine seat and moved onto the Cat when accepted.

The browser drive `scripts/drive-keywords-379-388.mjs` adds two flows:
- the human's Mech Hangar animating their Smuggler's Copter;
- the human moving Shielded by Faith from their Grizzly Bears onto the Hill
  Giant they cast.

The full suite passes 16,644 tests plus one expected failure across 945 files.
A fresh four-seat Practice game finishes in 142 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,550 to 5,552 served
rows (The Aetherspark); the fixed top 1,000, the presets and the supplied
corpus are unchanged. The top 5,000 goes from 4,441 to 4,442 executable
buckets and from 8,976 to 8,984 served rows.

Not yet served: Blacksmith's Talent's level 2 ("attach target Equipment you
control to up to one target creature you control", a trigger with two
targets) and The Aetherspark's first line.

This is the tenth of ten clusters toward 0.79.0. Arbitrary valid Commander
deck support remains in progress.
