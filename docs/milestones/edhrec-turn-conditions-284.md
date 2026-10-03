# EDHREC cluster 284 — conditions on the turn's events, and decayed

Triggers whose intervening "if" reads what happened this turn, and counts of
the turn's events, did nothing:
- Jadar, Ghoulcaller of Nephalia: "At the beginning of your end step, if you
  control no creatures with decayed, create a 2/2 black Zombie creature
  token with decayed.";
- Lunar Convocation: "… if you gained and lost life this turn, create a 1/1
  black Bat creature token with flying.";
- The Chain Veil: "… if you didn't activate a loyalty ability of a
  planeswalker this turn, you lose 2 life.";
- Éowyn, Shieldmaiden: "At the beginning of combat on your turn, if another
  Human entered the battlefield under your control this turn, create two 2/2
  red Human Knight creature tokens with trample and haste.";
- Luminarch Ascension: "At the beginning of each opponent's end step, if you
  didn't lose life this turn, you may put a quest counter on this
  enchantment." and its Angel, "Activate only if this enchantment has four
  or more quest counters on it.";
- Scytheclaw Raptor and March of the World Ooze: "… if it's not their
  turn, …"; Tataru Taru: "Whenever an opponent draws a card, if it isn't
  that player's turn, create a tapped Treasure token.";
- The Raven Man: "At the beginning of each end step, if a player discarded a
  card this turn, create a 1/1 black Bird creature token with flying and
  "This token can't block."";
- Gadrak, the Crown-Scourge: "… a Treasure token for each nontoken creature
  that died this turn.", and Gyome, Master Chef: "… a number of Food tokens
  equal to the number of nontoken creatures you had enter the battlefield
  under your control this turn.", with its "Target creature gains
  indestructible until end of turn. Tap it.";
- High Score, Glimmervoid, Helix Pinnacle, Liliana's Contract and Bandit's
  Talent's upkeep and draw-step levels.

**The turn's ledgers.** Each seat's discards, entries and loyalty
activations are recorded for the turn, as are nontoken creatures dying, and
cleared as a turn begins. Discards, entries and deaths are counted on the
event bus (`engine/events.js`); loyalty activations at the two places a
loyalty ability is activated.

**The conditions** (`engine/boardTriggerConditions.js`) read those ledgers,
the life gained and lost this turn, whose turn it is against the event's
player, a hand's size, the board (no creatures with a keyword, no
artifacts, the greatest power, Demons with different names) and the
source's counters. "Tap it" taps the ability's own target. A token "with
flying and "This token can't block."" carries both.

**Decayed** (CR 702.147a) is now enforced: a creature with decayed can't
block, and when it attacks it is sacrificed at end of combat. The cluster
144 audit had left Jadar unread for this reason.

**Validation.** 13 focused tests:
- the reads;
- at three engine seats: Jadar's Zombie can't block, and is sacrificed at
  end of combat after it attacks;
- at three engine seats: Jadar, Lunar Convocation, Gadrak, Glimmervoid and
  The Raven Man at end steps, each against its condition both ways;
- at three engine seats: Gyome (its Foods and its "Tap it"), High Score,
  The Chain Veil and Luminarch Ascension;
- at three engine seats: Éowyn at combat, Scytheclaw Raptor and March of the
  World Ooze against an opponent's spell on and off its turn, Tataru Taru's
  once-a-turn Treasure, Bandit's Talent at level 3, and Helix Pinnacle and
  Liliana's Contract winning.

The new browser drive `scripts/drive-keywords-284-288.mjs` (scenario
`keywords-284-288`) plays two flows:
- Luminarch Ascension's Angel ability refused from the card menu at three
  quest counters, and creating the Angel at four;
- Jadar's decayed Zombie at the human's end step.

The full suite passes 14,607 tests plus one expected failure across 841
files; two pinned state shapes gained the new ledger fields. A fresh
four-seat Practice game finishes in 110 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,727 to 2,730
executable buckets and from 5,375 to 5,378 served rows (Tataru Taru, Jadar
and The Chain Veil). Most of this family sits past rank 3,000: the top
5,000 goes from 4,051 to 4,060 executable buckets and from 8,173 to 8,192
served rows across 16 cards. The fixed top 1,000, the presets and the
supplied corpus are unchanged.

Not yet served: The Chain Veil's extra loyalty activations, March of the
World Ooze's base 6/6 Oozes, Tataru Taru's entry draw for an opponent, and
Rith's "dealt excess damage this turn".

This is the first cluster toward 0.61.0. Arbitrary valid Commander deck
support remains in progress.
