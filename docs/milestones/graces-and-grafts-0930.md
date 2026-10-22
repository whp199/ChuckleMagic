# 0.93.0 — Graces and Grafts

Ten Commander rules clusters serve rows that did nothing before.

## 519 — Every mode of a Fungus and a Bow

**Insidious Fungus** and **Bow of Nylea** serve every mode of their "Choose
one" activated abilities, including the Fungus's draw with an optional land
and the Bow's graveyard cards put on the bottom of the library.

## 520 — Bought back with a land

**Constant Mists** can be bought back by sacrificing a land as it is cast,
and returns to its owner's hand as it resolves. Reaping the Rewards and
Pegasus Stampede print the same buyback and work too.

## 521 — Second from the top, spell or permanent

**Commit // Memory**'s Commit puts a target spell or nonland permanent into
its owner's library second from the top; a spell leaves the stack without
being countered.

## 522 — No more than your lands

**Lavinia, Azorius Renegade** stops each opponent from casting a noncreature
spell with mana value greater than the number of lands that player controls,
an X spell judged with its X.

## 523 — What it leaves behind

**Grafted Exoskeleton** makes its controller sacrifice the permanent it was
attached to whenever it becomes unattached from it.

## 524 — Two for a gift

**Wear Down** destroys one target artifact or enchantment or, with the gift
promised, two.

## 525 — A shield for a legend

**Eiganjo Castle** prevents the next 2 damage that would be dealt to a target
legendary creature this turn.

## 526 — Cards and life by creature type

**Pact of the Serpent** has a target player draw cards and lose life equal to
the number of creatures they control of a creature type chosen as it
resolves.

## 527 — Not this turn

**Angel's Grace** keeps its caster in the game this turn, and damage that
would take their life below 1 leaves them at 1.

## 528 — Like for like

**Kozilek, the Great Distortion** counters a target spell by discarding a card
with the same mana value.

## Every seat

Each mechanic works for the human and the model seats. The practice AI uses
them too, except that it never activates Eiganjo Castle on its own, and casts
Angel's Grace only against lethal damage it can see on the stack or in an
unblocked attack.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's. The browser driver `scripts/drive-keywords-519-528.mjs` (scenario
`keywords-519-528`) plays ten flows through the table, one for each cluster.
Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 17,867 tests plus one expected failure across 1,085
files. Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.92.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,858 → 2,863 of 3,000 | 5,647/5,895 → 5,654/5,894 |
| Presets | 547/553, unchanged | 988/993, unchanged |
| Supplied corpus | 304/310, unchanged | 560/583, unchanged |

Most of this batch ranks inside the top 3,000; the top 5,000 goes from 4,568
to 4,574 executable buckets and from 9,239 to 9,250 served rows.

## Remaining scope

Not yet served, among others:
- Tooth and Nail's entwined modes and Mystic Confluence's repeated modes;
- Massacre Girl's chain of -1/-1 for every death this turn;
- forage as a cost (Camellia, the Seedmiser; Thornvault Forager);
- Norn's Annex's attack tax paid with {W/P}.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with ten clusters per release, starting with 529–538.
