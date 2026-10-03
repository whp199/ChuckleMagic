# EDHREC cluster 271 — protection from card types, and the next-cast instants

Rows that did nothing:
- Sword of Wealth and Power: "Equipped creature gets +2/+2 and has
  protection from instants and from sorceries." The +2/+2 landed; the
  protection did not;
- Spirit Mantle and Unquestioned Authority: "Enchanted creature … has
  protection from creatures.";
- Greensleeves, Maro-Sorcerer: "Protection from planeswalkers and from
  Wizards". The Wizards after "and from" were not read either;
- Serra's Emissary: "As this creature enters, choose a card type." and "You
  and creatures you control have protection from the chosen card type." An
  older test pinned the choice's refusal until protection from a card type
  existed;
- Galvanic Iteration and Twinferno: an instant's "When you next cast an
  instant or sorcery spell this turn, copy that spell" was read as a trigger
  of the instant itself.

**Protection from a card type** (`engine/protectionTypes.js`). A protection
quality may now name a card type: creatures, instants, sorceries,
planeswalkers, artifacts, enchantments, lands or battles. It may be printed,
or granted by an Equipment, an Aura or an anthem. The source's type line
decides, so it reaches the three places protection already worked:
- targeting: a creature's ability can't aim at a creature with protection
  from creatures, and an instant can't aim at one with protection from
  instants;
- blocking: no creature can block a creature with protection from
  creatures;
- damage from such a source is prevented.

A creature type after "and from" is read too.

**Serra's Emissary** asks for its card type as it enters. The human picks
from the card types. An engine seat names the type its opponents show most:
their nonland permanents first, then their graveyards. It reads public
zones only. The creatures its controller controls gain that protection, and
so does its controller:
- spells and abilities from sources of that type can't target them;
- such a source can't enchant them;
- damage such a source would deal them is prevented.

The nameplate shows it ("PROT: CREATURES").

**Galvanic Iteration and Twinferno.** On an instant or sorcery, "When you
next cast …" is what the spell does as it resolves: it leaves cluster 270's
one-shot record. Twinferno's other mode, double strike, already worked, so
the record makes the whole modal readable.

**Validation.** 18 focused tests:
- the reads: printed (Greensleeves, Emrakul, the Promised End), granted
  (the Sword, Spirit Mantle, Unquestioned Authority), the Emissary's choice
  and the two instants;
- Sword of Wealth and Power at three engine seats: Lightning Bolt and Flame
  Slash can't aim at the equipped creature, Prodigal Pyromancer still can,
  and Pyroclasm deals it nothing;
- Spirit Mantle at three engine seats: no creature blocks it, no creature's
  ability aims at it, a Bolt still can, and a Hill Giant it blocks deals it
  nothing and dies;
- Greensleeves: neither Prodigal Pyromancer (a Wizard) nor Chandra, Torch
  of Defiance can aim at it, but a Bolt can;
- Serra's Emissary at three engine seats: it names Creature against a
  creature board, the Hill Giant can't block the Bears, the Pyromancer can't
  aim at its controller while a Bolt can, and the Giant's combat damage to
  them is prevented. An instant-heavy opponent's graveyard names Instant;
- Galvanic Iteration and Twinferno at three engine seats each.

An older test pinned the Emissary's refusal "until protection from a card
type is built". As it asked, it now pins the prompt and the grant instead.

The browser drive `scripts/drive-keywords-269-273.mjs` adds four flows:
- Serra's Emissary: the human names Creature, the nameplate shows it, and
  the Hill Giant can't block the Grizzly Bears;
- Sword of Wealth and Power on the opponent's Bears: Lightning Bolt can't
  aim at them and kills the Hill Giant;
- Galvanic Iteration, then a Lightning Bolt whose copy the human aims at
  the Llanowar Elves;
- Spirit Mantle's Bears attacking past the Hill Giant for 3.

The full suite passes 14,408 tests plus one expected failure across 828
files. A fresh four-seat Practice game finishes in 113 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,697 to 2,701
executable buckets and from 5,309 to 5,316 served rows: Sword of Wealth and
Power, Spirit Mantle, Unquestioned Authority, Greensleeves, Serra's
Emissary, Galvanic Iteration and Twinferno. The supplied corpus goes from
298 to 299 executable buckets and from 548 to 550 served rows (Serra's
Emissary). The fixed top 1,000 and the presets are unchanged.

This is the third cluster toward 0.58.0. Arbitrary valid Commander deck
support remains in progress.
