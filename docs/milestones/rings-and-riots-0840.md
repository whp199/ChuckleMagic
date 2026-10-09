# 0.84.0 — Rings and Riots

Ten Commander rules clusters serve rows that did nothing before. Older gaps
closed with them:
- counters put on a player (energy, poison, experience) were not an event;
  they are now, so "whenever you put counters on a player" can hear them;
- a "put one or more counters on" trigger without a counter type did not
  count as sized by its event;
- the mana-tap watcher heard only "a player" tapping "a land"; it now reads
  an opponent's tap and an artifact's.

## 429 — Counters put, damage dealt

**All Will Be One** deals as much damage as the counters its controller
puts on a permanent or a player, to an opponent or a creature or
planeswalker an opponent controls.

## 430 — Damage that costs its source

**Phyrexian Obliterator** makes the controller of a source that damages it
sacrifice that many permanents of their choice.

## 431 — Creature types bid

**Patriarch's Bidding** asks every player for a creature type and returns
every creature card of a chosen type from every graveyard.

## 432 — Different names

**Eerie Ultimatum** returns any number of permanent cards with different
names; a repeated name is refused and asked again.

## 433 — Mana taps watched

**Vorinclex, Voice of Hunger** keeps an opponent's land tapped through
their next untap step, and **Treasure Nabber** takes an artifact an
opponent taps for mana until the end of its controller's next turn.

## 434 — Married opponents

**Wedding Ring** draws and gains life alongside an opponent who controls
a Wedding Ring, on that opponent's turn.

## 435 — A land awakens

**Nissa, Who Shakes the World**'s +1 untaps a land and makes it a 3/3
Elemental creature with vigilance and haste.

## 436 — A cast that waits for blood

**Rakdos, Lord of Riots** can't be cast until an opponent has lost life
this turn.

## 437 — A graveyard window by type

**Zul Ashur, Lich Lord** opens a cast window on a Zombie creature card in
its controller's graveyard.

## 438 — A massacre counted live

**Swarmyard Massacre** shrinks every other creature by the Insects, Rats,
Spiders and Squirrels its caster controls, the two it just made included.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's. The browser driver `scripts/drive-keywords-429-438.mjs` (scenario
`keywords-429-438`) plays ten flows through the table, one for each
cluster. Every cluster's fresh four-seat Practice game finished with zero
stalls or validator refusals.

The full suite passes 17,183 tests plus one expected failure across 995 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.83.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,843 → 2,850 of 3,000 | 5,611/5,898 → 5,622/5,897 |
| Presets | 547/553, unchanged | 988/993, unchanged |
| Supplied corpus | 304/310, unchanged | 559/583, unchanged |

Every bucket this batch made executable ranks inside the top 3,000; the top
5,000 goes from 4,517 to 4,524 executable buckets and from 9,124 to 9,135
served rows.

## Remaining scope

Not yet served, among others:
- poison counters dealt by toxic and infect in combat, which do not yet
  wake All Will Be One;
- Mantle of the Ancients' return of Auras and Equipment attached to the
  enchanted creature;
- Extraplanar Lens's extra mana;
- Massacre Girl's chain of -1/-1 for each creature that dies that turn;
- Druid Class's level 3 land with power and toughness equal to its
  controller's lands;
- Ancient Cellarspawn's life loss for mana not spent;
- Tinybones, the Pickpocket's cast from the damaged player's graveyard;
- Animist's Awakening's spell mastery untap.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with ten clusters per release, starting with 439–448.
