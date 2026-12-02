# 0.100.0 — Splices, Haunts and Ripples

Five rules clusters (559–563), each implemented across its family of
Commander-legal cards, reviewed adversarially, and measured over the whole
32,642-card pool. Together they clear all seven keywords that remained open in
the whole-pool keyword survey (`splice`, `provoke`, `amplify`, `haunt`,
`recover`, `epic`, `ripple`) alongside ten more mechanics (`rampage`,
`poisonous`, `absorb`, `offering`, `gravestorm`, `transfigure`, `aura swap`,
`fortify`, `detain`, `time travel`, `behold`).

## 559 — Splice

**Splice onto Arcane** and **Splice onto instant or sorcery** (CR 702.47) play
across 26 of the 30 Commander-legal splice cards (`Desperate Ritual`, `Through
the Breach`, `Goryo's Vengeance`, `Glacial Ray`, `Blessed Breath`, `Everdream`,
`Splicer's Skill`, `Fell Beast's Shriek`, `Kodama's Might`, `Horobi's Whisper`,
`Wear Away`, `Veil of Secrecy`, `Psychic Puppetry`, `Evermind`, `Torrent of
Stone`, `Shifting Borders`, `Roar of Jukai`, `Hundred-Talon Strike`, and more),
plus `Minamo's Meddling`'s spliced-name hand reveal and discard.

At cast time, the caster may reveal any number of legal splice cards from hand
matching the host spell's type or subtype, pay their combined mana and non-mana
splice costs (sacrifice, return permanent to hand, tap creature, exile from
graveyard, discard, pay life, opponent life gain), and combine their effects
and targets onto the stack item. The host resolves first, then each spliced
card in order, while the spliced cards remain in hand whether the spell
resolves, fizzles, or is countered. Four splice cards whose printed spell
bodies are not yet compiled (`Overblaze`, `Reweave`, `Candles' Glow`, `Strange
Inversion`) parse their splice lines cleanly and remain honestly refused.

## 560 — Provoke, amplify, rampage, poisonous and absorb

Five combat and creature-entry keywords:

- **Provoke** (CR 702.39): optional attack trigger (`Goblin Grappler`,
  `Deftblade Elite`, `Krosan Vorine`, `Feral Throwback`, `Brontotherium`,
  `Crested Craghorn`, `Swooping Talon`, `Lowland Tracker`, and `Hunter
  Sliver`'s global Sliver grant) that untaps target defending creature and
  binds it to block the provoking creature for that combat only, re-checking
  target legality on resolution.
- **Amplify N** (CR 702.38): as-enters replacement (`Kilnmouth Dragon`,
  `Feral Throwback`, `Aven Warhawk`, `Canopy Crawler`, `Zombie Brute`, `Daru
  Stinger`, `Embalmed Brawler`, `Glowering Rogon`, `Ghastly Remains`) revealing
  any number of creature-type-sharing cards from hand (Changelings included)
  to enter with N +1/+1 counters per revealed card. `Ghastly Remains`'
  graveyard upkeep trigger remains honestly refused.
- **Rampage N** (CR 702.23): `becomesBlocked` trigger giving +N/+N until end
  of turn per blocker beyond the first across all printed Rampage creatures,
  plus `Rapid Fire` (before-blockers cast timing and conditional grant) and
  `Gabriel Angelfire`'s upkeep choice.
- **Poisonous N** (CR 702.70): `combatDamageToPlayer` stack triggers stacking
  independently per instance on `Virulent Sliver` (including Changelings) and
  `Snake Cult Initiation`.
- **Absorb N** (CR 702.64): `Lymph Sliver`'s static per-source damage
  prevention, stacking across instances, honoring `"Damage can't be
  prevented"`, and preserving Layer 6 timestamp order.

## 561 — Haunt, recover and epic

Three Ravnica and Kamigawa mechanics across all 22 printed cards:

- **Haunt** (CR 702.55): all 10 Haunt cards (7 creatures including `Blind
  Hunter`, `Belfry Spirit`, `Orzhov Pontiff`, `Absolver Thrull`, `Orzhov
  Euthanist`, `Exhumer Thrull`, `Graven Dominator`; and 3 spells: `Cry of
  Contrition`, `Benediction of Moons`, `Seize the Soul`). Dying Haunt
  creatures and resolving Haunt spells exile themselves haunting target
  creature, tracking linked departures so the haunted creature's death fires
  the haunting card's trigger from exile.
- **Recover** (CR 702.59): all 7 Recover cards (`Garza's Assassin`, `Grim
  Harvest`, `Icefall`, `Controvert`, `Resize`, `Sun's Bounty`, `Krovikan
  Rot`) trigger from their owner's graveyard on another creature's death,
  letting the owner pay the recover cost to return the card to hand or else
  exile it (and doing nothing if it left the graveyard first).
- **Epic** (CR 702.50): all 5 Epic spells (`Eternal Dominion`, `Enduring
  Ideal`, `Endless Swarm`, `Neverending Torment`, `Undying Flames`) enforce
  the enduring cast lock across all zones and push Epic-stripped copies onto
  the stack at each of the caster's upkeeps with target selection.

## 562 — Ripple, offering, gravestorm, transfigure, aura swap and fortify

Six classic mechanics across 19 cards, all 19 served with 29/29 non-property
abilities executing:

- **Ripple N** (CR 702.60): `Thrumming Stone` (`Spells you cast have ripple
  4.`) and all five `Surging` spells reveal the top N cards on cast, allow
  free-casting matching names (chaining ripple triggers), and order uncast
  cards onto the bottom of the library.
- **Offering** (CR 702.48): `Blast-Furnace Hellkite` (`Artifact offering`)
  and all five `Patron` legends cast at flash speed by sacrificing a matching
  permanent (including Changelings) and reducing colored and generic mana costs
  per CR 702.48a, alongside their own printed abilities (`Patron of the
  Moon`, `Patron of the Orochi`, `Patron of the Nezumi`, etc.).
- **Gravestorm** (CR 702.69): `Bitter Ordeal`, `Ominous Harvest`, and `Follow
  the Bodies` copy for each permanent put into a graveyard from the battlefield
  this turn with per-copy target selection.
- **Transfigure**, **Aura Swap** and **Fortify** (CR 702.71, 702.65, 702.67):
  `Fleshwrither` searches for a same-mana-value creature; `Arcanum Wings`
  exchanges in one move with a legal Aura in hand; `Darksteel Garrison` and
  `C.A.M.P.` fortify lands you control, unattach under SBA when invalid, and
  fire their fortified-land abilities.

## 563 — Detain, time travel and behold

- **Detain** (CR 701.29): all 12 Detain cards (`Lavinia of the Tenth`, `Tax
  Collector`, `Martial Law`, `Azorius Arrester`, `Lyev Skyknight`, `Inaction
  Injunction`, `Archon of the Triumvirate`, etc.) stamp detentions expiring at
  the start of the detainer's next turn (or immediately if the detainer is
  eliminated), blocking attacks, blocks, and all activated abilities including
  mana and loyalty abilities.
- **Time Travel** (CR 701.54): 6 served cards (`The Tenth Doctor`, `Time
  Beetle`, `Wibbly-wobbly, Timey-wimey`, `Rotating Fireplace`, `All of History,
  All at Once`, `The Parting of the Ways`), stepping sequentially through
  suspended cards in exile and permanents with time counters, and firing
  suspend's cast trigger when the last time counter is removed. (`The Girl in
  the Fireplace`, `The Wedding of River Song`, and `Coward // Killer` keep
  their unimplemented sibling lines refused.)
- **Behold** (CR 701.62): 18 fully served cards (`Champions of the Perfect`,
  `Champion of the Path`, `Champions of the Shoal`, `Champion of the Clachan`,
  `Sarkhan, Dragon Ascendant`, `Theorist's Sanctum`, `Lys Alana Dignitary`,
  `Dispelling Exhale`, `Piercing Exhale`, `Molten Exhale`, and more) plus
  partial `Champion of the Weird` (`behold` and exile served; `Blight 2` left
  unparsed). `Hulk's Thunderclap`, `Elven Passage`, `Celestial Reunion`, and
  `Kindle the Inner Flame` remain honestly refused.

## Every seat

Every new mechanic works for the human seat (reusing existing choice, cost,
and targeting modals), the three Practice AI seats with deterministic policies
and validator/executor rules, and model seats with updated prompt annotations,
and every new pending question survives save/reload while rejecting tampered
payloads.

## Verification

The full suite passes 22,533 tests plus one expected failure across 1,159
files. Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with `0.99.1` (`0.99.0` engine) have zero card or
ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,905 → 2,906 of 3,000 | 5,748/5,887 → 5,748/5,886 |
| Presets | 547/553, unchanged | 988/993, unchanged |
| Supplied corpus | 306/310, unchanged | 570/583, unchanged |

In the top 5,000, executable buckets go from 4,659 to 4,661 (`Thrumming Stone`,
`Blast-Furnace Hellkite`) and served rows from 9,474 of 10,066 to 9,476 of
10,063 (`Champions of the Perfect` #1, `Blast-Furnace Hellkite` #1). Over every
Commander-legal card (32,642, the pool of 2026-11-11), executable cards go
from 22,608 to 22,719 and served rows from 43,070 of 58,467 to 43,203 of
58,410; 156 cards gained a served row or became executable, and zero cards lost
anything. `src/data/engine-support.json` is rebuilt from
`output/release01000/pool-563.json`.

## What it is honest about

- **Splice cards with uncompiled spell bodies** (`Overblaze`, `Reweave`,
  `Candles' Glow`, `Strange Inversion`) parse their splice costs cleanly but
  refuse splice execution until their spell effects are compiled.
- **`Ghastly Remains`' graveyard upkeep trigger** remains unserved because
  upkeep triggers scan the battlefield and command zone only.
- **Time Travel and Behold sibling lines**: `The Girl in the Fireplace`, `The
  Wedding of River Song`, `Coward // Killer`, `Champion of the Weird`'s
  `Blight 2`, `Hulk's Thunderclap`, `Elven Passage`, `Celestial Reunion`, and
  `Kindle the Inner Flame` remain honestly refused for their unimplemented
  clauses.

## Remaining scope

Work continues in batches from cluster 564 onward across the remaining
top-5,000 dead rows and multi-card Commander templates, including morph/cloak/
manifest dread, rooms/cases/battles, and remaining modal/replacement clauses.
Classifier coverage is an inventory, not proof of arbitrary-deck support.
