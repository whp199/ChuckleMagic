# EDHREC cluster 310 — Energy

Energy was gained and paid by count ("Pay eight {E}") since cluster 167;
these did nothing:
- Aether Hub and Solar Transformer: "{T}, Pay {E}: Add one mana of any
  color.";
- Unstable Amulet: "{T}, Pay {E}{E}: Exile the top card of your library.
  You may play it until you exile another card with this artifact.";
- Aetherworks Marvel: "Whenever a permanent you control is put into a
  graveyard, you get {E}." and "{T}, Pay six {E}: Look at the top six cards
  of your library. You may cast a spell from among them without paying its
  mana cost. Put the rest on the bottom of your library in a random
  order.";
- Izzet Generatorium: "If you would get one or more {E}, you get that many
  plus one {E} instead." and "{T}: Draw a card. Activate only if you've paid
  or lost four or more {E} this turn.";
- Lightning Runner: "you get {E}{E}, then you may pay eight {E}. If you
  pay, untap all creatures you control, and after this phase, there is an
  additional combat phase."

**Reads.** "Pay {E}" and "Pay {E}{E}" are energy costs by symbol. A mana
ability that pays energy is activated by hand, and the engine seats spend
energy on one only for a spell their lands cannot pay for. Energy paid is
tallied for the turn; each Izzet Generatorium adds one more {E} to every
gain. A gate may ask for energy ("If you pay" is its "If you do"), and a
seat pays when its energy covers it. Unstable Amulet's permission has no
clock and ends when the Amulet exiles another card. Aetherworks Marvel's
look holds the six cards face down for their looker, offers its nonland
cards free biggest first, and puts the rest on the bottom. A permanent is
put into a graveyard only from the battlefield.

**Validation.** 18 focused tests, most at three engine seats:
- the reads;
- Aether Hub's colour for {E}, counted in the turn's tally, and the
  practice seat paying it for Llanowar Elves;
- Izzet Generatorium's three {E} for two, and its draw only after four
  were paid; Lightning Runner's untap and combat at eight energy, and the
  energy kept at seven;
- Unstable Amulet's card still playable a turn later and no longer once
  the Amulet exiles another; Aetherworks Marvel's {E} for a Mind Stone put
  into the graveyard, and its free Shivan Dragon from the top six;
- the human's eight-{E} gate.

The browser drive `scripts/drive-keywords-309-313.mjs` adds two flows:
- the human pays {E} to Aether Hub for {G};
- the human attacks with Lightning Runner at six energy, pays eight, and
  their creatures untap for another combat.

The full suite passes 15,026 tests plus one expected failure across 867 files.
A fresh four-seat Practice game finishes in 114 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,150 to 4,153
executable buckets and from 8,396 to 8,404 served rows.

Not yet served: Volatile Stormdrake's exchange and energy-sized ransom,
and Chthonian Nightmare's "Pay X {E}".

This is the second cluster toward 0.66.0. Arbitrary valid Commander deck
support remains in progress.
