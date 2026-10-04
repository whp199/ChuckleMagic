# EDHREC cluster 326 — Graveyard returns

Returns from the graveyard that did nothing:
- Metamorphosis Fanatic: "return up to one target creature card from your
  graveyard to the battlefield with a lifelink counter on it";
- Yuna, Hope of Spira: an enchantment card back at the end step with a
  finality counter on it;
- Gixian Puppeteer: "return another target creature card with mana value 3
  or less";
- Salvation Engine: an artifact card back as it attacks;
- Carmen, Cruel Skymarcher and Guardian Scalelord: a permanent card of mana
  value up to the attacker's power;
- Moseo, Vein's New Dean: a creature card of mana value up to the life its
  controller gained this turn;
- Bladewing the Risen's Dragon permanent card, Heliod, the Radiant Dawn's
  enchantment card that isn't a God, and Mudflat Village's Bat, Lizard, Rat,
  or Squirrel card;
- Elspeth Conquers Death III: a creature or planeswalker card, and a +1/+1
  or loyalty counter as its type takes;
- Unnatural Restoration, Revive the Shire, Sam's Desperate Rescue and
  Spawnbed Protector: a card back to hand, then a proliferate, a Food, the
  Ring's temptation or two Eldrazi Scions.

**Reads.** "Up to one target" may be announced with none: the ability then
resolves, returns nothing and nothing fizzles, and its other instructions
still happen. A practice seat aims it at its own best card. A return may
name a subtype, a list of them or one it spares, and "creature or
planeswalker card" is either. A counter it returns with is put on as it
enters. A permanent with a finality counter on it that would die is exiled
instead. The plain "return target creature card from your graveyard to the
battlefield" keeps its reading.

**Validation.** 51 focused tests, most at three engine seats:
- the reads;
- each return above, with the card left behind where the filter, the cap
  or "another" excludes it;
- the finality counter exiling Yuna's destroyed enchantment;
- the riders following the return, and nothing when the targeted card left
  before the spell resolved;
- a human choosing Metamorphosis Fanatic's target or none, and choosing
  what to proliferate after Unnatural Restoration.

The browser drive `scripts/drive-keywords-324-328.mjs` adds two flows:
- the human's Metamorphosis Fanatic returns their Hill Giant from the 0–1
  target picker with a lifelink counter;
- the human's Unnatural Restoration returns their Grizzly Bears to hand,
  then they proliferate their Llanowar Elves' +1/+1 counter.

The full suite passes 15,380 tests plus one expected failure across 883 files.
A fresh four-seat Practice game finishes in 103 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,772 to 2,775 executable
buckets and from 5,460 to 5,465 served rows (Unnatural Restoration, Carmen,
Cruel Skymarcher, Metamorphosis Fanatic, Mudflat Village and Revive the
Shire); the fixed top 1,000, the presets and the supplied corpus are
unchanged. The top 5,000 goes from 4,228 to 4,235 executable buckets and from
8,517 to 8,532 served rows.

Not yet served: returns of two or more targets (Reveillark, Smile at
Death), the mill-then-return triggers (Blossoming Tortoise, Teval),
Restoration Seminar's Paradigm, Trailtracker Scout's expend, and the
kicked or cast entry conditions (Nullpriest of Oblivion, Anti-Venom).

This is the third cluster toward 0.69.0. Arbitrary valid Commander deck
support remains in progress.
