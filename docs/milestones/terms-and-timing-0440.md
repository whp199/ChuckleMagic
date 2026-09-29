# 0.44.0 — Terms and Timing

Five Commander rules clusters add shared-type sacrifice choices, boast limits,
target-dependent casting costs, hidden delayed exile, and color-specific hexproof.

## 204 — Braids, Arisen Nightmare

Braids' controller may sacrifice an artifact, creature, enchantment, land or
planeswalker. Each opponent may then sacrifice a permanent sharing any card
type with that object. The choices follow turn order; opponents' sacrifices
happen together after those choices. Opponents who decline each lose two life
and give the controller a draw. Declining the initial sacrifice ends the ability.

The type snapshot survives the first sacrifice and replacements such as Rest
in Peace. Human selections, including an opponent's choice, survive capture.

## 205 — Boast

A creature must have actually attacked this turn to boast. Entering attacking
is insufficient. Each boast ability can be activated once per turn; Birgi raises
that limit to twice during its controller's turns. Countering the ability or
changing the creature's controller does not restore a use. Leaving the
battlefield creates a new object with no attack or boast history.

Dragonkin Berserker reduces the generic portion of boast costs by the number
of Dragons its controller controls. Frenzied Raider triggers above each boast
activation by its controller. Human and AI activation paths share these checks.

## 206 — Terror of the Peaks

Spells an opponent casts targeting Terror cost three additional life. Several
target selections naming the same Terror pay once; distinct Terrors each add a
cost. Own spells and abilities do not owe it. The charge applies to free casts,
and remains paid if the spell is countered. Target selection, life locks and
mana-payment life costs are validated before committing the cast.

## 207 — Necropotence

Necropotence skips the entire draw step, including its beginning-of-step
triggers. Other draw effects still work. Its activation pays one life and puts
the top library card into face-down exile, with an independent delayed trigger
for the controller's next end step. Removing Necropotence does not cancel that
trigger. Activating during an end step waits for a later own end step. A card
that leaves exile and returns is a new object the delayed trigger cannot find.

The exile browser, pile preview and AI prompts hide the card's name, artwork and
characteristics. Nobody may cast it or inspect it through a commander-return
choice. Save files retain its identity so the delayed return can put the correct
card into hand. This is a move into the hand, not a draw. Countering the delayed
trigger leaves the card exiled, and an empty library exiles nothing.

## 208 — Veil of Summer

Veil draws only if an opponent has cast a blue or black spell this turn.
Cast-color history survives save/restore and seat transposition. Stack copies
do not count as casts; copies that are cast do. Its existing uncounterability
grant remains in force regardless of whether a card is drawn.

The player and permanents present when Veil resolves gain hexproof from blue
and black until end of turn. Target selection and resolution check the source's
colors, including an ability's source. Red and colorless sources remain legal;
the controller's own spells and abilities can still target their objects.
Newly entering permanents do not inherit the grant. Cleanup and zone changes
remove it; cleanup preserves an independent next-turn life lock.

## Verification

The five focused suites pass 45 tests covering all four seats, payment refusal, save/restore,
source removal, copy and cast distinctions, cleanup and hidden information.
The browser driver is `scripts/drive-terms-timing-204-208.mjs`, using
`scenarios/terms-timing-204-208.json`. It exercises all five mechanisms through
the table, with saved Braids, boast, hidden-exile and Veil states. All five
flows pass. A fresh four-seat Practice game finishes in 100 seconds with zero
stalls or validator refusals, and the table-talk audit passes.

The full suite passes 13,181 tests plus one expected failure across 735 files.
Lint has no errors and two existing hook warnings; the build and included-precon
checks pass. The five included precons retain zero classified gaps across
353 unique cards. Privacy checks pass.

All four coverage comparisons have no card or ability regressions. The fixed
top 1,000 moves from 985 to 987 executable buckets and 1,801 to 1,807 served
rows out of 1,823. The top 3,000 moves from 2,651 to 2,653 buckets and 5,223 to
5,229 rows out of 5,917. The supplied corpus remains at 298/310 buckets and
improves from 545 to 546 rows out of 584. The seven presets are unchanged.
Every newly served row belongs to a card verified in this batch. Boast checks
also correct previously credited behavior, including Axgard Braggart's counter.

The Linux AppImage and deb and the Windows installer pass integrity and
privacy checks; all four inspected application archives match. Packaged desktop
setup, preferences, Practice play, native save/resume and the startup updater
check pass, with development hooks absent.

## Rules references and remaining scope

Behavior follows the official [Dominaria United release notes](https://magic.wizards.com/en/news/feature/dominaria-united-release-notes-2022-08-26),
[Kaldheim release notes](https://magic.wizards.com/en/news/feature/kaldheim-release-notes-2021-01-22),
[Core Set 2020 release notes](https://magic.wizards.com/en/news/feature/core-set-2020-release-notes-2019-06-25),
[Core Set 2021 release notes](https://magic.wizards.com/en/news/feature/core-set-2021-and-jumpstart-release-notes-2020-06-20),
and [Wilds of Eldraine release notes](https://media.wizards.com/2023/downloads/WOE_Release_Notes_9S5bvPQTjRwh/EN_MTGWOE_ReleaseNotes_20230518.pdf).

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Face-down permanents and manifest, broader spell and replacement interactions,
and remaining unsupported card text still require work. Continue with five
clusters per release, starting with 209–213.
