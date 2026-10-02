# 0.55.0 — Clashes and Convergence

Five Commander rules clusters cover about 130 Commander-legal cards: three
keywords with alternative costs, converge's color count, clash, escalate
and tribute, and awaken. Several close gaps where a printed rule did nothing
or did the wrong thing:
- spectacle was read but never offered, so its cards were always cast for
  their mana cost;
- the "Converge —" ability word made Together as One lose its draw without
  a word, and Sundering Archaic's colors-bounded exile reached every nonland
  permanent of an opponent;
- Revive the Fallen's "Return target creature card from a graveyard" was
  read as returning a creature from the battlefield;
- the practice AI cast a modal spell with paid extra modes as mode 0 aimed
  at another mode's target, and was refused, whenever its first useful mode
  was not the first printed one;
- an awaken line made the compiler refuse the whole spell.

## 254 — Afterlife, surge and spectacle

**Afterlife** compiles to its death trigger: 1/1 white and black Spirit
fliers. **Surge** (another spell cast this turn) and **spectacle** (an
opponent lost life this turn) are alternative costs offered only while
their condition holds. A spell cast that way carries the mark, and so does
the permanent it becomes, for riders such as Crush of Tentacles' Octopus
and Reckless Bushwhacker's pump. "Other creatures you control get …" now
leaves out the source.

All 11 afterlife (3 before), 10 of 11 surge (2) and 7 of 11 spectacle (6)
cards execute.

## 255 — Converge and ingest

**Converge**'s "the number of colors of mana spent to cast this spell" is
an X for draws, life, discards, tokens, damage and counters. A permanent
keeps the count for its entry triggers (Radiant Epicure), and the
"enters with a counter for each color" creatures read as the entry seed
they are; Glinting Creeper gets two per color. Colors-bounded targets are
refused instead of aimed at anything. **Ingest** compiles to its
combat-damage trigger.

17 of 28 converge (4 before) and all 9 ingest (4) cards execute.

## 256 — Clash

A clash is one step: the opponent the text names, else the next live
opponent in turn order; both top cards revealed and logged with their mana
values; each card kept on top or put on the bottom. A human is asked, and
the rest of the effect waits for the answer; an engine seat keeps what it
could use soon. "If you win, …" is checked after the clash, a spell that
returns itself goes to its owner's hand once it resolves, and "Whenever
you win a clash" triggers (Marvo, Deep Operative).

13 of 29 clash cards execute (2 before).

## 257 — Escalate and tribute

**Escalate** gains "Choose one or both —", the discard form, Collective
Defiance's targeted wheel, "target opponent or planeswalker" damage aimed
as the spell is cast, and Savage Alliance's player-targeted grant and
damage. **Tribute** is an entry choice in two halves: the controller names
the opponent, who pays the counters or declines. A human is asked; an
engine seat pays only to stop a costly unpaid trigger, four counters at
most. "If tribute wasn't paid" reads the permanent's record.

7 of 9 escalate (2 before) and 10 of 11 tribute (1) cards execute.

## 258 — Awaken

**Awaken** is an alternative cost that adds a target: the land is chosen
as the spell is cast, from a picker for the human, and the payment spares
it. After the spell's own instructions, the land gets its counters and
becomes a 0/0 Elemental creature with haste that's still a land. It has no
earthbend return, and the counters go through the replacement layer. The
land counts among the spell's targets (CR 608.2b), and Encircling Fissure's
targeted prevention is read.

14 of 15 awaken cards execute (none before).

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover all four seats:
- 12 tests for afterlife, surge and spectacle;
- 10 for converge and ingest;
- 7 for clash;
- 14 for escalate and tribute;
- 10 for awaken.

The browser driver `scripts/drive-keywords-254-258.mjs` (scenario
`keywords-254-258`) covers all five clusters through the table:
- Reckless Bushwhacker cast for its surge cost after Opt;
- Painful Truths paid with three colors;
- Research the Deep's clash, with the Clash choice;
- Collective Defiance with two modes and its escalate;
- the player naming the opponent for Pharagax Giant's tribute;
- Coastal Discovery cast for its awaken cost, with its land picked.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 14,237 tests plus one expected failure across 815 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

All four coverage comparisons with 0.54.0 have no card or ability
regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 989/1,000, unchanged | 1,811/1,822, unchanged |
| Top 3,000 | 2,677 → 2,678 of 3,000 | 5,269/5,910 → 5,267/5,907 |
| Presets | 546/553, unchanged | 986/993, unchanged |
| Supplied corpus | 298/310, unchanged | 548/584, unchanged |

Most cards these clusters serve rank below the top 3,000. There, Painful
Truths now executes. The top 3,000's row total fell because two cards'
lines regrouped: Crystalline Crawler's converge seed is now how it enters,
not an ability row, and Scour for Scrap's "Choose one or both" header and
bullets are one modal row. Unserved rows went from 641 to 640.

## Remaining scope

Not yet served, among others:
- clash's win riders that point at another object (Broken Ambitions,
  Whirlpool Whelm, Fire Juggler) and "Otherwise, …" after a clash;
- Collective Brutality's revealed-hand mode, Blessed Alliance's
  untap and attacking-creature modes, and Flame-Wreathed Phoenix's granted
  return;
- Ondu Rising's trigger for the turn, and the colors-bounded converge
  targets (Prismatic Ending).

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 259–263.
