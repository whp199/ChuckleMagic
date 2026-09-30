# EDHREC cluster 235 — emblem statics

Cluster 234 served the emblems that trigger. This one serves the static
emblems whose effect a reader already applies, once that reader is shown the
emblem:
- **Grants the statics layer applies from an emblem as from a permanent:**
  anthems with a keyword list, lords and base power and toughness. Examples
  are Vivien Reid's "Creatures you control get +2/+2 and have vigilance,
  trample, and indestructible", Kaito, Bane of Nightmares' "Ninjas you
  control get +1/+1" (its +1, so each activation adds another emblem), and
  The Capitoline Triad's base 9/9. The gate is the statics layer's own
  "does it grant this" answer for the sentence.
- **No maximum hand size:** Wrenn and Seven's emblem. The hand-size reader
  now reads the seat's emblems.
- **Free casts from the hand:** Tamiyo, Field Researcher's emblem, which is
  Omniscience's line. The free-cast reader now reads the seat's emblems.

Two old errors are fixed on the way:
- **Wrenn and Seven's hand size.** Her own printed emblem text ("You get an
  emblem with "You have no maximum hand size."") was read as if the walker
  itself granted it, so merely controlling her removed the hand limit before
  her ultimate. A permanent's text is now read without the quotes of the
  emblems it makes. The coverage report had credited the same misreading to
  Tamiyo, the Moon Sage and Mordenkainen, whose ultimates are not yet read.
  Those two rows now score dead, which is the truth.
- **Mass returns to the hand.** "Return all permanent cards from your
  graveyard to your hand" (Wrenn and Seven's −8) was taken by the one-card
  regrowth template, as a single pick. It now returns every matching card,
  and the whole −8 resolves.

**Validation.** 16 focused tests:
- the served emblems, and Elspeth's and Narset's still refused;
- Vivien Reid's anthem at each of the four seats (its controller's creatures
  only);
- Kaito's Ninjas, with two emblems stacking;
- The Capitoline Triad's base 9/9;
- Wrenn and Seven keeping the maximum of seven on the battlefield and
  removing it through her emblem, at each seat;
- her −8 returning the permanent cards and leaving the spell;
- Tamiyo, Field Researcher's emblem casting a spell for nothing, at each
  seat.

The browser drive activates Vivien Reid's −8 from the card menu: her emblem
exists, and hovering the player's Grizzly Bears previews them at 4/4. The
full suite passes 13,525 tests plus one expected failure across 762 files. A
fresh four-seat Practice game finishes in 78 seconds with zero stalls or
validator refusals.

Coverage has no regressions in the four reports. In the top 3,000, Tamiyo,
Field Researcher now executes (0 → 1 of 3 rows; 2,662 → 2,663 executable
buckets; 5,258 → 5,259 of 5,911 served rows). Measured on the 83 emblem
cards, Tamiyo, Vivien Reid and Kaito gain their emblem rows (149 → 150 of 300
served rows, executable cards 70 → 71, after the two corrected rows above).

Not yet served:
- The Capitoline Triad's activation (its graveyard-exile cost), Mordenkainen's
  and Tamiyo, the Moon Sage's other halves, and Tamiyo, Inquisitive Student's
  back face: their emblems work once they exist, but these abilities that
  make them are not read;
- "Artifacts, creatures, enchantments, and lands you control have
  indestructible" (Elspeth, Knight-Errant), "Your opponents can't cast
  noncreature spells" (Narset Transcendent), instant-speed loyalty for every
  walker (Teferi, Temporal Archmage), and graveyard play (Wrenn and
  Realmbreaker);
- emblems that grant activated abilities (Mu Yanling, Koth of the Hammer,
  Arlinn Kord), and two-quote emblems (Saheeli, Filigree Master).

This is the second cluster toward 0.50.0. Arbitrary valid Commander deck
support remains in progress.
