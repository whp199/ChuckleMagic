# 0.53.0 — Prototypes and Prowlers

Five Commander rules clusters serve six ways to cast a card and what each
leaves behind: prototype, emerge, prowl and freerunning, sunburst, bloodrush
and cleave. Several close bugs where a printed rule was silently misread or
never ran:
- every sunburst and converge permanent entered with exactly one counter,
  however it was cast and even when it was put onto the battlefield;
- a condition read off a spell's own cast (kicked, bargained, prowled …)
  printed after a token was re-read after the spell had left the stack, and
  so never held (Notorious Throng's extra turn);
- a combat-damage observer's "a Goblin or Rogue" required both types;
- a trigger paying for other spells "rather than pay its mana cost" was
  filed as a way to cast its card (Gwenom, Remorseless);
- an unread keyword line (emerge, prowl, freerunning, cleave) kept the
  whole spell from compiling.

Together the clusters cover about 100 Commander-legal cards.

## 244 — Prototype

A card's "Prototype {cost} — P/T" is asked at cast like warp. The
prototyped spell and permanent have the prototype's mana cost, color, mana
value and size; in every other zone it is the printed card. The practice AI
casts it prototyped when the full cost is out of reach.

## 245 — Emerge

Emerge, Crabomination's "Emerge from artifact" and Herigast's grant are an
alternative cost: the sacrifice is picked with the other cast costs, and its
mana value comes off the generic mana only. The emerged spell carries its
sacrifice's record to the permanent (Adipose Offspring's Aliens). The
Eldrazi's cast triggers run: counted-target taps and stun counters, a
library tuck, Herigast's hand exile, Distended Mindbender's two picks, the
non-Dinosaur bounce and Drownyard Behemoth's hexproof. 14 of the 15 cards
execute (6 before).

## 246 — Prowl and freerunning

The turn's combat-damage ledger records each hit's controller, creature
types and commander flag. Prowl (a source sharing the spell's creature
types) and freerunning (an Assassin or a commander) are offered while that
damage allows them, and their stamps drive the riders. Also served:
- Notorious Throng's damage-sized tokens;
- Chain Assassination's death check;
- Overpowering Attack's untap and main-phase combat;
- Viewpoint Synchronization's land split;
- Auntie's Snitch's graveyard return.

16 of the 22 cards execute (4 before).

## 247 — Sunburst

The cast paths count the colors of mana a payment spent. A sunburst (or
converge) permanent cast that way enters with one +1/+1 or charge counter
per color, and none otherwise. Also served: Arcbound Wanderer's
Modular—Sunburst, Clearwater Goblet, Opaline Bracers, Suncrusher,
Heliophial and Lunar Avenger's choice of keyword. An activated ability may
now carry a choice made as it resolves. 15 of the 16 cards execute (9
before).

## 248 — Bloodrush and cleave

Bloodrush is a hand activation aimed at an attacking creature, and the
practice AI uses it in its own combat once blockers are declared. All 13
bloodrush cards execute (1 before), Rubblehulk's land-sized pump and
Pyrewild Shaman's paid return among them.

A cleave card reads as printed without its brackets. Cast for its cleave
cost, it is the same card without the bracketed words, swapped in before
its targets are read. 9 of the 12 cleave cards execute (none before).

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover all four seats:
- 7 tests for prototype;
- 12 for emerge;
- 12 for prowl and freerunning;
- 8 for sunburst;
- 12 for bloodrush and cleave.

The browser driver `scripts/drive-keywords-244-248.mjs` (scenario
`keywords-244-248`) covers all five clusters through the table:
- Steel Seraph cast prototyped from the cast dialog;
- Elder Deep-Fiend emerged over a Hill Giant;
- Latchkey Faerie cast by prowl after a Rogue connected;
- Etched Oracle entering with four counters for four colors;
- Rubblebelt Maaka's bloodrush onto an attacker;
- Fierce Retribution cleaved onto a creature that is not attacking.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 14,122 tests plus one expected failure across 805 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

All four coverage comparisons with 0.52.0 have no card or ability
regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 988/1,000, unchanged | 1,811/1,822, unchanged |
| Top 3,000 | 2,664 → 2,674 of 3,000 | 5,264/5,911 → 5,267/5,910 |
| Presets | 546/553, unchanged | 986/993, unchanged |
| Supplied corpus | 298/310, unchanged | 547/584, unchanged |

Most cards these clusters serve rank below the top 3,000. There,
Overpowering Attack and Wash Away now execute. So do Sephara, Sky's Blade,
Dragonlord Dromoka and six ninjutsu creatures, which the report now reads
with their ways to cast. Encroaching Dragonstorm gained a served row.

## Rules references and remaining scope

Behavior follows the Comprehensive Rules for prototype, emerge (702.119),
prowl (702.76), freerunning, sunburst (702.44) and cleave; bloodrush and
converge are ability words.

Not yet served:
- the prototype cards' other sentences (Steel Seraph's keyword choice,
  Hulking Metamorph's copy, Arcane Proxy's copy cast);
- Crabomination's entry;
- Enigma Thief's per-opponent bounce, the searches of an opponent's library
  (Earwig Squad, Knowledge Exploitation), Noggin Whack, Petty Larceny,
  Monastery Raid's {X} freerunning and Escape Detection's returned-creature
  freerunning;
- Spinal Parasite's counter removal, and a payment that prefers more colors
  for a sunburst spell;
- Alchemist's Gambit, Dread Fugue, Inspired Idea's hand-size rider and a
  cleaved Lantern Flare's {X}.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 249–253.
