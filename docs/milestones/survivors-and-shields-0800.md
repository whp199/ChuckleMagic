# 0.80.0 — Survivors and Shields

Ten Commander rules clusters serve rows that did nothing before. Older gaps
closed with them:
- a permanent whose ability makes a token with a quoted end-step line (Rite
  of the Raging Storm's Lightning Rager) stacked that line as its own trigger
  at every end step;
- reminder text read as a cast trigger: a permanent that grants storm
  (Prismari, the Inspiration) stacked an unresolvable trigger above every
  spell its controller cast;
- an engine seat declined every "exile up to one target card from a
  graveyard" trigger (Soul-Guide Lantern's entry) for want of a target;
- a once-each-turn step trigger was not spent when it went to the stack;
- a damage trigger aimed at "that creature" (Stinkweed Imp) was measured as
  doing nothing, though the game served it.

## 389 — Player locks and exchanges

**Platinum Emperion** locks its controller's life total, **Solitary
Confinement** gives its controller shroud and takes a discard as ransom,
**Grievous Wound** keeps the enchanted player from gaining life,
**Spider-Punk** keeps spells and abilities from being countered,
**Solemnity** keeps counters off players and nonplaneswalker permanents, and
**Tree of Perdition** and **Tree of Redemption** exchange a life total with
their toughness.

## 390 — Prevention shields

**Kor Haven** prevents a targeted attacker's damage, **The Wanderer**
prevents noncombat damage to its controller and their other permanents,
**Take the Bait** shields its caster and untaps and goads the attackers,
**Moonmist** transforms every Human and spares all but Werewolves' and
Wolves' damage, and **Surge of Salvation** prevents black and red damage to
its caster's creatures.

## 391 — Attack and block restrictions

**Combat Calligrapher**, **Rite of the Raging Storm** and **Eriette of the
Charmed Apple** keep creatures by type, name or Aura from attacking their
controller; **Archangel of Tithes** taxes blocks while it attacks; **Culling
Mark** makes a creature block; **Oviya, Automech Artisan** gives trample to
creatures attacking its controller's opponents.

## 392 — Cascade, storm and Treasure mana

**Maelstrom Nexus**, **Wildsear, Scouring Maw** and **Rain of Riches** grant
cascade, **Prismari, the Inspiration** grants storm, and **Alchemist's
Talent** punishes with Treasure-paid spells — a cast now remembers whether a
Treasure's mana paid for it.

## 393 — Control changes

**Sower of Temptation** steals for as long as it remains, **Coercive
Recruiter** and **Flayer of Loyalties** steal until end of turn with the
creature retyped or remade, **Blue Sun's Twilight** copies what it steals at
X of 5 or more, **Threaten** untaps and takes, and **Mob Rule** takes every
creature of a power.

## 394 — Phasing and the Marches

The Marches' cost of cards exiled from the hand (**March of Swirling Mist**,
**March of Otherworldly Light**), up to X creatures phased out, and
permanents held out until their source leaves (**Oubliette**, **Out of
Time** with its bare vanishing).

## 395 — Survival and main-phase triggers

Survival's "if this creature is tapped" at the second main phase (**Kona,
Rescue Beastie**, **Reluctant Role Model**, **Cautious Survivor**, **Savior
of the Small**, **Shrewd Storyteller**, **Veteran Survivor** and four more),
**Acrobatic Cheerleader**'s once-only trigger, **Lost Monarch of Ifnir**'s
Zombie damage, and **Shadow of the Goblin**'s first-main discard.

## 396 — Spell copies

**Fork**'s red copy, **Increasing Vengeance**'s two copies from a graveyard,
**Bonus Round**'s turn of copies for every player, and **Kalamax, the
Stormsire**, which copies its controller's first instant and grows.

## 397 — One-line effects

**Welding Jar**, **Ioreth of the Healing House**, **Overmaster**, **Ajani,
Strength of the Pride**, **Wakening Sun's Avatar**, **The Endstone** and
**Stinkweed Imp**.

## 398 — Protection and riders

**Shelter** and **Gods Willing** draw or scry after their protection,
**Sorin, Imperious Bloodlord**'s +1 grows a Vampire, **Dauntless
Dismantler** destroys each artifact of exactly X, and **Absolute Virtue**
gives its controller protection from each of their opponents.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's. The browser driver `scripts/drive-keywords-389-398.mjs` (scenario
`keywords-389-398`) plays twenty flows through the table, two for each
cluster. Every cluster's fresh four-seat Practice game finished with zero
stalls or validator refusals.

The full suite passes 16,813 tests plus one expected failure across 955 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.79.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,810 → 2,813 of 3,000 | 5,552/5,900 → 5,558/5,898 |
| Presets | 547/553, unchanged | 988/993, unchanged |
| Supplied corpus | 303/310, unchanged | 558/583, unchanged |

Most of this batch ranks past 3,000: the top 5,000 goes from 4,442 to 4,470
executable buckets and from 8,984 to 9,033 served rows.

## Remaining scope

Not yet served, among others:
- Galadriel's Dismissal's kicked target player and Thieving Skydiver's kicker
  {X};
- Wild Ricochet's change of targets before its copy, and Orcish Medicine's
  choice of keyword for a target;
- Florian, Voldaren Scion's look at X cards and Party Thrasher's choice of
  one of two exiled cards;
- Norn's Annex's attack tax in Phyrexian mana, and Brave the Sands' extra
  blocks;
- batched "one or more … enter" triggers (Ingenious Artillerist) and Valakut's
  count of Mountains entering together.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with ten clusters per release, starting with 399–408.
