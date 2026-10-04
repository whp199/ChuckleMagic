# EDHREC cluster 349 — Digs

"Look at the top N cards" effects whose picks did nothing:
- Karumonix, the Rat King: "look at the top five cards of your library. You
  may reveal any number of Rat cards from among them and put the revealed
  cards into your hand. …" (and "Other Rats you control have toxic 1.");
- Lupinflower Village: "… You may reveal a Bat, Bird, Mouse, or Rabbit card
  from among them and put it into your hand. …";
- Horn of the Mark: "Whenever two or more creatures you control attack a
  player, look at the top five cards of your library. …";
- Trail of Crumbs: "Whenever you sacrifice a Food, you may pay {1}. If you
  do, look at the top two cards of your library. …";
- Winota, Joiner of Forces: "… You may put a Human creature card from among
  them onto the battlefield tapped and attacking. It gains indestructible
  until end of turn. …";
- Genesis Ultimatum: "Look at the top five cards of your library. Put any
  number of permanent cards from among them onto the battlefield and the rest
  into your hand.";
- Famished Worldsire: "When this creature enters, look at the top X cards of
  your library, where X is this creature's power. Put any number of land
  cards from among them onto the battlefield tapped, then shuffle."

**Reads.** A dig's pick may put "the revealed cards" into its controller's
hand. The pick may name a list of creature types, now including Bat, Mouse
and Rabbit. A creature it puts onto the battlefield may enter tapped and
attacking the player the triggering creature attacks, with keywords until end
of turn. The rest may go into the hand, or stay and be shuffled. A dig may be
a pay gate's payoff. "Two or more creatures you control attack a player"
triggers on the attack event for each player, and "Whenever you sacrifice a
Food" (or a Treasure or a Blood) is a sacrifice trigger. A typal lord's
"have toxic 1" adds to the poison its creatures deal.

**Validation.** 23 focused tests, most at three engine seats:
- the reads;
- Karumonix taking both Rat Colonies, with toxic for the other Rats;
- Lupinflower Village finding Mirkwood Bats;
- Horn of the Mark digging for two attackers and not for one;
- Winota's Elite Vanguard tapped, attacking and indestructible;
- Genesis Ultimatum's permanents onto the battlefield and the Lightning Bolts
  into the hand;
- Famished Worldsire's two lands from its top three, at power 3;
- Trail of Crumbs paying {1} as a Food is sacrificed and finding Hill Giant;
- a human choosing one of Karumonix's Rats.

The browser drive `scripts/drive-keywords-349-353.mjs` (scenario
`keywords-349-353`) plays two flows:
- the human's Karumonix enters and they take both Rat Colonies;
- the human's Llanowar Elves attacks and Winota puts Elite Vanguard onto the
  battlefield attacking the AI, indestructible.

The full suite passes 15,842 tests plus one expected failure across 906 files.
A fresh four-seat Practice game finishes in 110 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,301 to 4,306
executable buckets and from 8,674 to 8,682 served rows.

Not yet served: Armored Skyhunter's Aura or Equipment with its attach,
Gilgamesh, Master-at-Arms's attach to a Samurai, Ao, the Dawn Sky's total
mana value pick, and Flow State's two cards instead.

This is the first cluster toward 0.74.0. Arbitrary valid Commander deck
support remains in progress.
