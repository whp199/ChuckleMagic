# 0.48.0 — Levels and Bargains

Five Commander rules clusters serve four keywords that were unread (job
select, backup, level up and bargain). They also serve a turn-long
replacement printed on about 60 removal spells: "If that creature would die
this turn, exile it instead." Together they cover about 150
Commander-legal cards.

## 224 — Job select

A job-select Equipment enters, makes a 1/1 Hero token and equips it, the way
living weapon does. The Equipment's "equipped creature … is a Samurai"
applies to the Hero at once. Named equip abilities ("Krishna — Equip {3}")
read as equips. The coverage report now credits modular, devour and disturb
back faces, which 0.47.0 already served.

## 225 — Backup

Backup's entry trigger puts its +1/+1 counters on a creature. If that is
another creature, it gains the lines printed after the backup line until end
of turn. Keyword lines become keyword grants; any other line joins the
target's rules text until cleanup, so it triggers as the target's own. The
human chooses the creature.

## 226 — Level up

Level up puts a level counter on the creature, at sorcery speed. The level
bands ("LEVEL 1-4", "LEVEL 5+") apply only in range: the reached band's
power/toughness is the base, and its keywords and abilities exist only
there. Self-evasion reads the live text, so a level-0 Hada Spy Patrol can be
blocked. The practice AI levels up with spare mana.

## 227 — Bargain

Bargain is an optional sacrifice of an artifact, enchantment or token as the
spell is cast. The human answers in the additional-cost panel and picks the
permanent. A model seat that names no choice does not bargain. The practice
AI bargains only a permanent it values at nothing, such as a Treasure.

A bargained cast stamps the spell, and each rider reads the stamp:
- the "If this spell was bargained, … instead" effects (Candy Grapple,
  Stonesplitter Bolt's twice X, Torch the Tower);
- Archon's Glory's flying and lifelink;
- Farsight Ritual's eight cards;
- the "costs {N} less if it's bargained" discounts;
- the "When this creature enters, if it was bargained" triggers (High Fae
  Negotiator, Troublemaker Ouphe, Realm-Scorcher Hellkite).

A spell whose printed effect sits in such a branch now has its cast-time
target.

## 228 — Exile it instead if it would die this turn

"If that creature would die this turn, exile it instead" marks the spell's
target before its damage or -X/-X lands (Lava Coil, Bleed Dry). "If a
creature dealt damage this way would die this turn" marks each permanent the
spell damages (Anger of the Gods, Red Sun's Zenith, Torch the Tower's own
paragraph). "If a creature [an opponent controls] would die this turn" lasts
the turn (Malicious Malfunction, Malicious Eclipse). Every death site reads
the mark, whatever kills the creature that turn. X damage on an X spell now
reads the spell's X.

## Every seat

Each mechanic works for the human, model seats and the practice AI. The new
mutations that only printed text may emit are withheld from the model's
enactor.

## Verification

Focused suites cover all four seats: 6 tests for job select, 7 for backup, 7
for level up, 15 for bargain and 15 for the exile replacement. The browser
driver `scripts/drive-keywords-224-228.mjs` (scenario `keywords-224-228`)
covers all five clusters through the table:
- Samurai's Katana equipping its Hero;
- Boon-Bringer Valkyrie backing up Grizzly Bears;
- Student of Warfare levelled twice from the card menu;
- Candy Grapple bargained away a Sol Ring, killing a 4/4;
- Lava Coil exiling the Grizzly Bears it kills.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 13,411 tests plus one expected failure across 755 files.
Lint has no errors and two existing hook warnings; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

All four coverage comparisons with 0.47.0 have no card or ability
regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 988/1,000, unchanged | 1,808 of 1,823 → 1,808 of 1,822 |
| Top 3,000 | 2,661 → 2,662 | 5,249/5,912 → 5,253/5,911 |
| Presets | 546/553, unchanged | 986/993, unchanged |
| Supplied corpus | 298/310, unchanged | 546 → 547 of 584 |

In the top 3,000, Power Depot, Mycoloth and Black Mage's Rod gain rows, and
Spikefield Hazard now executes. The corpus gains Scrapyard Recombiner's
rows. Beseech the Mirror's bargain line is now a served cost, which the
report does not count, so the fixed top 1,000 and top 3,000 each count one
row fewer. Most cards these clusters serve rank below the audited top 3,000.

## Rules references and remaining scope

Behavior follows the Comprehensive Rules for backup (702.165), level up
(711), bargain (702.166) and replacement effects (614).

Not yet served:
- Beseech the Mirror's search and free cast, and the other bargain riders
  beside unread sentences (Back for Seconds, Thunderous Debut, Rowan's Grim
  Search, Brave the Wilds);
- Role tokens (Diminisher Witch);
- a planeswalker's "−X:" loyalty ability (Chandra, Awakened Inferno);
- the exile replacement on fights and beside "can't be regenerated";
- a named equip paid in life;
- start your engines and max speed, and cipher.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 229–233.
