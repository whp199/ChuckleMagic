# 0.86.0 — Mazes and Mutineers

Ten Commander rules clusters serve rows that did nothing before. Older gaps
closed with them:
- "Destroy target creature if it has mana value 2 or less" read its
  condition as a limit on targeting; any creature is a legal target now,
  and the condition is read as the spell resolves;
- "This spell costs {1} less to cast for each creature that died this turn"
  counted the caster's creatures; it counts the turn's deaths now.

## 449 — Returning itself as a cost

**Shigeki, Jukai Visionary** returns itself to its owner's hand to pay for
its dig, then puts a land from the top four onto the battlefield tapped.

## 450 — Revolt

**Fatal Push** destroys a creature with mana value 2 or less, or 4 or less
once a permanent its caster controlled has left the battlefield this turn.

## 451 — Gates with different names

**Maze's End** returns itself to hand, fetches a Gate, and wins the game
once its controller controls ten Gates with different names.

## 452 — Protection for an enchantment

**Alseid of Life's Bounty** gives a creature or an enchantment its
controller controls protection from the colour of their choice.

## 453 — A look at a random card

**Urza's Bauble** shows its controller a card at random in a player's
hand, privately, and draws a card at the next upkeep.

## 454 — Taps that hold

**Tamiyo, Field Researcher**'s −2 taps two nonland permanents that don't
untap during their controller's next untap step.

## 455 — Flash by colour

**Yeva, Nature's Herald** lets its controller cast green creature spells as
though they had flash.

## 456 — Discard, then draw eight

**Blood for the Blood God!** discards its caster's hand, draws eight and
deals 8 damage to each opponent, discounted by the creatures that died this
turn.

## 457 — Kept by a tap

**Command Bridge** is kept when its controller taps an untapped permanent
they control, and sacrificed otherwise.

## 458 — Exiled for a Salamander

**Amphin Mutineer**'s entry exiles a non-Salamander creature, and its
controller creates a 4/3 Salamander Warrior.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's. The browser driver `scripts/drive-keywords-449-458.mjs` (scenario
`keywords-449-458`) plays ten flows through the table, one for each
cluster. Every cluster's fresh four-seat Practice game finished with zero
stalls or validator refusals.

The full suite passes 17,274 tests plus one expected failure across 1,015
files. Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.85.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,850 → 2,852 of 3,000 | 5,623/5,897 → 5,628/5,896 |
| Presets | 547/553, unchanged | 988/993, unchanged |
| Supplied corpus | 304/310, unchanged | 560/583, unchanged |

Most of this batch ranks inside the top 3,000; the top 5,000 goes from 4,529
to 4,532 executable buckets and from 9,151 to 9,159 served rows.

## Remaining scope

Not yet served, among others:
- Wall of Roots' -0/-1 counter cost, which can be paid summoning sick;
- the practice AI's use of instant removal such as Fatal Push in its own
  main phase, which it holds;
- Tamiyo, Field Researcher's +1;
- Underrealm Lich's draw replaced by a look at the top three;
- Timely Ward's flash when it targets a commander;
- Ride the Shoopuf's enchantment that becomes a creature for good;
- Eiganjo Castle's shield against the next 2 damage;
- Lulu, Stern Guardian's stun counter on a creature attacking its
  controller.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with ten clusters per release, starting with 459–468.
