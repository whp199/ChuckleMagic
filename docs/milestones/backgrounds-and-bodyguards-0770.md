# 0.77.0 — Backgrounds and Bodyguards

Five Commander rules clusters serve rows that did nothing before. Five older
gaps surfaced while building them, each closed with its cluster:
- "Whenever you cast a spell that shares a creature type with this creature"
  fired for any spell;
- "Whenever ~ attacks alone" fired for any attack;
- "Whenever a creature you control with a +1/+1 counter on it dies" fired
  without the counter;
- "Whenever you sacrifice a land" (or a creature) was no event at all;
- an Aura's quoted trigger that said "it" was refused whole, and so was one
  carrying its own "until end of turn".

## 364 — Damage redirected and prevented

**Pariah**, **With Great Power . . .** and **Pariah's Shield** send damage
that would be dealt to their controller to the creature they're attached to,
in combat and out of it, keeping the source's lifelink and deathtouch.
**Ancient Adamantoise** takes the damage dealt to its controller and their
other permanents, and keeps it through cleanup. **Fiendish Duo** doubles
damage to opponents, **Temple Altisaur** lets 1 through to its controller's
other Dinosaurs, **Anti-Venom, Horrifying Healer** turns damage into +1/+1
counters and **Angel of Suffering** into a mill of twice as many cards.

## 365 — Backgrounds

"Commander creatures you own have …": **Inspiring Leader**'s token anthem,
**Agent of the Iron Throne**'s drain, **Guild Artisan**'s two Treasures,
**Folk Hero**'s draw and **Passionate Archaeologist**'s damage, through each
commander creature the Background's controller owns and controls, the
commander being "this creature".

## 366 — Attack payoffs, part two

**Valley Rotcaller** drains for each other Squirrel, Bat, Lizard and Rat,
**Big Mother Mouser** and **Level Up**'s creature double their counters,
**Terisian Mindbreaker** mills half the defending player's library, **Kellan,
Inquisitive Prodigy** draws for its controller's own artifact, **Finneas, Ace
Archer** grows tokens and Rabbits, **Blossoming Bogbeast** pumps by the life
gained this turn, **MacCready, Lamplight Mayor** gives skulk and **Aclazotz,
Deepest Betrayal** draws for each empty-handed opponent. **Paladin Class**'s
tax applies during its controller's turn.

## 367 — Deaths and sacrifices

**Garna, Bloodfist of Keld** draws for an attacking creature and pings
otherwise, **Vincent Valentine** grows by a dying opponent's creature's
power, **Blowfly Infestation** passes on a -1/-1 counter, **Marchesa, the
Black Rose** returns its controller's creatures that had a +1/+1 counter, and
**Baloth Prime** makes a 4/4 Beast when its controller sacrifices a land.

## 368 — Auras

**Pemmin's Aura** gives its creature flying or shroud, **Light of Promise**
grows its creature as its controller gains life, **Well Rested** rewards its
creature's untap once each turn, **Idolized** pumps its creature attacking
alone, and **Martial Impetus** pumps the other attackers.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's:
- 19 tests for damage redirected and prevented;
- 16 for Backgrounds;
- 27 for attack payoffs;
- 15 for deaths and sacrifices;
- 15 for Auras.

The browser driver `scripts/drive-keywords-364-368.mjs` (scenario
`keywords-364-368`) plays ten flows through the table:
- the human's Lightning Bolt dealing 6 beside Fiendish Duo;
- the human's Bolt at the AI dealt to its Pariah-enchanted Grizzly Bears;
- Guild Artisan's Treasures for the human's attacking commander;
- Folk Hero's draw for the human's Elf spell;
- Big Mother Mouser doubling its counters;
- Terisian Mindbreaker milling the AI five of nine cards;
- Vincent Valentine growing from the AI's dead Hill Giant;
- Baloth Prime's Beast for a sacrificed Forest;
- Pemmin's Aura's flying on the human's Grizzly Bears;
- Idolized's Grizzly Bears attacking alone at +3/+3.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 16,207 tests plus one expected failure across 925 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.76.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,802 → 2,807 of 3,000 | 5,530 → 5,539 of 5,903 |
| Presets | 547/553, unchanged | 988/993, unchanged |
| Supplied corpus | 302/310, unchanged | 557/584, unchanged |

Most of this batch ranks past 3,000: the top 5,000 goes from 4,353 to 4,372
executable buckets and from 8,792 to 8,829 served rows.

## Remaining scope

Not yet served, among others:
- Phyrexian Vindicator's reflexive damage and Khârn the Betrayer's control
  change;
- Far Traveler, Tavern Brawler and Noble Heritage, and a second partner
  commander firing a granted trigger again;
- Hakbal's land-or-draw, Kroxa's discard-or-lose-life and the target-based
  spell taxes of Esior, Charix and Kopala;
- Riveteers Ascendancy's and Jackdaw Savior's lesser-mana-value returns;
- Pemmin's Aura's "+1/-1 or -1/+1" choice, Eidolon of Countless Battles and
  Eye of Nidhogg.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 369–373.
