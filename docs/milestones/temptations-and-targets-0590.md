# 0.59.0 — Temptations and Targets

Five Commander rules clusters serve rows that did nothing before. Several
were not merely missing but wrong:
- every "When this Class enters", "When this Siege enters" and "When this
  Spacecraft enters" trigger never fired (Fighter Class's tutor, Invasion of
  Ikoria's search, Bandit's Talent's discard);
- Silkguard's hexproof for "Auras, Equipment, and modified creatures" was a
  filter that matched nothing;
- a trigger that had to use the stack for one of its atoms (a scry, an
  exile and return) was counted served even with an unread sentence beside
  it: two such rows are no longer counted.

## 274 — Mana that remembers how it was spent

A mana ability's rider ("When that mana is spent to cast …, copy that
spell", "… scry 1", "… can't be countered", "… gains haste", "… enters with
an additional +1/+1 counter") rides the mana. A floating lot keeps it, and
the payment solver tracks a tapped source with a rider like a lot, trying
rider options first. The cast narrows the riders to its spell and carries
them out as it goes on the stack: **Pyromancer's Goggles**, **Primal
Wellspring**, **Path of Ancestry**, **Cavern of Souls**, **Delighted
Halfling**, **Carnelian Orb of Dragonkind**, **Biophagus**, **Hall of the
Bandit Lord** and **Boseiju, Who Shelters All**.

## 275 — Tempting offers

**Tempt with Bunnies**, **Vengeance**, **Glory** and **Reflections** are
read as the caster's effect, the opponents' (in their own words) and the
caster's again. Each opponent answers in turn order: a human by a yes/no
question that survives save and resume, an engine seat accepting when it is
not ahead of the caster. The caster repeats the effect once per acceptor.

## 276 — Per-opponent targets

"For each opponent, … up to one target … that player controls" is one target
session whose targets are controlled by different opponents. Each target
remembers its seat, and one that changes controller before resolution is
illegal. **Grasp of Fate** and **Bronzebeak Foragers** exile until they
leave, **Riptide Gearhulk** tucks third from the top, **Dismantling Wave**
and **The True Scriptures**' chapter I destroy, **Hammers of Moradin** taps,
and **Blatant Thievery**, **In the Darkness Bind Them** and **Hideous
Taskmaster** steal. **Sepulchral Primordial** targets one creature card per
opponent's graveyard and asks a human which to put. The True Scriptures'
other chapters read too. A human's picker takes one target per seat.

## 277 — X-count targets

A target count of X is the same session with the spell's X for its count,
asked once X is paid: board clicks with Finish Targets, or a picker with the
players' faces. The engine seat plans its largest affordable X and aims by
action. **Pest Infestation**, **Crackle with Power**, **Doppelgang** and
**Silkguard** are served. **Heliod's Intervention**'s destroy takes exactly
X, and its life mode a target player.

## 278 — Discard unless

"Discard N cards unless you discard a [type] card" is the discarder's
choice: N cards, or one card of the type. The engine seat discards the one
card when it holds one, and the human's discard picker offers both answers:
**Thirst for Knowledge**, **Thirst for Discovery**, **Compulsive
Research**, **Tezzeret, Betrayer of Flesh**'s +1 and **Bandit's Talent**.
**Shoreline Looter** discards only below threshold, and **Moon-Circuit
Hacker** only if it did not enter this turn.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover all four seats:
- 13 tests for mana that remembers;
- 12 for the tempting offers;
- 30 for per-opponent targets and the coverage correction;
- 19 for X-count targets;
- 14 for discard unless and the entry triggers.

The browser driver `scripts/drive-keywords-274-278.mjs` (scenario
`keywords-274-278`) plays thirteen flows through the table, among them:
- Pyromancer's Goggles' copied Lightning Bolt, aimed by the human;
- Tempt with Vengeance offered to the human, who accepts;
- Grasp of Fate's picker, one target per opponent, and the return after
  Disenchant;
- Sepulchral Primordial's targets in two graveyards, then the human's choice;
- Crackle with Power at a creature and an opponent's face;
- Thirst for Knowledge's Sol Ring discarded instead of two cards.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 14,526 tests plus one expected failure across 835 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.58.0 have no card or ability regressions
beyond cluster 276's two corrected over-claims (There and Back Again's
chapter I and Grave Researcher's upkeep trigger, each with an unread
sentence):

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 993/1,000, unchanged | 1,819/1,822, unchanged |
| Top 3,000 | 2,704 → 2,714 of 3,000 | 5,326 → 5,341 of 5,907 |
| Presets | 546/553, unchanged | 986/993, unchanged |
| Supplied corpus | 299/310, unchanged | 550/584, unchanged |

## Remaining scope

Not yet served, among others:
- Opposition Agent's search lines and Archdruid's Charm, the last cards of
  the fixed top 1,000 with unserved rows;
- Tempt with Immortality's graveyard returns and Tempt with Mayhem's copies;
- March of Swirling Mist's "exile any number of blue cards" discount, Dance
  of the Manse and Kozilek's Command;
- Desecrate Reality's adamant, The Balrog of Moria's reflexive exile and
  Diluvian Primordial's casts.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 279–283.
