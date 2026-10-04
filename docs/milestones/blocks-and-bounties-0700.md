# 0.70.0 — Blocks and Bounties

Five Commander rules clusters serve rows that did nothing before. One older
defect surfaced while building them and was fixed with its cluster: a
target filter naming a creature type ("target Merfolk creature") let any
creature through.

## 329 — Treasure makers

**Bloodroot Apothecary**'s Treasure for its controller and a chosen
opponent, **Ancient Adamantoise**'s ten tapped Treasures as it dies into
exile, **Bottle-Cap Blast**'s tapped Treasures for damage beyond lethal,
**Beza, the Bounding Spring**'s catch-ups against any one opponent who is
ahead, **Cloud, Ex-SOLDIER**'s Equipment as it enters and its draws and
Treasures as it attacks, **Jolene, the Plunder Queen**'s Treasure for each
player who attacks her controller's opponents, and **Kheru Goldkeeper**'s
Treasure when cards leave its controller's graveyard during their turn.

## 330 — Blocking restrictions

"Can't be blocked this turn" on a narrower target (**K-9, Mark I**,
**Merfolk Sovereign**, **Deekah, Fractal Theorist**, **Gossip's Talent**,
**Kaito, Cunning Infiltrator**), **Gingerbrute**'s "except by creatures
with haste", the one-blocker cap (**Hungering Hydra**, **Alpha
Authority**), the blocker's power edges (**Azure Beastbinder**, **Locke,
Treasure Hunter**) and **Norman Osborn**'s face by its own name.

## 331 — Counter payoffs

**Nadir Kraken**'s paid counter and Tentacle on each draw, **Oakhollow
Village**'s counters on the listed types that entered this turn, **Forge of
Heroes**' counter on a commander that entered this turn, **Emiel the
Blessed**'s paid counter on an entering creature (two on a Unicorn), and
**Deepglow Skate**'s doubled counters.

## 332 — Copies

**Skyclave Relic**'s two tapped copies and **Nullpriest of Oblivion**'s
return when kicked, **Sarkhan, Soul Aflame** as a legendary copy of the
Dragon that entered, **Machine God's Effigy**'s artifact copy that taps for
{U}, **Flesh Duplicate**'s copy with vanishing 3, and **Estrid's
Invocation**'s copy that keeps its upkeep flicker.

## 333 — Blocking restrictions II

"Must be blocked if able" (**Anzrag, the Quake-Mole**, **The Masamune**'s
attacking host) and "attacks or blocks each combat if able" (**Khârn the
Betrayer**) join the block requirements; the typed lords' "can't be blocked
except by" (**Shifting Sliver**, **Serpent of Yawning Depths**); **The Black
Gate**'s creature that the player with the most life can't block; battalion
(**Legion Loyalist**'s creatures that creature tokens can't block,
**Frontline Medic**'s indestructible); **Frontier Warmonger**'s menace for
the attackers of its controller's opponents; **Imotekh the Stormlord**'s
pump and menace; **Secret Tunnel**'s own evasion; and **Abomination of
Llanowar**'s keyword line.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's:
- 23 tests for Treasure makers;
- 23 for blocking restrictions;
- 17 for counter payoffs;
- 20 for copies;
- 36 for blocking restrictions II.

The browser driver `scripts/drive-keywords-329-333.mjs` (scenario
`keywords-329-333`) plays ten flows through the table:
- Bloodroot Apothecary's opponent choice, and a Treasure for each;
- Bottle-Cap Blast's three tapped Treasures for the excess over a 2/2;
- Hungering Hydra refusing a second blocker;
- Azure Beastbinder refusing a power-3 blocker and accepting a power-1 one;
- Emiel the Blessed's {G/W} payment for a counter on the human's Bears;
- Deepglow Skate doubling two +1/+1 counters to four;
- Flesh Duplicate's copy with vanishing 3 and three time counters;
- Machine God's Effigy's artifact copy that taps for {U};
- Shifting Sliver refusing a non-Sliver blocker;
- Anzrag refusing the human's empty block.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 15,545 tests plus one expected failure across 890 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.69.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,775 → 2,779 of 3,000 | 5,471 → 5,485 of 5,906 |
| Presets | 546/553, unchanged | 987/993, unchanged |
| Supplied corpus | 300/310, unchanged | 553/584, unchanged |

Most of this batch ranks past 3,000: the top 5,000 goes from 4,236 to 4,256
executable buckets and from 8,548 to 8,589 served rows.

## Remaining scope

Not yet served, among others:
- Neyith of the Dire Hunt's pay gate with a targeted payoff, Secret
  Tunnel's two targets that share a creature type, and Rikku's counters
  trigger and counter move;
- Archangel of Tithes' block tax while attacking and Brave the Sands'
  extra block;
- Sakashima the Impostor's quoted delayed bounce, Saheeli's two-target
  copy and the token copies with their own riders (Kambal, For the Common
  Good, Lazotep Quarry);
- Agitator Ant's counters and goad, and Camellia's forage.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 334–338.
