# 0.47.0 — Bonds and Bites

Five Commander rules clusters serve five keyword mechanics that were unread
or counted without being applied: reconfigure, modular, devour, disturb and
soulbond. Together they cover about 118 Commander-legal cards. With them,
every keyword in the whole-pool survey but cipher is read.

## 219 — Reconfigure

"Reconfigure {cost}" is its two sorcery-speed abilities. The first attaches
the permanent to another target creature you control; the second unattaches
it and can be activated only while it is attached. Attached, the Equipment is
not a creature. Unattached by any means, it is a creature again. The Reality
Chip's top-of-library permission holds only while it is attached.

Your own attached permanents now keep their card menu when fanned out under
their host. Before, an attached Equipment's abilities could not be activated
by the human at all, including Umezawa's Jitte and Lion Sash.

## 220 — Modular

A dying modular creature may put its +1/+1 counters on target artifact
creature, counting the counters it had as it last existed. The human chooses
the creature or declines; an engine seat gives them only to its own.

## 221 — Devour

"As this enters, you may sacrifice any number of creatures" (or lands, Food or
artifacts) is an as-enters choice on every entry. The human picks any subset
in the as-enters panel. The counters go in before the entry replacements, so
Doubling Season doubles them.

## 222 — Disturb

A disturb card is cast from its owner's graveyard as its back face,
transformed, for its disturb cost. Creature back faces enter transformed;
Aura back faces are cast at a creature. The back faces' "If this would be put
into a graveyard from anywhere, exile it instead" is served as a
self-replacement. Graveyard ghosts in the hand fan name their way and cost
("Graveyard · Disturb {1}{W}", and flashback likewise).

## 223 — Soulbond

A soulbond creature pairs with another unpaired creature as either enters;
the human chooses or declines. The pair breaks when it no longer holds. The
pair's keyword, power/toughness and quoted activated grants apply to both
creatures, so Deadeye Navigator gives both its self-flicker. Paired
creatures are badged.

## Every seat

Each mechanic works for the human, model seats and the practice AI. Its open
choices (devour's sacrifice, soulbond's partner) survive capture.

## Verification

Focused suites cover all four seats: 9 tests for reconfigure, 7 for modular,
8 for devour, 7 for disturb and 9 for soulbond. The browser driver
`scripts/drive-keywords-219-223.mjs` (scenario `keywords-219-223`) covers
all five clusters through the table:
- Lizard Blades reconfigured from the card menu, then unattached from its
  fanned attachment's menu;
- a modular trigger's counters put on an Ornithopter chosen on the board;
- Mycoloth devouring two creatures picked in the panel;
- a disturb ghost cast from the hand fan and exiled when destroyed;
- a soulbond pairing chosen after a mid-choice capture and broken by a death.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 13,360 tests plus one expected failure across 750 files.
Lint has no errors and two existing hook warnings; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

All four coverage comparisons with 0.46.0 have no card or ability
regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 988/1,000, unchanged | 1,808/1,823, unchanged |
| Top 3,000 | 2,659 → 2,661 | 5,238 → 5,249 of 5,912 |
| Presets | 546/553, unchanged | 986/993, unchanged |
| Supplied corpus | 298/310, unchanged | 546/584, unchanged |

In the top 3,000, The Reality Chip, Lizard Blades, Lion Sash, Deadeye
Navigator and Tandem Lookout gain rows. The top-3,000 total rises from 5,907
to 5,912 because reconfigure's unattach and soulbond's second trigger are
counted as abilities. Modular and devour lines were already counted as
keywords, and now do what they say.

## Rules references and remaining scope

Behavior follows the Comprehensive Rules for reconfigure (702.151), modular
(702.43), devour (702.82), disturb (702.146) and soulbond (702.95).

Not yet served:
- Komainu Battle Armor's goad;
- Modular—Sunburst and Zabaz's replacement;
- devour's "for each creature it devoured" riders and Thromok's Devour X;
- disturb Auras that enchant a player;
- quoted triggers granted to a soulbond pair (Tandem Lookout);
- cipher.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 224–228.
