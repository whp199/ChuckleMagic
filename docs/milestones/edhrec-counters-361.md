# EDHREC cluster 361 — Counters spent and counted

Costs that remove a counter, and instructions that read the counters left,
that did nothing or worked wrongly:
- Fain, the Broker: "{T}, Remove a counter from a creature you control:
  Create a Treasure token.";
- O'aka, Traveling Merchant: "{T}, Remove a counter from a nonland permanent
  you control: Draw a card.";
- Power Conduit: "{T}, Remove a counter from a permanent you control: Choose
  one — …";
- Invigorating Hot Spring: "Remove a +1/+1 counter from this enchantment:
  Put a +1/+1 counter on target creature you control. Activate only as a
  sorcery and only once each turn.";
- Dawn of a New Age: "At the beginning of your end step, remove a hope
  counter from this enchantment. If you do, draw a card. Then if this
  enchantment has no hope counters on it, sacrifice it and you gain 4 life.";
- Reckoner Bankbuster: "… Draw a card. Then if there are no charge counters
  on this Vehicle, create a Treasure token and a 1/1 colorless Pilot creature
  token with "This token crews Vehicles as though its power were 2
  greater."";
- Shorikai, Genesis Engine: the same Pilot token;
- Treasure Map: "Then if there are three or more landmark counters on it,
  remove those counters, transform this artifact, and create three Treasure
  tokens.";
- Edgar Markov's Coffin: "create a 1/1 white and black Vampire creature token
  with lifelink and put a bloodline counter on Edgar Markov's Coffin. Then if
  there are three or more bloodline counters on it, remove those counters and
  transform it.";
- Strixhaven Stadium: "Then if it has ten or more point counters on it,
  remove them all and that player loses the game.";
- Gemstone Mine: "{T}, Remove a mining counter from this land: Add one mana
  of any color. If there are no mining counters on this land, sacrifice it.".

**Reads.** "Remove a counter from a creature, nonland permanent, permanent,
artifact or land you control" is a cost: its controller picks a permanent of
theirs with a counter. A permanent with several kinds loses a -1/-1 counter
first, then any kind but +1/+1, lore and loyalty. The engine seats pick the
permanent whose counter costs least to lose. "Activate only as a sorcery and
only once each turn" now sets both limits. Dawn of a New Age's draw happens
only when it had a hope counter to remove. Its sacrifice and Bankbuster's
tokens are read after the removal, as the instruction resolves. The Pilot
counts 2 more power when it crews, but not when it saddles. Treasure Map,
Edgar Markov's Coffin and Strixhaven Stadium count their counters after the
one the ability just put on. Gemstone Mine's sacrifice is part of its mana
ability, so the mine taps for mana without using the stack.

**Validation.** 25 focused tests, most at three engine seats:
- the reads of all eleven cards and the Pilot's bonus;
- Fain taking a +1/+1 counter from its controller's Grizzly Bears for a
  Treasure, and refusing with no counter about; O'aka refusing a land's
  counter and taking Dawn of a New Age's;
- Invigorating Hot Spring moving a counter once, refusing a second
  activation that turn and refusing in combat;
- Dawn of a New Age with two, one and no hope counters;
- Reckoner Bankbuster's last counter making a Treasure and a Pilot, the
  Pilot alone crewing a Bankbuster, a Grizzly Bears alone not;
- Treasure Map's third counter, Edgar Markov's Coffin's third counter,
  Strixhaven Stadium's tenth, and each one counter short;
- Gemstone Mine with one and three mining counters.

The browser drive `scripts/drive-keywords-359-363.mjs` adds two flows:
- Fain, the Broker takes the counter from the human's Grizzly Bears, the
  only creature with one, for a Treasure;
- Reckoner Bankbuster's last charge counter draws the human a card and makes
  a Treasure and a Pilot, and the Pilot alone crews the Bankbuster.

The full suite passes 16,078 tests plus one expected failure across 918 files.
A fresh four-seat Practice game finishes in 97 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,527 to 5,528 served
rows (Shorikai, Genesis Engine); the fixed top 1,000, the presets and the
supplied corpus are unchanged. The top 5,000 goes from 4,342 to 4,348
executable buckets and from 8,765 to 8,780 served rows.

Not yet served: a human choosing which kind of counter to remove when a
permanent has several, Primal Amulet's optional transform, Jeweled Amulet's
noted mana type, and Scholar of New Horizons' search.

This is the third cluster toward 0.76.0. Arbitrary valid Commander deck
support remains in progress.
