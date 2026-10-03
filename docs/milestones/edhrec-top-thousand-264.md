# EDHREC cluster 264 — four top-1,000 holdouts

Four cards from the fixed top 1,000 whose main line did nothing:
- Buster Sword: "Whenever equipped creature deals combat damage to a
  player, draw a card, then you may cast a spell from your hand with mana
  value less than or equal to that damage without paying its mana cost.";
- Saw in Half: "Destroy target creature. If that creature dies this way,
  its controller creates two tokens that are copies of that creature,
  except their power is half that creature's power and their toughness is
  half that creature's toughness. Round up each time.";
- Sword of Hearth and Home: "… exile up to one target creature you own,
  then search your library for a basic land card. Put both cards onto the
  battlefield under your control, then shuffle.";
- Hydroelectric Specimen: "When this creature enters, you may change the
  target of target instant or sorcery spell with a single target to this
  creature."

**Buster Sword** draws, then opens the hand's free-cast window capped by
the trigger's combat damage. Only spells whose mana value fits are offered.

**Saw in Half** reads the ledger its own destroy writes. A creature that
did not die (indestructible, regenerated, or exiled instead) gives nothing.
One that died gives its controller two token copies, each with half its
last-known power and toughness, rounded up. Each copy's entry ability
fires.

**Sword of Hearth and Home** is served by the search rung, with the blink
as its rider. The human picks the creature they own (or none) through the
table's click flow, then the basic land in the library search. An engine
seat blinks its most valuable creature with an entry ability, never the
one carrying the Sword, and takes no target when nothing is worth it. The
creature returns under its controller's control; the land enters untapped.

**Hydroelectric Specimen**'s entry targets a spell on the stack. It is
served by the change-the-target rung, which offers only the Specimen as
the new target. The human chooses to take the change or keep the targets.
An engine seat takes it when it pulls harm off its own permanent or face,
or a gift off another seat's, and otherwise keeps the targets. A click on
a spell on the stack is now checked against the stack item itself, so the
table accepts the Lightning Bolt it aims at.

**Validation.** 17 focused tests:
- the reads;
- Buster Sword at three engine seats, and a human offered only the spells
  that fit;
- Saw in Half at three engine seats (an opponent's 3/3 into two 2/2s, its
  own 5/5 into two 3/3 fliers), an indestructible creature that makes no
  copies, and Mulldrifter's entry firing once per copy;
- Sword of Hearth and Home at three engine seats, and with nothing worth
  blinking;
- Hydroelectric Specimen at two engine seats, an engine seat keeping its
  own Bolt's target, and a human taking or declining the change.

The browser drive `scripts/drive-keywords-264-268.mjs` (scenario
`keywords-264-268`) plays all four through the table:
- Buster Sword's window offers Serra Angel and not Shivan Dragon;
- Saw in Half on the player's own Mulldrifter makes two 1/1 copies that draw
  two cards each;
- Sword of Hearth and Home blinks a Mulldrifter and puts a Plains onto the
  battlefield untapped;
- the opponent's Lightning Bolt at the player's Grizzly Bears is moved onto
  the flashed-in Hydroelectric Specimen.

The full suite passes 14,300 tests plus one expected failure across 821
files. A fresh four-seat Practice game finishes in 102 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000 goes from 989 to 991
executable buckets and from 1,811 to 1,815 served rows; the top 3,000 from
2,683 to 2,685 and from 5,281 to 5,285. The four cards are Saw in Half,
Hydroelectric Specimen, Buster Sword and Sword of Hearth and Home.

Not yet served: Archdruid's Charm, Tibalt's Trickery, Beseech the Mirror,
Springheart Nantuko's landfall copy, Opposition Agent's search lines and
The Soul Stone's harnessed upkeep return, the rest of the top 1,000's
holdouts.

This is the first cluster toward 0.57.0. Arbitrary valid Commander deck
support remains in progress.
