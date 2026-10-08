# 0.81.0 — Offers and Imprints

Ten Commander rules clusters serve rows that did nothing before. Older gaps
closed with them:
- a player that an engine seat other than the first chose for a
  several-target damage spell (Crackle with Power, Jaya's Immolating Inferno)
  was dropped as the spell resolved: its identity check read a seat that was
  never swapped back from the seat's mirrored view, so that player took no
  damage;
- a graveyard exile of "up to one" target made none of its tokens when no
  card was chosen: with every graveyard empty, the whole ability fizzled.

## 399 — Combat damage payoffs

**Quartzwood Crasher** makes a token the size of its tramplers' damage,
**Broodcaller Scourge** puts a permanent card up to its Dragons' damage,
**Orochi Soul-Reaver** manifests the damaged player's top card, and **Rev,
Tithe Extractor** exiles it to cast while it remains exiled.

## 400 — Attack triggers

**Drakuseth, Maw of Flames** deals 4 damage to one target and 3 to each of
two others, **Phelia, Exuberant Shepherd** exiles a permanent until the next
end step with a counter when it comes back under her controller, **Hazel's
Brewmaster** exiles a graveyard card and makes a Food, **Star Athlete**'s
target controller sacrifices it or takes 5 damage, and **Kroxa, Titan of
Death's Hunger** makes each opponent discard, a land or nothing costing 3
life.

## 401 — Puts from a hand or graveyard

**Bonny Pall, Clearcutter** draws and then puts a land from its controller's
hand or graveyard, and makes Beau the size of their lands; **Hakbal of the
Surging Soul** puts a land or draws; **Danitha, Benalia's Hope** puts an Aura
or Equipment attached to her; and **Kastral, the Windcrested**'s mode returns
a Bird with a finality counter.

## 402 — Offers

**Professor Onyx**'s −8, **Rakdos, Patron of Chaos**, **Indulgent
Tormentor** and **Fandaniel, Telophoroi Ascian**: a player may discard,
sacrifice or pay life, or else lose life or give the controller cards.

## 403 — Deaths at a price

**Athreos, God of Passage** returns its controller's creature unless an
opponent pays 3 life, **Meathook Massacre II** returns its controller's
creatures for 3 life and takes an opponent's unless they pay, **Nim
Deathmantle** returns a creature for {4} with itself attached, and **Nether
Traitor** returns from its graveyard for {B}.

## 404 — Sweeps and riders

**Nibelheim Aflame** deals its creature's power to each other creature and,
cast from a graveyard, gives a new hand of four; **Witch's Oven** makes two
Foods for a tough creature; **Sire of Stagnation** exiles a land's
controller's top two cards while its controller draws two; and **Exalted
Flamer of Tzeentch** returns an instant or sorcery at random.

## 405 — Imprint

**Semblance Anvil** takes {2} off spells that share a card type with its
imprinted card, and **Ugin's Labyrinth** adds {C}{C} while it holds a
colorless 7-drop and returns it.

## 406 — Types

**Planar Nexus** is every nonbasic land type, **Mycosynth Lattice** makes
every permanent an artifact, and lands keep a type for as long as a counter
is on them: an Island under **Eluge, the Shoreless Sea**'s flood counter, and
nothing but {C} under **Ultima, Origin of Oblivion**'s blight counter.

## 407 — The Expertise cycle

**Sram's Expertise**, **Kari Zev's Expertise** and **Baral's Expertise**
cast their free spell after tokens, a steal or up to three bounces.

## 408 — Triggers with several targets

**Reveillark** and **Smile at Death** return up to two small creatures from
their controller's graveyard, and **Marang River Regent** returns two other
nonland permanents.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's. The browser driver `scripts/drive-keywords-399-408.mjs` (scenario
`keywords-399-408`) plays twenty flows through the table, two for each
cluster. Every cluster's fresh four-seat Practice game finished with zero
stalls or validator refusals.

The full suite passes 16,961 tests plus one expected failure across 965 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.80.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,813 → 2,823 of 3,000 | 5,558 → 5,574 of 5,898 |
| Presets | 547/553, unchanged | 988/993, unchanged |
| Supplied corpus | 303/310, unchanged | 558/583, unchanged |

Most of this batch ranks past 3,000: the top 5,000 goes from 4,470 to 4,492
executable buckets and from 9,033 to 9,073 served rows.

## Remaining scope

Not yet served, among others:
- the activated and loyalty forms of several targets (Tamiyo, Field
  Researcher's −2, Chandra, Hope's Beacon's −X);
- Worldsoul's Rage's lands after its damage, and Soul's Fire's and Hunter's
  Talent's two targets;
- Multiversal Passage's chosen basic land type, and Mycosynth Lattice's
  colorless cards;
- the Defilers' life for coloured mana and K'rrik's for black;
- expend (Trailtracker Scout, Wandertale Mentor).

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with ten clusters per release, starting with 409–418.
