# 0.58.0 — Summons and Shields

Five Commander rules clusters serve rows that did nothing before. Several
were not merely missing but wrong:
- The Soul Stone's ∞ ability fired every upkeep, harnessed or not;
- Nalfeshnee copied every spell its controller cast, not just those cast
  from exile;
- a copied Lightning Bolt from a cast trigger always kept its target;
- an instant's "When you next cast …" was read as a trigger of the instant
  itself, so Galvanic Iteration did nothing.

## 269 — Harness and ∞, and Springheart Nantuko

**The Soul Stone** harnesses by exiling a creature, a cost paid like a
sacrifice (Food Chain's too). An "∞ —" ability exists only while its
permanent is harnessed, and a new object starts unharnessed.
**Springheart Nantuko**'s landfall offers its {1}{G} only while bestowed on
its controller's creature, for a token copy of that creature; otherwise it
makes the Insect.

## 270 — "When you next cast", named saga chapters, and Delay

**Sword of Wealth and Power** and **Thunderclap Drake** leave a one-shot
record for the turn. The next matching spell their controller casts gets a
replicate-shaped copy trigger: Thunderclap Drake's copies once per commander
cast from the command zone. **Summon: Fenrir**'s record gives the next
creature spell an extra +1/+1 counter. A saga chapter's name is dropped
before the chapter is read. **Delay** exiles the countered spell with three
time counters and suspend.

## 271 — Protection from card types, and the next-cast instants

A protection quality may name a card type ("from creatures", "from instants
and from sorceries", "from planeswalkers"), printed or granted. It reaches
targeting, blocking and damage, as colour protection does. **Serra's
Emissary** asks for its card type; an engine seat names what its opponents
show, reading public zones only. It protects its controller's creatures and
its controller, with a chip on the nameplate. **Galvanic Iteration** and
**Twinferno** leave the next-cast record as they resolve.

## 272 — Copies

**Rings of Brighthearth** copies any non-mana ability its controller
activates for {2}. An engine seat skips a copy that would change nothing.
**Wandering Archaic** is the Rhystic Study tax with a copy as its payoff.
**Vantress Visions** copies a target ability through the stack-copy rung.
A cast trigger now reads where its spell was cast from: **Nalfeshnee** fires
only for spells cast from exile, and its permanent copies take haste and
the end-step sacrifice. A copy of an "any target" spell from a cast trigger
now asks each copy's targets, players included.

## 273 — The summon sagas

**Summon: Bahamut**'s Mega Flare deals the total mana value of its
controller's other permanents to each opponent. **Summon: Knights of
Round** shields its controller's other creatures with an indestructible
counter. **Summon: Yojimbo** taxes attacks against its controller until
their next turn, then makes a Treasure for each opponent with a 4-power
creature. **Summon: Primal Odin** gains Zantetsuken, and its combat damage
makes the damaged player lose the game. Five summons outside the top 3,000
read too: Brynhildr, G.F. Cerberus, Esper Ramuh, Valefor and Anima.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover all four seats:
- 9 tests for harness, ∞ and Springheart Nantuko;
- 14 for the next-cast records, named chapters and Delay;
- 18 for protection from card types and the next-cast instants;
- 15 for the four copies;
- 14 for the summon sagas.

The browser driver `scripts/drive-keywords-269-273.mjs` (scenario
`keywords-269-273`) plays fifteen flows through the table, among them:
- The Soul Stone harnessed, then its ∞ return at the upkeep;
- Sword of Wealth and Power's copied Lightning Bolt, aimed by the human;
- Serra's Emissary's card type on the nameplate, and the Hill Giant unable
  to block;
- Rings of Brighthearth's paid copy, Wandering Archaic's untaxed copy, and
  Nalfeshnee's copy of a Lightning Bolt cast from exile;
- Summon: Primal Odin's damage making a player lose the game.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 14,437 tests plus one expected failure across 830 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

All four coverage comparisons with 0.57.0 have no card or ability
regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 993/1,000, unchanged | 1,817 → 1,819 of 1,822 |
| Top 3,000 | 2,696 → 2,704 of 3,000 | 5,300 → 5,326 of 5,907 |
| Presets | 546/553, unchanged | 986/993, unchanged |
| Supplied corpus | 298 → 299 of 310 | 548 → 550 of 584 |

## Remaining scope

Not yet served, among others:
- Opposition Agent's search lines and Archdruid's Charm, the last cards of
  the fixed top 1,000 with unserved rows;
- Pyromancer's Goggles and Primal Wellspring ("When that mana is spent to
  cast …, copy that spell"), and Plumb the Forbidden's copy per creature
  sacrificed;
- Grasp of Fate's and Sheoldred's "for each opponent, up to one target".

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 274–278.
