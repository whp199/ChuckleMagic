# EDHREC cluster 413 — Divided damage spells

A spell's damage divided as its caster chooses:
- Forked Bolt, Twin Bolt and Fire (Fire // Ice): "deals 2 damage divided as
  you choose among one or two targets";
- Arc Lightning: "deals 3 damage divided as you choose among one, two, or
  three targets";
- Electrolyze: the same 2 damage, then "Draw a card.";
- Rolling Thunder: "deals X damage divided as you choose among any number of
  targets";
- Pyrokinesis and Fire Covenant: damage divided "among any number of target
  creatures", Fire Covenant's X the life its additional cost paid;
- Shatterskull Smashing: "deals X damage divided as you choose among up to
  two target creatures and/or planeswalkers. If X is 6 or more, Shatterskull
  Smashing deals twice X damage divided as you choose among them instead.".

**Reads.** Such a spell announces its targets and their division as it goes
on the stack, before any player has priority, in the session a trigger's
division uses (Inferno Titan): the human picks the targets and divides the
damage in the division dialog. An engine seat aims at the opposition, never
its own side beyond what it must choose, and gives each creature or
planeswalker what kills it, the rest to a player. The damage is dealt to the
targets still legal as it resolves, then Electrolyze's card is drawn. A
trigger's division now follows the same engine-seat policy.

**Validation.** 15 focused tests at three engine seats:
- an engine seat's Forked Bolt dividing its 2 among the opposition;
- the human dividing Forked Bolt 1 to a Grizzly Bears and 1 to its
  controller;
- Electrolyze's damage and card, and Rolling Thunder's X of 4 among the
  opponents;
- Shatterskull Smashing at X 6 dealing 12 between a Serra Angel and a Hill
  Giant, both killed;
- Fire Covenant paying 4 life and dealing 4 to a Serra Angel.

The browser drive `scripts/drive-keywords-409-418.mjs` (scenario
`keywords-409-418`) adds two flows:
- the human's Forked Bolt, 1 damage to AI's Grizzly Bears and 1 to AI2 in
  the division dialog;
- the human's Electrolyze, both damage to AI's Grizzly Bears, then a card.

The full suite passes 17,026 tests plus one expected failure across 970 files.
A fresh four-seat Practice game finishes in 194 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,826 to 2,828 executable
buckets and from 5,580 to 5,582 served rows (Shatterskull Smashing, Fire
Covenant); the fixed top 1,000, the presets and the supplied corpus are
unchanged. The top 5,000 goes from 4,497 to 4,499 executable buckets and from
9,088 to 9,090 served rows.

Not yet served: Fiery Justice's and Magma Opus's other targets, and a copy
of a divided-damage spell.

This is the fifth of ten clusters toward 0.82.0. Arbitrary valid Commander
deck support remains in progress.
