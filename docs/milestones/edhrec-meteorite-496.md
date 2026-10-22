# EDHREC cluster 496 — Named artifact tokens

Two named colorless artifact tokens with abilities of their own:
- Roxanne, Starfall Savant: "Whenever Roxanne enters or attacks, create a
  tapped colorless artifact token named Meteorite with "When this token
  enters, it deals 2 damage to any target" and "{T}: Add one mana of any
  color."";
- Weapons Manufacturing: "Whenever a nontoken artifact you control enters,
  create a colorless artifact token named Munitions with "When this token
  leaves the battlefield, it deals 2 damage to any target."".

**Reads.** A named colorless artifact token (the named tokens of cluster
476, now noncreature) carries each quoted line as its own printed text,
taken only when it compiles whole (the quoted token abilities of cluster
142). The Meteorite's entry deals its damage as any card's would: the human
chooses the target as the trigger goes on the stack, an engine seat aims at
an opponent. Munitions deals its
2 when it leaves the battlefield. With Roxanne's Cat mana, every line of
both cards is served.

**Validation.** 7 focused tests at three engine seats:
- the Meteorite read named, tapped, with its two lines;
- Roxanne enters: a tapped Meteorite deals 2 to an opponent and taps for
  mana;
- Sol Ring enters beside Weapons Manufacturing: Munitions made, and
  destroyed it deals 2 to an opponent.

The browser drive `scripts/drive-keywords-489-498.mjs` (scenario
`keywords-489-498`) adds one flow: the human casts Roxanne, and a tapped
Meteorite deals 2 damage to AI, the target they chose as its trigger went
on the stack.

The full suite passes 17,513 tests plus one expected failure across 1,053
files. A fresh four-seat Practice game finishes in 136 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,548 to 4,550
executable buckets and from 9,212 to 9,214 served rows.

This is the eighth of ten clusters toward 0.90.0. Arbitrary valid Commander
deck support remains in progress.
