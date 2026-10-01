# EDHREC cluster 238 — collect evidence

Twenty-two Commander-legal cards collect evidence: "exile cards with total
mana value N or greater from your graveyard". It appears in three places:
as part of an activated ability's cost, as a spell's optional additional
cost, and as a trigger's "you may collect evidence N". None of the three
was served before this cluster.

- **The cost** "Collect evidence N" is picked like crew, with mana value in
  place of power. The picker says "Exile to collect evidence — total mana
  value N". An engine seat exiles the fewest cards that reach N, largest
  mana value first. Forensic Researcher, Polygraph Orb and Kylox's
  Voltstrider now activate; the Voltstrider's "becomes an artifact creature
  until end of turn" is crew's animation.
- **The optional additional cost** "As an additional cost to cast this
  spell, you may collect evidence N" is a choice, like bargain's. The human
  picks the branch, then the cards. A cast that collected stamps the spell,
  and a permanent spell carries the stamp onto the battlefield. "If evidence
  was collected" reads that stamp:
  - Extract a Confession's greatest-power edict;
  - Crimestopper Sprite's stun counter;
  - Vitu-Ghazi Inspector's entry, which triggers only then.

  The practice AI collects whenever its graveyard can pay.
- **The gate** "You may collect evidence N. If you do, …" is asked as the
  ability resolves. A human picks the cards, or declines by choosing none;
  an engine seat collects when it can. This covers Izoni's Spiders, and
  Evidence Examiner's and Surveillance Monitor's own collections.
- **"Whenever you collect evidence"** fires for its controller's
  collections, whichever way they were paid (Evidence Examiner investigates,
  Surveillance Monitor makes a Thopter).

Fixed on the way: Cryptex's "{T}, Collect evidence 3: Add one mana of any
color" was read as a free mana source, so the mana solver could tap it
without paying. A mana line with that cost is no longer an automatic source.
It can still be activated by hand, paying the evidence.

**Validation.** 14 focused tests:
- the compiled cost, choice, gate and payoff trigger;
- Forensic Researcher at each of the four seats, and refused without the
  mana value;
- Extract a Confession with and without evidence;
- Crimestopper Sprite and Vitu-Ghazi Inspector;
- Izoni at each engine seat, and with too little;
- a human answering the gate: declining, falling short and collecting;
- the payoff triggers, for their controller only;
- Kylox's Voltstrider and Cryptex;
- the practice AI's cast.

The browser drive activates Forensic Researcher's evidence ability from the
card menu: the picker takes the graveyard's Serra Angel, which is exiled
while the Forest stays, and the AI's Grizzly Bears become tapped. The full
suite passes 13,566 tests plus one expected failure across 765 files. A
fresh four-seat Practice game finishes in 163 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The evidence cards rank below the audited top
3,000, so those numbers do not move. Measured on the 22 evidence cards, 11
now execute (6 before), and 25 of their 42 ability rows are served (14 of
49 before; the additional-cost lines now read as costs, not ability rows).

Not yet served:
- Analyze the Pollen's other search, Behind the Mask's base power and
  toughness, Bite Down on Crime's bite (its discount is read), and Deadly
  Cover-Up's exile;
- "When you do" after collecting (Sample Collector, Memory Vampire), and
  Lamplight Phoenix's return;
- ward and bestow paid with evidence (Axebane Ferox, Detective's Phoenix),
  Conspiracy Unraveler's alternative cost, Tenth District Hero's and Hedge
  Whisperer's effects.

This is the fifth cluster toward 0.50.0. Arbitrary valid Commander deck
support remains in progress.
