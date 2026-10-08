# EDHREC cluster 372 — Conditional statics

Static lines that did nothing:
- Svyelun of Sea and Sky: "Svyelun has indestructible as long as you control
  at least two other Merfolk.";
- Agent Frank Horrigan: "Agent Frank Horrigan has indestructible as long as
  it attacked this turn.";
- Armored Scrapgorger: "This creature gets +3/+0 as long as it has three or
  more oil counters on it.";
- Lyse Hext: "As long as you've cast two or more noncreature spells this
  turn, Lyse Hext has double strike.";
- K-9, Mark I: "Negative — As long as K-9 is untapped, other legendary
  creatures you control have ward {1}.";
- Lumbering Worldwagon: "This Vehicle's power is equal to the number of lands
  you control.";
- Toph, the Blind Bandit: "Toph's power is equal to the number of +1/+1
  counters on lands you control.";
- Abomination of Llanowar: "Abomination of Llanowar's power and toughness are
  each equal to the number of Elves you control plus the number of Elf cards
  in your graveyard.".

**Reads.** The "as long as" conditions now include other creatures of a type
its controller controls (a changeling is every type), the creature having
attacked this turn, counters of any kind on it, the noncreature spells its
controller cast this turn, and the card being untapped by its own name. A
legendary card's first name is its own name in a self static too ("Svyelun").
Characteristic-defining power now reads "this Vehicle", the counters of one
kind on a kind of permanent, and two counts added together — which also
serves Multani, Yavimaya's Avatar's lands plus land cards, a sum a test had
pinned as refused.

**Validation.** 24 focused tests at three engine seats:
- Svyelun indestructible with a Merfolk Looter and a Changeling Outcast, and
  not with a Looter and a Grizzly Bears;
- Agent Frank Horrigan indestructible only after an attack;
- Armored Scrapgorger at 0/3 with two oil counters and 3/3 with three;
- Lyse Hext with double strike after two noncreature spells, not one;
- K-9's ward {1} on a Thalia, Guardian of Thraben while untapped, never on a
  Grizzly Bears or itself, and gone while tapped;
- Lumbering Worldwagon at 3/4 with three lands;
- Toph at power 3 for counters on two lands, not counting a creature's;
- Abomination of Llanowar at 3/3 for itself, a Llanowar Elves and an Elvish
  Mystic in the graveyard.

The browser drive `scripts/drive-keywords-369-378.mjs` adds two flows:
- the human's Svyelun surviving their own Murder beside two other Merfolk;
- the human's Lyse Hext attacking with double strike after two Lightning
  Bolts, the AI losing 14 in all.

The full suite passes 16,290 tests plus one expected failure across 929 files.
A fresh four-seat Practice game finishes in 142 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,379 to 4,380
executable buckets and from 8,849 to 8,857 served rows.

Not yet served: Elturel Survivors' attacking +X/+0, Oviya's and Blast-Furnace
Hellkite's grants to creatures attacking their controller's opponents,
Unlicensed Hearse's exiled cards, Toralf's Hammer's legendary bonus and
Sisay's colours among legendary permanents.

This is the fourth of ten clusters toward 0.78.0. Arbitrary valid Commander
deck support remains in progress.
