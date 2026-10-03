# 0.57.0 — Hostages and Holdouts

Five Commander rules clusters take the fixed top 1,000 from 989 to 993 of
1,000 cards executing and work through the top-3,000 dead-row survey.
Several close gaps where a printed rule did nothing or did the wrong thing:
- Banishing Light and Sheltered by Ghosts exiled for good: "until this
  enchantment leaves the battlefield" was read into the target's filter;
- a spell's own X dealt to any target (Blaze) fizzled when aimed at a
  player;
- Abrupt Decay's "with mana value 3 or less" was not part of its target;
- "Another target creature you control gains …" (Giver of Runes) was
  claimed and refused by the template for "creatures you control gain …".

## 264 — Four top-1,000 holdouts

**Buster Sword** draws, then opens the hand's free-cast window capped by
the combat damage. **Saw in Half** reads its own destroy's ledger: only a
creature that died gives its controller two token copies at half its
last-known power and toughness, rounded up. **Sword of Hearth and Home**
blinks a creature its controller owns (the human clicks it or none; an
engine seat blinks its best entry creature) and fetches a basic land
untapped. **Hydroelectric Specimen**'s entry moves a spell's single target
onto itself through the change-the-target rung; a click on a spell on the
stack is checked against the stack item.

## 265 — Tibalt's Trickery and Beseech the Mirror

**Tibalt's Trickery** counters, mills one to three cards at random from
the countered spell's controller, then runs cascade's walk for that player,
skipping lands and the spell's name; the free-cast window is theirs.
**Beseech the Mirror** is picked with the spell on the stack, exiled face
down and never named, then cast free when bargained with mana value 4 or
less, or put into the hand.

## 266 — X burn, Electrodominance and four top-3,000 rows

A spell's own X dealt to any target is read off the cast and announced in
the damage zone. **Electrodominance** deals it, then opens the hand's
free-cast window capped at X. **Brainsurge** rides Brainstorm's put-back
with four drawn. **Giver of Runes** offers colorless beside the five
colors, and protection from colorless now blocks colorless sources.
**Mishra's Bauble** shows its activator the top card privately. **Thassa,
Deep-Dwelling** blinks at the end step.

## 267 — Exile until it leaves, and linked exiles

"Exile … until this enchantment leaves the battlefield" is a duration
(CR 610.3a): an exile by a permanent stamps the card with its exiling
object, and the card returns under its owner's control as that object
leaves. Nothing is exiled if it left first. **Skyclave Apparition**'s
Illusion and **Oblivion Ring**'s and **Journey to Nowhere**'s returns read
"the exiled card" off the stamp; **Hostage Taker**'s controller may cast
the hostage with any mana. "With mana value N or less" is target
vocabulary now, and the practice seat's instant removal aims only where its
spell's filter allows.

## 268 — Time Wipe, Traverse the Outlands, Grapple with the Past and Liliana's −3

**Time Wipe** returns a chosen creature (the human's pick, or an engine
seat's best) and destroys every creature. **Traverse the Outlands** reads
its X from the greatest power among its caster's creatures. **Grapple with
the Past** asks before its optional return. **Liliana of the Dark
Realms**' −3 asks the human for the sign; an engine seat grows its own
creature and shrinks anyone else's.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover all four seats:
- 17 tests for the top-1,000 holdouts;
- 10 for Tibalt's Trickery and Beseech the Mirror;
- 23 for X burn, Electrodominance and the four top-3,000 rows;
- 18 for exile until it leaves and the linked exiles;
- 16 for Time Wipe, Traverse the Outlands, Grapple with the Past and
  Liliana's −3.

The browser driver `scripts/drive-keywords-264-268.mjs` (scenario
`keywords-264-268`) plays fifteen flows through the table, among them:
- Buster Sword's capped window, Saw in Half's two Mulldrifter copies, and
  Hydroelectric Specimen taking the opponent's Lightning Bolt;
- Tibalt's Trickery's random mill and the victim's free Mulldrifter, and
  Beseech the Mirror's face-down Hill Giant cast free;
- Electrodominance for 2, Giver of Runes' colorless, Mishra's Bauble's
  private look and Thassa's end-step blink;
- Hostage Taker's hostage going home and being cast, and Skyclave
  Apparition's Illusion;
- Time Wipe's kept Mulldrifter and Liliana's −3 sign.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 14,367 tests plus one expected failure across 825 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

All four coverage comparisons with 0.56.0 have no card or ability
regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 989 → 993 of 1,000 | 1,811 → 1,817 of 1,822 |
| Top 3,000 | 2,683 → 2,696 of 3,000 | 5,281 → 5,300 of 5,907 |
| Presets | 546/553, unchanged | 986/993, unchanged |
| Supplied corpus | 298/310, unchanged | 548/584, unchanged |

## Remaining scope

Not yet served, among others:
- Archdruid's Charm (a mode with two different targets), Springheart
  Nantuko, Opposition Agent and The Soul Stone, the last holdouts of the
  fixed top 1,000;
- Grasp of Fate's and Sheoldred's "for each opponent, up to one target";
- Shark Typhoon's X cycling, Thirst for Knowledge and Unnatural
  Restoration.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 269–273.
