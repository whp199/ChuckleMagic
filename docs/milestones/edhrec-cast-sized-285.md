# EDHREC cluster 285 — cast triggers sized by the spell, and composite wards

Cast triggers sized by the spell cast, or acting on the permanent by name,
did nothing:
- Ovika, Enigma Goliath: "Whenever you cast a noncreature spell, create X
  1/1 red Phyrexian Goblin creature tokens, where X is the mana value of
  that spell. They gain haste until end of turn.", and its "Ward—{3}, Pay 3
  life.";
- Saruman, the White Hand: "… amass Orcs X, where X is that spell's mana
  value.";
- Skittering Cicada: "Whenever you cast a colorless spell, until end of
  turn, this creature gains trample and gets +X/+X, where X is that spell's
  mana value.";
- Lozhan, Dragons' Legacy: "… Lozhan deals damage equal to that spell's
  mana value to any target that isn't a commander.";
- Ramos, Dragon Engine: "Whenever you cast a spell, put a +1/+1 counter on
  Ramos for each of that spell's colors.";
- Ardbert, Warrior of Darkness: "Whenever you cast a white spell, put a
  +1/+1 counter on each legendary creature you control. They gain vigilance
  until end of turn." (and menace for a black spell);
- Basim Ibn Ishaq: "Whenever you cast a historic spell, draw a card. Basim
  Ibn Ishaq can't be blocked this turn.";
- Sorcerer Class: "Whenever you cast an instant or sorcery spell, that spell
  deals damage to each opponent equal to the number of instant and sorcery
  spells you've cast this turn.";
- Gisa, the Hellraiser: "Ward—{2}, Pay 2 life."

**The reads.**
- "the mana value of that spell" is the cast spell's mana value, as "that
  spell's mana value" already was (Kaervek); its colors count too.
- Amass, a pump with keywords, counters on the permanent by name and its
  unblockability this turn take that count.
- "They gain haste" after tokens, and "They gain vigilance" after counters
  on each legendary creature you control, reach the same objects.
- "any target that isn't a commander" leaves commanders out of the target
  choice.
- A ward may ask for mana and life together: both are paid, or the spell
  is countered.

**Validation.** 10 focused tests:
- the reads;
- at three engine seats: Ovika's three hasty Goblins and Saruman's Army of
  three for a Divination, Skittering Cicada's +1/+1 and trample for a Sol
  Ring, and Ramos's two counters for Lightning Helix and none for a Sol
  Ring;
- at three engine seats: Lozhan's targets exclude a commander, Ardbert's
  counters and vigilance on legendary creatures only, Basim's draw and
  unblockability, and Sorcerer Class at level 3 dealing 1, then 2;
- at three engine seats: Ovika's ward countering an opponent's Bolt that
  can't pay {3}, and taking {3} and 3 life from one that can.

The browser drive `scripts/drive-keywords-284-288.mjs` adds one flow: the
human's Divination with Ovika makes three hasty Goblins, and the human's
Lightning Bolt at the AI's Ovika meets its ward, which the human can't pay.

The full suite passes 14,617 tests plus one expected failure across 842
files. A fresh four-seat Practice game finishes in 59 seconds with zero
stalls or validator refusals.

Coverage has no regressions. These cards rank past 3,000, so the fixed top
1,000, the top 3,000, the presets and the supplied corpus are unchanged;
the top 5,000 goes from 4,060 to 4,064 executable buckets and from 8,192 to
8,203 served rows across the nine cards above.

Not yet served: Chrome Host Seedshark's incubate, Merrow Reejerey's "tap or
untap target permanent", and Lord of the Nazgûl's nine-Wraith clause.

This is the second cluster toward 0.61.0. Arbitrary valid Commander deck
support remains in progress.
