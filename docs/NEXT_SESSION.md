# Next session — Commander support remains in progress

**Standing direction (2026-10-07).** Continue in batches of ten
clusters per release until arbitrary valid Commander decklists are supported.
The previous stop at 0.40.0 is superseded. Keep the release and privacy gates
below, and distinguish classifier coverage from verified printed behavior.

**Release 0.100.1 — Clean Casts and Splices (2026-12-06).** [The release
notes](milestones/clean-casts-and-splices-01001.md): hotfix point release
resolving the 0.100.0 null cast-selection crash on untargeted human casts
(Turn 1 `Wayfarer's Bauble`) and commander casts plus seventeen pre-release
audit fixes across splicing (`CostChoiceModal` keying, `spliced`/`beheld`
stamp cleanup, `pendingSplice` + deferred host disposal across interactive
resolution modals and `completeLibraryEntry`, host-cost reservation,
`spliceChoice`/`eachOpponentTapGoad` continuations), `{X}` and Offering
commanders, `ManaPaymentModal` `xValue` / `Toxic Deluge` life-X and Overload
flag preservation, interactive human-controlled Auras on opponents'
permanents, Behold `chosenType` filtering, `dummyAi` Offering cost
calculation, `canCastNow` free casts for no-mana-cost spells, Epic scenario
round-trips, and four-seat `candidateIds` transposition. Validation: 22,551
passing tests plus one expected failure across 1,160 files; lint has 0 errors
(1 existing hook warning); build, 353-card precon check, coverage comparison
vs 0.100.0 (0 regressions), and live Electron smokes all pass.
`src/data/engine-support.json` is rebuilt for `0.100.1`. Publication status
is in release/STATUS-0.100.1.md. Cluster work stays paused at 563.

**Release 0.100.0 — Splices, Haunts and Ripples (2026-12-02).** [The release
notes](milestones/splices-and-haunts-01000.md): clusters 559 (splice onto
Arcane and instant or sorcery), 560 (provoke, amplify, rampage, poisonous and
absorb), 561 (haunt, recover and epic), 562 (ripple, offering, gravestorm,
transfigure, aura swap and fortify), and 563 (detain, time travel and behold),
each adversarially reviewed and verified before landing on `main`, plus a
follow-up crediting behold lands in `coverage-report.mjs`'s `landEntry` rung.
Validation: 22,533 passing tests plus one expected failure across 1,159 files.
Lint has no errors and one existing hook warning; build and included-precon
checks pass (zero gaps across 353 unique cards). Coverage comparisons with
0.99.1 have zero card or ability regressions. Top 5,000 goes from 4,659 to
4,661 executable buckets and from 9,474 of 10,066 to 9,476 of 10,063 served
rows; top 3,000 goes from 2,905 to 2,906 executable buckets (5,748/5,886
served rows); fixed top 1,000 stays at 995/1,000 and 1,822/1,822; presets stay
at 547/553 and 988/993; supplied corpus stays at 306/310 and 570/583. Over
every Commander-legal card (32,642, the pool of 2026-11-11) executable cards
go from 22,608 to 22,719 and served rows from 43,070 of 58,467 to 43,203 of
58,410 (156 cards gained; 0 lost); `src/data/engine-support.json` is rebuilt
from `output/release01000/pool-563.json`. Publication status is in
release/STATUS-0.100.0.md. Cluster work is paused at 563.

**Development checkpoint after 0.99.1: cluster 563 — Detain, time travel and
behold (2026-12-02).**
[The milestone](milestones/edhrec-detain-timetravel-behold-563.md): Thirty-six
cards (plus partial `Champion of the Weird`) now detain permanents until the
detainer's next turn (blocking attacks, blocks, and all activated abilities
including mana and loyalty abilities), time travel across suspended cards and
permanents with time counters, and behold subtypes from battlefield or hand as
cast costs, flash conditions, entry checks, or resolution gates (`Sarkhan,
Dragon Ascendant`), with unimplemented clauses honestly refused. Across the
integrated 559–563 batch: top 1,000 unchanged (`995/1,000` executable,
`1,822/1,822` served rows); presets unchanged (`547/553` cards, `988/993`
abilities); top 5,000 `4,659 → 4,661` executable cards and `9,474/10,066 →
9,476/10,063` served rows (`+2` card gains: `Thrumming Stone`, `Blast-Furnace
Hellkite`; `+2` ability gains: `Champions of the Perfect` #1, `Blast-Furnace
Hellkite` #1; zero regressions). `22,533` passing tests plus one expected
failure across `1,159` files; lint has `0` errors (`1` existing hook warning)
and Vite build passes cleanly. Next: cluster 564.

**Development checkpoint after 0.99.1: cluster 562 — Ripple, offering,
gravestorm, transfigure, aura swap and fortify (2026-12-02).**
[The milestone](milestones/edhrec-ripple-offering-562.md): Nineteen cards now
chain ripple reveals and bottom-of-library ordering, cast with CR 702.48a
offering cost reductions and flash timing, copy spells by gravestorm turn
counts, transfigure into same-mana-value creatures, aura swap from hand, and
fortify lands (`Darksteel Garrison`, `C.A.M.P.`). Next: cluster 563.

**Development checkpoint after 0.99.1: cluster 561 — Haunt, recover and epic
(2026-12-02).**
[The milestone](milestones/edhrec-haunt-recover-epic-561.md): Twenty-two cards
now link exiled haunt triggers (`Blind Hunter`, `Cry of Contrition`, `Orzhov
Pontiff`, `Seize the Soul`, and six more), recover cards from the graveyard on
other creature deaths, and enforce epic's enduring cast lock with upkeep copies
(`Eternal Dominion`, `Enduring Ideal`, `Endless Swarm`, `Neverending Torment`,
`Undying Flames`). Next: cluster 562.

**Development checkpoint after 0.99.1: cluster 560 — Provoke, amplify,
rampage, poisonous and absorb (2026-12-02).**
[The milestone](milestones/edhrec-combat-keywords-560.md): Thirty-four combat
and creature-entry cards now provoke defending creatures into blocking for this
combat only (`Hunter Sliver`), amplify with revealed matching-subtype cards in
hand, pump via rampage on multi-blocks (`Rapid Fire`, `Gabriel Angelfire`),
stack poisonous combat-damage poison triggers (`Virulent Sliver`, `Snake Cult
Initiation`), and absorb damage per source (`Lymph Sliver`), with `Ghastly
Remains`'s graveyard upkeep trigger honestly refused. Next: cluster 561.

**Development checkpoint after 0.99.1: cluster 559 — Splice onto Arcane and
instant or sorcery (2026-12-02).**
[The milestone](milestones/edhrec-splice-559.md): Twenty-six of thirty splice
cards plus `Minamo's Meddling` now reveal from hand, pay combined mana and
non-mana splice costs, resolve host then spliced effects in order while staying
in hand, and enforce CR 608.2b partial and full fizzles, with four uncompiled
splice spells (`Overblaze`, `Reweave`, `Candles' Glow`, `Strange Inversion`)
honestly refused. Next: cluster 560.

**Release 0.99.1 — Brew to Go (2026-12-01).** [The release
notes](milestones/brew-to-go-0991.md): a point release asked for by the owner
— a Brew Night deck can leave the app as text for Moxfield or Archidekt, or
for Card Kingdom or TCGplayer, copied or saved as a .txt. The checkpoint below
describes it. Validation: 22,416 passing tests plus one expected failure
across 1,154 files. `scripts/drive-hangout.mjs` plays a whole night through
the real app in Practice Mode against the live Scryfall and now copies both
shapes off the finished hundred, and `scripts/drive-rule0.mjs` still plays its
Rule 0 night, both with no console error; the packaged build opens the room,
switches Rule 0 on, saves and resumes the night, and copies the list through
its own clipboard. Lint has no errors and one existing hook warning; build and
included-precon checks pass. The engine is the 0.99.0 engine and the coverage
reports are unchanged, card for card; `src/data/engine-support.json` differs
from 0.99.0's only in its version. Publication status is in
release/STATUS-0.99.1.md. Cluster work stays paused at 558.

**Development checkpoint after 0.99.0: Brew Night lists to go (2026-12-01).**
[The milestone](milestones/brew-to-go-0991.md): a Brew Night feature, not a
rules cluster. The finish dialog has a panel, **Take the list elsewhere**,
that copies the deck or saves it as a .txt in one of two shapes: for a deck
site (Moxfield, Archidekt — the Arena layout, the command zone under a
`Commander` heading and the rest under `Deck`, no `*CMDR*` tag) or for a
shop's paste box (Card Kingdom, TCGplayer — a quantity and a name on every
line, commanders first, plain basics left out by default; snow-covered basics
stay). Both are cut from `deckText`'s own lines (`exportText(room, { format,
basics })`, `exportFileName` in `deckRules.js`), so they cannot disagree with
the Deck Box. `saveTextFile` hands a file over the way the profile export
does; a copy or save that fails shows the text to take by hand.
`scripts/drive-hangout.mjs` checks both shapes off a finished hundred in the
real app, and the packaged smoke copies the deck-site list through Electron's
own clipboard.

**Release 0.99.0 — Mutations and Dungeons (2026-11-30).** [The release
notes](milestones/mutations-and-dungeons-0990.md): clusters 551 (mutate), 552
(sneak, web-slinging, beam me up and teamwork), 553 (empower, increment,
storied and paradigm), 554 (cumulative upkeep's other costs, learn, storage
lands, jump-start, kinship and forecast), 555 (dungeons and the initiative),
556 (energy by the amount), 557 (bending in other forms) and 558 (poison,
toxic and corrupted), each reviewed and fixed before it landed; a play-report
fix (Theater of Horrors and Chaos Wand aimed at a player, floating colourless
mana spent first, Perplexing Chimera); and two follow-ups found by the
release's own checks (the forecast upkeep pause keyed on the deck, not the
hand, and thirteen pump-then-bite spells, From the Catacombs and Explore the
Underdark made to play in full). A batch of eight released at the owner's
word. Validation: 22,406 passing tests plus one expected failure across 1,154
files. All thirty-three browser flows of `scripts/drive-keywords-549-558.mjs`
and the four of `scripts/drive-play-report-1129.mjs` pass; each cluster's
four-seat Practice game passed with zero stalls or validator refusals;
`scripts/drive-rule0.mjs` and `scripts/drive-hangout.mjs` still play their
Brew Night evenings; the packaged build opens the room, switches Rule 0 on,
and saves and resumes the night. Lint has no errors and one existing hook
warning; build and included-precon checks pass. The coverage comparisons have
no card or ability regressions. The top 5,000 goes from 4,644 to 4,659
executable buckets and from 9,448 of 10,070 to 9,474 of 10,066 served rows.
Over every Commander-legal card (32,642, the pool of 2026-11-11) executable
cards go from 22,366 to 22,608 and served rows from 42,707 of 58,584 to 43,070
of 58,467; `src/data/engine-support.json` is rebuilt from that report
(`output/release0990/pool-558f.json`, made with a copy of the coverage report
that reads the pooled list). The fixed top 1,000 has 995/1,000 executable
buckets and 1,822/1,822 served rows; the top 3,000 has 2,905/3,000 and
5,748/5,887; the presets 547/553 and 988/993; the supplied corpus 306/310 and
570/583. Publication status is in release/STATUS-0.99.0.md. Cluster work is
paused again at 558.

**Development checkpoint after 0.98.0: cluster 558 — Poison given, toxic
granted and corrupted (2026-11-30).**
[The milestone](milestones/edhrec-poison-558.md): Thirty-seven cards now give,
count and grant poison and toxic, read corrupted's poisoned opponents, and
proliferate X times or after another effect as their lines say. Top 3,000
2,904 → 2,905 executable, 5,747 → 5,748 served rows; top 5,000 4,656 → 4,659
and 9,470 → 9,474. 22,388 passing tests plus one expected failure across 1,154
files; the browser drive and a four-seat Practice game (175 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: release
0.99.0.

**Development checkpoint after 0.98.0: cluster 557 — Bending in other forms
(2026-11-30).** [The milestone](milestones/edhrec-bending-557.md): Eighteen
Avatar cards now bend as printed: waterbend paid as a spell's additional cost,
as the price of keeping a card and as ward, earthbend sized by the mana spent
and riding on that land, airbend on every creature but one, on Appa's
permanents and on Monk Gyatso's targeted creature, and firebending granted
until end of turn. Top 3,000 2,903 → 2,904 executable, 5,742 → 5,747 served
rows; top 5,000 4,652 → 4,656 and 9,461 → 9,470. 22,311 passing tests plus one
expected failure across 1,153 files; the browser drive and a four-seat
Practice game (128 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 558.

**Development checkpoint after 0.98.0: cluster 556 — Energy by the amount
(2026-11-30).** [The milestone](milestones/edhrec-energy-556.md): Thirty cards
now get energy by the mana spent, the life gained, the damage dealt, a count
or twice that many, trigger whenever their controller gets it, and pay it as
an effect resolves — any amount, one or more, a mana value, an "unless" or
"Pay X {E}" — as their rules say. Top 3,000 unchanged; top 5,000 unchanged.
22,253 passing tests plus one expected failure across 1,152 files; the browser
drive and a four-seat Practice game (184 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: cluster 557.

**Development checkpoint after 0.98.0: cluster 555 — Dungeons and the
initiative (2026-11-30).** [The milestone](milestones/edhrec-dungeons-555.md):
Fifty-three cards now venture into the dungeon and take the initiative as they
say: the room each venture enters triggers from the stack, a human chooses the
dungeon and each fork, Undercity is entered by the initiative alone, and a
completed dungeon or the initiative switches on what they promise. Top 3,000
unchanged; top 5,000 4,651 → 4,652 and 9,458 → 9,461. 22,208 passing tests
plus one expected failure across 1,151 files; the browser drive and a
four-seat Practice game (170 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 556.

**Development checkpoint after 0.98.0: cluster 554 — Six smaller old keywords
(2026-11-30).** [The milestone](milestones/edhrec-jumpstart-554.md):
Seventy-eight cards now pay cumulative upkeep with an action, learn, spend
storage counters for mana, jump-start, reveal for kinship and forecast as
their keywords say. Top 3,000 unchanged; top 5,000 4,649 → 4,651 and 9,455 →
9,458. 22,160 passing tests plus one expected failure across 1,150 files; the
browser drive and a four-seat Practice game (464 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 555.

**Development checkpoint after 0.98.0: cluster 553 — Four new keywords
(2026-11-30).** [The milestone](milestones/edhrec-increment-553.md):
Fifty-eight cards now empower Jace, increment, tell an enduring story and
recur their Lessons by paradigm as their keywords say. Top 3,000 5,741 → 5,742
served rows (2,903 executable, unchanged); top 5,000 4,646 → 4,649 and 9,449 →
9,455. 22,087 passing tests plus one expected failure across 1,149 files; the
browser drive and a four-seat Practice game (183 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 554.

**Development checkpoint after 0.98.0: cluster 552 — Sneak, web-slinging, beam
me up and teamwork (2026-11-30).**
[The milestone](milestones/edhrec-sneak-552.md): Fifty-nine cards now sneak in
during the declare blockers step, web-sling and beam up by returning a
creature to hand, and tap a team for teamwork as their keywords say. Top 3,000
2,902 → 2,903 executable, 5,741 → 5,741 served rows; top 5,000 4,645 → 4,646
and 9,449 → 9,449. 22,029 passing tests plus one expected failure across 1,148
files; the browser drive and a four-seat Practice game (172 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
553.

**Development checkpoint after 0.98.0: cluster 551 — Creatures that mutate
(2026-11-30).** [The milestone](milestones/edhrec-mutate-551.md): Thirty-four
cards now mutate onto a non-Human creature as one permanent with every card's
abilities, and twenty-five cards do what a mutation triggers or counts. Top
3,000 unchanged; top 5,000 4,644 → 4,645 and 9,448 → 9,449. 21,982 passing
tests plus one expected failure across 1,147 files; the browser drive and a
four-seat Practice game (144 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 552.

**Release 0.98.0 — Archmages and Partners (2026-11-28).** [The release
notes](milestones/archmages-and-partners-0980.md): clusters 549 (watches until
your next turn, and an opponent's cards — the three loyalty abilities of
Tasha, Unholy Archmage and the cards that share her lines) and 550 (partner
commanders, discounts for a kind of target, spells cast only in the declare
attackers step, companions and the draft), a batch of two released at the
owner's word. Validation: 21,920 passing tests plus one expected failure
across 1,145 files. All eight browser flows of
`scripts/drive-keywords-549-558.mjs` pass; each cluster's four-seat Practice
game passed with zero stalls or validator refusals; `scripts/drive-rule0.mjs`
and `scripts/drive-hangout.mjs` still play their Brew Night evenings; the
packaged build opens the room, switches Rule 0 on, and saves and resumes the
night. Lint has no errors and one existing hook warning; build and
included-precon checks pass. The coverage comparisons have no card or ability
regressions. The top 5,000 goes from 4,641 to 4,644 executable buckets and
from 9,437 of 10,071 to 9,448 of 10,070 served rows. Over every
Commander-legal card (32,642, the pool of 2026-11-11) executable cards go from
22,285 to 22,366 and served rows from 42,561 of 58,638 to 42,707 of 58,584;
`src/data/engine-support.json` is rebuilt from that report
(`output/release0980/pool-550.json`, made with a copy of the coverage report
that reads the pooled list). The fixed top 1,000 has 995/1,000 executable
buckets and 1,822/1,822 served rows; the top 3,000 has 2,902/3,000 and
5,741/5,888; the presets 547/553 and 988/993; the supplied corpus 306/310 and
570/583. Publication status is in release/STATUS-0.98.0.md. Cluster work is
paused again at 550.

**Development checkpoint after 0.97.0: cluster 550 — Partners, companions and
the draft (2026-11-28).** [The milestone](milestones/edhrec-partners-550.md):
One hundred sixty-five cards now share the command zone as partners and a
Doctor's companion, search for and reveal the partner they name, cost less for
the target they are given, wait for the declare attackers step they are cast
in, and leave a companion's condition and a draft's instructions unapplied, as
their rules say. Top 3,000 5,740 → 5,741 served rows (2,902 executable,
unchanged); top 5,000 4,642 → 4,644 and 9,439 → 9,448. 21,920 passing tests
plus one expected failure across 1,145 files; the browser drive and a
four-seat Practice game (139 seconds) pass with zero stalls or validator
refusals; coverage has no regressions.

**Development checkpoint after 0.97.0: cluster 549 — Watches until your next
turn, and an opponent's cards (2026-11-28).**
[The milestone](milestones/edhrec-tasha-549.md): Fourteen cards, Tasha, Unholy
Archmage among them, now keep their watches until their controller's next
turn, take an opponent's creature card of that player's choice, and reveal
until N cards of a kind, as they say. Top 3,000 2,901 → 2,902 executable,
5,738 → 5,740 served rows; top 5,000 4,641 → 4,642 and 9,437 → 9,439. 21,844
passing tests plus one expected failure across 1,144 files; the browser drive
and a four-seat Practice game (204 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 550.

**Release 0.97.0 — Rule Zero (2026-11-27).** [The release
notes](milestones/rule-zero-0970.md): Rule 0 for Brew Night, not a rules
batch. A table may agree to cards the format does not allow: with the Rule 0
switch on, a banned or Arena-only card can be added and any card but a land
can lead, each marked, counted and listed with text to send the table; colour
identity, one copy and a hundred cards still hold; and a decklist may name its
own commander, which the home screen now seats. The checkpoint below describes
it. Validation: 21,771 passing tests plus one expected failure across 1,143
files. `scripts/drive-rule0.mjs` plays a Rule 0 night through the real app in
Practice Mode against the live Scryfall — Tasha, Unholy Archmage found,
crowned, saved, seated on the home screen and in the command zone of a started
match — and `scripts/drive-hangout.mjs` still plays the 0.96.0 night
unchanged, both with no console error; the packaged build opens the room,
switches Rule 0 on, and saves and resumes the night through its own file. Lint
has no errors and one existing hook warning; build and included-precon checks
pass. The engine is the 0.95.0 engine and the coverage reports are unchanged,
card for card: the fixed top 1,000 has 995/1,000 executable buckets and
1,822/1,822 served rows; the top 3,000 has 2,901/3,000 and 5,738/5,888; the
presets 547/553 and 988/993; the supplied corpus 306/310 and 570/583.
Publication status is in release/STATUS-0.97.0.md. Cluster work stays paused
at 548.

**Development checkpoint after 0.96.0: Rule 0 (2026-11-27).** [The
milestone](milestones/rule-zero-0970.md): a table rule for Brew Night, not a
rules cluster. The owner tried to build a deck led by Tasha, Unholy Archmage —
Arena-only, not legal in Commander, a planeswalker with no commander line —
and the room could not find her, add her or crown her. Rule 0 is one switch on
the brief (`brief.rule0`, the `ruleZero` action, `controller.setRuleZero`)
that only the player sets; it is not a kind of rule, so no guest, dealt brief
or parsed sentence reaches it. While it is on the gate MARKS instead of
refusing for two format rules — the legal list, and who may lead (any card but
a land) — for the player and for a guest's offer, never for the auto-filler;
colour identity, one copy, a hundred cards and the Background's seat are
untouched. Which cards are in by it is read off the deck (`ruleZeroCards`),
never stored. The deck's legality light has a third state, the finish dialog a
third verdict and the text to send the table; switching it off sweeps those
cards to the Maybe board and one Undo brings deck and switch back. A search's
pool (legal, any, outside) is an option of `buildSearchQuery` that the caller
sets from the room, never a field of an ask. A decklist may name its commander
(`*CMDR*`, a category that is exactly "Commander", one or two lines under a
Commander heading — `declaredCommanders`), `deckText` tags a commander the
rules would not have picked, and the importer, the Deck Box and the home
screen honour it for every list. `scripts/drive-rule0.mjs` plays that night
through the real app, ending in a match with Tasha in the command zone. Not
done: the engine does not resolve her three loyalty abilities by itself, and
partners are still unsupported.

**Release 0.96.0 — Brew Night (2026-11-27).** [The release
notes](milestones/brew-night-0960.md): a new mode, not a rules batch. From a
Brew Night button on the home screen the player sits down with one to three
planeswalkers, opens simulated packs for the fun of it, builds a Commander
deck with them from any card in the game under a brief of rules, and saves it
or plays it at once against the guests who helped; the checkpoint below
describes it. Validation: 21,548 passing tests plus one expected failure
across 1,140 files. `scripts/drive-hangout.mjs` plays a whole night through
the real app in Practice Mode against the live Scryfall with no console error;
the packaged build opens the room, opens a pack, and saves and resumes a night
through its own file. Lint has no errors and one existing hook warning; build
and included-precon checks pass. The engine is the 0.95.0 engine and the
coverage reports are unchanged, card for card: the fixed top 1,000 has
995/1,000 executable buckets and 1,822/1,822 served rows; the top 3,000 has
2,901/3,000 and 5,738/5,888; the presets 547/553 and 988/993; the supplied
corpus 306/310 and 570/583. Not yet exercised: a live model provider at the
table. Publication status is in release/STATUS-0.96.0.md. Cluster work stays
paused at 548.

**Development checkpoint after 0.95.0: Brew Night (2026-11-27).** [The
milestone](milestones/brew-night-0960.md): a new mode, not a rules cluster. From a
**Brew Night** button on the home screen the player sits down with one to
three planeswalkers, opens simulated packs for the fun of it, and builds a
Commander deck with them from any card in the game under a brief of rules — a
budget, a tribe, a twist — then saves it to the Deck Box or plays it at once
against the guests who helped. Guests only ever offer; one gate admits every
card; Commander's own rules bind everyone and the brief's bind the player
only as far as "Add anyway" is not pressed. It needs no model: in Practice
Mode the guests answer from a script in their own voices. Validation: 21,548
passing tests plus one expected failure across 1,140 files, 2,025 of them
the mode's own; `scripts/drive-hangout.mjs` drives a whole night through the
real app in Practice Mode against the live Scryfall — brief, packs, a crown,
the table asked, any-card search, a reload and resume, a legal hundred, save,
"Play it now" — in all three themes, at 1280×720 and 1920×1080 and with
reduced motion, with no console error; lint has no errors and the one
existing hook warning; the build is clean and the room is a lazily loaded
chunk of its own, so the home screen boots as it did. An adversarial review
of the change raised twenty findings, all fixed with tests. Not yet
exercised: a live model provider (the guests' turns ran on the scripted
partner and on stand-in models), and the packaged desktop build.
`src/data/engine-support.json` was generated from the 0.95.0 pool
(2026-11-11) and must be rebuilt for a release
(`scripts/build-engine-support.mjs`). Two things found on the way and worth
knowing: Scryfall retires the `normal` image name on 2027-01-01, and
`scryfall.js` now reads `jpeg` beside it; and the match's own name lookups
are still spaced at 120 ms, which is faster than the two a second Scryfall
publishes for that endpoint — left as it was here, since those timings are
the match's. Cluster work is paused at 548 and nothing in this checkpoint
changes coverage.

**Release 0.95.0 — Ballots and Battles (2026-11-11).** [The release
notes](milestones/ballots-and-battles-0950.md): clusters 539 (votes, and a
choice for each player), 540 (Auras and Equipment that move), 541 (cards that
turn over), 542 (extra phases, ended turns and untap limits), 543 (ultimates,
emblems and a second loyalty activation), 544 (under siege: battles), 545
(craft, and what it was crafted with), 546 (flipped for good, and prepared),
547 (gone, and back with the other face up) and 548 (transforming in place) —
539–543 are families from the 5,000 most-played cards, and 544–548 the
double-faced cards across the whole Commander pool whose other face could not
be reached. Validation: 19,510 passing tests plus one expected failure across
1,110 files. All 38 browser flows pass; every cluster's four-seat Practice
game passed with zero stalls or validator refusals. Lint has no errors and one
existing hook warning; build and included-precon checks pass. The coverage
comparisons have no card or ability regressions. The top 5,000 goes from 4,610
to 4,641 executable buckets and from 9,315 to 9,437 served rows. The fixed top
1,000 has 995/1,000 executable buckets and 1,822/1,822 served rows; the top
3,000 has 2,901/3,000 and 5,738/5,888; the presets 547/553 and 988/993; the
supplied corpus 306/310 and 570/583. Publication status is in
release/STATUS-0.95.0.md. Next: clusters 549–558 toward 0.96.0.

**Development checkpoint after 0.94.0: cluster 548 — Transforming in place
(2026-11-11).** [The milestone](milestones/edhrec-transformers-548.md):
Thirty-five double-faced permanents now turn over in place when their printed
condition is met — a count, an offer, a payment, coven, a loyalty ability or
the next upkeep — and their back faces then play, Sephiroth giving his emblem
as he transforms. Top 3,000 5,734 → 5,738 served rows (2,901 executable,
unchanged); top 5,000 9,433 → 9,437 served rows (4,641 executable, unchanged).
19,510 passing tests plus one expected failure across 1,110 files; the browser
drive and a four-seat Practice game (210 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: release 0.95.0.

**Development checkpoint after 0.94.0: cluster 547 — Gone, and back with the
other face up (2026-11-11).**
[The milestone](milestones/edhrec-returns-547.md): Twenty-three double-faced
cards now leave the battlefield and come back with their other face up: twelve
are exiled and return as planeswalkers, Sagas or lands on the trigger or cost
they print, seven return transformed when they die — three of them as Auras on
the opponent or creature their trigger aimed at — and four return by a coin
flip, a flashback, a fight or a sacrifice. Top 3,000 unchanged; top 5,000
4,638 → 4,641 and 9,406 → 9,433. 19,418 passing tests plus one expected
failure across 1,109 files; the browser drive and a four-seat Practice game
(269 seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 548.

**Development checkpoint after 0.94.0: cluster 546 — Flipped for good, and
prepared (2026-11-11).** [The milestone](milestones/edhrec-prepared-546.md):
Thirty-five two-faced cards now reach their other face: eighteen Kamigawa flip
cards turn upside down for good when their condition is met, sixteen creatures
become prepared and offer a copy of their spell, and Henrika Domnathi
transforms. Top 3,000 unchanged; top 5,000 4,637 → 4,638 and 9,403 → 9,406.
19,312 passing tests plus one expected failure across 1,108 files; the browser
drive and a four-seat Practice game (124 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: cluster 547.

**Development checkpoint after 0.94.0: cluster 545 — Craft, and what it was
crafted with (2026-11-11).** [The milestone](milestones/edhrec-craft-545.md):
Twenty-four craft cards now turn over: the permanent and its materials — an
artifact, a creature, a land type, any number of a kind, picked from the
battlefield and the graveyard at once — are exiled as the cost, the card
returns with its back face up, and four back faces are sized by what they were
crafted with. Top 3,000 unchanged; top 5,000 9,400 → 9,403 served rows (4,637
executable, unchanged). 19,217 passing tests plus one expected failure across
1,107 files; the browser drive and a four-seat Practice game (138 seconds)
pass with zero stalls or validator refusals; coverage has no regressions.
Next: cluster 546.

**Development checkpoint after 0.94.0: cluster 544 — Under siege
(2026-11-11).** [The milestone](milestones/edhrec-sieges-544.md): Thirty-six
Sieges now enter with their defense under a protector, are attacked like a
player, and are cast as their other face when their last counter is removed.
Top 3,000 2,900 → 2,901 executable, 5,732 → 5,734 served rows; top 5,000 4,636
→ 4,637 and 9,394 → 9,400. 19,180 passing tests plus one expected failure
across 1,106 files; the browser drive and a four-seat Practice game (169
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 545.

**Development checkpoint after 0.94.0: cluster 543 — Ultimates, emblems and a
second loyalty activation (2026-11-11).**
[The milestone](milestones/edhrec-ultimates-543.md): Planeswalker ultimates
now resolve at the table — Tezzeret's Robot emblem, Wrenn and Realmbreaker's
graveyard plays, Liliana of the Veil's two piles, Teferi's reset, Ugin's free
colorless casts — and Oath of Teferi and The Chain Veil give a planeswalker
more than one loyalty activation a turn. Top 3,000 5,726 → 5,732 served rows
(2,900 executable, unchanged); top 5,000 9,379 → 9,394 served rows (4,636
executable, unchanged). 19,124 passing tests plus one expected failure across
1,105 files; the browser drive and a four-seat Practice game (197 seconds)
pass with zero stalls or validator refusals; coverage has no regressions.
Next: cluster 544.

**Development checkpoint after 0.94.0: cluster 542 — Extra phases, ended turns
and untap limits (2026-11-11).**
[The milestone](milestones/edhrec-phases-542.md): Sphinx of the Second Sun and
Shadow of the Second Sun add a second beginning phase after the postcombat
main phase and Paradox Haze a second upkeep, Sundial of the Infinite ends the
turn on the spot, Winter Orb and Winter Moon let each untap step untap a
single land, Bumi, Unleashed and Illusionist's Gambit add a combat phase with
rules of its own, Ichormoon Gauntlet gives planeswalkers a free proliferate
and an extra turn for twelve loyalty, and The Millennium Calendar counts every
untap toward a thousand. Top 3,000 2,896 → 2,900 executable, 5,721 → 5,726
served rows; top 5,000 4,629 → 4,636 and 9,368 → 9,379. 18,992 passing tests
plus one expected failure across 1,104 files; the browser drive and a
four-seat Practice game (174 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 543.

**Development checkpoint after 0.94.0: cluster 541 — Cards that turn over
(2026-11-11).** [The milestone](milestones/edhrec-turnover-541.md): Seven
double-faced permanents from Temple of Power to Cryptolith Fragment turn over
under their printed conditions — red noncombat damage this turn, a descent,
five permanents tapped, seven cards in hand, an enchanted creature's death,
four mana spent on a spell, every player at 10 life — and their back faces
then play, Tecutlan and Barracks of the Thousand reading the mana they
produced and The Great Synthesis casting any number of spells from the hand
for free. Top 3,000 5,712 → 5,721 served rows (2,896 executable, unchanged);
top 5,000 4,628 → 4,629 and 9,343 → 9,368. 18,916 passing tests plus one
expected failure across 1,103 files; the browser drive and a four-seat
Practice game (222 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 542.

**Development checkpoint after 0.94.0: cluster 540 — Auras and Equipment that
move (2026-11-11).** [The milestone](milestones/edhrec-attach-540.md): Twelve
cards from Mantle of the Ancients to Kellan, the Fae-Blooded return Auras and
Equipment from a graveyard or dig them off a library and attach them, move
them at combat or as a spell resolves, unattach them as a cost or an effect,
hand them on from a sacrificed creature, and discount or count what is
attached. Top 3,000 2,893 → 2,896 executable, 5,704 → 5,712 served rows; top
5,000 4,622 → 4,628 and 9,328 → 9,343. 18,839 passing tests plus one expected
failure across 1,102 files; the browser drive and a four-seat Practice game
(115 seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 541.

**Development checkpoint after 0.94.0: cluster 539 — Votes, and a choice for
each player (2026-11-11).** [The milestone](milestones/edhrec-votes-539.md):
Twelve cards from Wheel of Misfortune to Collective Voyage ask each player, or
each opponent, in turn for a vote, a secret number or word, a color, a
permanent or an amount of mana, and act on the tally, with Tivit's controller
voting twice in any vote. Top 3,000 2,890 → 2,893 executable, 5,701 → 5,704
served rows; top 5,000 4,610 → 4,622 and 9,315 → 9,328. 18,745 passing tests
plus one expected failure across 1,101 files; the browser drive and a
four-seat Practice game (143 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 540.

**Release 0.94.0 — Dice and Daylight (2026-11-11).** [The release
notes](milestones/dice-and-daylight-0940.md): clusters 529 (twenty-sided
tables), 530 (modes bought with a budget), 531 (free off the top), 532 (other
players' cards, played from exile), 533 (copies with exceptions), 534 (day and
night), 535 (kept tapped, and who may block), 536 (prevented, redirected,
regenerated), 537 (what a kick buys) and 538 (seven old keywords) — from this
batch on a cluster is a family of cards sharing one mechanism, and 534–538 are
sentences printed on many cards across the whole Commander pool. Validation:
18,672 passing tests plus one expected failure across 1,100 files. All 53
browser flows pass; every cluster's four-seat Practice game passed with zero
stalls or validator refusals. Lint has no errors and one existing hook
warning; build and included-precon checks pass. The coverage comparisons have
no card or ability regressions. The top 5,000 goes from 4,574 to 4,610
executable buckets and from 9,250 to 9,315 served rows. The fixed top 1,000
has 995/1,000 executable buckets and 1,822/1,822 served rows; the top 3,000
has 2,890/3,000 and 5,701/5,888; the presets 547/553 and 988/993; the supplied
corpus 305/310 and 562/583. Publication status is in release/STATUS-0.94.0.md.
Next: clusters 539–548 toward 0.95.0.

**Development checkpoint after 0.93.1: cluster 538 — Seven old keywords
(2026-11-11).** [The milestone](milestones/edhrec-keywords-538.md): Ninety-six
cards now soulshift, replicate, enlist, champion, phase out and in, reinforce
and rampage as their keywords say. Top 3,000 unchanged; top 5,000 unchanged.
18,672 passing tests plus one expected failure across 1,100 files; the browser
drive and a four-seat Practice game (170 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: release 0.94.0.

**Development checkpoint after 0.93.1: cluster 537 — What a kick buys
(2026-11-11).** [The milestone](milestones/edhrec-kicker-537.md): Eighty-six
kicker cards now do what their kick buys: a kicked spell resolves as its
"instead" text, a kicked creature enters with its counters and fires its
trigger, either or both of two kickers and a kicker paid with a sacrifice,
life or a land are asked for and recorded, and multikicker counts Comet
Storm's targets. Top 3,000 2,889 → 2,890 executable, 5,700 → 5,701 served
rows; top 5,000 4,608 → 4,610 and 9,313 → 9,315. 18,613 passing tests plus one
expected failure across 1,099 files; the browser drive and a four-seat
Practice game (230 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 538.

**Development checkpoint after 0.93.1: cluster 536 — Prevented, redirected,
regenerated (2026-11-11).** [The milestone](milestones/edhrec-shields-536.md):
One hundred and eighty-five cards now prevent, redirect or regenerate as
printed: shields for the turn and standing ones, the next few damage kept off
any target, damage sent to another creature instead, and a second life for the
creature an Aura or Equipment is on. Top 3,000 unchanged; top 5,000 unchanged.
18,556 passing tests plus one expected failure across 1,098 files; the browser
drive and a four-seat Practice game (107 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: cluster 537.

**Development checkpoint after 0.93.1: cluster 535 — Kept tapped, and who may
block (2026-11-11).** [The milestone](milestones/edhrec-restrictions-535.md):
A hundred and seventy-one cards now play their printed untap choice or combat
rule: permanents that may stay tapped to keep what they hold, creatures that
attack only a player with an Island, can't be blocked by Walls, must be
blocked, or can't attack or block alone. Top 3,000 unchanged; top 5,000 9,312
→ 9,313 served rows (4,608 executable, unchanged). 18,485 passing tests plus
one expected failure across 1,097 files; the browser drive and a four-seat
Practice game (257 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 536.

**Development checkpoint after 0.93.1: cluster 534 — Day and night
(2026-11-11).** [The milestone](milestones/edhrec-werewolves-534.md):
Seventy-eight Werewolves and day/night cards now play by the turn's spells:
the game has day and night, thirty-five daybound cards turn over as it
changes, thirty-two older Werewolves transform at upkeep on last turn's casts,
and twelve cards make it day or night or trigger when it changes. Top 3,000
unchanged; top 5,000 unchanged. 18,420 passing tests plus one expected failure
across 1,096 files; the browser drive and a four-seat Practice game (225
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 535.

**Development checkpoint after 0.93.1: cluster 533 — Copies with exceptions
(2026-11-11).** [The milestone](milestones/edhrec-likeness-533.md): Lazotep
Quarry and Abyssal Harvester make a token copy of a graveyard card as a 4/4
black Zombie or a Nightmare, Likeness Looter and Court of Vantress become a
copy that keeps their ability, Saheeli and Gogo copy until end of turn,
Brudiclad turns every other token into the chosen one, and Thousand-Faced
Shadow, Twilight Diviner and Yenna make their token copies. Top 3,000 2,887 →
2,889 executable, 5,692 → 5,700 served rows; top 5,000 4,605 → 4,608 and 9,302
→ 9,312. 18,367 passing tests plus one expected failure across 1,095 files;
the browser drive and a four-seat Practice game (363 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 534.

**Development checkpoint after 0.93.1: cluster 532 — Other players' cards,
played from exile (2026-11-11).**
[The milestone](milestones/edhrec-stolen-532.md): Eleven cards from Grenzo,
Havoc Raiser to Thief of Sanity exile cards, most of them an opponent's, off a
library or out of a graveyard, some face down, and let one player play or cast
them for a while with mana of any color or type, or for life. Top 3,000 2,880
→ 2,887 executable, 5,681 → 5,692 served rows; top 5,000 4,597 → 4,605 and
9,290 → 9,302. 18,276 passing tests plus one expected failure across 1,094
files; the browser drive and a four-seat Practice game (152 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
533.

**Development checkpoint after 0.93.1: cluster 531 — Free off the top
(2026-11-11).** [The milestone](milestones/edhrec-freecast-531.md): Ten
triggers now find a card — revealed from the top of a library, exiled until a
kind of card appears, looked at in an opponent's hand, just discarded, or the
commander in the command zone — and let their controller cast it without
paying its mana cost as the trigger resolves, the cards not cast going to the
bottom in a random order, back where they were, or staying exiled. Top 3,000
2,875 → 2,880 executable, 5,673 → 5,681 served rows; top 5,000 4,590 → 4,597
and 9,280 → 9,290. 18,179 passing tests plus one expected failure across 1,093
files; the browser drive and a four-seat Practice game (180 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
532.

**Development checkpoint after 0.93.1: cluster 530 — Modes bought with a
budget (2026-11-11).** [The milestone](milestones/edhrec-seasons-530.md): The
spree cards and the Seasons carry out the modes chosen for them one after
another, asking as each happens for the milled cards to keep, the cards to put
onto the battlefield, the creature, the card type or the sacrifice it needs,
and a Season is cast with up to five {P} of modes, a mode as often as the
budget buys it. Top 3,000 2,868 → 2,875 executable, 5,666 → 5,673 served rows;
top 5,000 4,581 → 4,590 and 9,271 → 9,280. 18,110 passing tests plus one
expected failure across 1,092 files; the browser drive and a four-seat
Practice game (195 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 531.

**Development checkpoint after 0.93.1: cluster 529 — Twenty-sided tables
(2026-11-11).** [The milestone](milestones/edhrec-tables-529.md): Delina, Wild
Mage copies a creature once per roll and asks whether to roll again, the
Ancient Brass and Bronze Dragons choose their targets once the roll is known,
Wand of Wonder casts up to X of the opponents' instants and sorceries for
nothing, Lae'zel's Acrobatics flickers its caster's creatures once or twice,
The Deck of Many Things takes the hand off its roll and Treasure Chest pays
out by its table. Top 3,000 2,863 → 2,868 executable, 5,654 → 5,666 served
rows; top 5,000 4,574 → 4,581 and 9,250 → 9,271. 18,031 passing tests plus one
expected failure across 1,091 files; the browser drive and a four-seat
Practice game (128 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 530.

**Release 0.93.1 — Blocks and Rewinds (2026-10-27).** [The release
notes](milestones/blocks-and-rewinds-0931.md): a fix release for a four-seat
game that hung when a spell was cast before blocks. Confirm Blocks is always
on screen while blocks are owed; nothing goes on the stack while a block
declaration is owed; an attacked seat that could act gets a stop in the
attacker's declare attackers step and after its blocks; Undo and the Judge's
rewind walk past answered questions; the human's rule notices never reach a
seat's prompt; pod chat knows its speakers, the turn, the stack and the
blocks; the pre-run tap check plays a list's land drop. Validation: 17,972
passing tests plus one expected failure across 1,090 files; the combat browser
drivers pass with new legs for both attacked stops, and a four-seat Practice
game passed with zero stalls or validator refusals. Lint has no errors and one
existing hook warning; build and included-precon checks pass. The coverage
comparisons have no card or ability regressions: the fixed top 1,000 has
995/1,000 executable buckets and 1,822/1,822 served rows; the top 3,000 has
2,863/3,000 and 5,654/5,894; the presets 547/553 and 988/993; the supplied
corpus 304/310 and 560/583. Publication status is in release/STATUS-0.93.1.md.
Next: clusters 529–538 toward 0.94.0.

**Release 0.93.0 — Graces and Grafts (2026-10-22).** [The release
notes](milestones/graces-and-grafts-0930.md): clusters 519 (every mode of a
Fungus and a Bow), 520 (bought back with a land), 521 (second from the top,
spell or permanent), 522 (no more than your lands), 523 (what it leaves
behind), 524 (two for a gift), 525 (a shield for a legend), 526 (cards and
life by creature type), 527 (not this turn) and 528 (like for like).
Validation: 17,867 passing tests plus one expected failure across 1,085 files.
All ten browser flows pass; every cluster's four-seat Practice game passed
with zero stalls or validator refusals. Lint has no errors and one existing
hook warning; build and included-precon checks pass. The coverage comparisons
have no card or ability regressions. The top 5,000 goes from 4,568 to 4,574
executable buckets and from 9,239 to 9,250 served rows. The fixed top 1,000
has 995/1,000 executable buckets and 1,822/1,822 served rows; the top 3,000
has 2,863/3,000 and 5,654/5,894; the presets 547/553 and 988/993; the supplied
corpus 304/310 and 560/583. Publication status is in release/STATUS-0.93.0.md.
Next: clusters 529–538 toward 0.94.0.

**Development checkpoint after 0.92.0: cluster 528 — Like for like
(2026-10-22).** [The milestone](milestones/edhrec-kozilek-528.md): Kozilek,
the Great Distortion counters a spell by discarding a card of the same mana
value. Top 3,000 5,653 → 5,654 served rows (2,863 executable, unchanged); top
5,000 9,249 → 9,250 served rows (4,574 executable, unchanged). 17,867 passing
tests plus one expected failure across 1,085 files; the browser drive and a
four-seat Practice game (170 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: release 0.93.0.

**Development checkpoint after 0.92.0: cluster 527 — Not this turn
(2026-10-22).** [The milestone](milestones/edhrec-grace-527.md): Angel's Grace
keeps its controller in the game and stops opponents winning until the turn
ends, while damage can take their life total no lower than 1. Top 3,000 2,862
→ 2,863 executable, 5,652 → 5,653 served rows; top 5,000 4,573 → 4,574 and
9,248 → 9,249. 17,855 passing tests plus one expected failure across 1,084
files; the browser drive and a four-seat Practice game (96 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
528.

**Development checkpoint after 0.92.0: cluster 526 — Cards and life by
creature type (2026-10-22).** [The milestone](milestones/edhrec-pact-526.md):
Pact of the Serpent makes its target player draw a card and lose 1 life for
each creature they control of a creature type chosen as it resolves. Top 3,000
2,861 → 2,862 executable, 5,651 → 5,652 served rows; top 5,000 4,572 → 4,573
and 9,247 → 9,248. 17,842 passing tests plus one expected failure across 1,083
files; the browser drive and a four-seat Practice game (147 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
527.

**Development checkpoint after 0.92.0: cluster 525 — A shield for a legend
(2026-10-22).** [The milestone](milestones/edhrec-eiganjo-525.md): Eiganjo
Castle prevents the next 2 damage that would be dealt to a target legendary
creature this turn, its shield spent by the damage it prevents. Top 3,000
unchanged; top 5,000 9,246 → 9,247 served rows (4,572 executable, unchanged).
17,829 passing tests plus one expected failure across 1,082 files; the browser
drive and a four-seat Practice game (147 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: cluster 526.

**Development checkpoint after 0.92.0: cluster 524 — Two for a gift
(2026-10-22).** [The milestone](milestones/edhrec-weardown-524.md): Wear Down
destroys an artifact or enchantment, or, with the gift promised, two of them
after the promised opponent draws a card. Top 3,000 2,860 → 2,861 executable,
5,650 → 5,651 served rows; top 5,000 4,571 → 4,572 and 9,245 → 9,246. 17,815
passing tests plus one expected failure across 1,081 files; the browser drive
and a four-seat Practice game (98 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 525.

**Development checkpoint after 0.92.0: cluster 523 — What it leaves behind
(2026-10-22).** [The milestone](milestones/edhrec-exoskeleton-523.md): Grafted
Exoskeleton makes its controller sacrifice the permanent it was attached to
whenever it becomes unattached from it, whether moved by an equip, unattached
by the state-based check or destroyed. Top 3,000 5,649 → 5,650 served rows
(2,860 executable, unchanged); top 5,000 9,244 → 9,245 served rows (4,571
executable, unchanged). 17,795 passing tests plus one expected failure across
1,080 files; the browser drive and a four-seat Practice game (149 seconds)
pass with zero stalls or validator refusals; coverage has no regressions.
Next: cluster 524.

**Development checkpoint after 0.92.0: cluster 522 — No more than your lands
(2026-10-22).** [The milestone](milestones/edhrec-lavinia-522.md): Lavinia,
Azorius Renegade stops each opponent from casting a noncreature spell whose
mana value, its X counted, is greater than the number of lands that player
controls. Top 3,000 unchanged; top 5,000 9,243 → 9,244 served rows (4,571
executable, unchanged). 17,782 passing tests plus one expected failure across
1,079 files; the browser drive and a four-seat Practice game (155 seconds)
pass with zero stalls or validator refusals; coverage has no regressions.
Next: cluster 523.

**Development checkpoint after 0.92.0: cluster 521 — Second from the top,
spell or permanent (2026-10-22).**
[The milestone](milestones/edhrec-commit-521.md): Commit puts a target spell
or nonland permanent into its owner's library second from the top, the spell
leaving the stack without being countered. Top 3,000 unchanged; top 5,000
4,570 → 4,571 and 9,242 → 9,243. 17,767 passing tests plus one expected
failure across 1,078 files; the browser drive and a four-seat Practice game
(151 seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 522.

**Development checkpoint after 0.92.0: cluster 520 — Bought back with a land
(2026-10-22).** [The milestone](milestones/edhrec-mists-520.md): Constant
Mists prevents all combat damage this turn and, when a land was sacrificed for
its buyback as it was cast, returns to its owner's hand as it resolves. Top
3,000 2,859 → 2,860 executable, 5,649 → 5,649 served rows; top 5,000 4,569 →
4,570 and 9,242 → 9,242. 17,749 passing tests plus one expected failure across
1,077 files; the browser drive and a four-seat Practice game (114 seconds)
pass with zero stalls or validator refusals; coverage has no regressions.
Next: cluster 521.

**Development checkpoint after 0.92.0: cluster 519 — Every mode of a Fungus
and a Bow (2026-10-22).** [The milestone](milestones/edhrec-fungus-519.md):
Insidious Fungus destroys an artifact or an enchantment, or draws a card and
puts a land from the hand onto the battlefield tapped, and Bow of Nylea puts a
+1/+1 counter on a creature, deals 2 damage to a flier, gains 3 life or puts
up to four graveyard cards on the bottom of the library. Top 3,000 2,858 →
2,859 executable, 5,647 → 5,649 served rows; top 5,000 4,568 → 4,569 and 9,239
→ 9,242. 17,738 passing tests plus one expected failure across 1,076 files;
the browser drive and a four-seat Practice game (196 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 520.

**Release 0.92.0 — Charms and Daggers (2026-10-22).** [The release
notes](milestones/charms-and-daggers-0920.md): clusters 509 (choose one: the
fight), 510 (lands for lands), 511 (a creature's power at any target), 512
(two of a kind, unblocked), 513 (first strike against Goblins and Orcs), 514
(any graveyard, any player), 515 (an edict, then a Wizard), 516 (one creature,
or all of a player's), 517 (burning what it blocks) and 518 (cheaper when
aimed at a creature). Validation: 17,712 passing tests plus one expected
failure across 1,075 files. All twelve browser flows pass; every cluster's
four-seat Practice game passed with zero stalls or validator refusals. Lint
has no errors and one existing hook warning; build and included-precon checks
pass. The coverage comparisons have no card or ability regressions. The top
5,000 goes from 4,557 to 4,568 executable buckets and from 9,226 to 9,239
served rows. The fixed top 1,000 has 995/1,000 executable buckets and
1,822/1,822 served rows; the top 3,000 has 2,858/3,000 and 5,647/5,895; the
presets 547/553 and 988/993; the supplied corpus 304/310 and 560/583.
Publication status is in release/STATUS-0.92.0.md. Next: clusters 519–528
toward 0.93.0.

**Development checkpoint after 0.91.0: cluster 518 — Cheaper when aimed at a
creature (2026-10-22).** [The milestone](milestones/edhrec-killian-518.md):
Killian, Ink Duelist makes its controller's spells that target a creature cost
{2} less to cast. Top 3,000 unchanged; top 5,000 4,567 → 4,568 and 9,238 →
9,239. 17,712 passing tests plus one expected failure across 1,075 files; the
browser drive and a four-seat Practice game (138 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: release
0.92.0.

**Development checkpoint after 0.91.0: cluster 517 — Burning what it blocks
(2026-10-22).** [The milestone](milestones/edhrec-tinder-517.md): Tinder Wall
can be sacrificed while it blocks to deal 2 damage to the creature it's
blocking. Top 3,000 2,857 → 2,858 executable, 5,646 → 5,647 served rows; top
5,000 4,566 → 4,567 and 9,237 → 9,238. 17,697 passing tests plus one expected
failure across 1,074 files; the browser drive and a four-seat Practice game
(204 seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 518.

**Development checkpoint after 0.91.0: cluster 516 — One creature, or all of a
player's (2026-10-22).** [The milestone](milestones/edhrec-dismissal-516.md):
Galadriel's Dismissal phases out one target creature, or, kicked, every
creature a target player controls along with what is attached to them. Top
3,000 2,856 → 2,857 executable, 5,645 → 5,646 served rows; top 5,000 4,565 →
4,566 and 9,236 → 9,237. 17,687 passing tests plus one expected failure across
1,073 files; the browser drive and a four-seat Practice game (139 seconds)
pass with zero stalls or validator refusals; coverage has no regressions.
Next: cluster 517.

**Development checkpoint after 0.91.0: cluster 515 — An edict, then a Wizard
(2026-10-22).** [The milestone](milestones/edhrec-mages-515.md): Cornered by
Black Mages makes its target opponent sacrifice a creature of their choice,
then gives its caster a 0/1 Wizard that deals 1 damage to each opponent
whenever they cast a noncreature spell. Top 3,000 unchanged; top 5,000 4,564 →
4,565 and 9,235 → 9,236. 17,671 passing tests plus one expected failure across
1,072 files; the browser drive and a four-seat Practice game (145 seconds)
pass with zero stalls or validator refusals; coverage has no regressions.
Next: cluster 516.

**Development checkpoint after 0.91.0: cluster 514 — Any graveyard, any player
(2026-10-22).** [The milestone](milestones/edhrec-naya-514.md): Naya Charm
deals 3 damage to a creature, returns a card from any graveyard to its owner's
hand, or taps every creature a chosen player controls, and Thraben Charm
exiles the graveyards of any number of chosen players. Top 3,000 unchanged;
top 5,000 4,562 → 4,564 and 9,233 → 9,235. 17,661 passing tests plus one
expected failure across 1,071 files; the browser drive and a four-seat
Practice game (115 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 515.

**Development checkpoint after 0.91.0: cluster 513 — First strike against
Goblins and Orcs (2026-10-22).**
[The milestone](milestones/edhrec-sting-513.md): Sting, the Glinting Dagger
gives the equipped creature first strike while it blocks or is blocked by a
Goblin or Orc. Top 3,000 5,644 → 5,645 served rows (2,856 executable,
unchanged); top 5,000 9,232 → 9,233 served rows (4,562 executable, unchanged).
17,639 passing tests plus one expected failure across 1,070 files; the browser
drive and a four-seat Practice game (206 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: cluster 514.

**Development checkpoint after 0.91.0: cluster 512 — Two of a kind, unblocked
(2026-10-22).** [The milestone](milestones/edhrec-tunnel-512.md): Secret
Tunnel makes two target creatures its controller controls that share a
creature type unblockable this turn. Top 3,000 5,643 → 5,644 served rows
(2,856 executable, unchanged); top 5,000 9,231 → 9,232 served rows (4,562
executable, unchanged). 17,630 passing tests plus one expected failure across
1,069 files; the browser drive and a four-seat Practice game (200 seconds)
pass with zero stalls or validator refusals; coverage has no regressions.
Next: cluster 513.

**Development checkpoint after 0.91.0: cluster 511 — A creature's power at any
target (2026-10-22).** [The milestone](milestones/edhrec-soulsfire-511.md):
Soul's Fire has a creature you control deal damage equal to its power to any
target, a player included. Top 3,000 2,855 → 2,856 executable, 5,642 → 5,643
served rows; top 5,000 4,561 → 4,562 and 9,230 → 9,231. 17,620 passing tests
plus one expected failure across 1,068 files; the browser drive and a
four-seat Practice game (271 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 512.

**Development checkpoint after 0.91.0: cluster 510 — Lands for lands
(2026-10-22).** [The milestone](milestones/edhrec-scapeshift-510.md):
Scapeshift sacrifices any number of its caster's lands and puts that many land
cards from the library onto the battlefield tapped, and Planar Engineering
sacrifices two lands for four basic lands, tapped. Top 3,000 2,854 → 2,855
executable, 5,641 → 5,642 served rows; top 5,000 4,559 → 4,561 and 9,228 →
9,230. 17,612 passing tests plus one expected failure across 1,067 files; the
browser drive and a four-seat Practice game (235 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 511.

**Development checkpoint after 0.91.0: cluster 509 — Choose one: the fight
(2026-10-22).** [The milestone](milestones/edhrec-bushwhack-509.md): Bushwhack
and Decisive Denial let their caster choose the fight mode, aimed as the spell
is cast at a creature they control and then a creature they don't control,
which deal damage equal to their power to each other as it resolves. Top 3,000
2,853 → 2,854 executable, 5,640 → 5,641 served rows; top 5,000 4,557 → 4,559
and 9,226 → 9,228. 17,597 passing tests plus one expected failure across 1,066
files; the browser drive and a four-seat Practice game (112 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
510.

**Release 0.91.0 — Bridges and Baneslayers (2026-10-22).** [The release
notes](milestones/bridges-and-baneslayers-0910.md): clusters 499 (back into
the library from the graveyard), 500 (cheaper and uncounterable at five), 501
(seven Thrulls), 502 (the hand that holds the bridge), 503 (protection from
Demons and from Dragons), 504 (under the chosen creature's power), 505 (not
that name again), 506 (everything but the sea), 507 (becomes a Dragon) and 508
(back into the library, and blue mana). Validation: 17,578 passing tests plus
one expected failure across 1,065 files. All ten browser flows pass; every
cluster's four-seat Practice game passed with zero stalls or validator
refusals. Lint has no errors and one existing hook warning; build and
included-precon checks pass. The coverage comparisons have no card or ability
regressions. The top 5,000 goes from 4,551 to 4,557 executable buckets and
from 9,216 to 9,226 served rows. The fixed top 1,000 has 995/1,000 executable
buckets and 1,822/1,822 served rows; the top 3,000 has 2,853/3,000 and
5,640/5,895; the presets 547/553 and 988/993; the supplied corpus 304/310 and
560/583. Publication status is in release/STATUS-0.91.0.md. Next: clusters
509–518 toward 0.92.0.

**Development checkpoint after 0.90.0: cluster 508 — Back into the library,
and blue mana (2026-10-22).**
[The milestone](milestones/edhrec-bathsong-508.md): The Bath Song's third
chapter shuffles graveyard cards into its controller's library and adds
{U}{U}. Top 3,000 unchanged; top 5,000 9,225 → 9,226 served rows (4,557
executable, unchanged). 17,578 passing tests plus one expected failure across
1,065 files; the browser drive and a four-seat Practice game (195 seconds)
pass with zero stalls or validator refusals; coverage has no regressions.
Next: release 0.91.0.

**Development checkpoint after 0.90.0: cluster 507 — Becomes a Dragon
(2026-10-22).** [The milestone](milestones/edhrec-nogi-507.md): Nogi,
Draco-Zealot becomes a 5/5 flying Dragon until end of turn when it attacks
beside three or more Dragons. Top 3,000 unchanged; top 5,000 9,224 → 9,225
served rows (4,557 executable, unchanged). 17,573 passing tests plus one
expected failure across 1,064 files; the browser drive and a four-seat
Practice game (101 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 508.

**Development checkpoint after 0.90.0: cluster 506 — Everything but the sea
(2026-10-22).** [The milestone](milestones/edhrec-slinn-506.md): Slinn Voda,
the Rising Deep, kicked, returns every creature to its owner's hand except
Merfolk, Krakens, Leviathans, Octopuses and Serpents. Top 3,000 unchanged; top
5,000 4,556 → 4,557 and 9,223 → 9,224. 17,570 passing tests plus one expected
failure across 1,063 files; the browser drive and a four-seat Practice game
(189 seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 507.

**Development checkpoint after 0.90.0: cluster 505 — Not that name again
(2026-10-22).** [The milestone](milestones/edhrec-reflector-505.md): Reflector
Mage returns an opponent's creature and stops its owner casting spells with
that name until the Mage's controller's next turn. Top 3,000 unchanged; top
5,000 4,555 → 4,556 and 9,222 → 9,223. 17,565 passing tests plus one expected
failure across 1,062 files; the browser drive and a four-seat Practice game
(178 seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 506.

**Development checkpoint after 0.90.0: cluster 504 — Under the chosen
creature's power (2026-10-22).**
[The milestone](milestones/edhrec-mandate-504.md): Mandate of Abaddon destroys
every creature with power less than the chosen creature's. Top 3,000
unchanged; top 5,000 4,554 → 4,555 and 9,221 → 9,222. 17,560 passing tests
plus one expected failure across 1,061 files; the browser drive and a
four-seat Practice game (185 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 505.

**Development checkpoint after 0.90.0: cluster 503 — Protection from Demons
and from Dragons (2026-10-22).**
[The milestone](milestones/edhrec-baneslayer-503.md): Baneslayer Angel's
protection from Demons and from Dragons is read off its keyword line. Top
3,000 unchanged; top 5,000 4,553 → 4,554 and 9,220 → 9,221. 17,555 passing
tests plus one expected failure across 1,060 files; the browser drive and a
four-seat Practice game (133 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 504.

**Development checkpoint after 0.90.0: cluster 502 — The hand that holds the
bridge (2026-10-22).** [The milestone](milestones/edhrec-bridge-502.md):
Ensnaring Bridge stops creatures with power greater than the cards in its
controller's hand from attacking. Top 3,000 unchanged; top 5,000 4,552 → 4,553
and 9,219 → 9,220. 17,551 passing tests plus one expected failure across 1,059
files; the browser drive and a four-seat Practice game (199 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
503.

**Development checkpoint after 0.90.0: cluster 501 — Seven Thrulls
(2026-10-22).** [The milestone](milestones/edhrec-endrek-501.md): Endrek Sahr,
Master Breeder is sacrificed once its controller controls seven or more
Thrulls. Top 3,000 unchanged; top 5,000 9,218 → 9,219 served rows (4,552
executable, unchanged). 17,546 passing tests plus one expected failure across
1,058 files; the browser drive and a four-seat Practice game (113 seconds)
pass with zero stalls or validator refusals; coverage has no regressions.
Next: cluster 502.

**Development checkpoint after 0.90.0: cluster 500 — Cheaper and uncounterable
at five (2026-10-22).** [The milestone](milestones/edhrec-thryx-500.md):
Thryx, the Sudden Storm makes its controller's spells of mana value 5 or
greater cost {1} less and uncounterable, and Privileged Position's hybrid
reminder is read as the fact it is. Top 3,000 unchanged; top 5,000 4,551 →
4,552 and 9,217 → 9,218. 17,537 passing tests plus one expected failure across
1,057 files; the browser drive and a four-seat Practice game (189 seconds)
pass with zero stalls or validator refusals; coverage has no regressions.
Next: cluster 501.

**Development checkpoint after 0.90.0: cluster 499 — Back into the library
from the graveyard (2026-10-22).**
[The milestone](milestones/edhrec-kogla-499.md): Kogla and Yidaro shuffles
itself from the graveyard into its owner's library after its discard ability,
then its owner draws. Top 3,000 5,639 → 5,640 served rows (2,853 executable,
unchanged); top 5,000 9,216 → 9,217 served rows (4,551 executable, unchanged).
17,532 passing tests plus one expected failure across 1,056 files; the browser
drive and a four-seat Practice game (188 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: cluster 500.

**Release 0.90.0 — Hatchers and Huntsmen (2026-10-22).** [The release
notes](milestones/hatchers-and-huntsmen-0900.md): clusters 489 (pain for all),
490 (an Egg for a Dinosaur), 491 (toughness drawn, power discarded), 492
(unspent green mana), 493 (one pump or the other), 494 (colours among the
legends), 495 (a Dinosaur dealt damage), 496 (named artifact tokens), 497 (a
loyalty counter for each Garruk) and 498 (a quote inside a quote). Validation:
17,522 passing tests plus one expected failure across 1,055 files. All ten
browser flows pass; every cluster's four-seat Practice game passed with zero
stalls or validator refusals. Lint has no errors and one existing hook
warning; build and included-precon checks pass. The coverage comparisons have
no card or ability regressions. The top 5,000 goes from 4,545 to 4,551
executable buckets and from 9,204 to 9,216 served rows. The fixed top 1,000
has 995/1,000 executable buckets and 1,822/1,822 served rows; the top 3,000
has 2,853/3,000 and 5,639/5,895; the presets 547/553 and 988/993; the supplied
corpus 304/310 and 560/583. Publication status is in release/STATUS-0.90.0.md.
Next: clusters 499–508 toward 0.91.0.

**Development checkpoint after 0.89.0: cluster 498 — A quote inside a quote
(2026-10-22).** [The milestone](milestones/edhrec-nesting-498.md): Nesting
Dragon's Dragon Eggs make a 2/2 flying Dragon with firebreathing when they
die. Top 3,000 unchanged; top 5,000 4,550 → 4,551 and 9,215 → 9,216. 17,522
passing tests plus one expected failure across 1,055 files; the browser drive
and a four-seat Practice game (178 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: release 0.90.0.

**Development checkpoint after 0.89.0: cluster 497 — A loyalty counter for
each Garruk (2026-10-22).** [The milestone](milestones/edhrec-garruk-497.md):
Garruk, Cursed Huntsman's Wolves put a loyalty counter on each Garruk their
controller controls when they die. Top 3,000 unchanged; top 5,000 9,214 →
9,215 served rows (4,550 executable, unchanged). 17,517 passing tests plus one
expected failure across 1,054 files; the browser drive and a four-seat
Practice game (178 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 498.

**Development checkpoint after 0.89.0: cluster 496 — Named artifact tokens
(2026-10-22).** [The milestone](milestones/edhrec-meteorite-496.md): Roxanne,
Starfall Savant and Weapons Manufacturing make named colorless artifact tokens
with abilities of their own. Top 3,000 unchanged; top 5,000 4,548 → 4,550 and
9,212 → 9,214. 17,513 passing tests plus one expected failure across 1,053
files; the browser drive and a four-seat Practice game (136 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
497.

**Development checkpoint after 0.89.0: cluster 495 — A Dinosaur dealt damage
(2026-10-21).** [The milestone](milestones/edhrec-raptor-495.md): Marauding
Raptor deals 2 damage to each other creature entering under its controller and
gets +2/+0 when a Dinosaur is dealt that damage. Top 3,000 unchanged; top
5,000 9,211 → 9,212 served rows (4,548 executable, unchanged). 17,506 passing
tests plus one expected failure across 1,052 files; the browser drive and a
four-seat Practice game (535 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 496.

**Development checkpoint after 0.89.0: cluster 494 — Colours among the legends
(2026-10-21).** [The milestone](milestones/edhrec-sisay-494.md): Sisay,
Weatherlight Captain counts the colours among its controller's other legendary
permanents and searches for a legendary permanent below its power. Top 3,000
unchanged; top 5,000 4,547 → 4,548 and 9,209 → 9,211. 17,501 passing tests
plus one expected failure across 1,051 files; the browser drive and a
four-seat Practice game (147 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 495.

**Development checkpoint after 0.89.0: cluster 493 — One pump or the other
(2026-10-21).** [The milestone](milestones/edhrec-pemmin-493.md): Pemmin's
Aura gives the enchanted creature +1/-1 or -1/+1, chosen as the ability
resolves. Top 3,000 5,638 → 5,639 served rows (2,853 executable, unchanged);
top 5,000 9,208 → 9,209 served rows (4,547 executable, unchanged). 17,494
passing tests plus one expected failure across 1,050 files; the browser drive
and a four-seat Practice game (135 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 494.

**Development checkpoint after 0.89.0: cluster 492 — Unspent green mana
(2026-10-21).** [The milestone](milestones/edhrec-omnath-492.md): Omnath,
Locus of Mana gets +1/+1 for each unspent green mana its controller has. Top
3,000 unchanged; top 5,000 4,546 → 4,547 and 9,207 → 9,208. 17,489 passing
tests plus one expected failure across 1,049 files; the browser drive and a
four-seat Practice game (306 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 493.

**Development checkpoint after 0.89.0: cluster 491 — Toughness drawn, power
discarded (2026-10-21).** [The milestone](milestones/edhrec-felothar-491.md):
Felothar the Steadfast draws cards equal to the sacrificed creature's
toughness, then discards cards equal to its power. Top 3,000 unchanged; top
5,000 4,545 → 4,546 and 9,206 → 9,207. 17,483 passing tests plus one expected
failure across 1,048 files; the browser drive and a four-seat Practice game
(130 seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 492.

**Development checkpoint after 0.89.0: cluster 490 — An Egg for a Dinosaur
(2026-10-21).** [The milestone](milestones/edhrec-hatcher-490.md): Palani's
Hatcher sacrifices an Egg at the beginning of combat on its controller's turn,
then makes a 3/3 green Dinosaur. Top 3,000 unchanged; top 5,000 9,205 → 9,206
served rows (4,545 executable, unchanged). 17,478 passing tests plus one
expected failure across 1,047 files; the browser drive and a four-seat
Practice game (148 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 491.

**Development checkpoint after 0.89.0: cluster 489 — Pain for all
(2026-10-21).** [The milestone](milestones/edhrec-pain-489.md): Pain for All's
entry makes the creature it enchants deal damage equal to its power to any
other target. Top 3,000 5,637 → 5,638 served rows (2,853 executable,
unchanged); top 5,000 9,204 → 9,205 served rows (4,545 executable, unchanged).
17,470 passing tests plus one expected failure across 1,046 files; the browser
drive and a four-seat Practice game (106 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: cluster 490.

**Release 0.89.0 — Amulets and Archfiends (2026-10-09).** [The release
notes](milestones/amulets-and-archfiends-0890.md): clusters 479 (a fight by
name), 480 (life for the greatest sacrifice), 481 (madness with more than
mana), 482 (a transform at four charge counters), 483 (a transform once the
graveyard holds seven), 484 (a party of eight), 485 (the fifth card each
turn), 486 (a colour of your choice for every creature), 487 (non-Phyrexian)
and 488 (a creature type of your choice, on entry). Validation: 17,464 passing
tests plus one expected failure across 1,045 files. All ten browser flows
pass; every cluster's four-seat Practice game passed with zero stalls or
validator refusals. Lint has no errors and one existing hook warning; build
and included-precon checks pass. The coverage comparisons have no card or
ability regressions. The top 5,000 goes from 4,541 to 4,545 executable buckets
and from 9,189 to 9,204 served rows. The fixed top 1,000 has 995/1,000
executable buckets and 1,822/1,822 served rows; the top 3,000 has 2,853/3,000
and 5,637/5,895; the presets 547/553 and 988/993; the supplied corpus 304/310
and 560/583. Publication status is in release/STATUS-0.89.0.md. Next: clusters
489–498 toward 0.90.0.

**Development checkpoint after 0.88.0: cluster 488 — A creature type of your
choice, on entry (2026-10-09).**
[The milestone](milestones/edhrec-safewright-488.md): Selfless Safewright
gives the other permanents of a chosen creature type hexproof and
indestructible until end of turn. Top 3,000 unchanged; top 5,000 9,203 → 9,204
served rows (4,545 executable, unchanged). 17,464 passing tests plus one
expected failure across 1,045 files; the browser drive and a four-seat
Practice game (163 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: release 0.89.0.

**Development checkpoint after 0.88.0: cluster 487 — Non-Phyrexian
(2026-10-09).** [The milestone](milestones/edhrec-censor-487.md): Phyrexian
Censor limits each player to one non-Phyrexian spell a turn, and non-Phyrexian
creatures enter tapped. Top 3,000 unchanged; top 5,000 4,544 → 4,545 and 9,201
→ 9,203. 17,459 passing tests plus one expected failure across 1,044 files;
the browser drive and a four-seat Practice game (116 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 488.

**Development checkpoint after 0.88.0: cluster 486 — A colour of your choice
for every creature (2026-10-09).**
[The milestone](milestones/edhrec-blessing-486.md): Akroma's Blessing and
Brave the Elements give their caster's creatures, or the white ones,
protection from a colour chosen as they resolve. Top 3,000 unchanged; top
5,000 4,543 → 4,544 and 9,200 → 9,201. 17,454 passing tests plus one expected
failure across 1,043 files; the browser drive and a four-seat Practice game
(152 seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 487.

**Development checkpoint after 0.88.0: cluster 485 — The fifth card each turn
(2026-10-09).** [The milestone](milestones/edhrec-alandra-485.md): Alandra,
Sky Dreamer pumps itself and its controller's Drakes by the cards in hand when
its controller draws their fifth card each turn. Top 3,000 5,636 → 5,637
served rows (2,853 executable, unchanged); top 5,000 9,199 → 9,200 served rows
(4,543 executable, unchanged). 17,446 passing tests plus one expected failure
across 1,042 files; the browser drive and a four-seat Practice game (274
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 486.

**Development checkpoint after 0.88.0: cluster 484 — A party of eight
(2026-10-09).** [The milestone](milestones/edhrec-party-484.md): Champions
from Beyond's Full Party gives each of eight or more attacking creatures
+4/+4. Top 3,000 unchanged; top 5,000 9,198 → 9,199 served rows (4,543
executable, unchanged). 17,441 passing tests plus one expected failure across
1,041 files; the browser drive and a four-seat Practice game (125 seconds)
pass with zero stalls or validator refusals; coverage has no regressions.
Next: cluster 485.

**Development checkpoint after 0.88.0: cluster 483 — A transform once the
graveyard holds seven (2026-10-09).**
[The milestone](milestones/edhrec-azcanta-483.md): Search for Azcanta
surveils, then may transform once its controller's graveyard holds seven
cards, counted after the surveil. Top 3,000 unchanged; top 5,000 4,542 → 4,543
and 9,194 → 9,198. 17,433 passing tests plus one expected failure across 1,040
files; the browser drive and a four-seat Practice game (106 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
484.

**Development checkpoint after 0.88.0: cluster 482 — A transform at four
charge counters (2026-10-09).**
[The milestone](milestones/edhrec-amulet-482.md): Primal Amulet may transform
once its fourth charge counter is on it, and is asked only then. Top 3,000
5,633 → 5,636 served rows (2,853 executable, unchanged); top 5,000 9,191 →
9,194 served rows (4,542 executable, unchanged). 17,425 passing tests plus one
expected failure across 1,039 files; the browser drive and a four-seat
Practice game (127 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 483.

**Development checkpoint after 0.88.0: cluster 481 — Madness with more than
mana (2026-10-09).** [The milestone](milestones/edhrec-madness-life-481.md):
Shadowgrange Archfiend is cast with madness for {2}{B} and 8 life, and
Emrakul, the World Anew's madness cost of six {C} is read. Top 3,000
unchanged; top 5,000 unchanged. 17,418 passing tests plus one expected failure
across 1,038 files; the browser drive and a four-seat Practice game (143
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 482.

**Development checkpoint after 0.88.0: cluster 480 — Life for the greatest
sacrifice (2026-10-09).** [The milestone](milestones/edhrec-archfiend-480.md):
Shadowgrange Archfiend's entry makes each opponent sacrifice their
greatest-power creature, and its controller gains life equal to the greatest
power sacrificed. Top 3,000 unchanged; top 5,000 4,541 → 4,542 and 9,190 →
9,191. 17,411 passing tests plus one expected failure across 1,037 files; the
browser drive and a four-seat Practice game (144 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 481.

**Development checkpoint after 0.88.0: cluster 479 — A fight by name
(2026-10-09).** [The milestone](milestones/edhrec-gargos-479.md): Gargos,
Vicious Watcher fights up to one creature by its own name when a creature its
controller controls becomes the target of a spell. Top 3,000 unchanged; top
5,000 9,189 → 9,190 served rows (4,541 executable, unchanged). 17,407 passing
tests plus one expected failure across 1,036 files; the browser drive and a
four-seat Practice game (150 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 480.

**Release 0.88.0 — Sculptors and Survivors (2026-10-09).** [The release
notes](milestones/sculptors-and-survivors-0880.md): clusters 469 (the Mind
Sculptor), 470 (two to the X), 471 (stronger against the land-rich), 472
(exiled instead, and a token for it), 473 (compleated), 474 (a creature made a
Treasure), 475 (sacrifice, then draw), 476 (there and back again), 477 (a new
hand every draw step) and 478 (a token that enters blocking). Validation:
17,403 passing tests plus one expected failure across 1,035 files. All ten
browser flows pass; every cluster's four-seat Practice game passed with zero
stalls or validator refusals. Lint has no errors and one existing hook
warning; build and included-precon checks pass. The coverage comparisons have
no card or ability regressions. The top 5,000 goes from 4,539 to 4,541
executable buckets and from 9,174 to 9,189 served rows. The fixed top 1,000
has 995/1,000 executable buckets and 1,822/1,822 served rows; the top 3,000
has 2,853/3,000 and 5,633/5,896; the presets 547/553 and 988/993; the supplied
corpus 304/310 and 560/583. Publication status is in release/STATUS-0.88.0.md.
Next: clusters 479–488 toward 0.89.0.

**Development checkpoint after 0.87.0: cluster 478 — A token that enters
blocking (2026-10-09).** [The milestone](milestones/edhrec-brimaz-478.md):
Brimaz, King of Oreskos makes a Cat Soldier token that enters blocking the
creature Brimaz blocks. Top 3,000 unchanged; top 5,000 9,188 → 9,189 served
rows (4,541 executable, unchanged). 17,403 passing tests plus one expected
failure across 1,035 files; the browser drive and a four-seat Practice game
(287 seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: release 0.88.0.

**Development checkpoint after 0.87.0: cluster 477 — A new hand every draw
step (2026-10-09).** [The milestone](milestones/edhrec-puzzle-477.md):
Teferi's Puzzle Box puts each player's hand on the bottom of their library on
their draw step, and they draw as many cards. Top 3,000 2,852 → 2,853
executable, 5,632 → 5,633 served rows; top 5,000 4,540 → 4,541 and 9,187 →
9,188. 17,400 passing tests plus one expected failure across 1,034 files; the
browser drive and a four-seat Practice game (116 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 478.

**Development checkpoint after 0.87.0: cluster 476 — There and back again
(2026-10-09).** [The milestone](milestones/edhrec-saga-476.md): There and Back
Again's chapter I keeps a creature from blocking while its controller keeps
the Saga, and chapter III creates Smaug. Top 3,000 5,630 → 5,632 served rows
(2,852 executable, unchanged); top 5,000 9,185 → 9,187 served rows (4,540
executable, unchanged). 17,394 passing tests plus one expected failure across
1,033 files; the browser drive and a four-seat Practice game (231 seconds)
pass with zero stalls or validator refusals; coverage has no regressions.
Next: cluster 477.

**Development checkpoint after 0.87.0: cluster 475 — Sacrifice, then draw
(2026-10-09).** [The milestone](milestones/edhrec-gitrog-475.md): Thalia and
The Gitrog Monster's controller sacrifices a creature or land as it attacks,
then draws a card. Top 3,000 unchanged; top 5,000 9,184 → 9,185 served rows
(4,540 executable, unchanged). 17,388 passing tests plus one expected failure
across 1,032 files; the browser drive and a four-seat Practice game (171
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 476.

**Development checkpoint after 0.87.0: cluster 474 — A creature made a
Treasure (2026-10-09).** [The milestone](milestones/edhrec-treasure-474.md):
Vraska, Betrayal's Sting's −2 turns a creature into a Treasure that loses its
other card types and abilities. Top 3,000 5,629 → 5,630 served rows (2,852
executable, unchanged); top 5,000 9,183 → 9,184 served rows (4,540 executable,
unchanged). 17,381 passing tests plus one expected failure across 1,031 files;
the browser drive and a four-seat Practice game (216 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 475.

**Development checkpoint after 0.87.0: cluster 473 — Compleated
(2026-10-09).** [The milestone](milestones/edhrec-compleated-473.md): Nissa,
Ascended Animist enters with two less loyalty for each Phyrexian mana paid
with life, makes an X/X Horror for her loyalty, and her −7 pumps for each
Forest. Top 3,000 5,628 → 5,629 served rows (2,852 executable, unchanged); top
5,000 9,179 → 9,183 served rows (4,540 executable, unchanged). 17,378 passing
tests plus one expected failure across 1,030 files; the browser drive and a
four-seat Practice game (285 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 474.

**Development checkpoint after 0.87.0: cluster 472 — Exiled instead, and a
token for it (2026-10-09).**
[The milestone](milestones/edhrec-kalitas-472.md): Kalitas, Traitor of Ghet
and Nemata, Primeval Warden exile an opponent's creature that would die and
leave a token in its place. Top 3,000 unchanged; top 5,000 9,178 → 9,179
served rows (4,540 executable, unchanged). 17,366 passing tests plus one
expected failure across 1,029 files; the browser drive and a four-seat
Practice game (158 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 473.

**Development checkpoint after 0.87.0: cluster 471 — Stronger against the
land-rich (2026-10-09).** [The milestone](milestones/edhrec-survivors-471.md):
Elturel Survivors gets +X/+0 while it attacks, X the lands the defending
player controls. Top 3,000 unchanged; top 5,000 9,177 → 9,178 served rows
(4,540 executable, unchanged). 17,357 passing tests plus one expected failure
across 1,028 files; the browser drive and a four-seat Practice game (117
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 472.

**Development checkpoint after 0.87.0: cluster 470 — Two to the X
(2026-10-09).** [The milestone](milestones/edhrec-mathemagics-470.md):
Mathemagics draws 2ˣ cards. Top 3,000 unchanged; top 5,000 4,539 → 4,540 and
9,176 → 9,177. 17,354 passing tests plus one expected failure across 1,027
files; the browser drive and a four-seat Practice game (159 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
471.

**Development checkpoint after 0.87.0: cluster 469 — The Mind Sculptor
(2026-10-09).** [The milestone](milestones/edhrec-jace-469.md): Jace, the Mind
Sculptor's +2 looks at the top card of a player's library and may put it on
the bottom, and its −12 exiles a player's library and shuffles their hand into
it. Top 3,000 unchanged; top 5,000 9,174 → 9,176 served rows (4,539
executable, unchanged). 17,348 passing tests plus one expected failure across
1,026 files; the browser drive and a four-seat Practice game (148 seconds)
pass with zero stalls or validator refusals; coverage has no regressions.
Next: cluster 470.

**Release 0.87.0 — Beacons and Brainstones (2026-10-09).** [The release
notes](milestones/beacons-and-brainstones-0870.md): clusters 459 (flash for
every spell, and for creature cards), 460 (one more counter, by type), 461 (a
Liliana's triumph), 462 (triggers for the rest of the turn), 463 (a keyword of
your choice), 464 (cards put back), 465 (back from any graveyard), 466
(exalted granted), 467 (Treefolk and Forests) and 468 (lore for each Saga).
Validation: 17,337 passing tests plus one expected failure across 1,025 files.
All ten browser flows pass; every cluster's four-seat Practice game passed
with zero stalls or validator refusals. Lint has no errors and one existing
hook warning; build and included-precon checks pass. The coverage comparisons
have no card or ability regressions. The top 5,000 goes from 4,532 to 4,539
executable buckets and from 9,159 to 9,174 served rows. The fixed top 1,000
has 995/1,000 executable buckets and 1,822/1,822 served rows; the top 3,000
has 2,852/3,000 and 5,628/5,896; the presets 547/553 and 988/993; the supplied
corpus 304/310 and 560/583. Publication status is in release/STATUS-0.87.0.md.
Next: clusters 469–478 toward 0.88.0.

**Development checkpoint after 0.86.0: cluster 468 — Lore for each Saga
(2026-10-09).** [The milestone](milestones/edhrec-satsuki-468.md): Satsuki,
the Living Lore puts a lore counter on each Saga its controller controls, and
each triggers that Saga's chapter. Top 3,000 unchanged; top 5,000 9,173 →
9,174 served rows (4,539 executable, unchanged). 17,337 passing tests plus one
expected failure across 1,025 files; the browser drive and a four-seat
Practice game (205 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: release 0.87.0.

**Development checkpoint after 0.86.0: cluster 467 — Treefolk and Forests
(2026-10-09).** [The milestone](milestones/edhrec-nursery-467.md): Sapling
Nursery makes its controller's Treefolk and Forests indestructible until end
of turn. Top 3,000 unchanged; top 5,000 9,172 → 9,173 served rows (4,539
executable, unchanged). 17,331 passing tests plus one expected failure across
1,024 files; the browser drive and a four-seat Practice game (153 seconds)
pass with zero stalls or validator refusals; coverage has no regressions.
Next: cluster 468.

**Development checkpoint after 0.86.0: cluster 466 — Exalted granted
(2026-10-09).** [The milestone](milestones/edhrec-exalted-466.md): Sublime
Archangel and Rammas Echor, Ancient Shield grant exalted; reminder text is no
longer read as an attack trigger. Top 3,000 unchanged; top 5,000 9,171 → 9,172
served rows (4,539 executable, unchanged). 17,328 passing tests plus one
expected failure across 1,023 files; the browser drive and a four-seat
Practice game (215 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 467.

**Development checkpoint after 0.86.0: cluster 465 — Back from any graveyard
(2026-10-09).** [The milestone](milestones/edhrec-beacon-465.md): Beacon of
Unrest puts an artifact or creature card from any graveyard onto the
battlefield, then shuffles itself into its owner's library. Top 3,000
unchanged; top 5,000 4,538 → 4,539 and 9,170 → 9,171. 17,319 passing tests
plus one expected failure across 1,022 files; the browser drive and a
four-seat Practice game (172 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 466.

**Development checkpoint after 0.86.0: cluster 464 — Cards put back
(2026-10-09).** [The milestone](milestones/edhrec-brainstone-464.md):
Brainstone and Aminatou, the Fateshifter's +1 draw, then put cards from their
controller's hand back on top; the log no longer names the cards Brainstorm
puts back. Top 3,000 unchanged; top 5,000 4,537 → 4,538 and 9,167 → 9,170.
17,312 passing tests plus one expected failure across 1,021 files; the browser
drive and a four-seat Practice game (200 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: cluster 465.

**Development checkpoint after 0.86.0: cluster 463 — A keyword of your choice
(2026-10-09).** [The milestone](milestones/edhrec-keyword-choice-463.md):
Orcish Medicine and Angelic Skirmisher grant a keyword of their controller's
choice. Top 3,000 unchanged; top 5,000 4,535 → 4,537 and 9,165 → 9,167. 17,305
passing tests plus one expected failure across 1,020 files; the browser drive
and a four-seat Practice game (115 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 464.

**Development checkpoint after 0.86.0: cluster 462 — Triggers for the rest of
the turn (2026-10-09).** [The milestone](milestones/edhrec-turn-462.md):
Vizkopa Guildmage and Rite of Harmony give their controller a trigger for the
rest of the turn. Top 3,000 unchanged; top 5,000 4,534 → 4,535 and 9,163 →
9,165. 17,294 passing tests plus one expected failure across 1,019 files; the
browser drive and a four-seat Practice game (140 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 463.

**Development checkpoint after 0.86.0: cluster 461 — A Liliana's triumph
(2026-10-09).** [The milestone](milestones/edhrec-triumph-461.md): Liliana's
Triumph makes each opponent sacrifice a creature, then discard a card while
its caster controls a Liliana planeswalker. Top 3,000 unchanged; top 5,000
4,533 → 4,534 and 9,162 → 9,163. 17,288 passing tests plus one expected
failure across 1,018 files; the browser drive and a four-seat Practice game
(175 seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 462.

**Development checkpoint after 0.86.0: cluster 460 — One more counter, by type
(2026-10-09).** [The milestone](milestones/edhrec-mauhur-460.md): Mauhúr,
Uruk-hai Captain puts one more +1/+1 counter on an Army, Goblin or Orc its
controller controls. Top 3,000 unchanged; top 5,000 4,532 → 4,533 and 9,161 →
9,162. 17,285 passing tests plus one expected failure across 1,017 files; the
browser drive and a four-seat Practice game (163 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 461.

**Development checkpoint after 0.86.0: cluster 459 — Flash for every spell,
and for creature cards (2026-10-09).**
[The milestone](milestones/edhrec-flash-459.md): Tidal Barracuda lets every
player cast spells as though they had flash, and Teferi, Mage of Zhalfir gives
its controller's creature cards flash. Top 3,000 unchanged; top 5,000 9,159 →
9,161 served rows (4,532 executable, unchanged). 17,282 passing tests plus one
expected failure across 1,016 files; the browser drive and a four-seat
Practice game (135 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 460.

**Release 0.86.0 — Mazes and Mutineers (2026-10-09).** [The release
notes](milestones/mazes-and-mutineers-0860.md): clusters 449 (returning itself
as a cost), 450 (revolt), 451 (Gates with different names), 452 (protection
for an enchantment), 453 (a look at a random card), 454 (taps that hold), 455
(flash by colour), 456 (discard, then draw eight), 457 (kept by a tap) and 458
(exiled for a Salamander). Validation: 17,274 passing tests plus one expected
failure across 1,015 files. All ten browser flows pass; every cluster's
four-seat Practice game passed with zero stalls or validator refusals. Lint
has no errors and one existing hook warning; build and included-precon checks
pass. The coverage comparisons have no card or ability regressions. The top
5,000 goes from 4,529 to 4,532 executable buckets and from 9,151 to 9,159
served rows. The fixed top 1,000 has 995/1,000 executable buckets and
1,822/1,822 served rows; the top 3,000 has 2,852/3,000 and 5,628/5,896; the
presets 547/553 and 988/993; the supplied corpus 304/310 and 560/583.
Publication status is in release/STATUS-0.86.0.md. Next: clusters 459–468
toward 0.87.0.

**Development checkpoint after 0.85.0: cluster 458 — Exiled for a Salamander
(2026-10-09).** [The milestone](milestones/edhrec-mutineer-458.md): Amphin
Mutineer's entry exiles a non-Salamander creature, and its controller creates
a 4/3 Salamander Warrior. Top 3,000 unchanged; top 5,000 9,158 → 9,159 served
rows (4,532 executable, unchanged). 17,274 passing tests plus one expected
failure across 1,015 files; the browser drive and a four-seat Practice game
(114 seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: release 0.86.0.

**Development checkpoint after 0.85.0: cluster 457 — Kept by a tap
(2026-10-09).** [The milestone](milestones/edhrec-bridge-457.md): Command
Bridge is kept when its controller taps an untapped permanent they control,
and sacrificed otherwise. Top 3,000 unchanged; top 5,000 9,157 → 9,158 served
rows (4,532 executable, unchanged). 17,267 passing tests plus one expected
failure across 1,014 files; the browser drive and a four-seat Practice game
(189 seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 458.

**Development checkpoint after 0.85.0: cluster 456 — Discard, then draw eight
(2026-10-09).** [The milestone](milestones/edhrec-blood-456.md): Blood for the
Blood God! discards its caster's hand, draws eight and deals 8 damage to each
opponent, discounted by the turn's deaths. Top 3,000 unchanged; top 5,000
4,531 → 4,532 and 9,157 → 9,157. 17,263 passing tests plus one expected
failure across 1,013 files; the browser drive and a four-seat Practice game
(171 seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 457.

**Development checkpoint after 0.85.0: cluster 455 — Flash by colour
(2026-10-09).** [The milestone](milestones/edhrec-yeva-455.md): Yeva, Nature's
Herald lets its controller cast green creature spells as though they had
flash. Top 3,000 unchanged; top 5,000 9,156 → 9,157 served rows (4,531
executable, unchanged). 17,259 passing tests plus one expected failure across
1,012 files; the browser drive and a four-seat Practice game (155 seconds)
pass with zero stalls or validator refusals; coverage has no regressions.
Next: cluster 456.

**Development checkpoint after 0.85.0: cluster 454 — Taps that hold
(2026-10-09).** [The milestone](milestones/edhrec-tamiyo-454.md): Tamiyo,
Field Researcher's −2 taps two nonland permanents that don't untap during
their controller's next untap step. Top 3,000 5,627 → 5,628 served rows (2,852
executable, unchanged); top 5,000 9,155 → 9,156 served rows (4,531 executable,
unchanged). 17,255 passing tests plus one expected failure across 1,011 files;
the browser drive and a four-seat Practice game (135 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 455.

**Development checkpoint after 0.85.0: cluster 453 — A look at a random card
(2026-10-09).** [The milestone](milestones/edhrec-bauble-453.md): Urza's
Bauble shows its controller a card at random in a player's hand and draws a
card at the next upkeep. Top 3,000 2,851 → 2,852 executable, 5,626 → 5,627
served rows; top 5,000 4,530 → 4,531 and 9,154 → 9,155. 17,248 passing tests
plus one expected failure across 1,010 files; the browser drive and a
four-seat Practice game (129 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 454.

**Development checkpoint after 0.85.0: cluster 452 — Protection for an
enchantment (2026-10-09).** [The milestone](milestones/edhrec-alseid-452.md):
Alseid of Life's Bounty gives a creature or an enchantment protection from a
colour. Top 3,000 2,850 → 2,851 executable, 5,625 → 5,626 served rows; top
5,000 4,529 → 4,530 and 9,153 → 9,154. 17,243 passing tests plus one expected
failure across 1,009 files; the browser drive and a four-seat Practice game
(351 seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 453.

**Development checkpoint after 0.85.0: cluster 451 — Gates with different
names (2026-10-09).** [The milestone](milestones/edhrec-maze-451.md): Maze's
End wins the game once its controller controls ten Gates with different names.
Top 3,000 5,624 → 5,625 served rows (2,850 executable, unchanged); top 5,000
9,152 → 9,153 served rows (4,529 executable, unchanged). 17,240 passing tests
plus one expected failure across 1,008 files; the browser drive and a
four-seat Practice game (94 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 452.

**Development checkpoint after 0.85.0: cluster 450 — Revolt (2026-10-09).**
[The milestone](milestones/edhrec-push-450.md): Fatal Push destroys a creature
with mana value 2 or less, or 4 or less with revolt. Top 3,000 unchanged; top
5,000 unchanged. 17,237 passing tests plus one expected failure across 1,007
files; the browser drive and a four-seat Practice game (101 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
451.

**Development checkpoint after 0.85.0: cluster 449 — Returning itself as a
cost (2026-10-09).** [The milestone](milestones/edhrec-shigeki-449.md):
Shigeki, Jukai Visionary returns itself to its owner's hand to pay for its
dig. Top 3,000 5,623 → 5,624 served rows (2,850 executable, unchanged); top
5,000 9,151 → 9,152 served rows (4,529 executable, unchanged). 17,233 passing
tests plus one expected failure across 1,006 files; the browser drive and a
four-seat Practice game (180 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 450.

**Release 0.85.0 — Walls and Wins (2026-10-09).** [The release
notes](milestones/walls-and-wins-0850.md): clusters 439 (graveyards shuffled
back), 440 (blockers' own triggers), 441 (damage dealt to you), 442 (artifacts
to an opponent's graveyard), 443 (expend), 444 (attacking with three), 445
(counters enough to win), 446 (artifact cards leaving the graveyard), 447
(lands to the graveyard, once a turn) and 448 (monstrous by X). Validation:
17,228 passing tests plus one expected failure across 1,005 files. All ten
browser flows pass; every cluster's four-seat Practice game passed with zero
stalls or validator refusals. Lint has no errors and one existing hook
warning; build and included-precon checks pass. The coverage comparisons have
no card or ability regressions. The top 5,000 goes from 4,524 to 4,529
executable buckets and from 9,135 to 9,151 served rows. The fixed top 1,000
has 995/1,000 executable buckets and 1,822/1,822 served rows; the top 3,000
has 2,850/3,000 and 5,623/5,897; the presets 547/553 and 988/993; the supplied
corpus 304/310 and 560/583. Publication status is in release/STATUS-0.85.0.md.
Next: clusters 449–458 toward 0.86.0.

**Development checkpoint after 0.84.0: cluster 448 — Monstrous by X
(2026-10-09).** [The milestone](milestones/edhrec-broodmaster-448.md): Hydra
Broodmaster makes X X/X Hydras when it becomes monstrous. Top 3,000 unchanged;
top 5,000 9,150 → 9,151 served rows (4,529 executable, unchanged). 17,228
passing tests plus one expected failure across 1,005 files; the browser drive
and a four-seat Practice game (123 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: release 0.85.0.

**Development checkpoint after 0.84.0: cluster 447 — Lands to the graveyard,
once a turn (2026-10-09).**
[The milestone](milestones/edhrec-sensation-447.md): Crawling Sensation makes
an Insect the first time each turn land cards reach its controller's
graveyard. Top 3,000 unchanged; top 5,000 9,149 → 9,150 served rows (4,529
executable, unchanged). 17,225 passing tests plus one expected failure across
1004 files; the browser drive and a four-seat Practice game (145 seconds) pass
with zero stalls or validator refusals; coverage has no regressions. Next:
cluster 448.

**Development checkpoint after 0.84.0: cluster 446 — Artifact cards leaving
the graveyard (2026-10-09).**
[The milestone](milestones/edhrec-imotekh-446.md): Imotekh the Stormlord makes
two Necron Warriors when artifact cards leave its controller's graveyard. Top
3,000 unchanged; top 5,000 9,148 → 9,149 served rows (4,529 executable,
unchanged). 17,222 passing tests plus one expected failure across 1,003 files;
the browser drive and a four-seat Practice game (128 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 447.

**Development checkpoint after 0.84.0: cluster 445 — Counters enough to win
(2026-10-09).** [The milestone](milestones/edhrec-reactor-445.md): Darksteel
Reactor wins the game once it has twenty or more charge counters. Top 3,000
unchanged; top 5,000 9,147 → 9,148 served rows (4,529 executable, unchanged).
17,219 passing tests plus one expected failure across 1,002 files; the browser
drive and a four-seat Practice game (196 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: cluster 446.

**Development checkpoint after 0.84.0: cluster 444 — Attacking with three
(2026-10-09).** [The milestone](milestones/edhrec-landing-444.md): Legion's
Landing transforms when its controller attacks with three or more creatures.
Top 3,000 unchanged; top 5,000 9,143 → 9,147 served rows (4,529 executable,
unchanged). 17,215 passing tests plus one expected failure across 1,001 files;
the browser drive and a four-seat Practice game (109 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 445.

**Development checkpoint after 0.84.0: cluster 443 — Expend (2026-10-09).**
[The milestone](milestones/edhrec-expend-443.md): Wandertale Mentor and
Trailtracker Scout expend on the fourth and eighth mana spent on spells in a
turn. Top 3,000 unchanged; top 5,000 9,141 → 9,143 served rows (4,529
executable, unchanged). 17,212 passing tests plus one expected failure across
1000 files; the browser drive and a four-seat Practice game (129 seconds) pass
with zero stalls or validator refusals; coverage has no regressions. Next:
cluster 444.

**Development checkpoint after 0.84.0: cluster 442 — Artifacts to an
opponent's graveyard (2026-10-09).**
[The milestone](milestones/edhrec-revel-442.md): Viridian Revel offers a draw
for an artifact an opponent owns going to their graveyard. Top 3,000
unchanged; top 5,000 4,528 → 4,529 and 9,140 → 9,141. 17,205 passing tests
plus one expected failure across 999 files; the browser drive and a four-seat
Practice game (162 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 443.

**Development checkpoint after 0.84.0: cluster 441 — Damage dealt to you
(2026-10-09).** [The milestone](milestones/edhrec-damaged-441.md): Darien,
King of Kjeldor and Dissipation Field hear damage dealt to their controller.
Top 3,000 unchanged; top 5,000 4,526 → 4,528 and 9,138 → 9,140. 17,202 passing
tests plus one expected failure across 998 files; the browser drive and a
four-seat Practice game (216 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 442.

**Development checkpoint after 0.84.0: cluster 440 — Blockers' own triggers
(2026-10-09).** [The milestone](milestones/edhrec-blocks-440.md): Wall of
Frost and Shield Sphere hear their own blocks; every power/toughness counter
counts on each axis. Top 3,000 unchanged; top 5,000 4,524 → 4,526 and 9,136 →
9,138. 17,196 passing tests plus one expected failure across 997 files; the
browser drive and a four-seat Practice game (146 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 441.

**Development checkpoint after 0.84.0: cluster 439 — Graveyards shuffled back
(2026-10-09).** [The milestone](milestones/edhrec-timepiece-439.md): Perpetual
Timepiece shuffles any number of its controller's graveyard cards into their
library. Top 3,000 5,622 → 5,623 served rows (2,850 executable, unchanged);
top 5,000 9,135 → 9,136 served rows (4,524 executable, unchanged). 17,189
passing tests plus one expected failure across 996 files; the browser drive
and a four-seat Practice game (161 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 440.

**Release 0.84.0 — Rings and Riots (2026-10-09).** [The release
notes](milestones/rings-and-riots-0840.md): clusters 429 (counters put, damage
dealt), 430 (damage that costs its source), 431 (creature types bid), 432
(different names), 433 (mana taps watched), 434 (married opponents), 435 (a
land awakens), 436 (a cast that waits for blood), 437 (a graveyard window by
type) and 438 (a massacre counted live). Validation: 17,183 passing tests plus
one expected failure across 995 files. All ten browser flows pass; every
cluster's four-seat Practice game passed with zero stalls or validator
refusals. Lint has no errors and one existing hook warning; build and
included-precon checks pass. The coverage comparisons have no card or ability
regressions. The top 5,000 goes from 4,517 to 4,524 executable buckets and
from 9,124 to 9,135 served rows. The fixed top 1,000 has 995/1,000 executable
buckets and 1,822/1,822 served rows; the top 3,000 has 2,850/3,000 and
5,622/5,897; the presets 547/553 and 988/993; the supplied corpus 304/310 and
559/583. Publication status is in release/STATUS-0.84.0.md. Next: clusters
439–448 toward 0.85.0.

**Development checkpoint after 0.83.0: cluster 438 — A massacre counted live
(2026-10-09).** [The milestone](milestones/edhrec-swarmyard-438.md): Swarmyard
Massacre shrinks every other creature by the Insects, Rats, Spiders and
Squirrels its caster controls. Top 3,000 2,849 → 2,850 executable, 5,621 →
5,622 served rows; top 5,000 4,523 → 4,524 and 9,134 → 9,135. 17,183 passing
tests plus one expected failure across 995 files; the browser drive and a
four-seat Practice game (126 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: release 0.84.0.

**Development checkpoint after 0.83.0: cluster 437 — A graveyard window by
type (2026-10-09).** [The milestone](milestones/edhrec-zul-437.md): Zul Ashur,
Lich Lord opens a graveyard cast window on a Zombie creature card. Top 3,000
2,848 → 2,849 executable, 5,620 → 5,621 served rows; top 5,000 4,522 → 4,523
and 9,133 → 9,134. 17,180 passing tests plus one expected failure across 994
files; the browser drive and a four-seat Practice game (140 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
438.

**Development checkpoint after 0.83.0: cluster 436 — A cast that waits for
blood (2026-10-09).** [The milestone](milestones/edhrec-rakdos-436.md):
Rakdos, Lord of Riots can't be cast until an opponent has lost life this turn.
Its cast restriction leaves the counted rows: top 3,000 5,898 → 5,897 rows,
top 5,000 10,091 → 10,090; served rows and executable buckets unchanged.
17,176 passing tests plus one expected failure across 993 files; the browser
drive and a four-seat Practice game (141 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: cluster 437.

**Development checkpoint after 0.83.0: cluster 435 — A land awakens
(2026-10-09).** [The milestone](milestones/edhrec-nissa-435.md): Nissa, Who
Shakes the World's +1 untaps a land and awakens it. Top 3,000 5,619 → 5,620
served rows (2,848 executable, unchanged); top 5,000 9,132 → 9,133 served rows
(4,522 executable, unchanged). 17,173 passing tests plus one expected failure
across 992 files; the browser drive and a four-seat Practice game (174
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 436.

**Development checkpoint after 0.83.0: cluster 434 — Married opponents
(2026-10-09).** [The milestone](milestones/edhrec-wedding-434.md): Wedding
Ring draws and gains life alongside a married opponent on their turn. Top
3,000 5,617 → 5,619 served rows (2,848 executable, unchanged); top 5,000 9,130
→ 9,132 served rows (4,522 executable, unchanged). 17,170 passing tests plus
one expected failure across 991 files; the browser drive and a four-seat
Practice game (123 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 435.

**Development checkpoint after 0.83.0: cluster 433 — Mana taps watched
(2026-10-08).** [The milestone](milestones/edhrec-mana-taps-433.md):
Vorinclex, Voice of Hunger and Treasure Nabber watch an opponent's mana taps.
Top 3,000 2,847 → 2,848 executable, 5,615 → 5,617 served rows; top 5,000 4,521
→ 4,522 and 9,128 → 9,130. 17,164 passing tests plus one expected failure
across 990 files; the browser drive and a four-seat Practice game (131
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 434.

**Development checkpoint after 0.83.0: cluster 432 — Different names
(2026-10-08).** [The milestone](milestones/edhrec-distinct-432.md): Eerie
Ultimatum returns permanent cards with different names. Top 3,000 2,846 →
2,847 executable, 5,614 → 5,615 served rows; top 5,000 4,520 → 4,521 and 9,127
→ 9,128. 17,158 passing tests plus one expected failure across 989 files; the
browser drive and a four-seat Practice game (280 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 433.

**Development checkpoint after 0.83.0: cluster 431 — Creature types bid
(2026-10-08).** [The milestone](milestones/edhrec-bidding-431.md): Patriarch's
Bidding asks every player for a creature type and returns them all. Top 3,000
2,845 → 2,846 executable, 5,613 → 5,614 served rows; top 5,000 4,519 → 4,520
and 9,126 → 9,127. 17,154 passing tests plus one expected failure across 988
files; the browser drive and a four-seat Practice game (91 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
432.

**Development checkpoint after 0.83.0: cluster 430 — Damage that costs its
source (2026-10-08).** [The milestone](milestones/edhrec-obliterator-430.md):
Phyrexian Obliterator makes the damage source's controller sacrifice that many
permanents. Top 3,000 2,844 → 2,845 executable, 5,612 → 5,613 served rows; top
5,000 4,518 → 4,519 and 9,125 → 9,126. 17,150 passing tests plus one expected
failure across 987 files; the browser drive and a four-seat Practice game (122
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 431.

**Development checkpoint after 0.83.0: cluster 429 — Counters put, damage
dealt (2026-10-08).** [The milestone](milestones/edhrec-counters-429.md): All
Will Be One turns counters put into damage to the opposition. Top 3,000 2,843
→ 2,844 executable, 5,611 → 5,612 served rows; top 5,000 4,517 → 4,518 and
9,124 → 9,125. 17,147 passing tests plus one expected failure across 986
files; the browser drive and a four-seat Practice game (93 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
430.

**Release 0.83.0 — Renewals and Returns (2026-10-08).** [The release
notes](milestones/renewals-and-returns-0830.md): clusters 419 (what a
discarded card was), 420 (repeated processes), 421 (upkeep payoffs), 422
(token and death batches), 423 (each player may), 424 (graveyard returns), 425
(Ugin, the Ineffable), 426 (turn ledgers), 427 (each player may put counters)
and 428 (targets of different players). Validation: 17,139 passing tests plus
one expected failure across 985 files. All sixteen browser flows pass; every
cluster's four-seat Practice game passed with zero stalls or validator
refusals. Lint has no errors and one existing hook warning; build and
included-precon checks pass. The coverage comparisons have no card or ability
regressions. The top 5,000 goes from 4,505 to 4,517 executable buckets and
from 9,105 to 9,124 served rows. The fixed top 1,000 has 995/1,000 executable
buckets and 1,822/1,822 served rows; the top 3,000 has 2,843/3,000 and
5,611/5,898; the presets 547/553 and 988/993; the supplied corpus 304/310 and
559/583. Publication status is in release/STATUS-0.83.0.md. Next: clusters
429–438 toward 0.84.0.

**Development checkpoint after 0.82.0: cluster 428 — Targets of different
players (2026-10-08).** [The milestone](milestones/edhrec-targets-428.md): Run
Away Together returns two creatures controlled by different players. Top 3,000
2,842 → 2,843 executable, 5,610 → 5,611 served rows; top 5,000 4,516 → 4,517
and 9,123 → 9,124. 17,139 passing tests plus one expected failure across 985
files; the browser drive and a four-seat Practice game (95 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: release
0.83.0.

**Development checkpoint after 0.82.0: cluster 427 — Each player may put
counters (2026-10-08).** [The milestone](milestones/edhrec-counters-427.md):
Agitator Ant and Orzhov Advokist offer every player two +1/+1 counters, at a
price. Top 3,000 2,841 → 2,842 executable, 5,609 → 5,610 served rows; top
5,000 4,514 → 4,516 and 9,121 → 9,123. 17,135 passing tests plus one expected
failure across 984 files; the browser drive and a four-seat Practice game (104
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 428.

**Development checkpoint after 0.82.0: cluster 426 — Turn ledgers
(2026-10-08).** [The milestone](milestones/edhrec-ledgers-426.md): Smuggler's
Share reads each opponent's draws and land entries this turn. Top 3,000 2,840
→ 2,841 executable, 5,608 → 5,609 served rows; top 5,000 4,513 → 4,514 and
9,120 → 9,121. 17,128 passing tests plus one expected failure across 983
files; the browser drive and a four-seat Practice game (167 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
427.

**Development checkpoint after 0.82.0: cluster 425 — Ugin, the Ineffable
(2026-10-08).** [The milestone](milestones/edhrec-ugin-425.md): Ugin, the
Ineffable's +1 exiles the top card and returns it with its Spirit. Top 3,000
5,607 → 5,608 served rows (2,840 executable, unchanged); top 5,000 9,119 →
9,120 served rows (4,513 executable, unchanged). 17,122 passing tests plus one
expected failure across 982 files; the browser drive and a four-seat Practice
game (175 seconds) pass with zero stalls or validator refusals; coverage has
no regressions. Next: cluster 426.

**Development checkpoint after 0.82.0: cluster 424 — Graveyard returns
(2026-10-08).** [The milestone](milestones/edhrec-returns-424.md): Meren of
Clan Nel Toth and Faith & Grief return cards from the graveyard. Top 3,000
5,605 → 5,607 served rows (2,840 executable, unchanged); top 5,000 9,117 →
9,119 served rows (4,513 executable, unchanged). 17,116 passing tests plus one
expected failure across 981 files; the browser drive and a four-seat Practice
game (201 seconds) pass with zero stalls or validator refusals; coverage has
no regressions. Next: cluster 425.

**Development checkpoint after 0.82.0: cluster 423 — Each player may
(2026-10-08).** [The milestone](milestones/edhrec-renewals-423.md): Will of
the Jeskai, Snort and Kwain offer every player the same choice. Top 3,000
2,838 → 2,840 executable, 5,603 → 5,605 served rows; top 5,000 4,510 → 4,513
and 9,114 → 9,117. 17,110 passing tests plus one expected failure across 980
files; the browser drive and a four-seat Practice game (154 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
424.

**Development checkpoint after 0.82.0: cluster 422 — Token and death batches
(2026-10-08).** [The milestone](milestones/edhrec-batches-422.md): Kambal and
The Skullspore Nexus read a whole batch of tokens or deaths. Top 3,000 5,601 →
5,603 served rows (2,838 executable, unchanged); top 5,000 9,112 → 9,114
served rows (4,510 executable, unchanged). 17,100 passing tests plus one
expected failure across 979 files; the browser drive and a four-seat Practice
game (167 seconds) pass with zero stalls or validator refusals; coverage has
no regressions. Next: cluster 423.

**Development checkpoint after 0.82.0: cluster 421 — Upkeep payoffs
(2026-10-08).** [The milestone](milestones/edhrec-upkeeps-421.md): Twilight
Prophet and Defense of the Heart pay off at their upkeep. Top 3,000 2,836 →
2,838 executable, 5,599 → 5,601 served rows; top 5,000 4,508 → 4,510 and 9,110
→ 9,112. 17,091 passing tests plus one expected failure across 978 files; the
browser drive and a four-seat Practice game (134 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 422.

**Development checkpoint after 0.82.0: cluster 420 — Repeated processes
(2026-10-08).** [The milestone](milestones/edhrec-repeats-420.md): Ad Nauseam,
Grist's +1 and Sphinx's Tutelage repeat their processes. Top 3,000 2,835 →
2,836 executable, 5,597 → 5,599 served rows; top 5,000 4,507 → 4,508 and 9,107
→ 9,110. 17,085 passing tests plus one expected failure across 977 files; the
browser drive and a four-seat Practice game (126 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 421.

**Development checkpoint after 0.82.0: cluster 419 — What a discarded card was
(2026-10-08).** [The milestone](milestones/edhrec-discards-419.md): Grab the
Prize and Reckless Handling read the card they discarded. Top 3,000 2,833 →
2,835 executable, 5,595 → 5,597 served rows; top 5,000 4,505 → 4,507 and 9,105
→ 9,107. 17,075 passing tests plus one expected failure across 976 files; the
browser drive and a four-seat Practice game (134 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 420.

**Release 0.82.0 — Borrowers and Batches (2026-10-08).** [The release
notes](milestones/borrowers-and-batches-0820.md): clusters 409 (batches
entering and leaving), 410 (life for mana), 411 (copies from graveyards and
costs), 412 (offers to opponents), 413 (divided damage spells), 414 (the top
card, revealed and routed), 415 (borrowed activated abilities), 416 (abilities
of exiled cards), 417 (numbers chosen) and 418 (lands that count lands).
Validation: 17,068 passing tests plus one expected failure across 975 files.
All twenty browser flows pass; every cluster's four-seat Practice game passed
with zero stalls or validator refusals. Lint has no errors and one existing
hook warning; build and included-precon checks pass. The coverage comparisons
have no card or ability regressions. The top 5,000 goes from 4,492 to 4,505
executable buckets and from 9,073 to 9,105 served rows. The fixed top 1,000
has 995/1,000 executable buckets and 1,822/1,822 served rows; the top 3,000
has 2,833/3,000 and 5,595/5,898; the presets 547/553 and 988/993; the supplied
corpus 303/310 and 558/583. Publication status is in release/STATUS-0.82.0.md.
Next: clusters 419–428 toward 0.83.0.

**Development checkpoint after 0.81.0: cluster 418 — Lands that count lands
(2026-10-08).** [The milestone](milestones/edhrec-land-counts-418.md):
Valakut, the Molten Pinnacle counts five other Mountains and Arid Archway
surveils when it returns another Desert. Top 3,000 5,593 → 5,595 served rows
(2,833 executable, unchanged); top 5,000 9,103 → 9,105 served rows (4,505
executable, unchanged). 17,068 passing tests plus one expected failure across
975 files; the browser drive and a four-seat Practice game (145 seconds) pass
with zero stalls or validator refusals; coverage has no regressions. Next:
release 0.82.0.

**Development checkpoint after 0.81.0: cluster 417 — Numbers chosen
(2026-10-08).** [The milestone](milestones/edhrec-numbers-417.md): Talion, the
Kindly Lord chooses a number as it enters and Expel the Interlopers chooses
one as it resolves. Top 3,000 2,831 → 2,833 executable, 5,590 → 5,593 served
rows; top 5,000 4,503 → 4,505 and 9,100 → 9,103. 17,062 passing tests plus one
expected failure across 974 files; the browser drive and a four-seat Practice
game (158 seconds) pass with zero stalls or validator refusals; coverage has
no regressions. Next: cluster 418.

**Development checkpoint after 0.81.0: cluster 416 — Abilities of exiled cards
(2026-10-08).** [The milestone](milestones/edhrec-exiled-abilities-416.md):
Agatha's Soul Cauldron and Hazel's Brewmaster give their creatures and Foods
the activated abilities of the creature cards they exiled. Top 3,000 2,830 →
2,831 executable, 5,586 → 5,590 served rows; top 5,000 4,502 → 4,503 and 9,096
→ 9,100. 17,053 passing tests plus one expected failure across 973 files; the
browser drive and a four-seat Practice game (101 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 417.

**Development checkpoint after 0.81.0: cluster 415 — Borrowed activated
abilities (2026-10-08).** [The milestone](milestones/edhrec-borrowed-415.md):
Marvin, Murderous Mimic, Necrotic Ooze and Drana and Linvala have the
activated abilities of other creatures and creature cards. Top 3,000 2,829 →
2,830 executable, 5,584 → 5,586 served rows; top 5,000 4,500 → 4,502 and 9,093
→ 9,096. 17,044 passing tests plus one expected failure across 972 files; the
browser drive and a four-seat Practice game (173 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 416.

**Development checkpoint after 0.81.0: cluster 414 — The top card, revealed
and routed (2026-10-08).**
[The milestone](milestones/edhrec-top-routes-414.md): Thrasios, Triton Hero
and Nylea, Keen-Eyed route the revealed top card, and Fecund Greenshell hears
a creature with toughness greater than its power. Top 3,000 2,828 → 2,829
executable, 5,582 → 5,584 served rows; top 5,000 4,499 → 4,500 and 9,090 →
9,093. 17,035 passing tests plus one expected failure across 971 files; the
browser drive and a four-seat Practice game (188 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 415.

**Development checkpoint after 0.81.0: cluster 413 — Divided damage spells
(2026-10-08).** [The milestone](milestones/edhrec-divided-413.md): Forked
Bolt, Arc Lightning, Electrolyze, Rolling Thunder, Pyrokinesis, Fire Covenant
and Shatterskull Smashing announce their targets and divide their damage as
they are cast. Top 3,000 2,826 → 2,828 executable, 5,580 → 5,582 served rows;
top 5,000 4,497 → 4,499 and 9,088 → 9,090. 17,026 passing tests plus one
expected failure across 970 files; the browser drive and a four-seat Practice
game (194 seconds) pass with zero stalls or validator refusals; coverage has
no regressions. Next: cluster 414.

**Development checkpoint after 0.81.0: cluster 412 — Offers to opponents
(2026-10-08).** [The milestone](milestones/edhrec-offers-412.md): Charismatic
Conqueror offers to tap an opponent's entering permanent or give its
controller a Vampire, and Kazuul, Tyrant of the Cliffs taxes an attack on its
controller. Top 3,000 2,824 → 2,826 executable, 5,578 → 5,580 served rows; top
5,000 4,495 → 4,497 and 9,086 → 9,088. 17,011 passing tests plus one expected
failure across 969 files; the browser drive and a four-seat Practice game (121
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 413.

**Development checkpoint after 0.81.0: cluster 411 — Copies from graveyards
and costs (2026-10-08).**
[The milestone](milestones/edhrec-graveyard-copies-411.md): Ardyn, the Usurper
and Hashaton, Scarab's Fist make token copies of a card from a graveyard or a
discard, and Cleaver Skaab copies the Zombie it sacrificed. Top 3,000
unchanged; top 5,000 4,493 → 4,495 and 9,083 → 9,086. 17,002 passing tests
plus one expected failure across 968 files; the browser drive and a four-seat
Practice game (196 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 412.

**Development checkpoint after 0.81.0: cluster 410 — Life for mana
(2026-10-08).** [The milestone](milestones/edhrec-life-mana-410.md): K'rrik,
Son of Yawgmoth and the Defilers make their colour's mana payable with 2 life,
and Arena of Glory's current wording grants haste. Top 3,000 5,576 → 5,578
served rows (2,824 executable, unchanged); top 5,000 9,077 → 9,083 served rows
(4,493 executable, unchanged). 16,993 passing tests plus one expected failure
across 967 files; the browser drive and a four-seat Practice game (87 seconds)
pass with zero stalls or validator refusals; coverage has no regressions.
Next: cluster 411.

**Development checkpoint after 0.81.0: cluster 409 — Batches entering and
leaving (2026-10-08).** [The milestone](milestones/edhrec-batches-409.md):
Ingenious Artillerist and Celes, Rune Knight hear permanents entering together
once, and Dour Port-Mage and Aang, Airbending Master hear creatures leave
without dying. Top 3,000 2,823 → 2,824 executable, 5,574 → 5,576 served rows;
top 5,000 4,492 → 4,493 and 9,073 → 9,077. 16,980 passing tests plus one
expected failure across 966 files; the browser drive and a four-seat Practice
game (184 seconds) pass with zero stalls or validator refusals; coverage has
no regressions. Next: cluster 410.

**Release 0.81.0 — Offers and Imprints (2026-10-08).** [The release
notes](milestones/offers-and-imprints-0810.md): clusters 399 (combat damage
payoffs), 400 (attack triggers), 401 (puts from a hand or graveyard), 402
(offers), 403 (deaths at a price), 404 (sweeps and riders), 405 (imprint), 406
(types), 407 (the Expertise cycle) and 408 (triggers with several targets).
Validation: 16,961 passing tests plus one expected failure across 965 files.
All twenty browser flows pass; every cluster's four-seat Practice game passed
with zero stalls or validator refusals. Lint has no errors and one existing
hook warning; build and included-precon checks pass. The coverage comparisons
have no card or ability regressions. The top 5,000 goes from 4,470 to 4,492
executable buckets and from 9,033 to 9,073 served rows. The fixed top 1,000
has 995/1,000 executable buckets and 1,822/1,822 served rows; the top 3,000
has 2,823/3,000 and 5,574/5,898; the presets 547/553 and 988/993; the supplied
corpus 303/310 and 558/583. Publication status is in release/STATUS-0.81.0.md.
Next: clusters 409–418 toward 0.82.0.

**Development checkpoint after 0.80.0: cluster 408 — Triggers with several
targets (2026-10-08).**
[The milestone](milestones/edhrec-multi-targets-408.md): Reveillark and Smile
at Death return up to two small creatures from their controller's graveyard,
and Marang River Regent returns two other nonland permanents. Top 3,000
unchanged; top 5,000 4,489 → 4,492 and 9,070 → 9,073. 16,961 passing tests
plus one expected failure across 965 files; the browser drive and a four-seat
Practice game (142 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: release 0.81.0.

**Development checkpoint after 0.80.0: cluster 407 — The Expertise cycle
(2026-10-08).** [The milestone](milestones/edhrec-expertise-407.md): Sram's
Expertise, Kari Zev's Expertise and Baral's Expertise cast their free spell
after tokens, a steal or up to three bounces. Top 3,000 unchanged; top 5,000
4,488 → 4,489 and 9,068 → 9,070. 16,952 passing tests plus one expected
failure across 964 files; the browser drive and a four-seat Practice game (103
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 408.

**Development checkpoint after 0.80.0: cluster 406 — Types (2026-10-08).**
[The milestone](milestones/edhrec-types-406.md): Planar Nexus is every
nonbasic land type, Mycosynth Lattice makes every permanent an artifact,
Eluge, the Shoreless Sea's flood counter makes a land an Island while it
stays, and Ultima, Origin of Oblivion's blight counter leaves a land typeless,
tapping for {C}. Top 3,000 2,822 → 2,823 executable, 5,572 → 5,574 served
rows; top 5,000 4,487 → 4,488 and 9,065 → 9,068. 16,943 passing tests plus one
expected failure across 963 files; the browser drive and a four-seat Practice
game (133 seconds) pass with zero stalls or validator refusals; coverage has
no regressions. Next: cluster 407.

**Development checkpoint after 0.80.0: cluster 405 — Imprint (2026-10-08).**
[The milestone](milestones/edhrec-imprint-405.md): Semblance Anvil imprints a
nonland card and takes {2} off spells sharing its type, and Ugin's Labyrinth
imprints a colorless 7-drop, adds {C}{C} while it holds one and returns it.
Top 3,000 2,821 → 2,822 executable, 5,568 → 5,572 served rows; top 5,000 4,486
→ 4,487 and 9,060 → 9,065. 16,930 passing tests plus one expected failure
across 962 files; the browser drive and a four-seat Practice game (141
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 406.

**Development checkpoint after 0.80.0: cluster 404 — Sweeps and riders
(2026-10-08).** [The milestone](milestones/edhrec-sweeps-riders-404.md):
Nibelheim Aflame deals its creature's power to each other creature and, cast
from a graveyard, gives a new hand of four; Witch's Oven makes two Foods for a
creature of toughness 4 or greater; Sire of Stagnation exiles a land's
controller's top two cards while its controller draws two; and Exalted Flamer
of Tzeentch returns an instant or sorcery at random. Top 3,000 2,820 → 2,821
executable, 5,567 → 5,568 served rows; top 5,000 4,483 → 4,486 and 9,056 →
9,060. 16,923 passing tests plus one expected failure across 961 files; the
browser drive and a four-seat Practice game (174 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 405.

**Development checkpoint after 0.80.0: cluster 403 — Deaths at a price
(2026-10-08).** [The milestone](milestones/edhrec-death-prices-403.md):
Athreos, God of Passage returns its controller's creature unless the target
opponent pays 3 life, Meathook Massacre II returns a creature with a finality
counter for 3 life and takes an opponent's unless they pay, Nim Deathmantle
returns a creature for {4} with itself attached, and Nether Traitor returns
from its graveyard for {B}. Top 3,000 2,818 → 2,820 executable, 5,565 → 5,567
served rows; top 5,000 4,481 → 4,483 and 9,051 → 9,056. 16,908 passing tests
plus one expected failure across 960 files; the browser drive and a four-seat
Practice game (138 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 404.

**Development checkpoint after 0.80.0: cluster 402 — Offers (2026-10-08).**
[The milestone](milestones/edhrec-offers-402.md): Professor Onyx's −8 makes
each opponent discard or lose 3 life seven times, Rakdos, Patron of Chaos
draws two unless its target opponent sacrifices two nonland, nontoken
permanents, Indulgent Tormentor draws unless its target pays 3 life or
sacrifices a creature, and Fandaniel, Telophoroi Ascian takes 2 life for each
instant and sorcery in its controller's graveyard unless a nontoken creature
is sacrificed. Top 3,000 2,817 → 2,818 executable, 5,563 → 5,565 served rows;
top 5,000 4,479 → 4,481 and 9,047 → 9,051. 16,890 passing tests plus one
expected failure across 959 files; the browser drive and a four-seat Practice
game (92 seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 403.

**Development checkpoint after 0.80.0: cluster 401 — Puts from a hand or
graveyard (2026-10-08).** [The milestone](milestones/edhrec-zone-puts-401.md):
Bonny Pall, Clearcutter draws and then puts a land from its controller's hand
or graveyard and makes Beau the size of their lands, Hakbal of the Surging
Soul puts a land or draws, Danitha, Benalia's Hope puts an Aura or Equipment
attached to her, and Kastral, the Windcrested's mode returns a Bird with a
finality counter. Top 3,000 unchanged; top 5,000 4,476 → 4,479 and 9,042 →
9,047. 16,875 passing tests plus one expected failure across 958 files; the
browser drive and a four-seat Practice game (169 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 402.

**Development checkpoint after 0.80.0: cluster 400 — Attack triggers
(2026-10-08).** [The milestone](milestones/edhrec-attack-triggers-400.md):
Drakuseth, Maw of Flames deals 4 damage to its first target and 3 to each of
two others, Phelia, Exuberant Shepherd exiles a permanent until the next end
step with a counter when it returns under her controller, Hazel's Brewmaster
exiles a graveyard card and makes a Food, Star Athlete's target controller
sacrifices it or takes 5 damage, and Kroxa, Titan of Death's Hunger makes each
opponent discard, a land or nothing costing 3 life. Top 3,000 2,814 → 2,817
executable, 5,560 → 5,563 served rows; top 5,000 4,472 → 4,476 and 9,037 →
9,042. 16,856 passing tests plus one expected failure across 957 files; the
browser drive and a four-seat Practice game (125 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 401.

**Development checkpoint after 0.80.0: cluster 399 — Combat damage payoffs
(2026-10-08).** [The milestone](milestones/edhrec-combat-payoffs-399.md):
Quartzwood Crasher makes a token the size of its tramplers' damage,
Broodcaller Scourge puts a permanent card up to its Dragons' damage, Orochi
Soul-Reaver manifests the damaged player's top card, and Rev, Tithe Extractor
exiles it to cast while it remains exiled. Top 3,000 2,813 → 2,814 executable,
5,558 → 5,560 served rows; top 5,000 4,470 → 4,472 and 9,033 → 9,037. 16,826
passing tests plus one expected failure across 956 files; the browser drive
and a four-seat Practice game (75 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 400.

**Release 0.80.0 — Survivors and Shields (2026-10-08).** [The release
notes](milestones/survivors-and-shields-0800.md): clusters 389 (player locks
and exchanges), 390 (prevention shields), 391 (attack and block restrictions),
392 (cascade, storm and Treasure mana), 393 (control changes), 394 (phasing
and the Marches), 395 (survival and main-phase triggers), 396 (spell copies),
397 (one-line effects) and 398 (protection and riders). Validation: 16,813
passing tests plus one expected failure across 955 files. All twenty browser
flows pass; every cluster's four-seat Practice game passed with zero stalls or
validator refusals. Lint has no errors and one existing hook warning; build
and included-precon checks pass. The coverage comparisons have no card or
ability regressions. The top 5,000 goes from 4,442 to 4,470 executable buckets
and from 8,984 to 9,033 served rows. The fixed top 1,000 has 995/1,000
executable buckets and 1,822/1,822 served rows; the top 3,000 has 2,813/3,000
and 5,558/5,898; the presets 547/553 and 988/993; the supplied corpus 303/310
and 558/583. Publication status is in release/STATUS-0.80.0.md. Next: clusters
399–408 toward 0.81.0.

**Development checkpoint after 0.79.0: cluster 398 — Protection and riders
(2026-10-08).** [The milestone](milestones/edhrec-protection-riders-398.md):
Shelter and Gods Willing draw or scry after their protection, Sorin, Imperious
Bloodlord's +1 grows a Vampire, Dauntless Dismantler destroys each artifact of
exactly X, and Absolute Virtue gives its controller protection from each of
their opponents. Top 3,000 unchanged; top 5,000 4,466 → 4,470 and 9,028 →
9,033. 16,813 passing tests plus one expected failure across 955 files; the
browser drive and a four-seat Practice game (171 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: release
0.80.0.

**Development checkpoint after 0.79.0: cluster 397 — One-line effects
(2026-10-08).** [The milestone](milestones/edhrec-one-liners-397.md): Welding
Jar regenerates an artifact, Ioreth untaps two other legendary creatures,
Overmaster's shield waits for an instant or sorcery, Ajani, Strength of the
Pride gains life by a sum of counts and exiles behind a life threshold,
Wakening Sun's Avatar wipes only when cast from the hand, The Endstone halves
its controller's starting life, and Stinkweed Imp destroys what it damages.
Top 3,000 5,557 → 5,558 served rows (2,813 executable, unchanged); top 5,000
4,462 → 4,466 and 9,020 → 9,028. 16,798 passing tests plus one expected
failure across 954 files; the browser drive and a four-seat Practice game (134
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 398.

**Development checkpoint after 0.79.0: cluster 396 — Spell copies
(2026-10-08).** [The milestone](milestones/edhrec-spell-copies-396.md): Fork's
copy is red, Increasing Vengeance copies twice when cast from a graveyard,
Bonus Round has every player copy the instants and sorceries they cast that
turn, and Kalamax copies its controller's first instant each turn while tapped
and grows for each instant copied. Top 3,000 unchanged; top 5,000 4,461 →
4,462 and 9,018 → 9,020. 16,777 passing tests plus one expected failure across
953 files; the browser drive and a four-seat Practice game (107 seconds) pass
with zero stalls or validator refusals; coverage has no regressions. Next:
cluster 397.

**Development checkpoint after 0.79.0: cluster 395 — Survival and main-phase
triggers (2026-10-08).** [The milestone](milestones/edhrec-survival-395.md):
survival's "if this creature is tapped" reads as an intervening if, so Kona,
Reluctant Role Model and eight more Duskmourn survivors trigger at their
controller's second main phase; Acrobatic Cheerleader triggers only once, Lost
Monarch of Ifnir asks the turn's Zombie combat damage, Shadow of the Goblin's
discard-then-draw needs a discard, and engine seats aim a plain graveyard
exile at an opponent's card. Top 3,000 2,812 → 2,813 executable, 5,556 → 5,557
served rows; top 5,000 4,460 → 4,461 and 9,014 → 9,018. 16,765 passing tests
plus one expected failure across 952 files; the browser drive and a four-seat
Practice game (101 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 396.

**Development checkpoint after 0.79.0: cluster 394 — Phasing and the Marches
(2026-10-08).** [The milestone](milestones/edhrec-phasing-394.md): the Marches
offer to exile cards of their colour from the hand for {2} less each, March of
Swirling Mist phases out up to X creatures, Oubliette holds a creature out
until it leaves and returns it tapped, and Out of Time holds every creature
out under a vanishing enchantment with a time counter for each. Top 3,000
2,811 → 2,812 executable, 5,555 → 5,556 served rows; top 5,000 4,458 → 4,460
and 9,012 → 9,014. 16,744 passing tests plus one expected failure across 951
files; the browser drive and a four-seat Practice game (102 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
395.

**Development checkpoint after 0.79.0: cluster 393 — Control changes
(2026-10-08).** [The milestone](milestones/edhrec-control-393.md): Sower of
Temptation keeps a stolen creature while it remains on the battlefield,
Coercive Recruiter and Flayer of Loyalties steal until end of turn with the
creature retyped or remade a 10/10, Blue Sun's Twilight copies what it steals
when X is 5 or more, Threaten untaps and takes a creature, and Mob Rule takes
every creature of a power. Top 3,000 unchanged; top 5,000 4,454 → 4,458 and
9,007 → 9,012. 16,732 passing tests plus one expected failure across 950
files; the browser drive and a four-seat Practice game (185 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
394.

**Development checkpoint after 0.79.0: cluster 392 — Cascade, storm and
Treasure mana (2026-10-08).**
[The milestone](milestones/edhrec-cascade-grants-392.md): Maelstrom Nexus
gives the first spell each turn cascade, Wildsear gives enchantment spells
cast from the hand cascade, Rain of Riches cascades the first spell each turn
a Treasure's mana paid for, Prismari gives instants and sorceries storm, and
Alchemist's Talent deals a Treasure-paid spell's mana value to each opponent;
reminder text no longer reads as a cast trigger. Top 3,000 5,554 → 5,555
served rows (2,811 executable, unchanged); top 5,000 4,452 → 4,454 and 9,006 →
9,007. 16,714 passing tests plus one expected failure across 949 files; the
browser drive and a four-seat Practice game (175 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 393.

**Development checkpoint after 0.79.0: cluster 391 — Attack and block
restrictions (2026-10-08).**
[The milestone](milestones/edhrec-combat-limits-391.md): Combat Calligrapher
keeps Inklings off its controller and gives an attacking Inkling to a player
who attacks another of its controller's opponents, Rite of the Raging Storm
gives each upkeep player a Lightning Rager that can't attack its controller,
Eriette keeps creatures enchanted by its controller's Auras from attacking
them, Archangel of Tithes taxes blocks while it attacks, Culling Mark makes
its target block, and Oviya gives trample to creatures attacking its
controller's opponents and counters to a put artifact. Top 3,000 5,553 → 5,554
served rows (2,811 executable, unchanged); top 5,000 4,449 → 4,452 and 8,998 →
9,006. 16,699 passing tests plus one expected failure across 948 files; the
browser drive and a four-seat Practice game (106 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 392.

**Development checkpoint after 0.79.0: cluster 390 — Prevention shields
(2026-10-08).** [The milestone](milestones/edhrec-prevention-390.md): Kor
Haven prevents the combat damage a targeted attacker would deal, The Wanderer
prevents noncombat damage to its controller and their other permanents, Take
the Bait shields its caster and their planeswalkers and untaps and goads the
attackers, Moonmist transforms every Human and spares all damage but
Werewolves' and Wolves', and Surge of Salvation prevents black and red damage
to its caster's creatures. Top 3,000 unchanged; top 5,000 4,446 → 4,449 and
8,993 → 8,998. 16,681 passing tests plus one expected failure across 947
files; the browser drive and a four-seat Practice game (90 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
391.

**Development checkpoint after 0.79.0: cluster 389 — Player locks and
exchanges (2026-10-08).**
[The milestone](milestones/edhrec-player-locks-389.md): Platinum Emperion
locks its controller's life total, Solitary Confinement gives its controller
shroud and takes a ransom in a discard, Grievous Wound keeps the enchanted
player from gaining life, Spider-Punk keeps spells and abilities from being
countered, Solemnity keeps counters off players and nonplaneswalker
permanents, and the Trees exchange a life total with their toughness. Top
3,000 2,810 → 2,811 executable, 5,552 → 5,553 served rows; top 5,000 4,442 →
4,446 and 8,984 → 8,993. 16,666 passing tests plus one expected failure across
946 files; the browser drive and a four-seat Practice game (114 seconds) pass
with zero stalls or validator refusals; coverage has no regressions. Next:
cluster 390.

**Release 0.79.0 — Prepare and Proliferate (2026-10-08).** [The release
notes](milestones/prepare-and-proliferate-0790.md): clusters 379 (granted
activated abilities), 380 (prepare), 381 (doubles and twice), 382 (amounts
sized by a creature), 383 (pumps until end of turn), 384 (one-line spells and
abilities), 385 (counted and conditional amounts), 386 (keyword actions by the
count), 387 (named and chosen tokens) and 388 (attachments and animations).
Validation: 16,644 passing tests plus one expected failure across 945 files.
All twenty browser flows pass; every cluster's four-seat Practice game passed
with zero stalls or validator refusals. Lint has no errors and one existing
hook warning; build and included-precon checks pass. The coverage comparisons
have no card or ability regressions. The top 5,000 goes from 4,400 to 4,442
executable buckets and from 8,895 to 8,984 served rows. The fixed top 1,000
has 995/1,000 executable buckets and 1,822/1,822 served rows; the top 3,000
has 2,810/3,000 and 5,552/5,900; the presets 547/553 and 988/993; the supplied
corpus 303/310 and 558/583. Publication status is in release/STATUS-0.79.0.md.
Next: clusters 389–398 toward 0.80.0.

**Development checkpoint after 0.78.0: cluster 388 — Attachments and
animations (2026-10-08).**
[The milestone](milestones/edhrec-attachments-388.md): An Equipment onto an
entering creature of a type list (Sword of the Squeak), an Aura moved onto an
entering creature (Shielded by Faith), an Equipment token named Sword
(Blacksmith's Talent), a planeswalker Equipment attaching itself and adding
ten mana (The Aetherspark), Vehicles animated without crew (Mech Hangar,
Peacewalker Colossus) and an entering Aura offered a new token (Ajani's
Chosen); a human's attach-to-it trigger is no longer asked for a target. Top
3,000 5,550 → 5,552 served rows (2,810 executable, unchanged); top 5,000 4,441
→ 4,442 and 8,976 → 8,984. 16,644 passing tests plus one expected failure
across 945 files; the browser drive and a four-seat Practice game (142
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: release 0.79.0.

**Development checkpoint after 0.78.0: cluster 387 — Named and chosen tokens
(2026-10-08).** [The milestone](milestones/edhrec-named-tokens-387.md):
Mutagen tokens (Michelangelo, Weirdness to 11; The Ooze, whose graveyard exile
no longer fizzles), a Mutavault token (Mutable Explorer), the Everywhere land
(Overlord of the Hauntwoods), a choice of predefined tokens (Transmutation
Font), ten Humans by flashback (Increasing Devotion), a Bear for each player
with an artifact or enchantment (Fade from History) and a copy for every other
player (Fractured Identity). Top 3,000 2,809 → 2,810 executable, 5,549 → 5,550
served rows; top 5,000 4,434 → 4,441 and 8,967 → 8,976. 16,623 passing tests
plus one expected failure across 944 files; the browser drive and a four-seat
Practice game (106 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 388.

**Development checkpoint after 0.78.0: cluster 386 — Keyword actions by the
count (2026-10-08).**
[The milestone](milestones/edhrec-keyword-actions-386.md): Connive N on a
target (Spymaster's Vault, Raffine, Scheming Seer) and by pronoun (Norman
Osborn), monstrosity X and mobilize X by a count (Maester Seymour, Avenger of
the Fallen), proliferate X times and a nontoken entry counter (Tromell,
Seymour's Butler), endure — new to the engine (Warden of the Grove), a
proliferate that waits on the returned permanent's mana value (Serum Snare),
and a proliferate once per combat with a corrupted end step (Contaminant
Grafter). Top 3,000 5,547 → 5,549 served rows (2,809 executable, unchanged);
top 5,000 4,429 → 4,434 and 8,956 → 8,967. 16,599 passing tests plus one
expected failure across 943 files; the browser drive and a four-seat Practice
game (243 seconds) pass with zero stalls or validator refusals; coverage has
no regressions. Next: cluster 387.

**Development checkpoint after 0.78.0: cluster 385 — Counted and conditional
amounts (2026-10-08).** [The milestone](milestones/edhrec-amounts-385.md):
Damage counted by Goblins to a player or planeswalker chosen at cast (Goblin
War Strike, and Lava Spike's kind with it), metalcraft's larger amount
(Galvanic Blast), a multicolored creature's double strike (Psychotic Fury), a
creature turned blue and untapped (Cerulean Wisps), a creature removed from
combat (Labyrinth of Skophos), and Kaya, Geist Hunter's −6 Spirits with her −2
a token doubler for the turn only. Top 3,000 unchanged; top 5,000 4,425 →
4,429 and 8,951 → 8,956. 16,572 passing tests plus one expected failure across
942 files; the browser drive and a four-seat Practice game (125 seconds) pass
with zero stalls or validator refusals; coverage has no regressions. Next:
cluster 386.

**Development checkpoint after 0.78.0: cluster 384 — One-line spells and
abilities (2026-10-08).** [The milestone](milestones/edhrec-oneliners-384.md):
Six targets bounced (Aether Gale), a token then a mill (Argoth, Sanctum of
Nature), the sacrificed permanent's mana value in life (Reckoner's Bargain), a
Food and a graveyard exile as it attacks (Restless Cottage), a dead artifact
shuffled home (Lembas), a mass flicker until the end step (Ghostway), a
graveyard card to the bottom (Barkform Harvester, and Mistveil Plains with
it), every graveyard's artifacts and enchantments back (Open the Vaults), the
life lost this turn regained (Children of Korlis), a non-Zombie sweep (Noxious
Ghoul) and draws that wait on card types (Roadside Reliquary). Top 3,000 5,546
→ 5,547 served rows (2,809 executable, unchanged); top 5,000 4,418 → 4,425 and
8,939 → 8,951. 16,548 passing tests plus one expected failure across 941
files; the browser drive and a four-seat Practice game (116 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
385.

**Development checkpoint after 0.78.0: cluster 383 — Pumps until end of turn
(2026-10-08).** [The milestone](milestones/edhrec-pumps-383.md): A signed self
pump by name (Charix, the Raging Isle), a pump of the attackers by their count
(Jazal Goldmane), every creature of one type (Bladewing the Risen), doubled
power (Devilish Valet), a rider that waits on a Mouse (Might of the Meek), a
target with a counter on it (Hidden Hideout), a pump by the artifacts a cost
tapped (Secluded Starforge), and valiant only for its controller's own spells
aimed at the creature (Heartfire Hero). Top 3,000 unchanged; top 5,000 4,414 →
4,418 and 8,932 → 8,939. 16,515 passing tests plus one expected failure across
940 files; the browser drive and a four-seat Practice game (126 seconds) pass
with zero stalls or validator refusals; coverage has no regressions. Next:
cluster 384.

**Development checkpoint after 0.78.0: cluster 382 — Sized by a creature
(2026-10-08).** [The milestone](milestones/edhrec-power-382.md): A pump by the
target's own power with an end-step destruction if it attacked (Berserk), a
pump counting its own name in the graveyard (Ancestral Anger), counters equal
to the target's power (Thickest in the Thicket), cards equal to a sacrificed
creature's power (Shadowheart, Dark Justiciar), a lone creature type's keyword
grant (Otepec Huntmaster, Brallin, Skyshark Rider) and an and/or counter sweep
(Iron Spider, Stark Upgrade). Top 3,000 unchanged; top 5,000 4,411 → 4,414 and
8,925 → 8,932. 16,491 passing tests plus one expected failure across 939
files; the browser drive and a four-seat Practice game (127 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
383.

**Development checkpoint after 0.78.0: cluster 381 — Doubles and twice
(2026-10-08).** [The milestone](milestones/edhrec-doubles-381.md): Counter
doublers on a target, on a player and on the source by name (Vorel of the Hull
Clade, Aetheric Amplifier, The Millennium Calendar), Doubling Cube's mana,
damage twice a count (Surgehacker Mech), affinity for Foods and tokens whose
reduction pays down X (Banquet Guests, Junk Winder) and Neriv's doubled damage
from creatures that entered this turn. Top 3,000 5,545 → 5,546 served rows
(2,809 executable, unchanged); top 5,000 4,407 → 4,411 and 8,918 → 8,925.
16,473 passing tests plus one expected failure across 938 files; the browser
drive and a four-seat Practice game (265 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: cluster 382.

**Development checkpoint after 0.78.0: cluster 380 — Prepare (2026-10-08).**
[The milestone](milestones/edhrec-prepare-380.md): Secrets of Strixhaven's
prepare cards: a prepared creature's controller may cast a copy of its spell,
which waits in their exile until it is cast (unpreparing the creature) or the
creature leaves; Studious First-Year, Void Extrapolator, Theorix Metamage and
Emeritus of Woe enter prepared, and Emeritus of Woe, Grave Researcher,
Scheming Silvertongue and Harmonized Trio become prepared; threshold's
graveyard count; a prepare card costs its front face and is never its spell by
name. Top 3,000 2,808 → 2,809 executable, 5,542 → 5,545 served rows; top 5,000
4,404 → 4,407 and 8,904 → 8,918. 16,449 passing tests plus one expected
failure across 937 files; the browser drive and a four-seat Practice game (121
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 381.

**Development checkpoint after 0.78.0: cluster 379 — Granted activated
abilities (2026-10-08).** [The milestone](milestones/edhrec-grants-379.md):
quoted activated and mana abilities granted to other permanents: a creature
type's (The Odd Acorn Gang), an enchanted land's (Squirrel Nest), for a while
(Rain of Filth, Retraction Helix, Song of Freyalise until its controller's
next turn, The Grand Evolution's chapter III), and Eldrazi tokens that "have"
a quoted mana ability (Skittering Invasion, Spawning Bed); a lone
creature-type target now restricts its target. Top 3,000 unchanged; top 5,000
4,400 → 4,404 and 8,895 → 8,904. 16,427 passing tests plus one expected
failure across 936 files; the browser drive and a four-seat Practice game (159
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 380.

**Release 0.78.0 — Wraths and Wellsprings (2026-10-08).** [The release
notes](milestones/wraths-and-wellsprings-0780.md): clusters 369 (counter
payoffs), 370 (mill payoffs), 371 (activation conditions), 372 (conditional
statics), 373 (mana grants and echoes), 374 (board wipes with riders), 375
(enter and leave triggers), 376 (card draw variants), 377 (combat and end step
triggers) and 378 (scry, proliferate, token and tap payoffs). Validation:
16,405 passing tests plus one expected failure across 935 files. All twenty
browser flows pass; every cluster's four-seat Practice game passed with zero
stalls or validator refusals. Lint has no errors and one existing hook
warning; build and included-precon checks pass. The coverage comparisons have
no card or ability regressions. The top 5,000 goes from 4,372 to 4,400
executable buckets and from 8,829 to 8,895 served rows. The fixed top 1,000
has 995/1,000 executable buckets and 1,822/1,822 served rows; the top 3,000
has 2,808/3,000 and 5,542/5,903; the presets 547/553 and 988/993; the supplied
corpus 302/310 and 557/584. Publication status is in release/STATUS-0.78.0.md.
Next: clusters 379–388 toward 0.79.0.

**Development checkpoint after 0.77.0: cluster 378 — Scry, proliferate, token
and tap payoffs (2026-10-08).**
[The milestone](milestones/edhrec-actions-378.md): Matoya draws for its
controller's scry or surveil, Ezuri for each proliferate, Staff of the
Storyteller counts batches of creature tokens, Treebeard grows a Treefolk by
the life gained, and Kilo proliferates when tapped. Top 3,000 unchanged; top
5,000 4,398 → 4,400 and 8,890 → 8,895. 16,405 passing tests plus one expected
failure across 935 files; the browser drive and a four-seat Practice game (181
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: release 0.78.0.

**Development checkpoint after 0.77.0: cluster 377 — Combat and end step
triggers (2026-10-08).** [The milestone](milestones/edhrec-phases-377.md):
Jenova and Maester Seymour put counters equal to their power on another
creature, Jenova's becoming a Mutant, Wall of Reverence gains a creature's
power in life, Howlsquad Heavy's Goblin attacks, and Odric shares its
controller's creatures' keywords. Top 3,000 2,807 → 2,808 executable, 5,541 →
5,542 served rows; top 5,000 4,395 → 4,398 and 8,884 → 8,890. 16,390 passing
tests plus one expected failure across 934 files; the browser drive and a
four-seat Practice game (90 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 378.

**Development checkpoint after 0.77.0: cluster 376 — Card draw variants
(2026-10-08).** [The milestone](milestones/edhrec-draws-376.md): Visions of
Beyond and Tezzeret's 0 draw more when their condition holds, Flow of
Knowledge draws per Island then discards two, Keep Watch draws per attacking
creature, Soul's Majesty draws its target's power, and Kaito's 0 draws per
opponent who lost life. Top 3,000 unchanged; top 5,000 4,391 → 4,395 and 8,878
→ 8,884. 16,375 passing tests plus one expected failure across 933 files; the
browser drive and a four-seat Practice game (175 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 377.

**Development checkpoint after 0.77.0: cluster 375 — Enter and leave triggers
(2026-10-08).** [The milestone](milestones/edhrec-entries-375.md): Whitemane
Lion, Shrieking Drake and Kor Skyfisher return a permanent their controller
picks, Ethereal Investigator investigates for each opponent, Fanatic of Mogis
and Omnath deal damage by a count, Hare Apparent makes its Rabbits, and
Rapacious Guest drains by its last power — a card's own leave trigger now
fires whenever it reads whole. Top 3,000 unchanged; top 5,000 4,387 → 4,391
and 8,871 → 8,878. 16,357 passing tests plus one expected failure across 932
files; the browser drive and a four-seat Practice game (113 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
376.

**Development checkpoint after 0.77.0: cluster 374 — Board wipes with riders
(2026-10-08).** [The milestone](milestones/edhrec-wipes-374.md): Kaya's Wrath
gains life for its caster's destroyed creatures, Phyrexian Rebirth makes a
Horror as big as its casualties, Villainous Wrath drains an opponent by their
creatures first, Terminus tucks every creature, Ravnica at War exiles the
multicolored permanents, Elspeth Tirel's −5 spares lands and tokens, and
Condemn's controller gains the attacker's toughness. Top 3,000 unchanged; top
5,000 4,381 → 4,387 and 8,864 → 8,871. 16,332 passing tests plus one expected
failure across 931 files; the browser drive and a four-seat Practice game (165
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 375.

**Development checkpoint after 0.77.0: cluster 373 — Mana grants and echoes
(2026-10-08).** [The milestone](milestones/edhrec-mana-373.md): Tyvar Kell's
and Joraga Treespeaker's Elves, Brightcap Badger's Fungi and Saprolings and
Path of Annihilation's Eldrazi tap for the mana granted them, Ultima echoes
{C} from lands, Roxanne echoes artifact tokens, and Zhur-Taa Druid deals 1 to
each opponent when tapped for mana. Top 3,000 unchanged; top 5,000 4,380 →
4,381 and 8,857 → 8,864. 16,311 passing tests plus one expected failure across
930 files; the browser drive and a four-seat Practice game (150 seconds) pass
with zero stalls or validator refusals; coverage has no regressions. Next:
cluster 374.

**Development checkpoint after 0.77.0: cluster 372 — Conditional statics
(2026-10-08).** [The milestone](milestones/edhrec-statics-372.md): Svyelun,
Agent Frank Horrigan, Armored Scrapgorger, Lyse Hext and K-9 hold their
conditional statics — other Merfolk, an attack this turn, oil counters,
noncreature spells cast, untapped — and Lumbering Worldwagon, Toph and
Abomination of Llanowar define their power from lands, counters on lands and
Elves plus Elf cards. Top 3,000 unchanged; top 5,000 4,379 → 4,380 and 8,849 →
8,857. 16,290 passing tests plus one expected failure across 929 files; the
browser drive and a four-seat Practice game (142 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 373.

**Development checkpoint after 0.77.0: cluster 371 — Activation conditions
(2026-10-08).** [The milestone](milestones/edhrec-activations-371.md):
Tectonic Edge, Speaker of the Heavens, Goro-Goro, Lilypad Village, Bloodsoaked
Champion, Diamond City and Metallurgic Summonings activate once their
restrictions hold — an opponent's four lands, 7 life over the starting total,
an attacking modified creature, the turn's entries and attacks, six artifacts
— and Diamond City moves its shield counter. Top 3,000 unchanged; top 5,000
4,377 → 4,379 and 8,842 → 8,849. 16,266 passing tests plus one expected
failure across 928 files; the browser drive and a four-seat Practice game (132
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 372.

**Development checkpoint after 0.77.0: cluster 370 — Mill payoffs
(2026-10-08).** [The milestone](milestones/edhrec-mill-370.md): Hedge Shredder
puts its controller's milled lands onto the battlefield tapped, Colossal
Grave-Reaver one of the milled creature cards, Sidisi makes a Zombie for
milled creature cards, Glowing One gains 1 life for each nonland card milled,
and Crawling Infestation makes an Insect once each turn for creature cards
reaching its controller's graveyard on their turn. Top 3,000 5,539 → 5,541
served rows (2,807 executable, unchanged); top 5,000 8,837 → 8,842 served rows
(4,377 executable, unchanged). 16,245 passing tests plus one expected failure
across 927 files; the browser drive and a four-seat Practice game (111
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 371.

**Development checkpoint after 0.77.0: cluster 369 — Counter payoffs
(2026-10-08).** [The milestone](milestones/edhrec-counterpayoffs-369.md):
Shalai and Hallar deals that much damage for counters on its controller's
creatures, Wildwood Scourge grows for counters on its other non-Hydra
creatures, Nest of Scarabs, Hapatra and Obelisk Spider pay off the -1/-1
counters their controller puts, Flourishing Defenses makes an Elf Warrior for
each -1/-1 counter, and Rikku makes a creature its controller put counters on
unblockable and steals counters. Top 3,000 unchanged; top 5,000 4,372 → 4,377
and 8,829 → 8,837. 16,229 passing tests plus one expected failure across 926
files; the browser drive and a four-seat Practice game (114 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
370.

**Release 0.77.0 — Backgrounds and Bodyguards (2026-10-07).** [The release
notes](milestones/backgrounds-and-bodyguards-0770.md): clusters 364 (damage
redirected and prevented), 365 (Backgrounds), 366 (attack payoffs, part two),
367 (deaths and sacrifices) and 368 (Auras). Validation: 16,207 passing tests
plus one expected failure across 925 files. All ten browser flows pass; every
cluster's four-seat Practice game passed with zero stalls or validator
refusals. Lint has no errors and one existing hook warning; build and
included-precon checks pass. The coverage comparisons have no card or ability
regressions. The top 5,000 goes from 4,353 to 4,372 executable buckets and
from 8,792 to 8,829 served rows. The fixed top 1,000 has 995/1,000 executable
buckets and 1,822/1,822 served rows; the top 3,000 has 2,807/3,000 and
5,539/5,903; the presets 547/553 and 988/993; the supplied corpus 302/310 and
557/584. Publication status is in release/STATUS-0.77.0.md. Next: clusters
369–373 toward 0.78.0.

**Development checkpoint after 0.76.0: cluster 368 — Auras (2026-10-07).**
[The milestone](milestones/edhrec-auras-368.md): Pemmin's Aura grants flying
and shroud to its creature, Light of Promise grows its creature as its
controller gains life, Well Rested rewards its creature's untap once each
turn, Idolized pumps its creature attacking alone, and Martial Impetus pumps
the other attackers. "Attacks alone" no longer fires beside another attacker.
Top 3,000 5,537 → 5,539 served rows (2,807 executable, unchanged); top 5,000
4,370 → 4,372 and 8,824 → 8,829. 16,207 passing tests plus one expected
failure across 925 files; the browser drive and a four-seat Practice game (150
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: release 0.77.0.

**Development checkpoint after 0.76.0: cluster 367 — Deaths and sacrifices
(2026-10-07).** [The milestone](milestones/edhrec-deaths-367.md): Garna draws
for an attacking creature and pings otherwise (Zurgo Stormrender's line too),
Vincent Valentine grows by a dying creature's power, Blowfly Infestation
passes on a -1/-1 counter, Marchesa returns only creatures that had a +1/+1
counter and under its controller's control, and Baloth Prime fires when its
controller sacrifices a land. Top 3,000 5,536 → 5,537 served rows (2,807
executable, unchanged); top 5,000 4,368 → 4,370 and 8,818 → 8,824. 16,192
passing tests plus one expected failure across 924 files; the browser drive
and a four-seat Practice game (130 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 368.

**Development checkpoint after 0.76.0: cluster 366 — Attack payoffs, part two
(2026-10-07).** [The milestone](milestones/edhrec-attacks-366.md): Valley
Rotcaller drains by a list of creature types, Big Mother Mouser and Level Up
double counters, Terisian Mindbreaker mills half a library, Kellan draws for
its controller's own artifact, Finneas grows tokens and Rabbits, Blossoming
Bogbeast pumps by the life gained, MacCready grants skulk, Aclazotz draws for
empty-handed opponents, and Paladin Class's tax holds during its controller's
turn. Top 3,000 2,806 → 2,807 executable, 5,534 → 5,536 served rows; top 5,000
4,363 → 4,368 and 8,807 → 8,818. 16,177 passing tests plus one expected
failure across 923 files; the browser drive and a four-seat Practice game (175
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 367.

**Development checkpoint after 0.76.0: cluster 365 — Backgrounds
(2026-10-07).** [The milestone](milestones/edhrec-backgrounds-365.md): Five
Backgrounds' "Commander creatures you own have …": Inspiring Leader's token
anthem, Agent of the Iron Throne's drain, Guild Artisan's Treasures, Folk
Hero's draw and Passionate Archaeologist's damage, through each commander
creature their controller owns and controls. A spell that shares a creature
type with this creature now needs one in common. Top 3,000 2,803 → 2,806
executable, 5,531 → 5,534 served rows; top 5,000 4,358 → 4,363 and 8,802 →
8,807. 16,150 passing tests plus one expected failure across 922 files; the
browser drive and a four-seat Practice game (88 seconds) pass with zero stalls
or validator refusals; coverage has no regressions. Next: cluster 366.

**Development checkpoint after 0.76.0: cluster 364 — Damage redirected and
prevented (2026-10-07).** [The milestone](milestones/edhrec-damage-364.md):
Pariah, With Great Power . . . and Pariah's Shield send damage meant for their
controller to the creature they're on, and Ancient Adamantoise takes its
controller's and their other permanents' damage and keeps it through cleanup;
Fiendish Duo doubles damage to opponents, Temple Altisaur lets 1 through to
other Dinosaurs, Anti-Venom turns damage into counters and Angel of Suffering
into a double mill. Top 3,000 2,802 → 2,803 executable, 5,530 → 5,531 served
rows; top 5,000 4,353 → 4,358 and 8,792 → 8,802. 16,134 passing tests plus one
expected failure across 921 files; the browser drive and a four-seat Practice
game (156 seconds) pass with zero stalls or validator refusals; coverage has
no regressions. Next: cluster 365.

**Release 0.76.0 — Clones and Counters (2026-10-07).** [The release
notes](milestones/clones-and-counters-0760.md): clusters 359 (hexproof from),
360 (damage by toughness), 361 (counters spent and counted), 362 (attack
payoffs) and 363 (clones with exceptions). Validation: 16,114 passing tests
plus one expected failure across 920 files. All ten browser flows pass; every
cluster's four-seat Practice game passed with zero stalls or validator
refusals. Lint has no errors and one existing hook warning; build and
included-precon checks pass. The coverage comparisons have no card or ability
regressions. The top 5,000 goes from 4,339 to 4,353 executable buckets and
from 8,754 to 8,792 served rows. The fixed top 1,000 has 995/1,000 executable
buckets and 1,822/1,822 served rows; the top 3,000 has 2,802/3,000 and
5,530/5,903; the presets 547/553 and 988/993; the supplied corpus 302/310 and
557/584. Publication status is in release/STATUS-0.76.0.md. Next: clusters
364–368 toward 0.77.0.

**Development checkpoint after 0.75.0: cluster 363 — Clones with exceptions
(2026-10-07).** [The milestone](milestones/edhrec-clones-363.md): Sakashima
the Impostor keeps its name, is legendary and can return itself to hand;
Sakashima's Student is a Ninja too; Deceptive Frostkite copies its
controller's creature with power 4 or greater as a flying Dragon; Altered Ego
enters with X more +1/+1 counters; Echoing Deeps copies a land card in any
graveyard, which the human's pick now shows; Vizier of Many Faces' embalm
token stays a white Zombie with no mana cost. Top 3,000 2,801 → 2,802
executable, 5,528 → 5,530 served rows; top 5,000 4,350 → 4,353 and 8,786 →
8,792. 16,114 passing tests plus one expected failure across 920 files; the
browser drive and a four-seat Practice game (95 seconds) pass with zero stalls
or validator refusals; coverage has no regressions. Next: release 0.76.0.

**Development checkpoint after 0.75.0: cluster 362 — Attack payoffs
(2026-10-07).** [The milestone](milestones/edhrec-attacks-362.md): Hermes
scries when Birds attack, Merry draws beside another legendary attacker,
Bitter Work draws for each player a power-4 creature attacks; Within Range
drains each opponent by its attackers, Paladin Class pumps one attacker by the
others and gives double strike, Seasoned Dungeoneer protects an attacking
Cleric, Rogue, Warrior or Wizard from creatures and has it explore. A target
named by a list of creature types now requires one of them. Top 3,000
unchanged; top 5,000 4,348 → 4,350 and 8,780 → 8,786. 16,097 passing tests
plus one expected failure across 919 files; the browser drive and a four-seat
Practice game (130 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 363.

**Development checkpoint after 0.75.0: cluster 361 — Counters spent and
counted (2026-10-07).** [The milestone](milestones/edhrec-counters-361.md):
Counter costs ("Remove a counter from a creature/nonland permanent/permanent
you control") for Fain, O'aka and Power Conduit; Invigorating Hot Spring's
once-each-turn sorcery limit; Dawn of a New Age and Reckoner Bankbuster read
their counters as they resolve; the Pilot token crews as though its power were
2 greater (Shorikai, Bankbuster); Treasure Map, Edgar Markov's Coffin and
Strixhaven Stadium act on their Nth counter; Gemstone Mine's sacrifice rides
its mana ability. Top 3,000 5,527 → 5,528 served rows (2,801 executable,
unchanged); top 5,000 4,342 → 4,348 and 8,765 → 8,780. 16,078 passing tests
plus one expected failure across 918 files; the browser drive and a four-seat
Practice game (97 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 362.

**Development checkpoint after 0.75.0: cluster 360 — Damage by toughness
(2026-10-07).** [The milestone](milestones/edhrec-toughness-360.md): Assault
Formation, Felothar and Bedrock Tortoise make their controller's creatures
deal combat damage by toughness, Baldin every creature during its controller's
turn; Felothar and Assault Formation let a creature with defender attack, and
Walking Bulwark grants that, haste and toughness damage until end of turn.
Towering Titan enters with its team's toughness as counters, and its sacrifice
of a creature with defender finds one. Top 3,000 5,526 → 5,527 served rows
(2,801 executable, unchanged); top 5,000 4,340 → 4,342 and 8,756 → 8,765.
16,053 passing tests plus one expected failure across 917 files; the browser
drive and a four-seat Practice game (168 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: cluster 361.

**Development checkpoint after 0.75.0: cluster 359 — Hexproof from
(2026-10-07).** [The milestone](milestones/edhrec-hexproof-359.md): Elenda,
Volatile Stormdrake and Breaker of Creation lose the plain hexproof Scryfall
lists beside their hexproof-from line, and the quality now decides what an
opponent can't target: instants, activated and triggered abilities, each
colour, monocolored. Dragonfire Blade compiles its colour-discounted equip and
grants hexproof from monocolored; Commander's Plate equips only a commander;
Luxior equips a planeswalker and makes it a creature. The coverage report now
credits an Equip line only when it compiles. Top 3,000 2,800 → 2,801
executable, 5,524 → 5,526 served rows; top 5,000 4,339 → 4,340 and 8,754 →
8,756. 16,040 passing tests plus one expected failure across 916 files; the
browser drive and a four-seat Practice game (136 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 360.

**Release 0.75.0 — Lords and Lieutenants (2026-10-07).** [The release
notes](milestones/lords-and-lieutenants-0750.md): clusters 354 (Equipment),
355 (activations and blows), 356 (lords), 357 (granted keywords) and 358
(conditions). Validation: 16,023 passing tests plus one expected failure
across 915 files. All ten browser flows pass; every cluster's four-seat
Practice game passed with zero stalls or validator refusals. Lint has no
errors and one existing hook warning; build and included-precon checks pass.
The coverage comparisons have no card or ability regressions. The top 5,000
goes from 4,325 to 4,339 executable buckets and from 8,712 to 8,754 served
rows. The fixed top 1,000 has 995/1,000 executable buckets and 1,822/1,822
served rows; the top 3,000 has 2,800/3,000 and 5,524/5,903; the presets
547/553 and 988/993; the supplied corpus 301/310 and 556/584. Publication
status is in release/STATUS-0.75.0.md. Next: clusters 359–363 toward 0.76.0.

**Development checkpoint after 0.74.0: cluster 358 — Conditions
(2026-10-07).** [The milestone](milestones/edhrec-conditions-358.md): statics
that hold while a condition does — counters on the creature (Voice of the
Blessed), life lost this turn (Essence Channeler), life above the starting
total (Elenda, Saint of Dusk), the commander out (Angelic Field Marshal),
creature tokens (Toby, Beastie Befriender) and unspent mana (Ozai, the Phoenix
King) — and, during their controller's turn, Dion, Bahamut's Dominant's and
Yuna, Hope of Spira's grants to themselves and others. Top 3,000 unchanged;
top 5,000 4,336 → 4,339 and 8,745 → 8,754. 16,023 passing tests plus one
expected failure across 915 files; the browser drive and a four-seat Practice
game (159 seconds) pass with zero stalls or validator refusals; coverage has
no regressions. Next: release 0.75.0.

**Development checkpoint after 0.74.0: cluster 357 — Granted keywords
(2026-10-07).** [The milestone](milestones/edhrec-grants-357.md): granted
melee (Adriana, Captain of the Guard, Depthshaker Titan, Skyhunter Strike
Force), dethrone (Marchesa, the Black Rose) and afflict (Cyberman Patrol, Lost
Monarch of Ifnir) trigger for the creature that has them; Spider-Punk gives
entering Spiders riot and Behind the Scenes gives skulk. Top 3,000 2,799 →
2,800 executable, 5,523 → 5,524 served rows; top 5,000 4,335 → 4,336 and 8,737
→ 8,745. 16,007 passing tests plus one expected failure across 914 files; the
browser drive and a four-seat Practice game (96 seconds) pass with zero stalls
or validator refusals; coverage has no regressions. Next: cluster 358.

**Development checkpoint after 0.74.0: cluster 356 — Lords (2026-10-07).**
[The milestone](milestones/edhrec-lords-356.md): lords that read either of two
types (Silver-Fur Master), flying (Empyrean Eagle, Favorable Winds), a type or
a token (On Wings of Gold), and every player's creatures of a type with
landwalk (Elvish Champion, Goblin King, Lord of Atlantis, Lord of the Undead);
and a changeling is now every creature type to every lord. Top 3,000 5,522 →
5,523 served rows (2,799 executable, unchanged); top 5,000 4,330 → 4,335 and
8,729 → 8,737. 15,991 passing tests plus one expected failure across 913
files; the browser drive and a four-seat Practice game (192 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
357.

**Development checkpoint after 0.74.0: cluster 355 — Activations and blows
(2026-10-07).** [The milestone](milestones/edhrec-activations-355.md): an
activated ability that isn't a mana ability is now an event (Runic Armasaur's
draw, Harsh Mentor's 2 damage to the activator, Satoru Umezawa's ninjutsu
dig), and combat damage to a player pays off: The Cabbage Merchant's Food
sacrifice, Gix's card for 1 life to the damaging creature's controller, and
Vincent's Chaos damage at power 7. Top 3,000 2,796 → 2,799 executable, 5,518 →
5,522 served rows; top 5,000 4,326 → 4,330 and 8,723 → 8,729. 15,975 passing
tests plus one expected failure across 912 files; the browser drive and a
four-seat Practice game (105 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 356.

**Development checkpoint after 0.74.0: cluster 354 — Equipment (2026-10-07).**
[The milestone](milestones/edhrec-equipment-354.md): Equipment that doubles
damage (Mjölnir, Hammer of Thor; Inquisitor's Flail), gives prowess its own
Staff doubles (Wizard's Staff), mobilize X (Infantry Shield), +5/+5,
indestructible and damage prevention at 30 life (Caduceus), a host's quoted
cast trigger (Black Mage's Rod) and a black Zombie with intimidate (Nim
Deathmantle); typed and worthy equips. Top 3,000 2,795 → 2,796 executable,
5,515 → 5,518 served rows; top 5,000 4,325 → 4,326 and 8,712 → 8,723. 15,956
passing tests plus one expected failure across 911 files; the browser drive
and a four-seat Practice game (120 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 355.

**Release 0.74.0 — Digs and Dominions (2026-10-04).** [The release
notes](milestones/digs-and-dominions-0740.md): clusters 349 (digs), 350 (last
breaths), 351 (each player), 352 (spell watchers) and 353 (the command zone).
Validation: 15,929 passing tests plus one expected failure across 910 files.
All ten browser flows pass; every cluster's four-seat Practice game passed
with zero stalls or validator refusals. Lint has no errors and one existing
hook warning; build and included-precon checks pass. The coverage comparisons
have no card or ability regressions. The top 5,000 goes from 4,301 to 4,325
executable buckets and from 8,674 to 8,712 served rows. The fixed top 1,000
has 995/1,000 executable buckets and 1,822/1,822 served rows; the top 3,000
has 2,795/3,000 and 5,515/5,903; the presets 546/553 and 987/993; the supplied
corpus 301/310 and 554/584. Publication status is in release/STATUS-0.74.0.md.
Next: clusters 354–358 toward 0.75.0, after a pause.

**Development checkpoint after 0.73.0: cluster 353 — Command zone
(2026-10-04).** [The milestone](milestones/edhrec-command-353.md): commander
abilities that work from the command zone — eminence (Edgar Markov's Vampires,
Arahbo's +3/+3 for another Cat, Inalla's hasty Wizard copies) and Oloro's
upkeep life — and Hellkite Courser's commander onto the battlefield, hasty,
back to the command zone at the next end step. Top 3,000 2,794 → 2,795
executable, 5,514 → 5,515 served rows; top 5,000 4,324 → 4,325 and 8,710 →
8,712. 15,929 passing tests plus one expected failure across 910 files; the
browser drive and a four-seat Practice game (116 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: release
0.74.0.

**Development checkpoint after 0.73.0: cluster 352 — Spell watchers
(2026-10-04).** [The milestone](milestones/edhrec-casts-352.md): cast triggers
on the caster (Memory Erosion's mill, Rug of Smothering's per-spell drain,
Heartwood Storyteller's offered draws), the cast spell's mana value in
counters (Dusty Parlor, Deekah's Fractal), Lord of the Nazgûl's nine 9/9
Wraiths, Ichormoon Gauntlet's extra counter of a kind, Lurking Predators'
reveal, and Cori-Steel Cutter's attach to its Monk. Top 3,000 2,793 → 2,794
executable, 5,513 → 5,514 served rows; top 5,000 4,318 → 4,324 and 8,701 →
8,710. 15,908 passing tests plus one expected failure across 909 files; the
browser drive and a four-seat Practice game (137 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 353.

**Development checkpoint after 0.73.0: cluster 351 — Each player
(2026-10-04).** [The milestone](milestones/edhrec-each-player-351.md): the
step owner as "that player" on each player's upkeep and end step (Seizan,
Fevered Visions, Braids, Cabal Minion), every player's poison, random discards
and halved life (Ichor Rats, Burning Inquiry, Heartless Hidetsugu), and an
edict of X creatures (Meathook Massacre II). Top 3,000 unchanged; top 5,000
4,311 → 4,318 and 8,694 → 8,701. 15,882 passing tests plus one expected
failure across 908 files; the browser drive and a four-seat Practice game (159
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 352.

**Development checkpoint after 0.73.0: cluster 350 — Last breaths
(2026-10-04).** [The milestone](milestones/edhrec-deaths-350.md): the
God-Eternals third from the top from the graveyard or exile, Ilharg's
attacking put back to hand, and death triggers reading the dead creature's
power and counters (Lifeblood Hydra, Essence Channeler, Reluctant Role Model,
Death's Presence, Rakdos Joins Up, Jenova, Felisa, Patron of the Vein). Top
3,000 2,792 → 2,793 executable, 5,510 → 5,513 served rows; top 5,000 4,306 →
4,311 and 8,682 → 8,694. 15,862 passing tests plus one expected failure across
907 files; the browser drive and a four-seat Practice game (134 seconds) pass
with zero stalls or validator refusals; coverage has no regressions. Next:
cluster 351.

**Development checkpoint after 0.73.0: cluster 349 — Digs (2026-10-04).**
[The milestone](milestones/edhrec-digs-349.md): Karumonix's Rats and its typal
toxic, Lupinflower Village's four creature types, Horn of the Mark's two
attackers, Trail of Crumbs' gated dig, Winota's Human tapped and attacking,
Genesis Ultimatum's rest to hand and Famished Worldsire's lands by its power.
Top 3,000 unchanged; top 5,000 4,301 → 4,306 and 8,674 → 8,682. 15,842 passing
tests plus one expected failure across 906 files; the browser drive and a
four-seat Practice game (110 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 350.

**Release 0.73.0 — Frogs and Forgeries (2026-10-04).** [The release
notes](milestones/frogs-and-forgeries-0730.md): clusters 344 (manlands and
base sizes), 345 (copies), 346 (spells aimed at players), 347 (hands, boards
and graveyards) and 348 (abilities lost). Validation: 15,818 passing tests
plus one expected failure across 905 files. All ten browser flows pass; every
cluster's four-seat Practice game passed with zero stalls or validator
refusals. Lint has no errors and one existing hook warning; build and
included-precon checks pass. The coverage comparisons have no card or ability
regressions. The top 5,000 goes from 4,284 to 4,301 executable buckets and
from 8,643 to 8,674 served rows. The fixed top 1,000 has 995/1,000 executable
buckets and 1,822/1,822 served rows; the top 3,000 has 2,792/3,000 and
5,510/5,903; the presets 546/553 and 987/993; the supplied corpus 301/310 and
554/584. Publication status is in release/STATUS-0.73.0.md. Next: clusters
349–353 toward 0.74.0.

**Development checkpoint after 0.72.0: cluster 348 — Abilities lost
(2026-10-04).** [The milestone](milestones/edhrec-abilities-348.md): Turn to
Frog's, Ovinize's and Humble's blanked creatures, Sudden Spoiling's and
Polymorphist's Jest's blanked boards, Merfolk Trickster's tapped target and
Azure Beastbinder's until its caster's next turn, read as a transform Aura's
loss is; the card preview says so. Top 3,000 2,791 → 2,792 executable, 5,509 →
5,510 served rows; top 5,000 4,299 → 4,301 and 8,671 → 8,674. 15,818 passing
tests plus one expected failure across 905 files; the browser drive and a
four-seat Practice game (140 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: release 0.73.0.

**Development checkpoint after 0.72.0: cluster 347 — Hands, boards and
graveyards (2026-10-04).** [The milestone](milestones/edhrec-hands-347.md):
Duress, Thoughtseize, Inquisition of Kozilek and Despise's picks from a
revealed hand, River's Rebuke's board, Crypt Incursion's and Canoptek Scarab
Swarm's counted graveyard exiles, and Blessed Respite's shuffle with its fog.
Top 3,000 unchanged; top 5,000 4,295 → 4,299 and 8,665 → 8,671. 15,801 passing
tests plus one expected failure across 904 files; the browser drive and a
four-seat Practice game (123 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 348.

**Development checkpoint after 0.72.0: cluster 346 — Spells aimed at players
(2026-10-04).** [The milestone](milestones/edhrec-players-346.md): Singularity
Rupture's wipe and halved libraries, Call the Coppercoats' Soldiers with
strive, Scheming Symmetry's tutor to the top, Tinybones Joins Up's discards
and mills, Communal Brewing's draws, counters and bigger creatures, Riverchurn
Monument's exhaust and Stonespeaker Crystal's exiled graveyards. Top 3,000
2,788 → 2,791 executable, 5,506 → 5,509 served rows; top 5,000 4,290 → 4,295
and 8,656 → 8,665. 15,777 passing tests plus one expected failure across 903
files; the browser drive and a four-seat Practice game (87 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
347.

**Development checkpoint after 0.72.0: cluster 345 — Copies (2026-10-04).**
[The milestone](milestones/edhrec-copies-345.md): Silent Hallcreeper's modes
chosen once for as long as it stays, For the Common Good's copies with its
token grant and life counting them, Sunfrill Imitator's may-copy that keeps
its name and ability, and Irma's up-to-one copy with a counter on her. Top
3,000 2,786 → 2,788 executable, 5,504 → 5,506 served rows; top 5,000 4,286 →
4,290 and 8,652 → 8,656. 15,753 passing tests plus one expected failure across
902 files; the browser drive and a four-seat Practice game (163 seconds) pass
with zero stalls or validator refusals; coverage has no regressions. Next:
cluster 346.

**Development checkpoint after 0.72.0: cluster 344 — Manlands and base sizes
(2026-10-04).** [The milestone](milestones/edhrec-manlands-344.md): Manlands
that grow with X (Lair of the Hydra, Cactus Preserve) or carry a quoted attack
trigger while they are creatures (Raging Ravine's counter, Den of the
Bugbear's Goblin), Llanowar Loamspeaker's land animation, and base sizes until
end of turn for one creature type (Allosaurus Shepherd) or by a count or the
cost (Jolrael, Biomass Mutation, Katara). Top 3,000 2,785 → 2,786 executable,
5,500 → 5,504 served rows; top 5,000 4,284 → 4,286 and 8,643 → 8,652. 15,739
passing tests plus one expected failure across 901 files; the browser drive
and a four-seat Practice game (116 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 345.

**Release 0.72.0 — Gates and Gambits (2026-10-04).** [The release
notes](milestones/gates-and-gambits-0720.md): clusters 339 (optional gates),
340 (amount gates), 341 (any number, then that many), 342 (gates that pick and
aim) and 343 (target players, each). Validation: 15,721 passing tests plus one
expected failure across 900 files. All ten browser flows pass; every cluster's
four-seat Practice game passed with zero stalls or validator refusals. Lint
has no errors and one existing hook warning; build and included-precon checks
pass. The coverage comparisons have no card or ability regressions. The top
5,000 goes from 4,267 to 4,284 executable buckets and from 8,616 to 8,643
served rows. The fixed top 1,000 has 995/1,000 executable buckets and
1,822/1,822 served rows; the top 3,000 has 2,785/3,000 and 5,500/5,906; the
presets 546/553 and 987/993; the supplied corpus 301/310 and 554/584.
Publication status is in release/STATUS-0.72.0.md. Next: clusters 344–348
toward 0.73.0.

**Development checkpoint after 0.71.0: cluster 343 — Target players, each
(2026-10-04).** [The milestone](milestones/edhrec-players-343.md): One effect
for each of several target players, aimed as the ability goes on the stack:
Court of Cunning's mill (ten cards for the monarch), Priest of Forgotten Gods'
drain and edict with its controller's mana and card, Gleaming Splendor's two
draws, and Riverchurn Monument's mill. Top 3,000 2,784 → 2,785 executable,
5,497 → 5,500 served rows; top 5,000 4,282 → 4,284 and 8,639 → 8,643. 15,721
passing tests plus one expected failure across 900 files; the browser drive
and a four-seat Practice game (137 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: release 0.72.0.

**Development checkpoint after 0.71.0: cluster 342 — Gates that pick and aim
(2026-10-04).** [The milestone](milestones/edhrec-gates-342.md): Gates that
pick a creature to return (Temur Sabertooth) or a graveyard card to exile with
a payoff aimed as the trigger goes on the stack (Masked Vandal), a cost that
pays mana and discards at once (Conspiracy Theorist), and counters on any
permanent waking Animation Module. Top 3,000 2,782 → 2,784 executable, 5,495 →
5,497 served rows; top 5,000 4,278 → 4,282 and 8,635 → 8,639. 15,710 passing
tests plus one expected failure across 899 files; the browser drive and a
four-seat Practice game (118 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 343.

**Development checkpoint after 0.71.0: cluster 341 — Any number, then that
many (2026-10-04).** [The milestone](milestones/edhrec-any-number-341.md): Any
number of cards or permanents, then that many cards: discards plus one
(Brass's Tunnel-Grinder, Celes, Rune Knight), sacrifices (God-Eternal Bontu),
Neheb's discards with red mana that lasts the turn, Cathartic Pyre's up-to-two
mode and Tolarian Winds' whole hand; Celes's other-creatures trigger and the
God-Eternals' death triggers no longer fire for the wrong object. Top 3,000
2,781 → 2,782 executable, 5,494 → 5,495 served rows; top 5,000 4,272 → 4,278
and 8,629 → 8,635. 15,695 passing tests plus one expected failure across 898
files; the browser drive and a four-seat Practice game (162 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
342.

**Development checkpoint after 0.71.0: cluster 340 — Amount gates
(2026-10-04).** [The milestone](milestones/edhrec-amounts-340.md): Gates paid
in an amount, then that many cards drawn: X life set by a dying creature's
power (Mask of Griselbrand) or by the opponents dealt combat damage this turn
(Tymna the Weaver), any amount of life (Necrodominance), or {X} up to the life
gained (Well of Lost Dreams). Top 3,000 2,780 → 2,781 executable, 5,493 →
5,494 served rows; top 5,000 4,269 → 4,272 and 8,625 → 8,629. 15,680 passing
tests plus one expected failure across 897 files; the browser drive and a
four-seat Practice game (100 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 341.

**Development checkpoint after 0.71.0: cluster 339 — Optional gates
(2026-10-04).** [The milestone](milestones/edhrec-gates-339.md): Pay gates
whose payoff searches their controller's library (Formidable Speaker, Sanctum
of Ugin), whose cost is the whole hand (Sauron, the Dark Lord) or the source's
counter (Ingenious Prodigy), and sacrifice gates taking another permanent
(Vraska, Golgari Queen's +2), another creature or planeswalker with a
commander rider (Tevesh Szat's +1) or a modal spell's mode (Witherbloom
Charm); High-Society Hunter's and Chitterspitter's gates are credited at last.
Top 3,000 5,491 → 5,493 served rows (2,780 executable, unchanged); top 5,000
4,267 → 4,269 and 8,616 → 8,625. 15,665 passing tests plus one expected
failure across 896 files; the browser drive and a four-seat Practice game (108
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 340.

**Release 0.71.0 — Slivers and Emblems (2026-10-04).** [The release
notes](milestones/slivers-and-emblems-0710.md): clusters 334 (untaps), 335
(Slivers), 336 (emblems), 337 (until your next turn) and 338 (animations until
your next turn). Validation: 15,639 passing tests plus one expected failure
across 895 files. All ten browser flows pass; every cluster's four-seat
Practice game passed with zero stalls or validator refusals. Lint has no
errors and one existing hook warning; build and included-precon checks pass.
The coverage comparisons have no card or ability regressions. The top 5,000
goes from 4,256 to 4,267 executable buckets and from 8,589 to 8,616 served
rows. The fixed top 1,000 has 995/1,000 executable buckets and 1,822/1,822
served rows; the top 3,000 has 2,780/3,000 and 5,491/5,906; the presets
546/553 and 987/993; the supplied corpus 300/310 and 553/584. Publication
status is in release/STATUS-0.71.0.md. Next: clusters 339–343 toward 0.72.0.

**Development checkpoint after 0.70.0: cluster 338 — Animations until your
next turn (2026-10-04).**
[The milestone](milestones/edhrec-animations-338.md): Wrenn and Realmbreaker's
and Nissa, Vital Force's lands and Karn, the Great Creator's artifacts stay
creatures through the other players' turns and end as their controller's next
turn begins. Top 3,000 5,489 → 5,491 served rows (2,780 executable,
unchanged); top 5,000 8,613 → 8,616 served rows (4,267 executable, unchanged).
15,639 passing tests plus one expected failure across 895 files; the browser
drive and a four-seat Practice game (192 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: release 0.71.0.

**Development checkpoint after 0.70.0: cluster 337 — Until your next turn
(2026-10-04).** [The milestone](milestones/edhrec-next-turn-337.md): a grant
until its controller's next turn may aim at up to one target (Vivien, Champion
of the Wilds; Dihada, Binder of Wills), name the duration first, or spare a
creature type (Emeria's Call); "if that creature is legendary" reads the
target (Venat's Hydaelyn); a spell discount may last until its controller's
next turn (Ral, Leyline Prodigy); and a one-shot sentence that read like a
static grant is no longer filed as one. Top 3,000 2,779 → 2,780 executable,
5,487 → 5,489 served rows; top 5,000 4,264 → 4,267 and 8,609 → 8,613. 15,628
passing tests plus one expected failure across 894 files; the browser drive
and a four-seat Practice game (82 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 338.

**Development checkpoint after 0.70.0: cluster 336 — Emblems (2026-10-04).**
[The milestone](milestones/edhrec-emblems-336.md): an emblem may go to a
target opponent (Ob Nixilis Reignited) or to each opponent (Chandra, Awakened
Inferno), its "you" then that player; an emblem's trigger may watch any
player's draw or its controller's creatures' combat damage (Vraska, Golgari
Queen); and Teferi, Temporal Archmage's emblem gives its controller's
planeswalkers instant-speed loyalty abilities, once in every player's turn.
Top 3,000 unchanged; top 5,000 8,605 → 8,609 served rows (4,264 executable,
unchanged). 15,611 passing tests plus one expected failure across 893 files;
the browser drive and a four-seat Practice game (75 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 337.

**Development checkpoint after 0.70.0: cluster 335 — Slivers (2026-10-04).**
[The milestone](milestones/edhrec-slivers-335.md): "All Slivers have …"
reaches every player's Slivers (Crystalline Sliver's shroud, Gemhide Sliver's
mana) and "Sliver creatures you control have …" its controller's (Manaweft
Sliver); Sliver Legion counts every other Sliver; Quick Sliver lets any player
cast Slivers at instant speed; The First Sliver's cascade names a creature
type; Diffusion Sliver is a ward {2} on its controller's Slivers; affinity
counts Slivers (Thrumming Hivepool); and the same readers serve Katilda,
Dawnhart Prime and Marrow-Gnawer. Top 3,000 unchanged; top 5,000 4,258 → 4,264
and 8,597 → 8,605. 15,597 passing tests plus one expected failure across 892
files; the browser drive and a four-seat Practice game (105 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
336.

**Development checkpoint after 0.70.0: cluster 334 — Untaps (2026-10-04).**
[The milestone](milestones/edhrec-untaps-334.md): an untap of several targets
(Tezzeret the Seeker, Teferi, Temporal Archmage), a delayed untap of lands and
a tuck third from the top (Teferi, Hero of Dominaria), total toughness as a
board condition (Betor, Kin to All), a counter-gated untap during each other
player's untap step (Quest for Renewal), a trigger's untap mode collapsed to
its announced form (Pip-Boy 3000), and split second no longer hiding a spell's
modes (Siege Smash). Top 3,000 5,485 → 5,487 served rows (2,779 executable,
unchanged); top 5,000 4,256 → 4,258 and 8,589 → 8,597. 15,572 passing tests
plus one expected failure across 891 files; the browser drive and a four-seat
Practice game (99 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 335.

**Release 0.70.0 — Blocks and Bounties (2026-10-04).** [The release
notes](milestones/blocks-and-bounties-0700.md): clusters 329 (Treasure
makers), 330 (blocking restrictions), 331 (counter payoffs), 332 (copies) and
333 (blocking restrictions II). Validation: 15,545 passing tests plus one
expected failure across 890 files. All ten browser flows pass; every cluster's
four-seat Practice game passed with zero stalls or validator refusals. Lint
has no errors and one existing hook warning; build and included-precon checks
pass. The coverage comparisons have no card or ability regressions. The top
5,000 goes from 4,236 to 4,256 executable buckets and from 8,548 to 8,589
served rows. The fixed top 1,000 has 995/1,000 executable buckets and
1,822/1,822 served rows; the top 3,000 has 2,779/3,000 and 5,485/5,906; the
presets 546/553 and 987/993; the supplied corpus 300/310 and 553/584.
Publication status is in release/STATUS-0.70.0.md. Next: clusters 334–338
toward 0.71.0.

**Development checkpoint after 0.69.0: cluster 333 — Blocking restrictions II
(2026-10-04).** [The milestone](milestones/edhrec-blocking-333.md): "must be
blocked if able" (Anzrag, the Quake-Mole; The Masamune's attacking host) and
"attacks or blocks each combat if able" (Khârn the Betrayer) join the block
requirements; a typed lord's "can't be blocked except by" (Shifting Sliver,
Serpent of Yawning Depths); The Black Gate's player with the most life;
battalion (Legion Loyalist, Frontline Medic); Frontier Warmonger's menace for
the attackers of its controller's opponents; Imotekh the Stormlord's pump and
menace; Secret Tunnel; and a keyword line split by a semicolon. Top 3,000
5,482 → 5,485 served rows (2,779 executable, unchanged); top 5,000 4,250 →
4,256 and 8,578 → 8,589. 15,545 passing tests plus one expected failure across
890 files; the browser drive and a four-seat Practice game (142 seconds) pass
with zero stalls or validator refusals; coverage has no regressions. Next:
release 0.70.0.

**Development checkpoint after 0.69.0: cluster 332 — Copies (2026-10-04).**
[The milestone](milestones/edhrec-copies-332.md): "If it was kicked" on a
permanent's own entry trigger is an intervening if (Skyclave Relic, Nullpriest
of Oblivion); a copy may enter tapped, keep the copier's name and be legendary
until end of turn (Sarkhan, Soul Aflame); a clone's rider may make the copy an
artifact with a quoted mana ability (Machine God's Effigy), give it vanishing
with its time counters (Flesh Duplicate) or keep its own upkeep flicker
(Estrid's Invocation). Top 3,000 2,777 → 2,779 executable, 5,477 → 5,482
served rows; top 5,000 4,247 → 4,250 and 8,572 → 8,578. 15,509 passing tests
plus one expected failure across 889 files; the browser drive and a four-seat
Practice game (125 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 333.

**Development checkpoint after 0.69.0: cluster 331 — Counter payoffs
(2026-10-04).** [The milestone](milestones/edhrec-counters-331.md): Counter
payoffs: Nadir Kraken's paid counter and Tentacle (a pay gate's payoff on
"this creature" no longer refuses it), Oakhollow Village's listed types that
entered this turn, Forge of Heroes' commander by its type, Emiel the Blessed's
paid counter (two on a Unicorn) and Deepglow Skate's doubling. Top 3,000 2,775
→ 2,777 executable, 5,472 → 5,477 served rows; top 5,000 4,245 → 4,247 and
8,567 → 8,572. 15,489 passing tests plus one expected failure across 888
files; the browser drive and a four-seat Practice game (105 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
332.

**Development checkpoint after 0.69.0: cluster 330 — Blocking restrictions
(2026-10-04).** [The milestone](milestones/edhrec-blocking-330.md): Blocking
restrictions: the narrower "can't be blocked this turn" targets (K-9, Merfolk
Sovereign, Deekah, Gossip's Talent, Kaito), Gingerbrute's haste-only blockers,
one blocker at most (Hungering Hydra, Alpha Authority), Azure Beastbinder's
and Locke's power edges, and Norman Osborn by his face's name; a target filter
naming a creature type now requires it. Top 3,000 5,471 → 5,472 served rows
(2,775 executable, unchanged); top 5,000 4,240 → 4,245 and 8,556 → 8,567.
15,472 passing tests plus one expected failure across 887 files; the browser
drive and a four-seat Practice game (103 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: cluster 331.

**Development checkpoint after 0.69.0: cluster 329 — Treasure makers
(2026-10-04).** [The milestone](milestones/edhrec-treasure-329.md): Treasure
makers: Bloodroot Apothecary's Treasures for its controller and a chosen
opponent, Ancient Adamantoise's ten from exile, Bottle-Cap Blast's excess,
Beza's four catch-ups, Cloud's Equipment and attack, Jolene's Treasure for the
attacking player, and Kheru Goldkeeper's on its controller's turn. Top 3,000
unchanged; top 5,000 4,236 → 4,240 and 8,548 → 8,556. 15,449 passing tests
plus one expected failure across 886 files; the browser drive and a four-seat
Practice game (146 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 330.

**Release 0.69.0 — Chapters and Comebacks (2026-10-04).** [The release
notes](milestones/chapters-and-comebacks-0690.md): clusters 324 (combat damage
payoffs), 325 (Saga chapters), 326 (graveyard returns), 327 (mill, then
return) and 328 (more Saga chapters). Validation: 15,425 passing tests plus
one expected failure across 885 files. All ten browser flows pass; every
cluster's four-seat Practice game passed with zero stalls or validator
refusals. Lint has no errors and one existing hook warning; build and
included-precon checks pass. The coverage comparisons have no card or ability
regressions. The top 5,000 goes from 4,224 to 4,236 executable buckets and
from 8,504 to 8,548 served rows. The fixed top 1,000 has 995/1,000 executable
buckets and 1,822/1,822 served rows; the top 3,000 has 2,775/3,000 and
5,471/5,906; the presets 546/553 and 987/993; the supplied corpus 300/310 and
553/584. Publication status is in release/STATUS-0.69.0.md. Next: clusters
329–333 toward 0.70.0.

**Development checkpoint after 0.68.0: cluster 328 — More Saga chapters
(2026-10-04).** [The milestone](milestones/edhrec-sagas-328.md): More Saga
chapters: The Eldest Reborn's creature or planeswalker from any graveyard,
Urabrask's 3 damage to one opponent and each creature they control, Fable of
the Mirror-Breaker's rummage, Summon: Ixion's two counters and life, Phyrexian
Scriptures' artifact type, One Ring's mill by the Ring-bearer's power and
Elspeth Conquers Death's spell tax until its controller's next turn; the
coverage probe now counts One Ring's third chapter. Top 3,000 5,468 → 5,471
served rows (2,775 executable, unchanged); top 5,000 4,235 → 4,236 and 8,537 →
8,548. 15,425 passing tests plus one expected failure across 885 files; the
browser drive and a four-seat Practice game (145 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: release
0.69.0.

**Development checkpoint after 0.68.0: cluster 327 — Mill, then return
(2026-10-04).** [The milestone](milestones/edhrec-mill-returns-327.md): Mill,
then return: the pick after a mill reads a land returned tapped (Blossoming
Tortoise, Teval), a mana value cap (Tyvar, Jubilant Brawler's −2, whose "may"
a loyalty ability now asks), and only the cards the mill put there (Zoological
Study, Fetch Quest); the human's graveyard picker offers exactly those cards.
Top 3,000 5,465 → 5,468 served rows (2,775 executable, unchanged); top 5,000
8,532 → 8,537 served rows (4,235 executable, unchanged). 15,401 passing tests
plus one expected failure across 884 files; the browser drive and a four-seat
Practice game (116 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 328.

**Development checkpoint after 0.68.0: cluster 326 — Graveyard returns
(2026-10-04).** [The milestone](milestones/edhrec-returns-326.md): Graveyard
returns: "up to one" and "another" targeted returns, a counter on the returned
card (Metamorphosis Fanatic's lifelink; Yuna's finality, which now exiles a
dying permanent), a cap at the attacker's power (Carmen, Guardian Scalelord)
or the life gained (Moseo), subtype filters (Bladewing, Heliod, Mudflat
Village, Spawnbed Protector), Elspeth Conquers Death III, and returns to hand
followed by a proliferate, a Food or the Ring. Top 3,000 2,772 → 2,775
executable, 5,460 → 5,465 served rows; top 5,000 4,228 → 4,235 and 8,517 →
8,532. 15,380 passing tests plus one expected failure across 883 files; the
browser drive and a four-seat Practice game (103 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 327.

**Development checkpoint after 0.68.0: cluster 325 — Saga chapters
(2026-10-04).** [The milestone](milestones/edhrec-sagas-325.md): Saga
chapters: One Ring to Rule Them All's drain for each opponent's own graveyard,
Phyrexian Scriptures' exile of every opponent's graveyard, The Mending of
Dominaria's lands back with the rest shuffled in, Bahamut's counters and
flying, and the non-Phyrexian and sea-creature bounces; a grant to "each
(other) creature you control" now reaches them. Top 3,000 unchanged; top 5,000
4,227 → 4,228 and 8,512 → 8,517. 15,329 passing tests plus one expected
failure across 882 files; the browser drive and a four-seat Practice game (121
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 326.

**Development checkpoint after 0.68.0: cluster 324 — combat damage payoffs
(2026-10-04).** [The milestone](milestones/edhrec-combat-324.md): combat
damage payoffs: a combat damage trigger may begin "When" (RMS Titanic's
Treasures) and name a comma list of subtypes (Spawning Kraken's 9/9); Ikra
Shidiqi's lifegain for the connecting creature's toughness, Waterbender
Ascension's draw at four quest counters read live, Xyris's draws for both
players, and Vexing Radgull's rad counters or proliferate (the practice
proliferate now grows an opponent's rad counters). Top 3,000 unchanged; top
5,000 4,224 → 4,227 and 8,504 → 8,512. 15,312 passing tests plus one expected
failure across 881 files; the browser drive and a four-seat Practice game (550
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 325.

**Release 0.68.0 — Spies and Spellfire (2026-10-04).** [The release
notes](milestones/spies-and-spellfire-0680.md): clusters 319 (Opposition
Agent), 320 (fights and bites with riders), 321 (X spells), 322 (landfall) and
323 (impulse draws). The fixed top 1,000 now serves every row. Validation:
15,291 passing tests plus one expected failure across 880 files. All ten
browser flows pass; every cluster's four-seat Practice game passed with zero
stalls or validator refusals. Lint has no errors and one existing hook
warning; build and included-precon checks pass. The coverage comparisons have
no card or ability regressions. The top 5,000 goes from 4,197 to 4,224
executable buckets and from 8,468 to 8,504 served rows. The fixed top 1,000
has 995/1,000 executable buckets and 1,822/1,822 served rows; the top 3,000
has 2,772/3,000 and 5,460/5,906; the presets 546/553 and 987/993; the supplied
corpus 300/310 and 553/584. Publication status is in release/STATUS-0.68.0.md.
Next: clusters 324–328 toward 0.69.0.

**Development checkpoint after 0.67.0: cluster 323 — impulse draws
(2026-10-04).** [The milestone](milestones/edhrec-impulse-323.md): impulse
draws: Chandra, Torch of Defiance's +1 as a cast window at the card's own cost
(its damage for a card not cast), Blazing Crescendo's pump and window, Glimpse
the Impossible's end-step Spawn, Bonehoard Dracosaur's tokens for what it
exiled, Stolen Strategy's and Fallen Shinobi's cards from other libraries,
Tablet of Discovery's milled card and Savvy Trader's graveyard card; a
graveyard "permanent card" target now matches, and a trigger's target hint
leaves with the targeting. Top 3,000 2,770 → 2,772 executable, 5,456 → 5,460
served rows; top 5,000 4,220 → 4,224 and 8,496 → 8,504. 15,291 passing tests
plus one expected failure across 880 files; the browser drive and a four-seat
Practice game (103 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: release 0.68.0.

**Development checkpoint after 0.67.0: cluster 322 — landfall (2026-10-04).**
[The milestone](milestones/edhrec-landfall-322.md): landfall: "Whenever a land
enters" as every player's land (Zo-Zu the Punisher, Ankh of Mishra), Ob
Nixilis, the Fallen's drain and counters, Mightform Harmonizer's doubled
power, Chocobo Racetrack's self-pumping Birds, The Necrobloom's Plant or
Zombie by differently named lands, Omnath, Locus of Creation's three
resolutions a turn, and Valakut Exploration's unclocked exile and end-step
burn. Top 3,000 2,768 → 2,770 executable, 5,453 → 5,456 served rows; top 5,000
4,212 → 4,220 and 8,485 → 8,496. 15,262 passing tests plus one expected
failure across 879 files; the browser drive and a four-seat Practice game (136
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 323.

**Development checkpoint after 0.67.0: cluster 321 — X spells (2026-10-04).**
[The milestone](milestones/edhrec-xspells-321.md): X spells: Banefire's "If X
is 5 or more" read as it is countered and as its damage is dealt, Jaya's
Immolating Inferno's three targets (a human's picked in the target picker,
faces included), Hell to Pay's tapped Treasures for the excess, Damnable
Pact's X draw and loss, Stinging Study's commander, Champion of Dusk's
Vampires and Dread Summons' Zombies for the creature cards milled. Top 3,000
2,766 → 2,768 executable, 5,451 → 5,453 served rows; top 5,000 4,205 → 4,212
and 8,478 → 8,485. 15,239 passing tests plus one expected failure across 878
files; the browser drive and a four-seat Practice game (173 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
322.

**Development checkpoint after 0.67.0: cluster 320 — fights and bites with
riders (2026-10-04).** [The milestone](milestones/edhrec-fights-320.md):
fights and bites with riders: a fight spell's other paragraphs resolve around
it in printed order (Prizefight's Treasure, Smell Fear's proliferate first,
its fight sized after a human's choice too), the pump as the spell's X (Primal
Might, which the practice opponent now casts), in the controller's main phase
only (Tail Swipe) or as a legendary fighter's counter (Ancient Animus), and
excess damage as tokens (Windswift Slice) or red mana kept for the turn (The
Last Agni Kai). Top 3,000 2,765 → 2,766 executable, 5,449 → 5,451 served rows;
top 5,000 4,198 → 4,205 and 8,470 → 8,478. 15,216 passing tests plus one
expected failure across 877 files; the browser drive and a four-seat Practice
game (411 seconds) pass with zero stalls or validator refusals; coverage has
no regressions. Next: cluster 321.

**Development checkpoint after 0.67.0: cluster 319 — Opposition Agent
(2026-10-04).** [The milestone](milestones/edhrec-agent-319.md): Opposition
Agent: a player's search of their own library under an opponent's Agent is
that controller's to choose — a human through the search window over the
searcher's library, an engine seat by policy — and every find is exiled for
the Agent's controller to play with mana of any color; a "may search" under it
is declined (Path to Exile's land). The fixed top 1,000 now serves every row
(1,822/1,822). Top 3,000 2,764 → 2,765 executable, 5,447 → 5,449 served rows;
top 5,000 4,197 → 4,198 and 8,468 → 8,470. 15,189 passing tests plus one
expected failure across 876 files; the browser drive and a four-seat Practice
game (145 seconds) pass with zero stalls or validator refusals; coverage has
no regressions. Next: cluster 320.

**Release 0.67.0 — Tutors and Torrents (2026-10-04).** [The release
notes](milestones/tutors-and-torrents-0670.md): clusters 314 (tutors), 315
(other libraries), 316 (search hosers), 317 (modes) and 318 (counted damage
and drains). Validation: 15,169 passing tests plus one expected failure across
875 files. All ten browser flows pass; every cluster's four-seat Practice game
passed with zero stalls or validator refusals. Lint has no errors and one
existing hook warning; build and included-precon checks pass. The coverage
comparisons have no card or ability regressions. The top 5,000 goes from 4,169
to 4,197 executable buckets and from 8,430 to 8,468 served rows. The fixed top
1,000 has 994/1,000 executable buckets and 1,820/1,822 served rows; the top
3,000 has 2,764/3,000 and 5,447/5,906; the presets 546/553 and 987/993; the
supplied corpus 300/310 and 553/584. Publication status is in
release/STATUS-0.67.0.md. Next: clusters 319–323 toward 0.68.0.

**Development checkpoint after 0.66.0: cluster 318 — counted damage and drains
(2026-10-04).** [The milestone](milestones/edhrec-drains-318.md): counted
damage and drains: one X for two atoms (Sanctum of Stone Fangs, Eriette of the
Charmed Apple, Tezzeret, Master of the Bridge), the spells cast this turn
(Volcanic Torrent's sweep of the opponents' creatures and planeswalkers),
modified creatures counted after a counter lands (Thundering Raiju), damage to
the player or planeswalker an attacker is attacking (Raid Bombardment's
power-filtered attack trigger), and Kambal, Profiteering Mayor's drain for its
controller's tokens only. Top 3,000 5,446 → 5,447 served rows (2,764
executable, unchanged); top 5,000 4,192 → 4,197 and 8,461 → 8,468. 15,169
passing tests plus one expected failure across 875 files; the browser drive
and a four-seat Practice game (146 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: release 0.67.0.

**Development checkpoint after 0.66.0: cluster 317 — modes (2026-10-04).**
[The milestone](milestones/edhrec-modes-317.md): modes: modal cards whose last
mode was unread — Final Act's each opponent losing all counters, Will of the
Mardu's counts off a target player and its own board, Astarion, the Decadent's
turn ledgers (Feed aims at the opponent who lost the most), Retreat to
Coralhelm's tap or untap (Derevi's too), Glorious Sunrise's granted mana
ability and conditional draw, and Amazing Acrobatics' one or two taps. Top
3,000 2,761 → 2,764 executable, 5,443 → 5,446 served rows; top 5,000 4,184 →
4,192 and 8,451 → 8,461. 15,149 passing tests plus one expected failure across
874 files; the browser drive and a four-seat Practice game (245 seconds) pass
with zero stalls or validator refusals; coverage has no regressions. Next:
cluster 318.

**Development checkpoint after 0.66.0: cluster 316 — search hosers
(2026-10-04).** [The milestone](milestones/edhrec-hosers-316.md): search
hosers: every search path asks one question — which cards its searcher may
find: the top four under an opponent's Aven Mindcensor, none under an
opponent's Ashiok, Dream Render for a player's own spell or ability; Ob
Nixilis, Unshackled's edict with its 10 life; and an edict's riders (Vraska's
Fall's poison too) reaching a human who answers alone. Top 3,000 2,760 → 2,761
executable, 5,441 → 5,443 served rows; top 5,000 4,183 → 4,184 and 8,448 →
8,451. 15,129 passing tests plus one expected failure across 873 files; the
browser drive and a four-seat Practice game (112 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 317.

**Development checkpoint after 0.66.0: cluster 315 — other libraries
(2026-10-03).** [The milestone](milestones/edhrec-libraries-315.md): other
libraries: a search of the target opponent's library, its find put onto the
battlefield under the searcher's control (Bribery, Inevitable Betrayal) or
exiled face down and playable while it stays exiled (Praetor's Grasp; Hoarding
Broodlord in its own library), and the target player as the searcher
(Fertilid, Varragoth's boast); a target that can no longer be targeted fizzles
the search. Top 3,000 2,756 → 2,760 executable, 5,437 → 5,441 served rows; top
5,000 4,177 → 4,183 and 8,442 → 8,448. 15,114 passing tests plus one expected
failure across 872 files; the browser drive and a four-seat Practice game (96
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 316.

**Development checkpoint after 0.66.0: cluster 314 — tutors (2026-10-03).**
[The milestone](milestones/edhrec-tutors-314.md): tutors: a land find's own
destination (Archdruid's Charm, the fixed top 1,000's), Cultivate's split
under other names (Flare of Cultivation, Claim Territory, Navigation Orb), a
search that replaces another when its condition holds (Demonic Counsel's
delirium), mana value caps counted as the search resolves (Beseech the Queen,
Grim Servant), different names (Shared Summons), Eldrazi and snow filters
(From Beyond, Into the North), and Lagomos' five deaths. Top 3,000 2,752 →
2,756 executable, 5,432 → 5,437 served rows; top 5,000 4,169 → 4,177 and 8,430
→ 8,442. 15,096 passing tests plus one expected failure across 871 files; the
browser drive and a four-seat Practice game (181 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 315.

**Release 0.66.0 — Denials and Doubles (2026-10-03).** [The release
notes](milestones/denials-and-doubles-0660.md): clusters 309 (chosen mana),
310 (energy), 311 (counterspells), 312 (returns and riders) and 313 (spell
copies). Validation: 15,074 passing tests plus one expected failure across 870
files. All ten browser flows pass; every cluster's four-seat Practice game
passed with zero stalls or validator refusals. Lint has no errors and one
existing hook warning; build and included-precon checks pass. The coverage
comparisons have no card or ability regressions. The top 5,000 goes from 4,146
to 4,169 executable buckets and from 8,388 to 8,430 served rows. The fixed top
1,000 has 993/1,000 executable buckets and 1,819/1,822 served rows; the top
3,000 has 2,752/3,000 and 5,432/5,907; the presets 546/553 and 987/993; the
supplied corpus 299/310 and 551/584. Publication status is in
release/STATUS-0.66.0.md. Next: clusters 314–318 toward 0.67.0.

**Development checkpoint after 0.65.0: cluster 313 — spell copies
(2026-10-03).** [The milestone](milestones/edhrec-copies-313.md): spell
copies: a copy's mana value cap (Expansion), the second spell each turn copied
as a token that isn't legendary (Storm of Saruman), a creature spell's copy
that isn't legendary (Double Major), and Tataru Taru's offered draw, asked of
a human and taken by an engine seat unless its library would run out. Top
3,000 5,431 → 5,432 served rows (2,752 executable, unchanged); top 5,000 4,167
→ 4,169 and 8,426 → 8,430. 15,074 passing tests plus one expected failure
across 870 files; the browser drive and a four-seat Practice game (144
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: release 0.66.0.

**Development checkpoint after 0.65.0: cluster 312 — returns and riders
(2026-10-03).** [The milestone](milestones/edhrec-riders-312.md): returns and
riders: Aura returns as their creature dies (Angelic Destiny to hand, Ghoulish
Impetus at the end step, Gift of Immortality with its creature), sacrifice
gates naming a creature type or an artifact or creature (Wilhelt, the
Rotcleaver; Reactor Raid, a spell's gate), Folio of Fancies' X draw and
hand-sized mill, Disciple of the Vault's optional drain and Gond Gate's
untapped Gates. Top 3,000 2,749 → 2,752 executable, 5,422 → 5,431 served rows;
top 5,000 4,164 → 4,167 and 8,417 → 8,426. 15,062 passing tests plus one
expected failure across 869 files; the browser drive and a four-seat Practice
game (135 seconds) pass with zero stalls or validator refusals; coverage has
no regressions. Next: cluster 313.

**Development checkpoint after 0.65.0: cluster 311 — counterspells
(2026-10-03).** [The milestone](milestones/edhrec-counterspells-311.md):
counterspells: the countered card's other destinations (Memory Lapse, Remand),
Render Silent's lock, Reject Imperfection's proliferate, Dazzling Denial's
Bird tax and Spell Stutter's Faerie tax, Spellstutter Sprite's Faerie-sized
counter, the activated taxes (Malevolent Hermit, Vodalian Hexcatcher,
Frontline Medic), Tale's End's and Spider-Sense's targets, and Mana Sculpt's
Wizard-gated mana. Top 3,000 5,421 → 5,422 served rows (2,749 executable,
unchanged); top 5,000 4,153 → 4,164 and 8,404 → 8,417. 15,046 passing tests
plus one expected failure across 868 files; the browser drive and a four-seat
Practice game (118 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 312.

**Development checkpoint after 0.65.0: cluster 310 — energy (2026-10-03).**
[The milestone](milestones/edhrec-energy-310.md): energy: "Pay {E}" by symbol
(Aether Hub, Solar Transformer, whose colour the engine seats buy only when
their lands can't pay), the turn's tally of energy paid and Izzet
Generatorium's extra {E}, Lightning Runner's eight-{E} gate, Unstable Amulet's
card playable until it exiles another, and Aetherworks Marvel's look-and-cast
over the top six. Top 3,000 unchanged; top 5,000 4,150 → 4,153 and 8,396 →
8,404. 15,026 passing tests plus one expected failure across 867 files; the
browser drive and a four-seat Practice game (114 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 311.

**Development checkpoint after 0.65.0: cluster 309 — chosen mana
(2026-10-03).** [The milestone](milestones/edhrec-chosen-mana-309.md): chosen
mana: the split a spell, trigger or loyalty ability adds, asked of a human and
chosen for an engine seat by its hand's needs (Manamorphose, Burnt Offering,
Chandra, Hope's Beacon's +2), Coalition Relic's charge counters, Carpet of
Flowers' Islands once a turn, Orcish Lumberjack's red and green, and Dark
Petition's spell mastery. Top 3,000 2,747 → 2,749 executable, 5,418 → 5,421
served rows; top 5,000 4,146 → 4,150 and 8,388 → 8,396. 15,008 passing tests
plus one expected failure across 866 files; the browser drive and a four-seat
Practice game (147 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 310.

**Release 0.65.0 — Tops and Tallies (2026-10-03).** [The release
notes](milestones/tops-and-tallies-0650.md): clusters 304 (casting from the
top of the library), 305 (Equipment bonuses), 306 (upkeep payoffs), 307
(divided damage and phasing) and 308 (counted mana). Validation: 14,983
passing tests plus one expected failure across 865 files. All eleven browser
flows pass; every cluster's four-seat Practice game passed with zero stalls or
validator refusals. Lint has no errors and one existing hook warning; build
and included-precon checks pass. The coverage comparisons have no card or
ability regressions. The top 5,000 goes from 4,134 to 4,146 executable buckets
and from 8,344 to 8,388 served rows. The fixed top 1,000 has 993/1,000
executable buckets and 1,819/1,822 served rows; the top 3,000 has 2,747/3,000
and 5,418/5,907; the presets 546/553 and 987/993; the supplied corpus 299/310
and 551/584. Publication status is in release/STATUS-0.65.0.md. Next: clusters
309–313 toward 0.66.0.

**Development checkpoint after 0.64.0: cluster 308 — counted mana
(2026-10-03).** [The milestone](milestones/edhrec-counted-mana-308.md):
counted mana: the life the opponents lost (Neheb, the Eternal), artifact-only
mana kept through the turn (Karn, Legacy Reforged), a ritual that suspends
itself (Rousing Refrain), colorless spells at seven lands (Shrine of the
Forsaken Gods), a chosen colour per charge counter (Astral Cornucopia), X in
any combination (Vivi Ornitier, whose {0} ability the engine seats now use;
Axebane Guardian), and gates read off the game (Mirrex, Glistening Sphere).
Top 3,000 2,745 → 2,747 executable, 5,410 → 5,418 served rows; top 5,000 4,141
→ 4,146 and 8,377 → 8,388. 14,983 passing tests plus one expected failure
across 865 files; the browser drive and a four-seat Practice game (104
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: release 0.65.0.

**Development checkpoint after 0.64.0: cluster 307 — divided damage and
phasing (2026-10-03).** [The milestone](milestones/edhrec-divided-307.md):
divided damage and phasing: one to three targets (Inferno Titan), only the
opponents' creatures and planeswalkers (Dragonlord Atarka), X divided evenly
with a {1} tax per extra target (Fireball), and an Equipment phasing out its
creature (Robe of Stars). Top 3,000 unchanged; top 5,000 4,139 → 4,141 and
8,373 → 8,377. 14,957 passing tests plus one expected failure across 864
files; the browser drive and a four-seat Practice game (92 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: 308
(counted mana).

**Development checkpoint after 0.64.0: cluster 306 — upkeep payoffs
(2026-10-03).** [The milestone](milestones/edhrec-upkeep-306.md): upkeep
payoffs: each opponent's tokens (Akroan Horse), a -1/-1 counter on each
nonblack creature (Midnight Banshee), tokens counted by player counters (Aang,
Phyrexian Swarmlord), Clues for the opponents with more cards (Wojek
Investigator), a land returned tapped (Undergrowth Recon), counters by each
creature's toughness (Canopy Gargantuan), and a token sacrificed for an acorn
counter (Chitterspitter). Top 3,000 unchanged; top 5,000 4,134 → 4,139 and
8,365 → 8,373. 14,947 passing tests plus one expected failure across 863
files; the browser drive and a four-seat Practice game (108 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: 307
(divided damage and phasing).

**Development checkpoint after 0.64.0: cluster 305 — Equipment bonuses
(2026-10-03).** [The milestone](milestones/edhrec-equipment-305.md): Equipment
bonuses: counts by the Equipment's own name (Excalibur II), every counter on
the creature (Luxior), +X pumps (Chainsaw, Staff of Titania), artifacts with a
type grant (Machinist's Arsenal), shared creature types (Stoneforge
Masterwork), base 1s (Sword of the Squeak); Bilbo's Ring on its controller's
turn, Prowler's Helm's Walls, and Merry while equipped. Top 3,000 unchanged;
top 5,000 8,355 → 8,365 served rows (4,134 executable, unchanged). 14,938
passing tests plus one expected failure across 862 files; the browser drive
and a four-seat Practice game (114 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: 306 (upkeep payoffs).

**Development checkpoint after 0.64.0: cluster 304 — casting from the top of
the library (2026-10-03).** [The
milestone](milestones/edhrec-top-casting-304.md): casting from the top of the
library: the typed permissions (Conspicuous Snoop, Sigarda, Font of Blessings,
Korlessa, Emperor Mihail II, Hakoda, Mm'menon), Thundermane Dragon's haste,
Glarb's mana value, Assemble the Players' once each turn and Fortune Teller's
Talent's level 2; The Reality Chip's permission is claimed. Top 3,000 5,409 →
5,410 served rows (2,745 executable, unchanged); top 5,000 8,344 → 8,355
served rows (4,134 executable, unchanged). 14,929 passing tests plus one
expected failure across 861 files; the browser drive and a four-seat Practice
game (162 seconds) pass with zero stalls or validator refusals; coverage has
no regressions. Next: 305 (Equipment bonuses).

**Release 0.64.0 — Copies and Combats (2026-10-03).** [The release
notes](milestones/copies-and-combats-0640.md): clusters 299 (token copies of
targets), 300 (token copies for the turn), 301 (untaps and additional
combats), 302 (goad) and 303 (cost reductions). Validation: 14,918 passing
tests plus one expected failure across 860 files. All twelve browser flows
pass; every cluster's four-seat Practice game passed with zero stalls or
validator refusals. Lint has no errors and one existing hook warning; build
and included-precon checks pass. The coverage comparisons have no card or
ability regressions. The top 5,000 goes from 4,104 to 4,134 executable buckets
and from 8,296 to 8,344 served rows. The fixed top 1,000 has 993/1,000
executable buckets and 1,819/1,822 served rows; the top 3,000 has 2,745/3,000
and 5,409/5,907; the presets 546/553 and 987/993; the supplied corpus 299/310
and 551/584. Publication status is in release/STATUS-0.64.0.md. Next: clusters
304–308 toward 0.65.0.

**Development checkpoint after 0.63.0: cluster 303 — cost reductions
(2026-10-03).** [The milestone](milestones/edhrec-cost-reductions-303.md):
cost reductions: conditional and counted self-reductions (Mortality Spear,
Winged Words, Wizard's Retort, Grim Reaper's Sprint, Hour of Revelation,
Ghostfire Slice, Drag to the Roots, Scion of Draco, The Magic Mirror,
Earthquake Dragon, Shadow of Mortality), static discounts (Warden of Evos
Isle, Watcher of the Spheres, Fortune Teller's Talent, Savvy Trader, Sage of
the Beyond, Alisaie Leveilleur, Artificer Class) and activation discounts
(Heartstone, Zirda, the Dawnwaker); a supported self-reduction is a casting
property, so the top 5,000's rows go from 10,119 to 10,109. Top 3,000
unchanged; top 5,000 4,122 → 4,134 and 8,334 → 8,344. 14,918 passing tests
plus one expected failure across 860 files; the browser drive and a four-seat
Practice game (149 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: release 0.64.0.

**Development checkpoint after 0.63.0: cluster 302 — goad (2026-10-03).**
[The milestone](milestones/edhrec-goad-302.md): goad: Geode Rager's "each
creature target player controls", Alela, Cunning Conqueror's "target creature
that player controls", Spectacular Showdown's counter and goad, Bothersome
Quasit's block lock, The Sound of Drums' goad and doubled combat damage, and
Baeloth Barrityl's power goad; two-word keyword counters are read. Top 3,000
2,743 → 2,745 executable, 5,407 → 5,409 served rows; top 5,000 4,120 → 4,122
and 8,327 → 8,334. 14,905 passing tests plus one expected failure across 859
files; the browser drive and a four-seat Practice game (118 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: 303
(cost reductions).

**Development checkpoint after 0.63.0: cluster 301 — untaps and additional
combats (2026-10-03).**
[The milestone](milestones/edhrec-extra-combats-301.md): untaps and additional
combats: Full Throttle's two combats and its untap at each, All-Out Assault,
Fear of Missing Out (delirium), Tifa, Martial Artist, Akki Battle Squad
(modified creatures), Grim Reaper's Sprint, Vitalize and Village Bell-Ringer;
an engine seat aims an untap at its own tapped creature. Top 3,000 2,742 →
2,743 executable, 5,404 → 5,407 served rows; top 5,000 4,116 → 4,120 and 8,318
→ 8,327. 14,892 passing tests plus one expected failure across 858 files; the
browser drive and a four-seat Practice game (127 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: 302 (goad).

**Development checkpoint after 0.63.0: cluster 300 — token copies for the turn
(2026-10-03).** [The milestone](milestones/edhrec-token-copies-300.md): token
copies for the turn: Twinflame, Mimic Vat, Rionya, Fire Dancer, Flameshadow
Conjuring, Redoubled Stormsinger, Devastating Onslaught, Nightmare Shepherd
and Preston, the Vanisher; X copies, riders inside a payment's "If you do", a
fixed-target copy session with strive, and a card exiled with Mimic Vat linked
to it. Top 3,000 2,739 → 2,742 executable, 5,400 → 5,404 served rows; top
5,000 4,109 → 4,116 and 8,309 → 8,318. 14,873 passing tests plus one expected
failure across 857 files; the browser drive and a four-seat Practice game (73
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: 301 (untaps and additional combats).

**Development checkpoint after 0.63.0: cluster 299 — token copies of targets
(2026-10-03).** [The milestone](milestones/edhrec-token-copies-299.md): nine
token copies of targets: Heat Shimmer, Relm's Sketching, City of Death,
Octomancer, Urza, Prince of Kroog, Flamerush Rider, Hazel of the Rootbloom,
Rhys the Redeemed and Clone Legion; an engine seat aims a copy trigger at the
most valuable legal permanent on any side, and Flamerush Rider's copy leaves
by the delayed end-of-combat trigger myriad uses. Top 3,000 unchanged; top
5,000 4,104 → 4,109 and 8,296 → 8,309. 14,851 passing tests plus one expected
failure across 856 files; the browser drive and a four-seat Practice game (213
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: 300 (token copies for the turn).

**Release 0.63.0 — Reflexes and Radiation (2026-10-03).** [The release
notes](milestones/reflexes-and-radiation-0630.md): clusters 294 (reflexive
triggers after a sacrifice or a discard), 295 (discard batches and the next
end step), 296 (reflexive triggers after a payment or an instruction), 297
(rad counters) and 298 (Courts and the monarch). Validation: 14,834 passing
tests plus one expected failure across 855 files. All ten browser flows pass;
every cluster's four-seat Practice game passed with zero stalls or validator
refusals. Lint has no errors and one existing hook warning; build and
included-precon checks pass. The coverage comparisons have no card or ability
regressions. The top 5,000 goes from 4,088 to 4,104 executable buckets and
from 8,261 to 8,296 served rows. The fixed top 1,000 has 993/1,000 executable
buckets and 1,819/1,822 served rows; the top 3,000 has 2,739/3,000 and
5,400/5,907; the presets 546/553 and 987/993; the supplied corpus 299/310 and
551/584. Publication status is in release/STATUS-0.63.0.md. Next: clusters
299–303 toward 0.64.0.

**Development checkpoint after 0.62.0: cluster 298 — Courts and the monarch
(2026-10-03).** [The milestone](milestones/edhrec-courts-298.md): a monarch
branch that restates the base instruction with a new number or destination is
that instruction at the announced target (Court of Ire's 7, Court of
Ardenvale's return to the battlefield); Court of Garenbrig's distribution
among up to two creatures, then the monarch's doubling; Aragorn's "can't
block"; Forth Eorlingas!'s crown for the turn's combat damage. Top 3,000 5,399
→ 5,400 served rows (2,739 executable, unchanged); top 5,000 4,103 → 4,104 and
8,291 → 8,296. 14,834 passing tests plus one expected failure across 855
files; the browser drive and a four-seat Practice game (137 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: release
0.63.0.

**Development checkpoint after 0.62.0: cluster 297 — rad counters
(2026-10-03).** [The milestone](milestones/edhrec-rad-counters-297.md): rad
counters (Fallout) are a player's counters whose own trigger mills that many
at the precombat main phase, each nonland card milled costing 1 life and a rad
counter; each player, each opponent, a target player, "you" and a combat
trigger's player get them (The Wise Mothman, Mirelurk Queen, Feral Ghoul,
Screeching Scorchbeast, Tato Farmer, Glowing One, Nuclear Fallout, Struggle
for Project Purity's Enclave); "Whenever one or more nonland cards are milled"
triggers; player counters show on each plate. Top 3,000 5,398 → 5,399 served
rows (2,739 executable, unchanged); top 5,000 4,097 → 4,103 and 8,281 → 8,291.
14,817 passing tests plus one expected failure across 854 files; the browser
drive and a four-seat Practice game (193 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: 298 (Courts and the
monarch), then release 0.63.0.

**Development checkpoint after 0.62.0: cluster 296 — reflexive payments
(2026-10-03).** [The milestone](milestones/edhrec-reflexive-payments-296.md):
a reflexive ability after a payment its payer sizes ({X}, "any amount of {R}")
or pays in energy, after a may's instruction, or after a mandatory one, with
"When you do, if …" an intervening if (Electro, Leyline Tyrant, Guide of
Souls, Generous Plunderer, The Balrog of Moria, Ajani's 0, Earthbender
Ascension). Top 3,000 2,736 → 2,739 executable, 5,392 → 5,398 served rows; top
5,000 4,093 → 4,097 and 8,273 → 8,281. 14,797 passing tests plus one expected
failure across 853 files; the browser drive and a four-seat Practice game (70
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: 297 (rad counters).

**Development checkpoint after 0.62.0: cluster 295 — discard batches
(2026-10-03).** [The milestone](milestones/edhrec-discard-batches-295.md):
"Whenever you discard one or more cards" triggers once per discard, however
many cards (cardsDiscarded, from every discard path), sized by how many (Inti,
Magmakin Artillerist, Cryptcaller Chariot); "until your next end step" closes
as its player's next end step begins (Inti, Haste Magic). Top 3,000 5,391 →
5,392 served rows (2,736 executable, unchanged); top 5,000 4,092 → 4,093 and
8,269 → 8,273. 14,773 passing tests plus one expected failure across 852
files; the browser drive and a four-seat Practice game (154 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: 296
(reflexive triggers after a payment or an instruction).

**Development checkpoint after 0.62.0: cluster 294 — reflexive triggers
(2026-10-03).** [The milestone](milestones/edhrec-reflexive-294.md): a
reflexive ability ("When you do, …", CR 603.12) triggers once the sacrifice or
discard before it is done, with the same source and controller, and is aimed
as it goes on the stack; "that creature" is the sacrificed one (Grist's −2,
Sorin's +1, Ziatora, Minsc & Boo's −2, Eden's mill-then-sacrifice, Inti, The
Restoration of Eiganjo). Top 3,000 2,735 → 2,736 executable, 5,389 → 5,391
served rows; top 5,000 4,088 → 4,092 and 8,261 → 8,269. 14,757 passing tests
plus one expected failure across 851 files; the browser drive and a four-seat
Practice game (138 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: 295 (discard batches and the next-end-step
window).

**Release 0.62.0 — Modes and Misdeeds (2026-10-03).** [The release
notes](milestones/modes-and-misdeeds-0620.md): clusters 289 (modal modes), 290
(Siege modes), 291 (populate), 292 (incubate) and 293 (crimes). Validation:
14,732 passing tests plus one expected failure across 850 files. All six
browser flows pass; every cluster's four-seat Practice game passed with zero
stalls or validator refusals. Lint has no errors and one existing hook
warning; build and included-precon checks pass. The coverage comparisons have
no card or ability regressions. The top 5,000 goes from 4,072 to 4,088
executable buckets and from 8,232 to 8,261 served rows. The fixed top 1,000
has 993/1,000 executable buckets and 1,819/1,822 served rows; the top 3,000
has 2,735/3,000 and 5,389/5,907; the presets 546/553 and 987/993; the supplied
corpus 299/310 and 551/584. Publication status is in release/STATUS-0.62.0.md.
Next: clusters 294–298 toward 0.63.0.

**Development checkpoint after 0.61.0: cluster 293 — crimes (2026-10-03).**
[The milestone](milestones/edhrec-crimes-293.md): a crime (CR 700.13) is seen
as a stack object's targets are announced — a spell, an activated ability or a
triggered ability aimed at an opponent, their permanent or spell, or a card in
their graveyard — once per object, and raises "Whenever you commit a crime" /
"Whenever an opponent commits a crime" (Magda, Gisa, Vadmir, Patrolling
Peacemaker, Forsaken Miner from its graveyard). Top 3,000 2,733 → 2,735
executable, 5,386 → 5,389 served rows; top 5,000 4,086 → 4,088 and 8,257 →
8,261. 14,732 passing tests plus one expected failure across 850 files; the
browser drive and a four-seat Practice game (139 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: release
0.62.0.

**Development checkpoint after 0.61.0: cluster 292 — incubate (2026-10-03).**
[The milestone](milestones/edhrec-incubate-292.md): incubate makes an
Incubator token with its +1/+1 counters and "{2}: Transform this token.",
transforming into a Phyrexian artifact creature as big as the number
incubated; counts read late size it (Chrome Host Seedshark, Sunfall, Brimaz,
Blight of Oreskos, Converter Beast, Norn's Inquisitor, Injector Crocodile,
Bloated Processor, Merciless Repurposing and more). Top 5,000 4,084 → 4,086
executable, 8,255 → 8,257 served rows (the other reports are unchanged).
14,719 passing tests plus one expected failure across 849 files; the browser
drive and a four-seat Practice game (83 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: cluster 293.

**Development checkpoint after 0.61.0: cluster 291 — populate (2026-10-03).**
[The milestone](milestones/edhrec-populate-291.md): populate copies a creature
token its controller controls — a human with several is asked which, an engine
seat copies its biggest — and its riders ride the copy (Rootborn Defenses,
Nesting Dovehawk, Trostani, Selesnya's Voice, Determined Iteration, Druid's
Deliverance, Cayth, Growing Ranks). Top 3,000 2,732 → 2,733 executable, 5,385
→ 5,386 served rows; top 5,000 4,080 → 4,084 and 8,248 → 8,255. 14,709 passing
tests plus one expected failure across 848 files; the browser drive and a
four-seat Practice game (138 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 292.

**Development checkpoint after 0.61.0: cluster 290 — Siege modes
(2026-10-03).** [The milestone](milestones/edhrec-sieges-290.md): a Siege's
chosen static mode applies (Frostcliff Siege's Temur); "a counter is put on a
creature you control" triggers (Hollowmurk Siege); the postcombat main phase
begins with its own triggers and "each of your main phases" fires in both
(Frontier Siege, Ninja Pizza); each death is recorded under its controller for
"a creature died under your control this turn" (Barrensteppe Siege); Struggle
for Project Purity's Brotherhood and Monastery Siege's Khans loot. Top 3,000
2,731 → 2,732 executable, 5,383 → 5,385 served rows; corpus 550 → 551; top
5,000 4,079 → 4,080 and 8,242 → 8,248. 14,698 passing tests plus one expected
failure across 847 files; the browser drive and a four-seat Practice game (98
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 291.

**Development checkpoint after 0.61.0: cluster 289 — modal modes
(2026-10-03).** [The milestone](milestones/edhrec-modes-289.md): single unread
modes that kept modal cards dead are read — Umezawa's Jitte's
equipped-creature pump, Tiller Engine's "Untap that land", Pick Your Poison's
flyer edict, Heartless Act's and Glissa's counter removal (by policy), Tifa's
Limit Break's double and triple, The Spear of Leonidas's Phobos and Oltec
Matterweaver's artifact-token copy; a modal trigger's modes now see their
event (the land, the attacker, the player hit). Top 3,000 2,730 → 2,731
executable, 5,381 → 5,383 served rows; top 5,000 4,072 → 4,079 and 8,232 →
8,242. 14,688 passing tests plus one expected failure across 846 files; the
browser drive and a four-seat Practice game (119 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 290.

**Release 0.61.0 — Coins and Charges (2026-10-03).** [The release
notes](milestones/coins-and-charges-0610.md): clusters 284 (conditions on the
turn's events, and decayed), 285 (cast triggers sized by the spell, and
composite wards), 286 (attack triggers: attacking tokens, pumps and damage),
287 (coin flips) and 288 (Equipment payoffs). Validation: 14,674 passing tests
plus one expected failure across 845 files. All eight browser flows pass;
every cluster's four-seat Practice game passed with zero stalls or validator
refusals. Lint has no errors and one existing hook warning; build and
included-precon checks pass. The coverage comparisons have no card or ability
regressions. The top 5,000 goes from 4,051 to 4,072 executable buckets and
from 8,173 to 8,232 served rows. The fixed top 1,000 has 993/1,000 executable
buckets and 1,819/1,822 served rows; the top 3,000 has 2,730/3,000 and
5,381/5,907; the presets 546/553 and 987/993; the supplied corpus 299/310 and
550/584. Publication status is in release/STATUS-0.61.0.md. Next: clusters
289–293 toward 0.62.0.

**Development checkpoint after 0.60.0: cluster 288 — Equipment payoffs
(2026-10-03).** [The milestone](milestones/edhrec-equipment-288.md): the
equipped creature's payoffs are read — Batterskull returns to hand, Sword of
Body and Mind's Wolf and ten cards milled, Mage Slayer's power to what it
attacks, Wand of Orcus's deathtouch for it and the Zombies, both Andúrils (the
city's blessing; a legendary creature's attacking Spirits), Resurrection Orb's
return at the end step, Komainu's (and Marisi's) goad of the damaged player's
creatures, Mjölnir's tap, stun and damage, Blade of the Bloodchief's Vampire
count and Hexplate Wallbreaker's untapped attackers; "X. If …, Y instead." is
read whole for these conditions. Top 3,000 5,379 → 5,381 served rows; top
5,000 4,071 → 4,072 executable, 8,220 → 8,232 served rows. 14,674 passing
tests plus one expected failure across 845 files; the browser drive and a
four-seat Practice game (99 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: release 0.61.0.

**Development checkpoint after 0.60.0: cluster 287 — coin flips
(2026-10-03).** [The milestone](milestones/edhrec-coin-flips-287.md): the
engine flips coins (`engine/coins.js`): Krark's Thumb doubles the coins of a
flip and keeps a won one, each result is logged first, "If you win/lose the
flip", "for each flip you won" and coins that come up heads read it, and
"Whenever you win a coin flip" / "Whenever a player wins a coin flip" trigger
on each win (The Gold Saucer, Tavern Scoundrel, Krark, the Thumbless, Mirror
March, Okaun, Zndrsplt, Chance Encounter, Sorcerer's Strongbox, Stitch in
Time, Bottle of Suleiman, Crazed Firecat, Mana Crypt, Frenetic Efreet, Molten
Birth, Mijae Djinn, Scoria Wurm, Planar Chaos, Ral Zarek). Top 3,000 5,378 →
5,379 served rows; top 5,000 4,068 → 4,071 executable, 8,214 → 8,220 served
rows. 14,661 passing tests plus one expected failure across 844 files; the
browser drive and a four-seat Practice game (133 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 288.

**Development checkpoint after 0.60.0: cluster 286 — attack triggers:
attacking tokens, pumps and damage (2026-10-03).**
[The milestone](milestones/edhrec-attack-triggers-286.md): attack triggers
make tokens that enter attacking (Brimaz, Parhelion II, Soaring Lightbringer —
"attacking that player" names the defender; otherwise a human chooses), pump
the attacker by a count (Rampaging Brontodon, Muxus, Orcish Siegemaster), deal
a count to any target (Smaug, whose first name now reads as the card itself),
grant double strike to creatures with counters (Chocobo Knights) and pump
another creature (Oliphaunt, Restless Ridgeline); Muxus's entry digs every
Goblin of mana value 5 or less. Top 5,000 4,064 → 4,068 executable, 8,203 →
8,214 served rows (the cards rank past 3,000; the other reports are
unchanged). 14,630 passing tests plus one expected failure across 843 files;
the browser drive and a four-seat Practice game (119 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 287.

**Development checkpoint after 0.60.0: cluster 285 — cast triggers sized by
the spell, and composite wards (2026-10-03).** [The milestone](milestones/edhrec-cast-sized-285.md):
"the mana value of that spell" and the spell's colors size tokens, amass,
pumps and counters (Ovika, Saruman, Skittering Cicada, Ramos); "They gain …"
reaches the tokens or legendary creatures just named (Ovika, Ardbert); Lozhan
never targets a commander; Basim can't be blocked; Sorcerer Class counts the
turn's instants and sorceries; a ward may ask {N} and N life together (Ovika,
Gisa). Top 5,000 4,060 → 4,064 executable, 8,192 → 8,203 served rows (the
cards rank past 3,000; the other reports are unchanged). 14,617 passing tests
plus one expected failure across 842 files; the browser drive and a
four-seat Practice game (59 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 286.

**Development checkpoint after 0.60.0: cluster 284 — conditions on the turn's
events, and decayed (2026-10-03).** [The milestone](milestones/edhrec-turn-conditions-284.md):
each seat's discards, entries and loyalty activations, and the nontoken
creatures that died, are recorded for the turn; intervening "if"s read them
and the board (Jadar, Lunar Convocation, The Chain Veil, Éowyn, Luminarch
Ascension, Scytheclaw Raptor, Tataru Taru, The Raven Man, High Score,
Glimmervoid, Helix Pinnacle, Liliana's Contract), and counts read them
(Gadrak, Gyome). Decayed is enforced: no blocking, and sacrificed at end of
combat after attacking. Top 3,000 2,727 → 2,730 executable, 5,375 → 5,378
served rows; top 5,000 4,051 → 4,060 and 8,173 → 8,192 across 16 cards.
14,607 passing tests plus one expected failure across 841 files; the browser
drive and a four-seat Practice game (110 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: cluster 285.

**Release 0.60.0 — Rooms and Rewards (2026-10-03).** [The release
notes](milestones/rooms-and-rewards-0600.md): clusters 279 (prevention with a
payoff), 280 (abilities granted until end of turn), 281 (Rooms), 282
(abilities that name their own permanent) and 283 (a free cast once each turn,
and convoke from exile). Validation: 14,593 passing tests plus one expected
failure across 840 files. All six browser flows pass; every cluster's
four-seat Practice game passed with zero stalls or validator refusals. Lint
has no errors and one existing hook warning; build and included-precon checks
pass. The coverage comparisons have no card or ability regressions. The fixed
top 1,000 has 993/1,000 executable buckets and 1,819/1,822 served rows; the
top 3,000 has 2,727/3,000 and 5,375/5,907; the presets 546/553 and 987/993;
the supplied corpus 299/310 and 550/584. Publication status is in
release/STATUS-0.60.0.md. Next: clusters 284–288 toward 0.61.0.

**Development checkpoint after 0.59.0: cluster 283 — a free cast once each
turn, and convoke from exile (2026-10-03).** [The milestone](milestones/edhrec-free-casts-283.md):
As Foretold, Darksteel Monolith, Warped Space and One with the Multiverse
give one free cast a turn within their limits (`engine/onceFreeCast.js`),
spent as the spell goes on the stack; the human is asked, engine seats take
it. Hoarding Broodlord and Party Thrasher give spells cast from exile
convoke. Top 3,000 2,726 → 2,727 executable, 5,369 → 5,375 served rows.
14,593 passing tests plus one expected failure across 840 files; the browser
drive and a four-seat Practice game (125 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: release 0.60.0.

**Development checkpoint after 0.59.0: cluster 282 — abilities that name
their own permanent (2026-10-03).** [The milestone](milestones/edhrec-self-refs-282.md):
"Regenerate <name>", "Return <name> to its owner's hand" and "<name> can't be
blocked by creatures with power 2 or less" read the permanent by any name its
text calls it; "Tap it" or "Tap him" after its own grant taps it; "Tap
another untapped creature you control" is a cost; an ability word may begin
with a number; "During your turn, …" is a static condition; a Seedborn-style
untap may be limited to colors. Top 3,000 2,723 → 2,726 executable, 5,359 →
5,369 served rows; presets 986 → 987 served rows. 14,582 passing tests plus
one expected failure across 839 files; the browser drive and a four-seat
Practice game (116 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 283.

**Development checkpoint after 0.59.0: cluster 281 — Rooms (2026-10-03).**
[The milestone](milestones/edhrec-rooms-281.md): a Room permanent has the
characteristics of its unlocked doors (`engine/rooms.js`). Casting a door
unlocks it as the Room enters; any other entry locks both. Its controller
unlocks a locked door as a sorcery for that door's mana cost, a special
action (`engine/roomAction.js`, `UNLOCK_DOOR`, the card menu for the human),
and "When you unlock this door" triggers for that door only. Also:
"Otherwise, …" after a conditional is its other branch, Fractured Realm's
trigger doubling, Dazzling Theater's convoke grant, Forgotten Cellar's
graveyard turn and Inquisitive Glimmer's unlock discount. Top 3,000 2,720 → 2,723
executable, 5,351 → 5,359 served rows. 14,569 passing tests plus one expected
failure across 838 files; the browser drive and a four-seat Practice game
(141 seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 282.

**Development checkpoint after 0.59.0: cluster 280 — abilities granted until
end of turn (2026-10-03).** [The milestone](milestones/edhrec-granted-280.md):
a quoted ability granted for the turn is appended to the permanent's text
under the stamp the cleanup step restores, as backup's are
(`GRANT_TEXT_UNTIL_EOT`), when the quote reads whole: Herd Heirloom, Vorpal
Sword and Hunter's Insight; Not Dead After All's death return creates its
Wicked Role on the returned creature. Top 3,000 2,718 → 2,720 executable,
5,347 → 5,351 served rows. 14,551 passing tests plus one expected failure
across 837 files; the browser drive and a four-seat Practice game (123
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 281.

**Development checkpoint after 0.59.0: cluster 279 — prevention with a payoff
(2026-10-03).** [The milestone](milestones/edhrec-prevention-279.md): a
prevention in the replacement layer may carry a payoff, applied after the
damage in combat and out of it (`engine/preventionRewards.js`): Vigor's
counters, The Mindskinner's mills, Comeuppance's and Deflecting Palm's damage
back (Deflecting Palm's source chosen as it resolves,
`engine/chosenSourceShield.js`), Mutational Advantage's per-permanent
shields, and a prevented-damage event for Selfless Squire. Top 3,000 2,714 →
2,718 executable, 5,341 → 5,347 served rows. 14,541 passing tests plus one
expected failure across 836 files; the new browser drive
(`drive-keywords-279-283.mjs`) and a four-seat Practice game (84 seconds)
pass with zero stalls or validator refusals; coverage has no regressions.
Next: cluster 280.

**Release 0.59.0 — Temptations and Targets (2026-10-03).** [The release
notes](milestones/temptations-and-targets-0590.md): clusters 274 (mana that
remembers how it was spent), 275 (tempting offers of plain effects), 276
(per-opponent targets, and a coverage correction), 277 (X-count targets) and 278
(discard unless, and "When this Class enters"). Validation: 14,526 passing
tests plus one expected failure across 835 files. All thirteen browser flows
pass; every cluster's four-seat Practice game passed with zero stalls or
validator refusals. Lint has no errors and one existing hook warning; build
and included-precon checks pass. The coverage comparisons have no card or
ability regressions beyond cluster 276's two corrected over-claims (There and
Back Again, Grave Researcher). The fixed top 1,000 has 993/1,000 executable
buckets and 1,819/1,822 served rows; the top 3,000 has 2,714/3,000 and
5,341/5,907; the presets 546/553 and 986/993; the supplied corpus 299/310 and
550/584. Publication status is in release/STATUS-0.59.0.md. Next: clusters
279–283 toward 0.60.0.

**Development checkpoint after 0.58.0: cluster 278 — discard unless
(2026-10-03).** [The milestone](milestones/edhrec-discard-unless-278.md):
"discard N cards unless you discard a [type] card" carries its alternative
on the discard (`engine/discardUnless.js`): an engine seat holding a card of
the type discards that one card, and the human's discard picker takes one
card of the type as an answer too (Thirst for Knowledge and Discovery,
Compulsive Research, Tezzeret's +1, Bandit's Talent). Shoreline Looter and
Moon-Circuit Hacker discard on their conditions, the Hacker's through the
optional loot's rung. "When this Class / Siege / Spacecraft enters" triggers
now fire (the entry check's self nouns lacked them). Top 3,000 2,712 →
2,714 executable, 5,339 → 5,341 served rows. 14,526 passing tests plus one
expected failure across 835 files; the browser drive (thirteen flows) and a
four-seat Practice game (161 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: release 0.59.0.

**Development checkpoint after 0.58.0: cluster 277 — X-count targets
(2026-10-03).** [The milestone](milestones/edhrec-x-targets-277.md): a
target count of X is the fixed-target session with the spell's X for its
count (`fixedSpellTargetSpec`), asked once X is paid: board clicks with
Finish Targets for "up to", or the picker with players' faces for Crackle
with Power. The engine seat plans its largest affordable X (no more than its
targets when the count is exact) and aims by action. Pest Infestation,
Crackle with Power, Doppelgang and Silkguard are served; Heliod's
Intervention's modal destroy takes exactly X and its life mode a target
player; Silkguard's "Auras, Equipment, and modified creatures" grant reads
CR 700.9. Top 3,000 2,707 → 2,712 executable, 5,333 → 5,339 served rows.
14,512 passing tests plus one expected failure across 834 files; the
browser drive and a four-seat Practice game (164 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster
278.

**Development checkpoint after 0.58.0: cluster 276 — per-opponent targets
(2026-10-03).** [The milestone](milestones/edhrec-per-opponent-276.md):
"for each opponent, … up to one target … that player controls" is one
fixed-target session whose targets are controlled by different opponents
(`engine/fixedTargets.js`); each target remembers its seat, and one that
changes controller before resolution is illegal. Grasp of Fate and
Bronzebeak Foragers exile until they leave, Riptide Gearhulk tucks third
from the top, Dismantling Wave and The True Scriptures' chapter I destroy,
Hammers of Moradin taps, and Blatant Thievery, In the Darkness Bind Them and
Hideous Taskmaster steal (the Taskmaster's annihilator 1 through its granted
attack trigger). Sepulchral Primordial targets one creature card per
opponent's graveyard and asks a human which to put
(`engine/perOpponentGraveyard.js`). The True Scriptures' other chapters read.
A coverage correction: a trigger stacked for one atom is served only when
every atom is read. Top 3,000 2,706 → 2,707 executable, 5,330 → 5,333 served
rows. 14,493 passing tests plus one expected failure across 833 files; the
browser drive and a four-seat Practice game (156 seconds) pass with zero
stalls or validator refusals; coverage has no other changes. Next: cluster
277.

**Development checkpoint after 0.58.0: cluster 275 — tempting offers
(2026-10-03).** [The milestone](milestones/edhrec-tempting-offers-275.md):
a tempting offer of plain effects (Tempt with Bunnies, Vengeance, Glory and
Reflections) is read as the caster's effect, the opponents' (in their own
words) and the caster's again (`engine/temptingOffers.js`); each opponent
answers in turn order — a human by a yes/no question that survives save and
resume, an engine seat accepting when not ahead of the caster — and the
caster repeats the effect per acceptor. Top 3,000 2,704 → 2,706 executable,
5,328 → 5,330 served rows. 14,463 passing tests plus one expected failure
across 832 files; the browser drive and a four-seat Practice game (141
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 276.

**Development checkpoint after 0.58.0: cluster 274 — mana that remembers
how it was spent (2026-10-03).** [The milestone](milestones/edhrec-spent-mana-274.md):
a mana ability's rider ("When that mana is spent to cast …, copy that
spell", "… scry 1", "… can't be countered", "… gains haste", "… enters with
an additional +1/+1 counter") rides the mana (`engine/spentMana.js`): a
floating lot keeps it, and the payment solver tracks a tapped source with a
rider like a lot, recording it when its mana reaches the spell (and trying
rider options first). The cast narrows the riders to its spell and carries
them out as it goes on the stack (`engine/castRiders.js`): Pyromancer's
Goggles, Primal Wellspring, Path of Ancestry, Cavern of Souls, Delighted
Halfling, Carnelian Orb of Dragonkind, Biophagus, Hall of the Bandit Lord and
Boseiju. Engine cards from Scryfall data carry colour identity. Top 3,000
5,326 → 5,328 served rows. 14,451 passing tests plus one expected failure
across 831 files; the new browser drive (`drive-keywords-274-278.mjs`) and a
four-seat Practice game (156 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 275.

**Release 0.58.0 — Summons and Shields (2026-10-03).** [The release
notes](milestones/summons-and-shields-0580.md): clusters 269 (harness and ∞,
and Springheart Nantuko), 270 ("when you next cast", named saga chapters and
Delay), 271 (protection from card types, and the next-cast instants), 272
(copies: Rings of Brighthearth, Wandering Archaic, Vantress Visions and
Nalfeshnee) and 273 (the summon sagas). Validation: 14,437 passing tests plus
one expected failure across 830 files. All fifteen browser flows pass; every
cluster's four-seat Practice game passed with zero stalls or validator
refusals. Lint has no errors and one existing hook warning; build and
included-precon checks pass. All four coverage comparisons have no card or
ability regressions. The fixed top 1,000 has 993/1,000 executable buckets and
1,819/1,822 served rows; the top 3,000 has 2,704/3,000 and 5,326/5,907; the
presets 546/553 and 986/993; the supplied corpus 299/310 and 550/584.
Publication status is in release/STATUS-0.58.0.md. Next: clusters 274–278
toward 0.59.0.

**Development checkpoint after 0.57.0: cluster 273 — the summon sagas
(2026-10-03).** [The milestone](milestones/edhrec-summons-273.md): Summon:
Bahamut's damage reads "the total mana value of other permanents you
control"; Knights of Round's "indestructible counter on each of them" means
the creatures its mass pump named; Yojimbo taxes attacks against its
controller until their next turn (a seat record lifted as that turn begins)
and counts the opponents with a 4-power creature; Primal Odin keeps a
gained quoted ability on its text while it remains this object
(`engine/gainedText.js`), and "that player loses the game" names the damaged
player. Brynhildr, G.F. Cerberus, Esper Ramuh, Valefor and Anima read too.
Top 3,000 5,320 → 5,326 served rows. 14,437 passing tests plus one expected
failure across 830 files; the browser drive and a four-seat Practice game
(106 seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: release 0.58.0.

**Development checkpoint after 0.57.0: cluster 272 — copies: Rings of
Brighthearth, Wandering Archaic, Vantress Visions and Nalfeshnee
(2026-10-03).** [The milestone](milestones/edhrec-copies-272.md): Rings of
Brighthearth copies any non-mana ability its controller activates for {2}
(an engine seat skips a copy that changes nothing); Wandering Archaic is the
Rhystic tax with a copy as its payoff, the tax request now carrying the
spell; Vantress Visions copies a target ability through the stack-copy rung
and goes on an adventure; a cast trigger reads where its spell was cast from
("from exile"), so Nalfeshnee no longer fires for every spell, and its
permanent copies take haste and the end-step sacrifice. A copy of an "any
target" spell from the cast-trigger rung now asks each copy's targets,
players included. Top 3,000 2,701 → 2,704 executable, 5,316 → 5,320 served
rows. 14,423 passing tests plus one expected failure across 829 files; the
browser drive and a four-seat Practice game (147 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster
273, then release 0.58.0.

**Development checkpoint after 0.57.0: cluster 271 — protection from card
types, and the next-cast instants (2026-10-03).** [The
milestone](milestones/edhrec-protection-types-271.md): a protection quality
may name a card type ("from creatures", "from instants and from sorceries",
"from planeswalkers"), printed or granted by an Equipment, an Aura or an
anthem, and the source's type line decides targeting, blocking and damage
(`engine/protectionTypes.js`); a creature type after "and from" is read too.
Serra's Emissary asks its card type (an engine seat names what its opponents
show, from public zones), and protects its controller's creatures and its
controller: no targeting or enchanting by such sources, their damage
prevented, a nameplate chip. An instant's "When you next cast …" (Galvanic
Iteration, Twinferno) leaves cluster 270's record as it resolves. Top 3,000
2,697 → 2,701 executable, 5,309 → 5,316 served rows; corpus 298 → 299, 548
→ 550. 14,408 passing tests plus one expected failure across 828 files; the
browser drive and a four-seat Practice game (113 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 272.

**Development checkpoint after 0.57.0: cluster 270 — "when you next cast",
named saga chapters, and Delay (2026-10-03).** [The
milestone](milestones/edhrec-next-cast-270.md): "When you next cast an
instant or sorcery spell this turn, copy that spell" (Sword of Wealth and
Power) and Thunderclap Drake's copy per commander cast from the command zone
leave a one-shot record for the turn, used up by the next matching spell its
controller casts, which gets a replicate-shaped copy trigger
(`engine/nextCast.js`); Summon: Fenrir's record gives the next creature spell
an extra +1/+1 counter. A saga chapter's name is dropped before the chapter
is read, and "if you control the creature with the greatest power or tied"
is a condition. Delay exiles the countered spell with three time counters
and suspend. Top 3,000 2,696 → 2,697 executable, 5,303 → 5,309 served rows.
14,391 passing tests plus one expected failure across 827 files; the browser
drive and a four-seat Practice game (86 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: cluster 271.

**Development checkpoint after 0.57.0: cluster 269 — harness and ∞, and
Springheart Nantuko (2026-10-03).** [The
milestone](milestones/edhrec-stones-and-bestow-269.md): The Soul Stone's
harness parses and sets a designation of the permanent (shed by a new
object, kept by save and resume); an "∞ —" ability exists only while
harnessed — the compiler flags it, the trigger matcher and activation check
read the flag, and the event catalog's text scans skip an unharnessed ∞
line, which had fired every upkeep (`engine/harness.js`). "Exile a creature
you control" is a picked cost now, paid like a sacrifice (Food Chain too).
Springheart Nantuko's landfall offers its {1}{G} only while bestowed on its
controller's creature, for a token copy of it; otherwise the Insect.
Top 1,000 1,817 → 1,819 served rows, top 3,000 5,300 → 5,303. 14,377
passing tests plus one expected failure across 826 files; the browser drive
(`drive-keywords-269-273.mjs`) and a four-seat Practice game (171 seconds)
pass with zero stalls or validator refusals; coverage has no regressions.
Next: cluster 270.

**Release 0.57.0 — Hostages and Holdouts (2026-10-02).** [The release
notes](milestones/hostages-and-holdouts-0570.md): clusters 264 (four top-1,000
holdouts), 265 (Tibalt's Trickery and Beseech the Mirror), 266 (X burn,
Electrodominance and four top-3,000 rows), 267 (exile until it leaves, and
linked exiles) and 268 (Time Wipe, Traverse the Outlands, Grapple with the
Past and Liliana's −3). Validation: 14,367 passing tests plus one expected
failure across 825 files. All fifteen browser flows pass; every cluster's
four-seat Practice game passed with zero stalls or validator refusals. Lint
has no errors and one existing hook warning; build and included-precon checks
pass. All four coverage comparisons have no card or ability regressions. The
fixed top 1,000 has 993/1,000 executable buckets and 1,817/1,822 served rows;
the top 3,000 has 2,696/3,000 and 5,300/5,907; the presets 546/553 and
986/993; the supplied corpus 298/310 and 548/584. Publication status is in
release/STATUS-0.57.0.md. Next: clusters 269–273 toward 0.58.0.

**Development checkpoint after 0.56.0: cluster 268 — Time Wipe, Traverse
the Outlands, Grapple with the Past and Liliana's −3 (2026-10-02).** [The
milestone](milestones/edhrec-top-dead-rows-268.md): Time Wipe
(`engine/timeWipe.js`) returns a creature chosen with the spell on the
stack (the human's pick, or an engine seat's best entry creature), then
destroys every creature. Traverse the Outlands reads its X from the
greatest power among its caster's creatures. Grapple with the Past is the
mill-then-pick spell rung with its pick optional (the human is asked first).
Liliana of the Dark Realms' −3 asks the human for the sign; an engine seat
grows its own creature and shrinks anyone else's. Top 3,000 2,693 → 2,696
executable buckets, 5,296 → 5,300 served rows. 14,367 passing tests plus
one expected failure across 825 files; the browser drive and a four-seat
Practice game (124 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: release 0.57.0.

**Development checkpoint after 0.56.0: cluster 267 — exile until it
leaves, and linked exiles (2026-10-02).** [The
milestone](milestones/edhrec-linked-exile-267.md): "exile … until this
enchantment leaves the battlefield" is a duration (CR 610.3a) instead of
part of the target's filter, which had made Banishing Light and Sheltered
by Ghosts exile for good. An exile by a permanent stamps the card with its
exiling object (`engine/linkedExile.js`); the card returns under its
owner's control as that object leaves, and nothing is exiled if it left
first. Skyclave Apparition's Illusion and Oblivion Ring's and Journey to
Nowhere's returns read "the exiled card" off the stamp; Hostage Taker's
controller may cast the hostage with any mana. "With mana value N or less"
is target vocabulary now (binding Abrupt Decay too), and the practice
seat's instant removal aims only where its spell's filter allows. Top
3,000 2,691 → 2,693 executable buckets, 5,292 → 5,296 served rows. 14,351
passing tests plus one expected failure across 824 files; the browser drive
and a four-seat Practice game (139 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: cluster 268.

**Development checkpoint after 0.56.0: cluster 266 — X burn,
Electrodominance and four top-3,000 rows (2026-10-02).** [The
milestone](milestones/edhrec-top-dead-rows-266.md): a spell's own X dealt
to any target (Blaze) is read off the cast and announced in the damage
zone, so it reaches players too; Electrodominance deals it, then opens the
hand's free-cast window capped at X. Brainsurge rides Brainstorm's entry
with four drawn. Giver of Runes offers colorless beside the five colors,
and protection from colorless now blocks colorless sources; "another
target creature you control gains …" is no longer refused by the mass-grant
template. Mishra's Bauble shows its activator the top card privately
(`engine/peekTop.js`). Thassa, Deep-Dwelling blinks at the end step, an
engine seat choosing its best entry creature or none
(`engine/blinkChoice.js`). Top 3,000 2,687 → 2,691 executable buckets,
5,287 → 5,292 served rows. 14,333 passing tests plus one expected failure
across 823 files; the browser drive and a four-seat Practice game (207
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 267.

**Development checkpoint after 0.56.0: cluster 265 — Tibalt's Trickery
and Beseech the Mirror (2026-10-02).** [The
milestone](milestones/edhrec-trickery-and-mirror-265.md): Tibalt's
Trickery (`engine/trickery.js`) counters, mills one to three at random,
then runs cascade's walk for the countered spell's controller, skipping
lands and the spell's name; that player's free-cast window, the uncast cards
to the bottom, the Trickery filed for its caster (`finishController`).
Beseech the Mirror (`engine/beseech.js`) is picked with the spell on the
stack (the human from their library, an engine seat by policy), exiled face
down and never named, then cast free from the window when bargained with
mana value 4 or less, or put into the hand (`handIfUncast`). Top 1,000
991 → 993 executable buckets, 1,815 → 1,817 served rows. 14,310 passing
tests plus one expected failure across 822 files; the browser drive and a
four-seat Practice game (128 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 266.

**Development checkpoint after 0.56.0: cluster 264 — four top-1,000
holdouts (2026-10-02).** [The
milestone](milestones/edhrec-top-thousand-264.md): Buster Sword draws and
opens the hand's free-cast window capped by the combat damage (the
event's amount); Saw in Half reads its own destroy's casualty ledger, so
only a creature that died gives its controller two token copies at half its
last-known power and toughness, rounded up (HALF_COPIES_IF_DIED); Sword of
Hearth and Home's blink of a creature its controller owns is a search rider
(the human clicks it or none, an engine seat blinks its best entry
creature); Hydroelectric Specimen's entry takes the change-the-target rung
with the source as the one new target, and a stack click is checked against
the stack item. Top 1,000 989 → 991 executable buckets, 1,811 → 1,815
served rows. 14,300 passing tests plus one expected failure across 821
files; the browser drive (`drive-keywords-264-268.mjs`) and a four-seat
Practice game (102 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 265.

**Release 0.56.0 — Robots and Recursion (2026-10-02).** [The release
notes](milestones/robots-and-recursion-0560.md): clusters 259 (assist and
cipher), 260 (More Than Meets the Eye, living metal and convert), 261
(graveyard cast permissions), 262 (any-color mana and casting from the top)
and 263 (attachments and Yawgmoth's Will). Validation: 14,282 passing tests
plus one expected failure across 820 files. All five browser flows pass; every
cluster's four-seat Practice game passed with zero stalls or validator
refusals. Lint has no errors and one existing hook warning; build and
included-precon checks pass. All four coverage comparisons have no card or
ability regressions. The fixed top 1,000 has 989/1,000 executable buckets and
1,811/1,822 served rows; the top 3,000 has 2,683/3,000 and 5,281/5,907; the
presets 546/553 and 986/993; the supplied corpus 298/310 and 548/584.
Publication status is in release/STATUS-0.56.0.md. Next: clusters 264–268
toward 0.57.0.

**Development checkpoint after 0.55.0: cluster 263 — attachments and
Yawgmoth's Will (2026-10-02).** [The
milestone](milestones/edhrec-attach-and-will-263.md): "Attach target Aura
or Equipment you control to target creature you control" (Codsworth;
Brass Squire's Equipment only) is one ability with two sequenced targets,
re-checked as it resolves (ATTACH_TO_TARGET); Silver Shroud Costume's
"this Equipment" entry attach is read with its shroud for the creature;
Yawgmoth's Will grants the turn's unlimited graveyard permission with lands
and a turn exile for its caster's graveyard (graveyardReplacementCore.js
reads it beside Rest in Peace) — the Will and every recast spell are
exiled. Top 3,000 2,681 → 2,683 executable buckets, 5,276 → 5,281 served
rows. 14,282 passing tests plus one expected failure across 820 files; the
browser drive and a four-seat Practice game (145 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: release
0.56.0.

**Development checkpoint after 0.55.0: cluster 262 — any-color mana and
casting from the top (2026-10-02).** [The
milestone](milestones/edhrec-mana-and-top-permissions-262.md): the mana
solver reads Chromatic Orrery's (the payer's) and Mycosynth Lattice's (any
board's) "spend mana as though it were mana of any color"
(`engine/manaSpendingPermission.js`), and the human's solver now gets every
opponent's board; Crystal Skull's historic lands and spells and Augur of
Autumn's coven-gated creature spells come from the top of the library
(libraryCastingShape.js, triggers.js canPlayLandsFromTop with the card).
Top 3,000 5,272 → 5,276 served rows. 14,273 passing tests plus one
expected failure across 819 files; the browser drive and a four-seat
Practice game (192 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 263.

**Development checkpoint after 0.55.0: cluster 261 — graveyard cast
permissions (2026-10-02).** [The
milestone](milestones/edhrec-graveyard-permissions-261.md): Muldrotha's,
Lurrus's, Rivaz's and Exploration Broodship's printed permissions and
Chainer's turn permission are graveyard cast options for the card's own
cost (`engine/graveyardPermissions.js`), counted per source per turn on its
controller's turn (Muldrotha per permanent type; Broodship's land
sacrifice as an additional cost). The option id is the use key, so it
reads through mirrored views; the cast spends it (castPayment.js).
Muldrotha's land is one land a turn from the graveyard on every land-play
path. Top 3,000 2,678 → 2,681 executable buckets, 5,267 → 5,272 served
rows. 14,264 passing tests plus one expected failure across 818 files; the
browser drive and a four-seat Practice game (129 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster
262.

**Development checkpoint after 0.55.0: cluster 260 — More Than Meets the
Eye, living metal and convert (2026-10-02).** [The
milestone](milestones/edhrec-living-metal-260.md): the Transformers' "More
Than Meets the Eye {cost}" casts the converted back face from the hand
(`engine/convert.js`, disturb's pattern: the face with the front's mana
value, stamped `castConverted`) — the cast dialog, model seats and the
practice AI all offer it; "Living metal" makes the Vehicle a creature on its
controller's turn only (statics.js); "convert" compiles to transform, with
Flamewar's, Jetfire's and Optimus Prime's forms. Megatron, Tyrant's "Your
opponents can't cast spells during combat" is a cast lock. The coverage
report counts a converted cast as reaching the back face. 5 of 13 cards
execute (3 before), 42 of 63 rows served. 14,257 passing tests plus one
expected failure across 817 files; the browser drive and a four-seat
Practice game (104 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 261.

**Development checkpoint after 0.55.0: cluster 259 — assist and cipher
(2026-10-02).** [The milestone](milestones/edhrec-assist-cipher-259.md):
assist is read as a way to pay that no one is asked about (every other
player is an opponent, and no engine seat helps one), and "your team" is
you. Cipher (`engine/cipher.js`) exiles the resolving card encoded on a
creature its controller controls — the human picks or declines, an engine
seat picks its likeliest attacker — and that creature's combat damage to a
player lets its controller cast a free copy through the resolution-cast
window. Hands of Binding's "That creature doesn't untap" is read. 12 of 16
assist (4 before) and 11 of 15 cipher (3) cards execute. 14,250 passing
tests plus one expected failure across 816 files; the new browser drive
(`drive-keywords-259-263.mjs`) and a four-seat Practice game (91 seconds)
pass with zero stalls or validator refusals; coverage has no regressions.
Next: cluster 260.

**Release 0.55.0 — Clashes and Convergence (2026-10-02).** [The release
notes](milestones/clashes-and-convergence-0550.md): clusters 254 (afterlife,
surge and spectacle), 255 (converge and ingest), 256 (clash), 257 (escalate
and tribute) and 258 (awaken). Validation: 14,237 passing tests plus one
expected failure across 815 files. All six browser flows pass; every cluster's
four-seat Practice game passed with zero stalls or validator refusals. Lint
has no errors and one existing hook warning; build and included-precon checks
pass. All four coverage comparisons have no card or ability regressions. The
fixed top 1,000 has 989/1,000 executable buckets and 1,811/1,822 served rows;
the top 3,000 has 2,678/3,000 and 5,267/5,907; the presets 546/553 and
986/993; the supplied corpus 298/310 and 548/584. Publication status is in
release/STATUS-0.55.0.md. Next: clusters 259–263 toward 0.56.0.

**Development checkpoint after 0.54.0: cluster 258 — awaken
(2026-10-02).** [The milestone](milestones/edhrec-awaken-258.md): awaken is
an alternative cost (`engine/awaken.js`) offered while the caster controls
a land to target; the human picks the land as the spell is cast, an engine
seat names it or its policy picks an untapped basic, and the payment spares
it. After the spell's own instructions, the land gets its counters and
becomes a 0/0 Elemental creature with haste that's still a land (the
earthbend stamp without its return, "Awakened" on the card). The land is
one of the spell's targets (CR 608.2b): with it still legal the spell
resolves; a spell whose only target was the land is countered without it.
Encircling Fissure's targeted prevention is read; an instant's or
sorcery's "Whenever … this turn" sentence (Ondu Rising) is refused instead
of counted as a printed trigger. 14 of 15 awaken cards execute (none
before). 14,237 passing tests plus one expected failure across 815 files;
the browser drive and a four-seat Practice game (101 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next:
release 0.55.0.

**Development checkpoint after 0.54.0: cluster 257 — escalate and tribute
(2026-10-02).** [The milestone](milestones/edhrec-escalate-tribute-257.md):
escalate gains "Choose one or both —", the discard form charged per extra
mode, a targeted wheel mode, "target opponent or planeswalker" damage
aimed as the spell is cast, and Savage Alliance's player-targeted grant
and damage. The practice seat's modal casts now name the modes it chose
(its mode-0 price check had overwritten them). Tribute is an entry
choice in two halves (`engine/tribute.js`): the controller names the
opponent (an engine seat, the next in turn order), who pays or declines
(a human is asked; an engine seat pays to stop a costly unpaid trigger,
four counters at most); "if tribute wasn't paid" reads the permanent's
record. 7 of 9 escalate (2 before) and 10 of 11 tribute (1) cards
execute. 14,227 passing tests plus one expected failure across 814 files;
the browser drive and a four-seat Practice game (124 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next:
cluster 258.

**Development checkpoint after 0.54.0: cluster 256 — clash
(2026-10-02).** [The milestone](milestones/edhrec-clash-256.md): a clash
is one instruction (`engine/clash.js`): the opponent is the one the text
names, else the next live opponent in turn order; both top cards are
revealed and logged with their mana values; a human keeps or bottoms
their card from a prompt the rest of the effect waits on, and an engine
seat keeps what it could use soon. "If you win, …" is checked as it is
carried out, after the clash (`lastClash`); a spell that returns itself
("return Research the Deep to its owner's hand") goes to its owner's hand
once it resolves; "Whenever you win a clash" triggers (Marvo, Deep
Operative, which clashes with the defending player). Revive the Fallen's
graveyard return is refused instead of read as a battlefield bounce. 13 of
29 clash cards execute (2 before). 14,214 passing tests plus one expected
failure across 813 files; the browser drive and a four-seat Practice game
(104 seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 257.

**Development checkpoint after 0.54.0: cluster 255 — converge and ingest
(2026-10-02).** [The milestone](milestones/edhrec-converge-ingest-255.md):
converge's "the number of colors of mana spent to cast this spell" is an X
(`colorsSpent`) bound to every X of its instruction — draws, life, a
targeted discard, tokens per color, damage and counters; a permanent keeps
the count (`convergeColors`) for its entry triggers. The "Converge —"
ability word is dropped before a spell's text is read (Together as One had
lost its draw), colors-bounded targets are refused instead of aimed at
anything, and Glinting Creeper's two counters per color are seeded.
Ingest compiles to its combat-damage trigger. 17 of 28 converge (4 before)
and 9 of 9 ingest (4) cards execute. 14,207 passing tests plus one
expected failure across 812 files; the browser drive and a four-seat
Practice game (111 seconds) pass with zero stalls or validator refusals;
coverage has no regressions (now compared by unserved rows; top 3,000
2,677 → 2,678). Next: cluster 256.

**Development checkpoint after 0.54.0: cluster 254 — afterlife, surge and
spectacle (2026-10-02).** [The
milestone](milestones/edhrec-afterlife-surge-254.md): afterlife compiles
to its death trigger (1/1 white and black flying Spirits); surge (another
spell cast this turn) and spectacle (an opponent lost life this turn) are
alternative costs offered only while their condition holds — the cast
dialog, model seats, the validator and the practice AI — with `surged` /
`spectacled` stamps for their "cost was paid" riders (engine/surge.js).
"Other creatures you control get …" now excludes the source. 11 of 11
afterlife (3 before), 10 of 11 surge (2) and 7 of 11 spectacle (6) cards
execute. 14,197 passing tests plus one expected failure across 811 files;
the browser drive and a four-seat Practice game (109 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next:
cluster 255.

**Release 0.54.0 — Maps and Manacles (2026-10-02).** [The release
notes](milestones/maps-and-manacles-0540.md): clusters 249 (explore), 250
(bloodthirst, bolster and support), 251 (the Aura locks), 252 (bushido,
flanking and renown) and 253 (exert, unleash and scavenge). Validation: 14,184
passing tests plus one expected failure across 810 files. All eight browser
flows pass; every cluster's four-seat Practice game passed with zero stalls or
validator refusals. Lint has no errors and one existing hook warning; build
and included-precon checks pass. All four coverage comparisons have no card or
ability regressions. The fixed top 1,000 has 989/1,000 executable buckets and
1,811/1,822 served rows; the top 3,000 has 2,677/3,000 and 5,269/5,910; the
presets 546/553 and 986/993; the supplied corpus 298/310 and 548/584.
Publication status is in release/STATUS-0.54.0.md. Next: clusters 254–258
toward 0.55.0.

**Development checkpoint after 0.53.0: cluster 253 — exert, unleash and
scavenge (2026-10-02).** [The
milestone](milestones/edhrec-exert-unleash-scavenge-253.md): the plain
exert ("You may exert this creature as it attacks. When you do, …", named
and bare forms) compiles to Combat Celebrant's gate, its "it" the exerted
creature; exerting raises a "whenever you exert a creature" event, and the
practice seat takes a payoff it has. Unleash is an entry choice on riot's
plumbing (a human is asked "unleash?", an engine seat unleashes) with
"can't block" while countered; scavenge is a sorcery-speed graveyard
activation putting the card's own power in counters on a target creature.
36 of 36 exert (11 before), 12 of 14 unleash (2) and 14 of 14 scavenge (2)
cards execute. 14,184 passing tests plus one expected failure across 810
files; the browser drive and a four-seat Practice game (196 seconds) pass
with zero stalls or validator refusals; coverage has no regressions. Next:
release 0.54.0.

**Development checkpoint after 0.53.0: cluster 252 — bushido, flanking
and renown (2026-10-02).** [The
milestone](milestones/edhrec-combat-keywords-252.md): bushido is one
trigger on the creature's block and its becoming blocked; each blocker's
block event is now observed by the attacker it blocks, so flanking gives
each blocker without flanking -1/-1 and Acolyte of the Inferno damages each
blocker; renown's combat-damage trigger puts its counters on the creature
and marks it renowned, with "becomes renowned" triggers, "if it's
renowned" conditions and "as long as this creature is renowned" statics.
35 of 37 bushido (10 before), 27 of 29 flanking (10) and 20 of 20 renown
(3) cards execute. 14,170 passing tests plus one expected failure across
809 files; the browser drive and a four-seat Practice game (98 seconds)
pass with zero stalls or validator refusals; coverage has no regressions.
Next: cluster 253.

**Development checkpoint after 0.53.0: cluster 251 — the Aura locks
(2026-10-02).** [The milestone](milestones/edhrec-host-locks-251.md):
"Enchanted creature/permanent can't attack or block", "can't attack", "can't
block", "…and its activated abilities can't be activated" (with "unless
they're mana abilities" and "with {T} in their costs") and "doesn't untap
during its controller's untap step" (with its counter and monarch
conditions) are enforced on the Aura's host by the statics scan: combat,
every activation boundary, the mana solver and the untap step. Also read:
"Exile enchanted creature" (after a sacrificed Aura, its last host),
"Return this Aura to its owner's hand", "sacrifice this Aura" and the
upkeep "sacrifice this Aura unless you pay". The practice AI puts a lock on
an opponent's best creature and holds it otherwise. The lock lists go from
8/37, 2/8, 3/10, 2/9 and 28/54 executing cards to 32/37, 8/8, 9/10, 9/9 and
49/54. 14,158 passing tests plus one expected failure across 808 files; the
browser drive and a four-seat Practice game (120 seconds) pass with zero
stalls or validator refusals; coverage has no regressions (the corpus
gains a row). Next: cluster 252.

**Development checkpoint after 0.53.0: cluster 250 — bloodthirst, bolster
and support (2026-10-02).** [The
milestone](milestones/edhrec-bloodthirst-bolster-support-250.md):
bloodthirst's counters are added as the creature enters, from the turn's
record of damage to opponents (N if any, X for all of it), with Bloodlord
of Vaasgoth's granted bloodthirst on the spell. Bolster puts its counters
on the controller's least-toughness creature, chosen as it happens: a
human picks among tied creatures, and what follows waits for the answer.
Support is a multi-target counter on up to N other creatures; a support
spell's untargeted rest follows its counters. Also read: Skarrgan
Firebird's damage condition, the self "can't be blocked by smaller
creatures", Rabble-Rouser's attacker pump, Gristleback's life, Generous
Patron's trigger, and the "with a +1/+1 counter on it" mass untap, grant
and counters. 19 of 23 bloodthirst (0 before), 21 of 24 bolster (2) and 15
of 19 support (2) cards execute. 14,148 passing tests plus one expected
failure across 807 files; the browser drive and a four-seat Practice game
(149 seconds) pass with zero stalls or validator refusals; coverage has no
regressions (top 1,000 988 → 989, top 3,000 2,675 → 2,677). Next: cluster
251.

**Development checkpoint after 0.53.0: cluster 249 — explore
(2026-10-02).** [The milestone](milestones/edhrec-explore-249.md): one
explore is one engine step — the top card revealed, a land to the hand,
otherwise a +1/+1 counter and the controller's choice to keep the card on
top or put it into the graveyard (a human is asked by name; an engine seat
keeps a card it could cast soon). Read: "it/this creature/<name> explores"
with its repeats, "target creature you control explores", "each Merfolk
creature you control explores", Topography Tracker's doubling, Twists and
Turns' scry first, and "Whenever a creature you control explores" with its
land and nonland forms. The Map token is predefined. 47 of 53 explore cards
(6 before) and 8 of 12 Map cards (1) execute. 14,130 passing tests plus one
expected failure across 806 files; the browser drive and a four-seat
Practice game (163 seconds) pass with zero stalls or validator refusals;
coverage has no regressions (top 3,000 2,674 → 2,675). Next: cluster 250.

**Release 0.53.0 — Prototypes and Prowlers (2026-10-02).** [The release
notes](milestones/prototypes-and-prowlers-0530.md): clusters 244
(prototype), 245 (emerge), 246 (prowl and freerunning), 247 (sunburst) and
248 (bloodrush and cleave). Validation: 14,122 passing tests plus one
expected failure across 805 files. All six browser flows pass; every
cluster's four-seat Practice game passed with zero stalls or validator
refusals. Lint has no errors and one existing hook warning; build and
included-precon checks pass. All four coverage comparisons have no card or
ability regressions. The fixed top 1,000 has 988/1,000 executable buckets
and 1,811/1,822 served rows; the top 3,000 has 2,674/3,000 and 5,267/5,910;
the presets 546/553 and 986/993; the supplied corpus 298/310 and 547/584.
Publication status is in release/STATUS-0.53.0.md. Next: clusters 249–253
toward 0.54.0.

**Development checkpoint after 0.52.0: cluster 248 — bloodrush and cleave
(2026-10-02).** [The milestone](milestones/edhrec-bloodrush-cleave-248.md):
bloodrush's pump-and-grant, land-sized and graveyard-return shapes are read,
every bloodrush is a hand activation aimed at an attacking creature, and the
practice AI uses it once blockers are declared; a cleave card reads as
printed without its brackets and, cast for its cleave cost, as the card
without the bracketed words (swapped in before its targets). Also read: a
keyword in a count (Winged Portent), a trailing X definition (Lantern
Flare), Wash Away's not-from-hand counter. 13 of 13 bloodrush cards (1
before) and 9 of 12 cleave cards (0) execute. 14,122 passing tests plus one
expected failure across 805 files; the browser drive and a four-seat
Practice game (162 seconds) pass with zero stalls or validator refusals;
coverage has no regressions (top 3,000 2,667 → 2,674). Next: release 0.53.0.

**Development checkpoint after 0.52.0: cluster 247 — sunburst
(2026-10-02).** [The milestone](milestones/edhrec-sunburst-247.md): the
cast paths stamp the colors of mana a payment spent, and the entry seeder
gives a sunburst (or converge) permanent one +1/+1 or charge counter per
color for a cast entry only — the seeder used to give exactly one on every
entry. Arcbound Wanderer's Modular—Sunburst, Clearwater Goblet's life gain,
Opaline Bracers' counter-sized pump, Suncrusher's return to hand,
Heliophial's counter-sized damage and Lunar Avenger's keyword choice (an
activated ability may now carry a resolution choice) are served. 15 of the
16 cards execute (9 before). 14,110 passing tests plus one expected failure
across 804 files; the browser drive and a four-seat Practice game (215
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 248.

**Development checkpoint after 0.52.0: cluster 246 — prowl and
freerunning (2026-10-02).** [The milestone](milestones/edhrec-prowl-freerunning-246.md):
the turn's combat-damage ledger records each hit's controller, creature
types and commander flag; prowl (a source sharing the spell's creature
types) and freerunning (an Assassin or a commander) are alternative costs
asked while that damage allows them, and their stamps drive the riders
(Latchkey Faerie's draw, Notorious Throng's extra turn). Also served:
Throng's damage-sized tokens, Chain Assassination's death check, Overpowering
Attack's untap and main-phase combat, Viewpoint Synchronization's land split
and Auntie's Snitch's graveyard return ("a Goblin or Rogue" watches either).
A trigger paying for other spells is no longer misfiled as a way to cast
(Gwenom). 16 of the 22 cards execute (4 before). 14,102 passing tests plus
one expected failure across 803 files; the browser drive and a four-seat
Practice game (185 seconds) pass with zero stalls or validator refusals;
coverage has no regressions (top 3,000 2,666 → 2,667). Next: cluster 247.

**Development checkpoint after 0.52.0: cluster 245 — emerge
(2026-10-02).** [The milestone](milestones/edhrec-emerge-245.md): emerge
(and Crabomination's from-artifact, and Herigast's grant) is an alternative
cost asked at cast; the sacrifice is picked with the other cast costs and
its mana value comes off the generic mana only, and the emerged spell
carries its sacrifice's record to the permanent (Adipose Offspring). The
cards' cast triggers run: counted-target taps and stuns, a library tuck,
Herigast's hand exile, Mindbender's two picks, the non-Dinosaur bounce,
Behemoth's entered-this-turn hexproof. 14 of the 15 cards execute (6
before). 14,090 passing tests plus one expected failure across 802 files;
the browser drive and a four-seat Practice game (67 seconds) pass with zero
stalls or validator refusals; coverage has no regressions (top 3,000
2,664 → 2,666). Next: cluster 246.

**Development checkpoint after 0.52.0: cluster 244 — prototype
(2026-10-02).** [The milestone](milestones/edhrec-prototype-244.md): a
card's "Prototype {cost} — P/T" is asked at cast like warp (the practice
AI takes it when the full cost is out of reach); the prototyped spell and
permanent have the prototype's mana cost, color, mana value and size, and
in every other zone it is the printed card again (restorePrototype in the
face restores). 8 of the 19 cards execute, as before; their served rows
went from 18 of 45 to 19 of 27. 14,078 passing tests plus one expected
failure across 801 files; the browser drive and a four-seat Practice game
(82 seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 245.

**Release 0.52.0 — Secrets and Sacrifices (2026-10-02).** [The release
notes](milestones/secrets-and-sacrifices-0520.md): clusters 239 (hideaway),
240 (gift's remaining forms), 241 (control Auras), 242 (harmonize and
mayhem) and 243 (casualty and conspire). Validation: 14,070 passing
tests plus one expected failure across 800 files. All five browser
flows pass; every cluster's four-seat Practice game passed with zero stalls
or validator refusals. Lint has no errors and one existing hook warning; build and
included-precon checks pass. All four coverage comparisons have no card or
ability regressions. The fixed top 1,000 has 988/1,000 executable
buckets and 1,811/1,822 served rows; the top 3,000 has 2,664/3,000 and
5,264/5,911; the presets 546/553 and 986/993; the supplied corpus
298/310 and 547/584. Publication status is in
release/STATUS-0.52.0.md. Next: clusters 244–248 toward 0.53.0.

**Development checkpoint after 0.51.0: cluster 243 — casualty and conspire
(2026-10-02).** [The milestone](milestones/edhrec-casualty-conspire-243.md):
casualty N and conspire are optional additional costs (bargain's choice):
a creature with power N or greater sacrificed, or two untapped creatures
sharing a color with the spell tapped; a cast that paid one puts "When you
do, copy this spell" on the stack above it (the replicate shape), the copy
may take a new target, and the practice AI pays casualty with a small
creature and conspires after its combat. The keyword lines no longer keep
the spells from compiling (19 of the 26 cards execute, 1 before). 14,070
passing tests plus one expected failure across 800 files; the browser drive
and a four-seat Practice game (116 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: release 0.52.0.

**Development checkpoint after 0.51.0: cluster 242 — harmonize and mayhem
(2026-10-02).** [The milestone](milestones/edhrec-harmonize-mayhem-242.md):
a discarded card remembers the turn in its graveyard, and for that turn it
can be cast by its mayhem cost (Electro's Bolt, Chameleon) or, for Oscorp
Industries, played as the land drop; harmonize casts the card from the
graveyard for its harmonize cost and exiles it, the payment tapping the
smallest creature whose power makes it payable when mana alone is short
(Nature's Rhythm with X, Wild Ride). 14,063 passing tests plus one expected
failure across 799 files; the browser drive and a four-seat Practice game
(94 seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 243 (casualty and conspire), then release 0.52.0.

**Development checkpoint after 0.51.0: cluster 241 — control Auras
(2026-10-02).** [The milestone](milestones/edhrec-control-auras-241.md):
"You control enchanted creature / permanent / artifact / land / …" now
takes the permanent (Control Magic, Mind Control, Treachery, Confiscate,
Annex, Steal Artifact, a bestowed Hypnotic Siren) through a state-based
sweep, linked to the Aura: it goes home when the Aura leaves, changes sides
or stops enchanting it; the later of two Auras wins; another running
control effect is left to end first; the practice AI aims a control Aura
at an opponent's best permanent. 14,055 passing tests plus one expected
failure across 798 files; the browser drive and a four-seat Practice game
(116 seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 242 (harmonize and mayhem).

**Development checkpoint after 0.51.0: cluster 240 — gift, the remaining
forms (2026-10-02).** [The milestone](milestones/edhrec-gift-240.md): "If
the gift wasn't promised" sentences apply to unpromised casts (Nocturnal
Hunger, Parting Gust's end-step return, Kitnap's stun counters); a
permanent's gift is asked at cast, delivered by an "enters" trigger, and
gates its own "if the gift was promised" triggers (Scrapshooter, Starforged
Sword, Octomancer's Octopus); Bilbo's Gambit locks every player; Wildfire
Howl's promised form is read whole. Fixed for every card: a second trigger
on the same event was dropped when its sibling resolved on the spot, and
an Equipment's own entry trigger never fired. 14,044 passing tests plus one
expected failure across 797 files; the browser drive and a four-seat
Practice game (158 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 241 (control Auras).

**Development checkpoint after 0.51.0: cluster 239 — hideaway
(2026-10-02).** [The milestone](milestones/edhrec-hideaway-239.md): the
hidden card is exiled face down, seen only by the seat that hid it and
named by no log line until it is played; Windbrisk Heights, Shelldock
Isle, Howltooth Hollow and Clive's Hideaway read their conditions; Watcher
for Tomorrow returns its card to hand, Evercoat Ursine hides two and plays
one, Smuggler's Buggy casts its card on combat damage and returns to hand,
and Rabble Rousing, Collector's Cage and Wiretapping (whose draw-step
trigger never fired before) play theirs. 14,034 passing tests plus one
expected failure across 796 files; the browser drive and a four-seat
Practice game (168 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 240 (gift's remaining forms).

**Release 0.51.0 — Peeks and Pauses (2026-10-01).** [The release
notes](milestones/peeks-and-pauses-0510.md): a UI/UX and QOL release with
no new rules clusters — a one-row combat bar with one primary action per
step and Space/Escape shortcuts; a View battlefield peek from every choice
dialog; the hover zoom in every dialog, and a guard so it never sticks;
stops on any step of an opponent's turn; AI seats that pass windows they
have nothing to do in without a model call, behind a poker face that keeps
their timing and log identical to a real decision; keyword, summoning
sickness and live P/T indicators on battlefield creatures; lanes that fit
their board; and a header that fits. Validation: 14,018 passing tests
plus one expected failure across 795 files. Every new browser flow
passes, and the four-seat Practice games passed with zero stalls or
validator refusals. Lint has no errors and one existing hook warning; build and
included-precon checks pass. All four coverage comparisons are unchanged:
the fixed top 1,000 has 988/1,000 executable buckets and
1,808/1,822 served rows; the top 3,000 has 2,663/3,000 and
5,259/5,911; the presets 546/553 and 986/993; the supplied corpus
298/310 and 547/584. Publication status is in
release/STATUS-0.51.0.md. Next: clusters 239–243 toward 0.52.0.

**Release 0.50.0 — Emblems and Evidence (2026-10-01).** [The release
notes](milestones/emblems-and-evidence-0500.md): clusters 234 (emblem
triggers), 235 (emblem statics), 236 (saddle), 237 (suspect) and 238
(collect evidence). Validation: 13,566 passing tests plus one expected
failure across 765 files. All five browser flows pass; every cluster's
four-seat Practice game passed with zero stalls or validator refusals. Lint
has no errors and two existing hook warnings; build and included-precon
checks pass. All four coverage comparisons have no card or ability
regressions. The fixed top 1,000 has 988/1,000 executable
buckets and 1,808/1,822 served rows; the top 3,000 has 2,663/3,000 and
5,259/5,911; the presets 546/553 and 986/993; the supplied corpus
298/310 and 547/584. Publication status is in
release/STATUS-0.50.0.md. Next: clusters 239–243 toward 0.51.0.

**Development checkpoint after 0.49.0: cluster 238 — collect evidence
(2026-10-01).** [The milestone](milestones/edhrec-evidence-238.md):
"Collect evidence N" is paid by mana value like crew by power, as an
activation cost, as a spell's optional additional cost (stamping "if
evidence was collected" for the spell and its permanent), and as a
trigger's "you may collect evidence N. If you do"; "Whenever you collect
evidence" fires for every collection. Cryptex is no longer a free mana
source. 13,566 passing tests plus one expected failure across 765 files;
the browser drive and a four-seat Practice game (163 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next:
release 0.50.0.

**Development checkpoint after 0.49.0: cluster 237 — suspect
(2026-09-30).** [The milestone](milestones/edhrec-suspect-237.md): a
suspected creature has menace and can't block until it leaves or an effect
ends the suspicion; "suspect it / target creature / enchanted creature",
"no longer suspected", Agrus Kos's and Repeat Offender's branches, Nelly
Borca's goad, Rubblebelt Braggart and "sacrifice a suspected creature" are
served, and the table marks a suspected creature. The practice AI now aims
helpful counters and doubling at its own side. 13,552 passing tests plus
one expected failure across 764 files; the browser drive and a four-seat
Practice game (112 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 238 (collect evidence).

**Development checkpoint after 0.49.0: cluster 236 — saddle
(2026-09-30).** [The milestone](milestones/edhrec-saddle-236.md): Saddle N
is a sorcery-speed tap of other creatures with total power N that marks
the Mount saddled for the turn, remembering who saddled it; "attacks while
saddled" triggers only for a saddled Mount; the practice AI saddles before
combat; a saddled Mount shows a badge. All 30 saddle Mounts now execute.
13,537 passing tests plus one expected failure across 763 files; the
browser drive and a four-seat Practice game (87 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster
237 (suspect), then 238 (collect evidence).

**Development checkpoint after 0.49.0: cluster 235 — emblem statics
(2026-09-30).** [The milestone](milestones/edhrec-emblemstatics-235.md): an
emblem's anthem, lord, base power and toughness, no-maximum-hand-size and
free-cast lines now apply, read by the same statics, hand-size and free-cast
readers as a permanent's (Vivien Reid, Kaito, The Capitoline Triad, Wrenn
and Seven, Tamiyo, Field Researcher). Wrenn and Seven no longer lifts the
hand limit before her ultimate, and a mass "return all … cards from your
graveyard to your hand" returns every card. 13,525 passing tests plus one
expected failure across 762 files; the browser drive and a four-seat
Practice game (78 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 236.

**Development checkpoint after 0.49.0: cluster 234 — emblem triggers
(2026-09-30).** [The milestone](milestones/edhrec-emblems-234.md): an emblem's
trigger now compiles for every shape the event bus delivers to an emblem
(steps, typed casts, enters, draws, life gain), so 19 more walkers' ultimates
work; a spell granted haste keeps it as a creature, and the practice AI takes
emblem ultimates. 13,509 passing tests plus one expected failure across 761
files; the browser drive and a four-seat Practice game (120 seconds) pass
with zero stalls or validator refusals; coverage has no regressions. Next:
cluster 235.

**Release 0.49.0 — Roles and Raceways (2026-09-30).** [The release
notes](milestones/roles-and-raceways-0490.md): clusters 229 (X loyalty
abilities), 230 (Role tokens), 231 (exhaust), 232 (speed) and 233 (ravenous
and training). Validation: 13,492 passing tests plus one expected
failure across 760 files. All five browser flows pass; every cluster's
four-seat Practice game passed with zero stalls or validator refusals. Lint
has no errors and two existing hook warnings; build and included-precon
checks pass. All four coverage comparisons have no card or ability
regressions. The fixed top 1,000 has 988/1,000 executable
buckets and 1,808/1,822 served rows; the top 3,000 has 2,662/3,000 and
5,258/5,911; the presets 546/553 and 986/993; the supplied corpus
298/310 and 547/584. Publication status is in
release/STATUS-0.49.0.md. Next: clusters 234–238 toward 0.50.0.

**Development checkpoint after 0.48.0: cluster 233 — ravenous and training
(2026-09-30).** [The milestone](milestones/edhrec-ravenous-233.md): a
ravenous creature enters with the cast's X +1/+1 counters and draws at X ≥ 5
(it used to enter as a 0/0 and die); training puts a counter on a creature
attacking beside a bigger one, tokens with training included. 13,492 passing
tests plus one expected failure across 760 files; the browser drive and a
four-seat Practice game (102 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: release 0.49.0.

**Development checkpoint after 0.48.0: cluster 232 — speed
(2026-09-30).** [The milestone](milestones/edhrec-speed-232.md): each seat
has a speed that start your engines! starts and an opponent's life loss on
the seat's turn raises, once a turn, to 4; "Max speed —" abilities (several
of which used to work at any speed) now need it, whether static, activated,
mana, triggered, a discount or a draw replacement; Samut reads "your speed".
13,480 passing tests plus one expected failure across 759 files; the browser
drive and a four-seat Practice game (192 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: cluster 233.

**Development checkpoint after 0.48.0: cluster 231 — exhaust
(2026-09-30).** [The milestone](milestones/edhrec-exhaust-231.md): an exhaust
ability is activated once per object (it used to run every turn), the menu
labels and disables it, Boom Scholar discounts other permanents' exhausts,
and Elvish Refueler reuses a spent one each turn; Loot's exhaust mana is kept
from the solver. 13,466 passing tests plus one expected failure across 758
files; the browser drive and a four-seat Practice game (133 seconds) pass
with zero stalls or validator refusals; coverage has no regressions. Next:
cluster 232.

**Development checkpoint after 0.48.0: cluster 230 — Role tokens
(2026-09-30).** [The milestone](milestones/edhrec-roles-230.md): the seven
Role tokens are game-defined Aura tokens created attached to their target,
to "it", or to each creature of a "for each"; a player keeps only their
newest Role on a permanent; Wicked Role's graveyard trigger and Young Hero
Role's attack counter work, and a Role needing a second target stays unread.
13,453 passing tests plus one expected failure across 757 files; the browser
drive and a four-seat Practice game (109 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: cluster 231.

**Development checkpoint after 0.48.0: cluster 229 — X loyalty abilities
(2026-09-30).** [The milestone](milestones/edhrec-loyaltyx-229.md): a
planeswalker's "−X:" ability is a loyalty ability whose X the activator names,
up to the walker's loyalty (the human's loyalty prompt, a model seat's
`xValue`, the Practice seat's own pick); the cost removes that much loyalty
and the effect reads the X. 13,433 passing tests plus one expected failure
across 756 files; the browser drive and a four-seat Practice game (95
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 230.

**Release 0.48.0 — Levels and Bargains (2026-09-30).** [The release
notes](milestones/levels-and-bargains-0480.md): clusters 224 (job select,
named equips, coverage credits), 225 (backup), 226 (level up), 227 (bargain)
and 228 ("exile it instead if it would die this turn"). Validation: 13,411
passing tests plus one expected failure across 755 files. All five browser
flows pass; every cluster's four-seat Practice game passed with zero stalls
or validator refusals. Lint has no errors and two existing hook warnings;
build and included-precon checks pass. All four coverage comparisons have no
card or ability regressions. The fixed top 1,000 has 988/1,000 executable
buckets and 1,808/1,822 served rows; the top 3,000 has 2,662/3,000 and
5,253/5,911; the presets 546/553 and 986/993; the supplied corpus 298/310
and 547/584. Publication status is in release/STATUS-0.48.0.md. Next:
clusters 229–233 toward 0.49.0.

**Development checkpoint after 0.47.0: cluster 228 — exile it instead if it
would die this turn (2026-09-30).** [The milestone](milestones/edhrec-dieexile-228.md):
"If that creature would die this turn, exile it instead" and its "dealt
damage this way", every-creature and opponents' forms mark or watch the
creatures, and every death site exiles them; bare X damage on an X spell
reads the spell's X. 13,411 passing tests plus one expected failure across
755 files; the browser drive and a four-seat Practice game (122 seconds) pass
with zero stalls or validator refusals; coverage has no regressions. Next:
release 0.48.0.

**Development checkpoint after 0.47.0: cluster 227 — bargain
(2026-09-30).** [The milestone](milestones/edhrec-bargain-227.md): bargain is
an optional sacrifice as the spell is cast; its discount, its "if this spell
was bargained" riders and its bargained-entry triggers read the cast's stamp.
13,396 passing tests plus one expected failure across 754 files; the browser
drive and a four-seat Practice game (152 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: cluster 228 — "exile
it instead if it would die this turn".

**Development checkpoint after 0.47.0: cluster 226 — level up
(2026-09-30).** [The milestone](milestones/edhrec-levelup-226.md): level up
puts level counters on a leveler, and its level bands (base P/T, keywords,
abilities) apply through the station band machinery; self-evasion reads the
live text. 13,381 passing tests plus one expected failure across 753 files;
the browser drive and a four-seat Practice game (142 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster 227
— bargain.

**Development checkpoint after 0.47.0: cluster 225 — backup
(2026-09-30).** [The milestone](milestones/edhrec-backup-225.md): backup's
entry trigger puts its counters on a creature and gives another creature the
lines printed below it until end of turn. 13,374 passing tests plus one
expected failure across 752 files; the browser drive and a four-seat Practice
game (71 seconds) pass with zero stalls or validator refusals; coverage has
no regressions. Next: cluster 226 — level up.

**Development checkpoint after 0.47.0: cluster 224 — job select
(2026-09-30).** [The milestone](milestones/edhrec-jobselect-224.md): job
select's Hero token wears its Equipment, named equip lines are equips, and
the coverage report credits modular, devour and disturb back faces. 13,366
passing tests plus one expected failure across 751 files; the browser drive
and a four-seat Practice game (154 seconds) pass with zero stalls or
validator refusals; coverage has no regressions. Next: cluster 225 — backup.

**Release 0.47.0 — Bonds and Bites (2026-09-30).** [The release
notes](milestones/bonds-and-bites-0470.md): clusters 219 (reconfigure, and
interactive own attachments), 220 (modular's death trigger), 221 (devour),
222 (disturb and self-exiling back faces) and 223 (soulbond). Validation:
13,360 passing tests plus one expected failure across 750 files. All five
browser flows pass; every cluster's four-seat Practice game passed with zero
stalls or validator refusals. Lint has no errors and two existing hook
warnings; build and included-precon checks pass. All four coverage
comparisons have no card or ability regressions. The fixed top 1,000 has
988/1,000 executable buckets and 1,808/1,823 served rows; the top 3,000 has
2,661/3,000 and 5,249/5,912; the presets 546/553 and 986/993; the supplied
corpus 298/310 and 546/584. Publication status is in
release/STATUS-0.47.0.md.

Continue with five clusters per release; the next batch is 224–228. The
whole-pool keyword survey is nearly exhausted (cipher is the last wholly
unread keyword), so select by mechanism from the top-3,000/top-5,000 dead
rows (`coverage-report --top 5000 --dead-rows`). Arbitrary legal Commander
deck support remains in progress.

**Development checkpoint after 0.46.0: cluster 223 — soulbond
(2026-09-30).** [The milestone](milestones/edhrec-soulbond-223.md): soulbond
pairs a creature with another unpaired creature as either enters (the human
chooses), unpairs when the pair no longer holds, and applies the pair's
keyword, power/toughness and quoted activated grants to both. 13,360 passing
tests plus one expected failure across 750 files; the browser drive and a
four-seat Practice game (180 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: release 0.47.0.

**Development checkpoint after 0.46.0: cluster 222 — disturb
(2026-09-30).** [The milestone](milestones/edhrec-disturb-222.md): a disturb
card is cast from its owner's graveyard as its back face, transformed, for
its disturb cost, and the back face exiles itself instead of going to a
graveyard; graveyard ghosts name their way and cost. 13,351 passing tests
plus one expected failure across 749 files; the browser drive and a
four-seat Practice game (94 seconds) pass with zero stalls or validator
refusals; coverage has no regressions. Next: cluster 223 — soulbond.

**Development checkpoint after 0.46.0: cluster 221 — devour
(2026-09-30).** [The milestone](milestones/edhrec-devour-221.md): devour is
an as-enters sacrifice of any number of the controller's creatures (or lands,
Food, artifacts), chosen by the human in the panel, and its counters are
doubled by Doubling Season. 13,344 passing tests plus one expected failure
across 748 files; the browser drive and a four-seat Practice game (126
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 222 — disturb.

**Development checkpoint after 0.46.0: cluster 220 — modular
(2026-09-30).** [The milestone](milestones/edhrec-modular-220.md): a dying
modular creature may put its +1/+1 counters on an artifact creature, chosen
by the human or given to an engine seat's own. 13,336 passing tests plus one
expected failure across 747 files; the browser drive and a four-seat Practice
game (98 seconds) pass with zero stalls or validator refusals; coverage has
no regressions. Next: cluster 221 — devour.

**Development checkpoint after 0.46.0: cluster 219 — reconfigure
(2026-09-30).** [The milestone](milestones/edhrec-reconfigure-219.md):
reconfigure's attach and unattach abilities work on every seat, an attached
reconfigure Equipment is not a creature, The Reality Chip's top-of-library
permission holds only while attached, and your own attached permanents keep
their card menu. 13,329 passing tests plus one expected failure across 746
files; the browser drive and a four-seat Practice game (91 seconds) pass with
zero stalls or validator refusals; coverage has no regressions. Next: cluster
220 — soulbond.

**Release 0.46.0 — Elements and Encores (2026-09-30).** [The release
notes](milestones/elements-and-encores-0460.md): clusters 214 (buyback), 215
(monstrosity), 216 (earthbend and airbend), 217 (firebending and waterbend
costs) and 218 (blitz and encore) — eight keyword mechanics that were unread,
about 250 cards. Validation: 13,319 passing tests plus one expected failure
across 745 files. All five browser flows pass; every cluster's four-seat
Practice game passed with zero stalls or validator refusals. Lint has no
errors and two existing hook warnings; build and included-precon checks pass.
All four coverage comparisons have no card or ability regressions. The fixed
top 1,000 has 988/1,000 executable buckets and 1,808/1,823 served rows; the
top 3,000 has 2,659/3,000 and 5,238/5,907; the presets 546/553 and 986/993;
the supplied corpus 298/310 and 546/584. Publication status is in
release/STATUS-0.46.0.md.

Continue with five clusters per release; the next batch is 219–223.
Candidate wholly-unread mechanics by Commander-legal card count: soulbond
(25), disturb (25), modular (24), devour (23), reconfigure (17) and cipher
(15), then waterbend as an additional cost and the bending payoffs.
Arbitrary legal Commander deck support remains in progress.

**Development checkpoint after 0.45.0: cluster 218 — blitz and encore
(2026-09-30).** [The milestone](milestones/edhrec-blitz-encore-218.md): a
blitzed creature has haste, is sacrificed at the next end step and draws a
card when it dies; encore makes a hasty token copy for each opponent that
attacks that opponent. 13,319 passing tests plus one expected failure across
745 files; the browser drive and a four-seat Practice game (202 seconds) pass
with zero stalls or validator refusals; coverage has no regressions. Next:
release 0.46.0.

**Development checkpoint after 0.45.0: cluster 217 — firebending and
waterbend (2026-09-30).** [The milestone](milestones/edhrec-bending-217.md):
firebending adds red mana on attack that lasts until end of combat; a
"Waterbend {N}" activation cost can be paid in part by tapping artifacts and
creatures, with a picker for the human. 13,305 passing tests plus one
expected failure across 744 files; the browser drive and a four-seat
Practice game (96 seconds) pass with zero stalls or validator refusals;
coverage has no regressions. Next: cluster 218 — blitz and encore.

**Development checkpoint after 0.45.0: cluster 216 — earthbend and airbend
(2026-09-30).** [The milestone](milestones/edhrec-bending-216.md): earthbend
makes a land you control a 0/0 land creature with haste and counters that
returns tapped when it dies or is exiled; airbend exiles a permanent and lets
its owner cast it for {2}. 13,290 passing tests plus one expected failure
across 743 files; the browser drive and a four-seat Practice game (68
seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 217 — firebending and waterbend.

**Development checkpoint after 0.45.0: cluster 215 — monstrosity
(2026-09-30).** [The milestone](milestones/edhrec-monstrosity-215.md):
Monstrosity N and X make the same object monstrous once, "becomes monstrous"
triggers read the X, and "as long as this creature is monstrous" statics
apply. 13,268 passing tests plus one expected failure across 742 files; the
browser drive and a four-seat Practice game (131 seconds) pass with zero
stalls or validator refusals; coverage has no regressions. Next: cluster
216 — earthbend and airbend.

**Development checkpoint after 0.45.0: cluster 214 — buyback
(2026-09-30).** [The milestone](milestones/edhrec-buyback-214.md): a mana
buyback is an optional additional cost on every seat and the spell returns to
its owner's hand as it resolves. 13,260 passing tests plus one expected
failure across 741 files; the browser drive and a four-seat Practice game
(81 seconds) pass with zero stalls or validator refusals; coverage has no
regressions. Next: cluster 215 — monstrosity.

**Release 0.45.0 — Masks and Madness (2026-09-30).** [The release
notes](milestones/masks-and-madness-0450.md): clusters 209 (morph, megamorph
and disguise), 210 (manifest, manifest dread, cloak and face-down payoffs),
211 (madness), 212 (foretell) and 213 (plot) — six keyword mechanics that were
unread, about 475 cards, with face-down and foretold cards hidden from every
other seat, the table, the log and other seats' prompts. Validation: 13,251
passing tests plus one expected failure across 740 files. All six browser
flows pass; every cluster's four-seat Practice game passed with zero stalls
or validator refusals. Lint has no errors and two existing hook warnings;
build and included-precon checks pass. All four coverage comparisons have no
card or ability regressions. The fixed top 1,000 has 988/1,000 executable
buckets and 1,808/1,823 served rows; the top 3,000 has 2,657/3,000 and
5,233/5,909. The supplied corpus has 298/310 and 546/584. Publication status
is in release/STATUS-0.45.0.md.

Continue with five clusters per release; the next batch is 214–218. Candidate
wholly-unread mechanics by Commander-legal card count: buyback (39),
monstrosity (37), earthbend (36), waterbend (28), firebending (26), encore
(26), soulbond (25), disturb (25), modular (24), devour (23), reconfigure (17),
blitz (17), cipher (15) and airbend (13). Arbitrary legal Commander deck
support remains in progress.

**Development checkpoint after 0.44.0: cluster 213 — plot
(2026-09-30).** [The milestone](milestones/edhrec-plot-213.md): plot is a
sorcery-speed special action on every seat and the plotted card is cast free,
as a sorcery, on a later turn; "When this card becomes plotted", Aven
Interrupter and Doc Aurlock are served. Top 3,000: 2,657/3,000 and
5,233/5,909. 13,251 passing tests plus one expected failure across 740 files;
the browser drive and a four-seat Practice game (133 seconds) pass with zero
stalls or validator refusals. Next: release 0.45.0.

**Development checkpoint after 0.44.0: cluster 212 — foretell
(2026-09-30).** [The milestone](milestones/edhrec-foretell-212.md): foretell
is a special action on every seat ({2}, face down in exile, hidden from other
seats) and the foretold card is cast on a later turn for its foretell cost;
"if this spell was foretold / cast from exile" riders are read. Top 3,000:
2,657/3,000 and 5,232/5,912. 13,241 passing tests plus one expected failure
across 739 files; the browser drive and a four-seat Practice game (78 seconds)
pass with zero stalls or validator refusals. Next: cluster 213 — plot.

**Development checkpoint after 0.44.0: cluster 211 — madness
(2026-09-30).** [The milestone](milestones/edhrec-madness-211.md): a
discarded madness card goes to exile through every discard path and its
trigger lets its owner cast it for the madness cost or put it into the
graveyard, on every seat, through capture; Anje Falkenrath reads "if it has
madness". 13,232 passing tests plus one expected failure across 738 files;
the browser drive and a four-seat Practice game (96 seconds) pass with zero
stalls or validator refusals; coverage is unchanged. Next: cluster 212 —
foretell.

**Development checkpoint after 0.44.0: cluster 210 — manifest, manifest
dread and cloak (2026-09-30).** [The milestone](milestones/edhrec-manifest-210.md):
cards manifested or cloaked from any zone enter as face-down 2/2s (cloak with
ward {2}) and creature cards turn face up for their mana cost; manifest dread
asks its controller which of the top two to manifest. Reality Shift manifests
for the exiled creature's controller and is served (fixed audit 988/1,000 and
1,808/1,823). Kadena, Trail of Mystery, Threats Around Every Corner and Yarus
read face-down entries, casts and combat damage; Dream Chisel no longer
discounts every creature spell. 13,221 passing tests plus one expected failure
across 737 files; the browser drive and a four-seat Practice game (90 seconds)
pass with zero stalls or validator refusals. Next: cluster 211 — madness.

**Development checkpoint after 0.44.0: cluster 209 — face-down creatures
(2026-09-30).** [The milestone](milestones/edhrec-face-down-209.md): morph,
megamorph and disguise (about 227 Commander-legal cards) are cast face down
for {3} and turned face up by a special action on every seat; the
face-down object is a 2/2 with no characteristics whose printed card is
hidden from every other seat, the table, the log and other seats' prompts.
Turned-face-up triggers, Secret Plans' anthem and draw, and disguise's ward
are served. 13,202 passing tests plus one expected failure across 736 files;
the browser drive and a fresh four-seat Practice game (123 seconds) pass with
zero stalls or validator refusals. All four coverage comparisons have no
regressions. Next: cluster 210 — manifest, manifest dread, cloak and the
face-down payoffs (Kadena, Yarus, Trail of Mystery).

**Release 0.44.0 — Terms and Timing (2026-09-29).** [The release
notes](milestones/terms-and-timing-0440.md): clusters 204 (Braids shared-type
sacrifices), 205 (boast and Birgi), 206 (target-dependent life costs),
207 (Necropotence), and 208 (Veil of Summer). Saved choices and grants survive
seat transposition; face-down exile is concealed in the table and AI prompts.
Validation: 13,181 passing tests plus one expected failure across 735 files.
All five browser flows pass. A fresh four-seat Practice game finishes in
100 seconds with zero stalls or validator refusals; the table-talk audit passes.
Lint has no errors and two existing hook warnings; build and included-precon
checks pass. All four coverage comparisons have no card or ability regressions.
The fixed top 1,000 has 987/1,000 executable buckets and 1,807/1,823 served rows;
the top 3,000 has 2,653/3,000 and 5,229/5,917. The supplied corpus has 298/310 and
546/584. Publication status is in release/STATUS-0.44.0.md.

Continue with five clusters per release; the next batch is 209–213. The fixed
top-1,000 unserved inventory now contains 13 cards, including Reality Shift,
Opposition Agent, Saw in Half, Tibalt's Trickery, Archdruid's Charm, Windbrisk
Heights, Springheart Nantuko, Beseech the Mirror, Sword of Hearth and Home,
Buster Sword, Nature's Rhythm, The Soul Stone, and Hydroelectric Specimen.
Re-audit current dead rows before selecting shared mechanisms. Classifier
coverage is not proof of arbitrary legal Commander deck support.

**Release 0.43.0 — Opening Moves (2026-09-29).** [The release
notes](milestones/opening-moves-0430.md): clusters 199 (Gemstone Caverns),
200 (Mox Diamond), 201 (Sylvan Library), 202 (exerted mana and haste), and
203 (chosen-color activation payment). Human decisions and mana provenance
survive capture; behavior checks cover all four seats. Validation: 13,135
passing tests plus one expected failure across 730 files. All five browser
scenarios pass; a fresh four-seat Practice game completes in 72 seconds with
zero stalls or validator refusals. Lint has no errors and two existing hook
warnings; build and included-precon checks pass. All four coverage comparisons
have no regressions. The fixed audit reads 985/1,000 and 1,801/1,823; the top
3,000 reads 2,651/3,000 and 5,223/5,917. The supplied corpus remains 298/310 and
545/584. Publication status is in release/STATUS-0.43.0.md.

Continue with five clusters per release; the next batch is 204–208. Remaining
mechanisms include manifest/face-down cards, Braids' sequential sacrifice
choices, hideaway casting, life-based targeting costs, and delayed discard
exile. Re-audit the current dead rows before choosing the next five mechanisms.
Arbitrary legal Commander deck support remains in progress.

**Release 0.42.0 — Curses and Silence (2026-09-28).** [The release
notes](milestones/curses-and-silence-0420.md): clusters 194 (Curse rewards),
195 (draw-put continuations), 196 (stun counters), 197 (trigger suppression)
and 198 (stack exile). Explicitly stacked scenario triggers now execute their
deferred effects. Validation: 13,075 passing tests plus one expected failure
across 725 files. Browser and fresh four-seat Practice checks pass, with no
stalls or validator refusals; all coverage comparisons have no regressions.
The fixed audit reads 984/1,000 and 1,796/1,823. The top 3,000 reads
2,650/3,000 and 5,218/5,917; the supplied corpus remains 298/310 and 545/584.
Publication status is in release/STATUS-0.42.0.md. Continue in batches of
approximately five clusters; next batch is 199–203. Candidate remaining
mechanisms include opening-hand land choices, discard-to-enter replacements,
draw-step replacement/selection, manifest and exerted-mana permissions.
Arbitrary valid Commander deck support remains in progress.

**Verification resources.** Tests default to four workers with bounded heaps.
Run resource-intensive gates one at a time, confirm process exit before
starting a replacement, and clean up the browser/server processes owned by
the check. These are workload controls, not a diagnosis of a host failure.

**Development checkpoint after 0.41.0: cluster 197 — trigger suppression
(2026-09-28).** [The milestone](milestones/edhrec-suppression-197.md): Torpor
Orb, Hushbringer, Doorkeeper Thrull and Elesh Norn share cause-based suppression
across all seats, registry paths and trigger doublers. 13,051 passing tests
plus one expected failure; browser and fresh four-seat Practice checks pass
with zero stalls or validator refusals. All coverage comparisons have no
regressions. Next: cluster 198, then 0.42.0.

**Development checkpoint after 0.41.0: cluster 196 — stun-counter untaps
(2026-09-28).** [The milestone](milestones/edhrec-stun-196.md): shared stun
replacement for untap steps, effects, control changes and costs; actual-untap
trigger handling for costs and additional combats; Impede Momentum's combined
instruction. 13,028 passing tests plus one expected failure. Browser and
four-seat Practice checks pass, with zero stalls or validator refusals.
All coverage comparisons have no regressions. Next: clusters 197–198,
then 0.42.0.

**Development checkpoint after 0.41.0: cluster 195 — draw, put, then
reward (2026-09-28).** [The milestone](milestones/edhrec-draw-put-195.md):
Spelunking and a durable one-card draw-put continuation shared with Anticausal
Vestige and The Ur-Dragon. Draw replacements and entry choices finish in
order and survive capture. 13,013 passing tests plus one expected failure;
browser and four-seat Practice checks pass, with zero stalls or validator
refusals. All four coverage comparisons have no regressions. Next:
clusters 196–198, then 0.42.0.

**Development checkpoint after 0.41.0: cluster 194 — enchanted-player
attack rewards (2026-09-28).** [The milestone](milestones/edhrec-curses-194.md):
all five Commander 2017 Curses, grouped attack causes for trigger doublers,
and Gold's sacrifice-without-tapping payment. 12,997 passing tests plus one
expected failure; browser and four-seat Practice checks pass with zero stalls
or validator refusals. All four coverage comparisons have no regressions.
Next: clusters 195–198, then 0.42.0. Prioritize conditional land-entry
continuations, stun-counter untap replacement, entry-trigger suppression and
multi-spell exile.

**Release 0.41.0 — Attacks and Echoes (2026-09-28).** [The release
notes](milestones/attacks-and-echoes-0410.md): clusters 189 (equip timing),
190 (myriad), 191 (scoped trigger doublers), 192 (annihilator grants) and
193 (comparative combat rewards and departed-player metrics). The
[Bane investigation](milestones/bane-defender-routing.md) adds regression
coverage for the reported final combat; its logged exile and damage were correct.
Validation: 12,968 passing tests plus one expected failure across 720 files.
Browser checks and fresh four-seat Practice games pass for every cluster,
with zero stalls or validator refusals; coverage comparisons have no regressions.
The fixed audit reads 981/1,000 and 1,793/1,823. The top 3,000 reads
2,647/3,000 and 5,214/5,917. The supplied corpus reads 298/310 and 545/584.
Publication status is in release/STATUS-0.41.0.md. Continue with approximately
five clusters per release; next batch is 194–198. Arbitrary valid Commander
deck support remains in progress. Candidate next gaps include multiplayer
Curse attack rewards and conditional land-entry continuations.

**Release 0.40.0 — Cages and Councils (2026-09-28).** [The release
notes](milestones/cages-and-councils-0400.md): clusters 184 (locks,
restrictions and free casts), 185 (watchers and counters), 186 (activated
abilities), 187 (spell sentences) and 188 (graveyard and equip
permissions). Validation: 12,885 passing tests plus one expected failure
across 714 files. The fixed audit reads 981/1,000 and 1,792/1,823. The live
top 3,000 reads 2,641/3,000 and 5,202/5,916. Publication status is in
release/STATUS-0.40.0.md. Continue under the standing direction above.

**Development checkpoint after 0.39.0: cluster 188 — graveyard and equip
permissions (2026-09-28).** [The milestone](milestones/edhrec-permissions-188.md):
Squee, the Immortal, The Indomitable, Bruenor Battlehammer, Forge Anew's
free equip.

Validation: 12,885 passing tests plus one expected failure across 714 files
(4 new). The fixed audit reads 981/1,000 and 1,792/1,823; the live top
3,000 reads 2,641/3,000 and 5,202/5,916. Drive:
scripts/drive-permissions-188.mjs.

**Development checkpoint after 0.39.0: cluster 187 — spell sentences
(2026-09-28).** [The milestone](milestones/edhrec-spells-187.md): Crimson
Wisps, Shadow Rift, Escape to the Wilds, Inspired Tinkering, Taunt from the
Rampart.

Validation: 12,879 passing tests plus one expected failure across 713 files
(5 new). The fixed audit reads 981/1,000 and 1,792/1,823; the live top
3,000 reads 2,641/3,000 and 5,198/5,916. Drive: scripts/drive-spells-187.mjs.

**Development checkpoint after 0.39.0: cluster 186 — activated abilities
(2026-09-28).** [The milestone](milestones/edhrec-activations-186.md): Ezuri,
Sceptre of Eternal Glory, Ainok Strike Leader, Endbringer, Roiling Vortex,
Cranial Plating, Bloodthirsty Blade, Assault Formation.

Validation: 12,873 passing tests plus one expected failure across 712 files
(7 new). The fixed audit reads 981/1,000 and 1,792/1,823; the live top
3,000 reads 2,636/3,000 and 5,193/5,916. Drive:
scripts/drive-activations-186.mjs.

**Development checkpoint after 0.39.0: cluster 185 — watchers and counters
(2026-09-28).** [The milestone](milestones/edhrec-watchers-185.md): Hydra's
Growth, Aerith Gainsborough, The Council of Four (its cast trigger fired on
every spell), Manabarbs.

Validation: 12,865 passing tests plus one expected failure across 711 files
(5 new). The fixed audit reads 981/1,000 and 1,792/1,823; the live top
3,000 reads 2,636/3,000 and 5,185/5,916. Drive: scripts/drive-watchers-185.mjs.

**Development checkpoint after 0.39.0: cluster 184 — locks, restrictions
and free casts (2026-09-28).** [The milestone](milestones/edhrec-locks-184.md):
Glacial Chasm, Grafdigger's Cage (entry and cast locks), Archangel of
Tithes' tax while untapped, Animar's two-colour protection, Omniscience,
Dracogenesis, Rooftop Storm.

Validation: 12,859 passing tests plus one expected failure across 710 files
(7 new). The fixed audit reads 981/1,000 and 1,792/1,823; the live top
3,000 reads 2,635/3,000 and 5,181/5,916. Drive: scripts/drive-locks-184.mjs.

**Release 0.39.0 — Depths and Deals (2026-09-28).** [The release
notes](milestones/depths-and-deals-0390.md): clusters 179 (state, departure
and self-sacrifice triggers), 180 (colour, count, tax and lord statics), 181
(wheels, taxes and mass damage), 182 (activated abilities) and 183 (combat
and step payoffs). Validation: 12,851 passing tests plus one expected
failure across 709 files. The fixed audit reads 981/1,000 and 1,792/1,823.
The live top 3,000 reads 2,630/3,000 and 5,173/5,916. Publication status is
in release/STATUS-0.39.0.md. Next: clusters 184–188 → 0.40.0.

**Development checkpoint after 0.38.0: cluster 183 — combat and step
payoffs (2026-09-28).** [The milestone](milestones/edhrec-payoffs-183.md):
Sword of Forge and Frontier (and the impulse rung's subject), Alesha,
Proft's Eidetic Memory, Replicating Ring, Ghalta and Mavren.

Validation: 12,851 passing tests plus one expected failure across 709 files
(5 new). The fixed audit reads 981/1,000 and 1,792/1,823; the live top
3,000 reads 2,630/3,000 and 5,173/5,916. Drive: scripts/drive-payoffs-183.mjs.

**Development checkpoint after 0.38.0: cluster 182 — activated abilities
(2026-09-28).** [The milestone](milestones/edhrec-activations-182.md): Spire
of Industry, Siren Stormtamer, Swarmyard, Blast Zone, Tyrite Sanctum,
Tezzeret the Seeker's −5, Arcane Lighthouse, Nezahal.

Validation: 12,845 passing tests plus one expected failure across 708 files
(8 new). The fixed audit reads 981/1,000 and 1,792/1,823; the live top
3,000 reads 2,629/3,000 and 5,168/5,916. Drive:
scripts/drive-activations-182.mjs.

**Development checkpoint after 0.38.0: cluster 181 — spell sentences
(2026-09-28).** [The milestone](milestones/edhrec-spells-181.md): Stubborn
Denial's Ferocious, Dark Deal, Timetwister / Echo of Eons / Winds of Change,
Debt to the Deathless, Earthquake and Hurricane, Step Through and subtype
typecycling.

Validation: 12,836 passing tests plus one expected failure across 707 files
(7 new). The fixed audit reads 981/1,000 and 1,791/1,823; the live top
3,000 reads 2,627/3,000 and 5,157/5,916. Drive: scripts/drive-spells-181.mjs.

**Development checkpoint after 0.38.0: cluster 180 — statics
(2026-09-28).** [The milestone](milestones/edhrec-statics-180.md): Allosaurus
Shepherd, Defense Grid, Conqueror's Flail, Nighthawk Scavenger and
Tarmogoyf's card-type count, Cover of Darkness, Leyline of the Guildpact,
Death Baron.

Validation: 12,828 passing tests plus one expected failure across 706 files
(8 new). The fixed audit reads 981/1,000 and 1,791/1,823; the live top
3,000 reads 2,620/3,000 and 5,148/5,916. Drive: scripts/drive-statics-180.mjs.

**Development checkpoint after 0.38.0: cluster 179 — triggers
(2026-09-28).** [The milestone](milestones/edhrec-triggers-179.md): Creeping
Bloodsucker, Knuckles the Echidna, Korvold's "sacrifice another permanent",
Contagion Engine, Murderous Rider, Uro's escape check (and the stamped
trigger it resolved wrongly), Dark Depths' state trigger and Marit Lage,
Twenty-Toed Toad, Soulherder.

Validation: 12,820 passing tests plus one expected failure across 705 files
(9 new). The fixed audit reads 981/1,000 and 1,791/1,823; the live top
3,000 reads 2,617/3,000 and 5,141/5,916. Drive: scripts/drive-triggers-179.mjs.

**Release 0.38.0 — Loyalty and Locks (2026-09-28).** [The release
notes](milestones/loyalty-and-locks-0380.md): clusters 174 (planeswalker
abilities and turn shields), 175 (attack and combat-damage payoffs), 176
(casting permissions and board statics), 177 (spell sentences) and 178
(combat restrictions and small triggers). Validation: 12,809 passing tests
plus one expected failure across 704 files. The fixed audit reads 981/1,000
and 1,791/1,823. The live top 3,000 reads 2,615/3,000 and 5,131/5,916.
Publication status is in release/STATUS-0.38.0.md. Next: clusters 179–183
→ 0.39.0.

**Development checkpoint after 0.37.0: cluster 178 — combat restrictions
and small triggers (2026-09-28).** [The milestone](milestones/edhrec-restrictions-178.md):
conditional attack/block restrictions (Wayward Swordtooth, Topiary
Stomper), Skrelv's named restriction, City of Traitors, Exemplar of Light,
Magda's tapped-Dwarf watcher and mixed search, Baral's countered-spell
event, Mikaeus's non-Human lord with undying, Ghostly Pilferer, Witch's
Clinic.

Validation: 12,809 passing tests plus one expected failure across 704 files
(11 new). The fixed audit reads 981/1,000 and 1,791/1,823; the live top
3,000 reads 2,615/3,000 and 5,131/5,916. Drive:
scripts/drive-restrictions-178.mjs.

**Development checkpoint after 0.37.0: cluster 177 — spell sentences
(2026-09-28).** [The milestone](milestones/edhrec-spells-177.md): Price of
Progress, Disdainful Stroke's mana-value bound, Loran's Escape, Blacksmith's
Skill, Chart a Course, Beacon of Immortality, Gift of the Viper, Orim's
Chant (one player's cast lock, the kicked attack ban) and Temur Battle
Rage's Ferocious rider.

Validation: 12,796 passing tests plus one expected failure across 703 files
(10 new). The fixed audit reads 981/1,000 and 1,791/1,823; the live top
3,000 reads 2,615/3,000 and 5,119/5,916. Drive: scripts/drive-spells-177.mjs.

**Development checkpoint after 0.37.0: cluster 176 — casting permissions
and board statics (2026-09-28).** [The milestone](milestones/edhrec-permissions-176.md):
top-of-library casting (One with the Multiverse, Traveling Chocobo), flash
for colorless/artifact and legendary/artifact spells (Liberator, Gandalf the
White), Folio of Fancies, Meekstone, Zombie Master, Halvar.

Validation: 12,786 passing tests plus one expected failure across 702 files
(5 new). The fixed audit reads 981/1,000 and 1,791/1,823; the live top
3,000 reads 2,606/3,000 and 5,110/5,916. Drive:
scripts/drive-permissions-176.mjs.

**Development checkpoint after 0.37.0: cluster 175 — attack and
combat-damage payoffs (2026-09-28).** [The milestone](milestones/edhrec-combat-175.md):
Drana's counter on each attacker, Nature's Will, Generous Plunderer's
artifact damage, Otharri's Rebels per experience counter, a sacrifice gate
that names its type (The Goose Mother's Food), Ancient Gold Dragon's flying
Faerie Dragons.

Validation: 12,780 passing tests plus one expected failure across 701 files
(6 new). The fixed audit reads 981/1,000 and 1,791/1,823; the live top
3,000 reads 2,603/3,000 and 5,102/5,916. Drive: scripts/drive-combat-175.mjs.

**Development checkpoint after 0.37.0: cluster 174 — planeswalker abilities
and turn shields (2026-09-28).** [The milestone](milestones/edhrec-loyalty-174.md):
loyalty searches credited and driven (Liliana of the Dark Realms, Tezzeret),
Tyvar's untap, Tezzeret's artifact-creature counter, Jace, Wielder of
Mysteries' live empty-library win, and "can't be countered this turn"
(Domri, Veil of Summer).

Validation: 12,774 passing tests plus one expected failure across 700 files
(5 new; the transposition fixture carries the new seat map). The fixed audit
reads 981/1,000 and 1,791/1,823; the live top 3,000 reads 2,599/3,000 and
5,097/5,916. Drive: scripts/drive-loyalty-174.mjs.

**Release 0.37.0 — Moons and Umbras (2026-09-28).** [The release
notes](milestones/moons-and-umbras-0370.md): clusters 169 (target-gated
grants, keyword loss, player hexproof), 170 (land and turn-structure
statics), 171 (keyword mechanics), 172 (activated abilities) and 173 (entry
and step triggers). Validation: 12,767 passing tests plus one expected
failure across 699 files. The fixed audit reads 981/1,000 and 1,791/1,823.
The live top 3,000 reads 2,599/3,000 and 5,091/5,916. Publication status is
in release/STATUS-0.37.0.md. Next: clusters 174–178 → 0.38.0.

**Development checkpoint after 0.36.0: cluster 173 — entry and step
triggers (2026-09-28).** [The milestone](milestones/edhrec-phases-173.md): a
damage target narrowed by its controller (Annie Joins Up, Skysovereign),
noncreature graveyard returns (Titania, Forge Anew, Starfield of Nyx),
Brokers Ascendancy's two sweeps, Font of Mythos, Sunspine Lynx.

Validation: 12,767 passing tests plus one expected failure across 699 files
(5 new). The fixed audit reads 981/1,000 and 1,791/1,823; the live top
3,000 reads 2,599/3,000 and 5,091/5,916. Drive:
scripts/drive-phases-173.mjs. Next: release 0.37.0.

**Development checkpoint after 0.36.0: cluster 172 — activated abilities
(2026-09-28).** [The milestone](milestones/edhrec-activations-172.md):
Thassa's unblockable, Resplendent Angel's pump and lifelink, Lord of the
Accursed (the mass grant's "Zombies" no longer reads "Zomby"), Contagion
Engine, Dark Depths, Mutavault's all creature types, Elixir of Immortality,
Soul-Guide Lantern, Freed from the Real, Tergrid's Lantern.

Validation: 12,762 passing tests plus one expected failure across 698 files
(9 new; the Mutavault refusal pin now asserts it is served). The fixed audit
reads 981/1,000 and 1,791/1,823; the live top 3,000 reads 2,594/3,000 and
5,083/5,916. Drive: scripts/drive-activations-172.mjs.

**Development checkpoint after 0.36.0: cluster 171 — keyword mechanics
(2026-09-28).** [The milestone](milestones/edhrec-keywords-171.md): Outlast,
Afflict (the becomes-blocked payload carries the defender), Living weapon and
For Mirrodin!, Umbra armor (destroy, wipe, lethal damage), Offspring (squad
capped at one, a 1/1 copy), and "choose any number" modal heads.

Validation: 12,751 passing tests plus one expected failure across 697 files
(7 new). The fixed audit reads 981/1,000 and 1,791/1,823; the live top
3,000 reads 2,590/3,000 and 5,072/5,916 (Offspring and Umbra armor lines are
properties now, out of the ability count). Drive:
scripts/drive-keywords-171.mjs.

**Development checkpoint after 0.36.0: cluster 170 — land and
turn-structure statics (2026-09-28).** [The milestone](milestones/edhrec-lands-170.md):
"Lands you control enter untapped" (Spelunking, Horizon Explorer), Thalia,
Heretic Cathar's nonbasic lands, Blood Moon and Magus of the Moon, maximum
hand size twenty and an opponent's reduced by seven, Rites of Flourishing,
Dazzling Theater.

Validation: 12,743 passing tests plus one expected failure across 696 files
(6 new). The fixed audit reads 981/1,000 and 1,791/1,825; the live top
3,000 reads 2,588/3,000 and 5,066/5,926. Drive: scripts/drive-lands-170.mjs.

**Development checkpoint after 0.36.0: cluster 169 — target-gated grants,
keyword loss, player hexproof (2026-09-28).** [The milestone](milestones/edhrec-grants-169.md):
grants gated on a +1/+1 counter, on flying, on power or toughness 1 or less,
"can't be blocked" among them, and "All creatures have haste"; "loses
flying" and "lose … and can't have or gain …" (Colossus Hammer, the
Archetypes); "You have hexproof" and Shalai.

Validation: 12,736 passing tests plus one expected failure across 695 files
(8 new; the partial-sentence pin updated for Colossus Hammer). The fixed
audit reads 981/1,000 and 1,789/1,825; the live top 3,000 reads 2,586/3,000
and 5,057/5,926. Drive: scripts/drive-grants-169.mjs.

**Release 0.36.0 — Attacks and Arrivals (2026-09-28).** [The release
notes](milestones/attacks-and-arrivals-0360.md): clusters 164 (mana
triggers), 165 (discard triggers), 166 (attack declarations), 167 (entering
and dying qualifiers, energy costs) and 168 (graveyard-leave and cast
triggers). Validation: 12,728 passing tests plus one expected failure across
694 files. The fixed audit reads 981/1,000 and 1,789/1,825. The live top
3,000 reads 2,583/3,000 and 5,044/5,926. Publication status is in
release/STATUS-0.36.0.md. Next: clusters 169–173 → 0.37.0, by mechanism
frequency in the top 3,000's dead rows.

**Development checkpoint after 0.35.0: cluster 168 — graveyard-leave and
cast triggers (2026-09-28).** [The milestone](milestones/edhrec-casts-168.md):
a `graveyardLeft` event (the outermost mutation batch compares graveyards;
a graveyard cast announces it) for Teval, Insidious Roots and Teval's
Judgment; a token-then-sweep emitted live; "their first spell each turn",
"their first multicolored spell each turn", "a spell they don't own",
Liberator's mana-spent condition; "that player creates", "each other player
draws", "Untap those creatures", and "No. 3" in a name.

Validation: 12,728 passing tests plus one expected failure across 694 files
(8 new). The fixed audit reads 981/1,000 and 1,789/1,825; the live top
3,000 reads 2,583/3,000 and 5,044/5,926. Drive:
scripts/drive-casts-168.mjs. Next: release 0.36.0.

**Development checkpoint after 0.35.0: cluster 167 — entering and dying
qualifiers (2026-09-28).** [The milestone](milestones/edhrec-arrivals-167.md):
the death observer checks the dying creature's subtype, "without flying" and
"-1/-1 counter" qualifiers (Wilhelt fired on every death before); "enters
tapped"; subject conditions (no counters, no decayed, toughness below 1, not
cast from hand); death returns for the card itself or one an observer watched
(Unstoppable Slasher, Luminous Broodmoth, Necroskitter); Liesa's end-step
return; energy and experience counters, with energy costs now checked and
paid; Intruder Alarm, Junk Winder, Hero's Blade, Thornbite Staff, Lord
Skitter, Enduring Courage, Chainer, Amulet of Vigor.

Validation: 12,718 passing tests plus one expected failure across 693 files
(14 new). The fixed audit reads 981/1,000 and 1,789/1,825; the live top
3,000 reads 2,576/3,000 and 5,034/5,926. Drive:
scripts/drive-arrivals-167.mjs. Next: cluster 168, graveyard-leave and
first-spell triggers, then release 0.36.0.

**Development checkpoint after 0.35.0: cluster 166 — attack-declaration
triggers (2026-09-28).** [The milestone](milestones/edhrec-attacks-166.md):
the qualified declarations ("two or more creatures", "one or more Dragons you
control", "power 4 or greater", "non-Gnome", "this creature and/or your
commander", "another player", "an opponent") fire once per declaration off
the attack facts `declareAttackers` now carries; Mangara's and Firemane
Commando's attackers at you; Akiri's equipped attacker; The Ur-Dragon's "draw
that many" then a put from hand; The Earth King's "up to that many basic
land cards"; Ainok Strike Leader's Goblins attacking each opponent; Anim
Pakal's counter-counted Gnomes; Duelist's Heritage's "you may have target …
gain".

Validation: 12,703 passing tests plus one expected failure across 692 files
(10 new). The fixed audit reads 981/1,000 and 1,789/1,825; the live top
3,000 reads 2,564/3,000 and 5,014/5,926. Drive:
scripts/drive-attacks-166.mjs. Next: cluster 167, entering and dying
qualifiers.

**Development checkpoint after 0.35.0: cluster 165 — discard triggers
(2026-09-28).** [The milestone](milestones/edhrec-discards-165.md): the
discard observer reads every clause (Bone Miser's and Waste Not's land
clauses fired never), "a noncreature, nonland card" is one qualifier, a
discard paid as a cost announces the discard (cycling, Wild Mongrel; Archfiend
of Ifnir's "cycle or discard"), "exile that card from your graveyard"
(Necropotence, Currency Converter, Containment Construct's play permission),
Tergrid's sacrifice-or-discard.

Validation: 12,693 passing tests plus one expected failure across 691 files
(6 new; the cycling cost and Archfiend "unread" pins updated). The fixed
audit reads 981/1,000 and 1,788/1,825 (Necropotence); the live top 3,000
reads 2,558/3,000 and 5,004/5,926. Drive: scripts/drive-discards-165.mjs.
Next: cluster 166, attack-declaration triggers.

**Development checkpoint after 0.35.0: cluster 164 — mana triggers
(2026-09-28).** [The milestone](milestones/edhrec-mana-triggers-164.md):
Leyline of Abundance and Badgermole Cub (a creature tapped for mana), Kinnan
(nonland permanents echo), Mana Flare, Heartbeat of Spring, Dictate of
Karametra and Zhur-Taa Ancient (every player's lands echo), Gauntlet of Power
(every basic land of the chosen colour, and its every-player anthem), Fertile
Ground and Regal Behemoth (a mana of any colour), Virtue of Strength (basic
lands triple).

Validation: 12,685 passing tests plus one expected failure across 690 files
(7 new; the Zhur-Taa "refused whole" pin now reads the echo). The fixed audit
is unchanged at 980/1,000 and 1,787/1,825; the live top 3,000 reads
2,554/3,000 and 4,997/5,926. Drive: scripts/drive-mana-triggers-164.mjs.
Next: cluster 165, discard triggers.

**Release 0.35.0 — Replicas and Replacements (2026-09-28).** [The release
notes](milestones/replicas-and-replacements-0350.md): clusters 159 (counter,
token and entry-counter replacements), 160 (mill, draw, life, damage and
proliferate replacements), 161 (token copies), 162 (clones, becoming a copy,
and activation conditions) and 163 (spell and ability copies). Validation:
12,678 passing tests plus one expected failure across 689 files. The fixed
audit reads 980/1,000 and 1,787/1,825. The live top 3,000 reads 2,552/3,000
and 4,989/5,926. Publication status is in release/STATUS-0.35.0.md. Eleven
releases are up (0.25–0.35); the owner should run the prune script. Next:
the next mechanism families by frequency in the top 3,000's dead rows (the
tempting offers and the attacked-curse cycle, "choose any number" modes,
"when you next cast" delayed copies, Rooms, the graveyard-sourced clones).

**Development checkpoint after 0.34.0: cluster 163 — spell and ability
copies (2026-09-28).** [The milestone](milestones/edhrec-spell-copies-163.md):
- **"Copy it"** on a cast trigger (Echoes of Eternity).
- **Thousand-Year Storm's** count, from the cast event's
  instant-and-sorcery ordinal.
- **Jin-Gitaxias**: the "artifact, instant, or sorcery spell" type list (the
  split and the matcher), and its opponent-side counter (the cast observer
  reads every "whenever … cast" clause).
- **Twinning Staff's** one more copy per copy event; **Weaver of Harmony's**
  enchantment source.

Validation: 12,678 passing tests plus one expected failure across 689 files
(7 new; the cast payload pin gains the ordinal). The fixed audit is
unchanged at 980/1,000 and 1,787/1,825; the live top 3,000 reads
2,552/3,000 and 4,989/5,926 (three cards). Drive:
scripts/drive-spell-copies-163.mjs. Next: release 0.35.0 (clusters
159–163).

**Development checkpoint after 0.34.0: cluster 162 — clones, becoming a
copy, and activation conditions (2026-09-28).** [The milestone](milestones/edhrec-clones-162.md):
- **Clones.** Mirrormade, Masterwork of Ingenuity, Chameleon (its own
  name), Sakashima of a Thousand Faces (its other abilities), Imposter Mech
  (a crew 3 Vehicle copy of an opponent's creature).
- **Becoming a copy.** Mirage Mirror's typed list.
- **Activation conditions.** Rivendell, Weathered Wayfarer, Barad-dûr (and
  Amass Orcs X), Glint-Horn Buccaneer, Kitsa, Mirrex, Endless Atlas,
  Sceptre of Eternal Glory, Mox Jasper, Leechridden Swamp, Resonating Lute.
- **Restricted mana.** Mox Opal and Mox Jasper now tap; three rows the mana
  reader never tapped (Spire of Industry's life line, Urza's Workshop,
  Glistening Sphere) stop being credited.

Validation: 12,670 passing tests plus one expected failure across 688 files
(11 new). The fixed audit reads 980/1,000 and 1,787/1,825 (Spire of
Industry's over-claim withdrawn); the live top 3,000 reads 2,549/3,000 and
4,983/5,926 (eight cards). Drive: scripts/drive-clones-162.mjs. Next:
cluster 163, spell and ability copies, then release 0.35.0.

**Development checkpoint after 0.34.0: cluster 161 — token copies
(2026-09-28).** [The milestone](milestones/edhrec-token-copies-161.md):
- **Of the source itself.** Giant Adephage, Homunculus Horde, Bloodforged
  Battle-Axe.
- **Of a target.** Caretaker's Talent ("target token you control"), Astral
  Dragon ("target noncreature permanent", 3/3 flying Dragons).
- **Of what died or was exiled.** Ratadrabik of Urborg's 2/2 black Zombie;
  The Scarab God's 4/4 black Zombie overlay through the graveyard-exile rung.
- **Wedding Ring** ("if it was cast"), **Ocelot Pride** (the city's
  blessing) and **Renewed Solidarity** (the tokens that entered this turn).
- **"Whenever you draw your second card each turn"** (Homunculus Horde,
  Alandra, Jolrael, Emrakul's Messenger, Mischievous Mystic).
- **The Scarab God's** upkeep ("… and you scry X, where X is …") and delayed
  return to hand (The Locust God too).

Validation: 12,658 passing tests plus one expected failure across 687 files
(11 new; the Ocelot Pride / Witch of the Moors "not credited" pins and a
swallowed-clause example updated — both now read whole). The fixed audit
reads 980/1,000 and 1,788/1,825 (The Locust God's return); the live top
3,000 reads 2,541/3,000 and 4,971/5,926 (thirteen cards). Drive:
scripts/drive-token-copies-161.mjs. Next: cluster 162, clones and "becomes a
copy".

**Development checkpoint after 0.34.0: cluster 160 — mill, draw, life,
damage and proliferate replacements (2026-09-28).** [The milestone](milestones/edhrec-replacements-160.md):
- **Mills.** Bruvac's "twice that many" and The Water Crystal's "plus four"
  on an opponent's mill (`replaceMillAmount`).
- **Draws.** Notion Thief takes an opponent's draws other than the first in
  their draw step (`drawStealerFor` in the draw loop).
- **Life.** "That much life plus 1" (Cleric Class, Angel of Vitality) before
  the doublers; Sulfuric Vortex.
- **Damage.** Dictate of the Twin Gods, Artist's Talent's level 3, Fated
  Firepower, Uncivil Unrest, Ojer Axonil's "equal to its power".
- **Proliferate.** Tekuthal's "proliferate twice" (2^n for n Tekuthals).

Validation: 12,646 passing tests plus one expected failure across 686 files
(12 new; the life-gain reader's pin that "plus 1" reads nothing now reads
it). The fixed audit is unchanged at 980/1,000 and 1,787/1,825; the live top
3,000 reads 2,528/3,000 and 4,952/5,926 (seven cards, twelve abilities).
Drive: scripts/drive-replacements-160.mjs. Next: cluster 161, token copies.

**Development checkpoint after 0.34.0: cluster 159 — counter, token and
entry-counter replacements (2026-09-28).** [The milestone](milestones/edhrec-replacements-159.md):
- **Counters.** Winding Constrictor (every kind, and its controller as a
  player), Benevolent Hydra ("another"), Primal Vigor (every creature),
  Lae'zel (the putter, on their own permanents or themselves), Vorinclex's
  halving of an opponent's counters. Entering counters are now put by the
  entering permanent's controller (a planeswalker's starting loyalty doubles
  or halves under Vorinclex).
- **Tokens.** Primal Vigor (every player's), Chatterfang's "that many"
  Squirrels, Stridehangar Automaton's Thopter beside artifact tokens, Divine
  Visitation's Angels.
- **Entering with additional counters** from another permanent: Renata,
  Giada, Arwen, Dragonstorm Globe, Grumgully (`entryCounterGrantOf`).

Validation: 12,632 passing tests plus one expected failure across 685 files
(16 new). The fixed audit is unchanged at 980/1,000 and 1,787/1,825; the live
top 3,000 reads 2,521/3,000 and 4,940/5,926 (five cards, fourteen abilities).
Drive: scripts/drive-replacements-159.mjs. Next: cluster 160, the mill,
draw, life and damage replacements.

**Release 0.34.0 — Tolls and Tokens (2026-09-27).** [The release
notes](milestones/tolls-and-tokens-0340.md): clusters 154 (token counts),
155 (edicts and survivor wipes), 156 (mass returns and qualified wipes), 157
(cost modifiers) and 158 (drains and compound riders). Validation: 12,615
passing tests plus one expected failure across 684 files. The fixed audit
reads 980/1,000 and 1,787/1,825. The live top 3,000 reads 2,516/3,000 and
4,926/5,926. Publication status is in release/STATUS-0.34.0.md. Ten releases
are up (0.25–0.34); the owner should run the prune script. Next: the next
mechanism families by frequency in the top 3,000's dead rows (the
attacked-curse cycle, tempting offers of tokens, "choose any number" modes,
the second-card-drawn triggers, counter replacements).

**Development checkpoint after 0.33.0: cluster 158 — drains and compound
riders (2026-09-27).** [The milestone](milestones/edhrec-drains-158.md):
- **"… and you …"** read as two sentences when no template reads it whole:
  Midnight Reaper, the Swords of Fire and Ice, War and Peace, Light and
  Shadow, Kambal, Consul of Allocation, Quintorius Kand, Aurelia.
- **Every player.** "Each player loses N life" (Stormfist Crusader, Summon:
  Primal Odin).
- **The event's player.** "That creature's controller" in a trigger that
  targets nothing (Revenge of Ravens, Parasitic Impetus, Hissing Miasma);
  "you may have that player lose 1 life" (Suture Priest, Blood Seeker).
- **The entering creature's toughness** (Righteous Valkyrie, Verdant Sun's
  Avatar, Wolverine Riders); **Kaervek's** mana-value damage; **Dark
  Confidant's and Yuriko's** reveal.

Validation: 12,615 passing tests plus one expected failure across 684 files
(10 new). The fixed audit is unchanged at 980/1,000 and 1,787/1,825; the live
top 3,000 reads 2,516/3,000 and 4,926/5,926 (ten cards). Drive:
scripts/drive-drains-158.mjs. Next: release 0.34.0 (clusters 154–158).

**Development checkpoint after 0.33.0: cluster 157 — cost modifiers
(2026-09-27).** [The milestone](milestones/edhrec-cost-modifiers-157.md):
- **The taxes and discounts on other spells.** "Spells your opponents cast
  cost {1} more" (Grand Arbiter Augustin IV, God-Pharaoh's Statue), with
  types (Aura of Silence) or zones (Aven Interrupter); graveyard and exile
  discounts (Emet-Selch, Doc Aurlock); a mana-value floor (It That Heralds the
  End); creature types (Ancient Cellarspawn).
- **The self-reductions.** Embercleave, Ancient Stone Idol, Emrakul, the
  Promised End, Bloodsoaked Insight, Hagra Mauling, Cavern-Hoard Dragon,
  Metalwork Colossus.
- **The activation discounts.** Training Grounds, Forensic Gadgeteer, Fighter
  Class's equip, Voldaren Estate's Vampires.

Validation: 12,604 passing tests plus one expected failure across 683 files
(13 new). The fixed audit is unchanged at 980/1,000 and 1,787/1,825; the live
top 3,000 reads 2,506/3,000 and 4,907/5,926 (eight cards; seven self-cost
lines are now casting properties, not rows). Drive:
scripts/drive-cost-modifiers-157.mjs. Next: cluster 158, drains and
compound riders, then release 0.34.0.

**Development checkpoint after 0.33.0: cluster 156 — mass returns and
qualified wipes (2026-09-27).** [The milestone](milestones/edhrec-mass-returns-156.md):
- **The mass returns.** Several card types, "legendary permanent", a mana
  value cap or the spell's X (Brilliant Restoration, Resurgent Belief,
  Primevals' Glorious Rebirth, Raise the Past, Ascend from Avernus);
  Bloodline Bidding's chosen type.
- **The qualified wipes.** "with no counters on them", "that aren't
  enchanted", "that entered this turn", "that aren't legendary" and a comma
  list (Damning Verdict, Winds of Rath, Force of Despair, Urza's Ruinous
  Blast, Nevinyrral's Disk).
- **The "each … to its owner's hand" bounces.** Wave Goodbye,
  Desynchronization, Scourge of Fleets.

Validation: 12,590 passing tests plus one expected failure across 682 files
(14 new). The fixed audit is unchanged at 980/1,000 and 1,787/1,825; the live
top 3,000 reads 2,498/3,000 and 4,895/5,933 (fourteen cards). Drive:
scripts/drive-mass-returns-156.mjs. Next: cluster 157, cost modifiers.

**Development checkpoint after 0.33.0: cluster 155 — edicts and survivor
wipes (2026-09-27).** [The milestone](milestones/edhrec-edicts-155.md):
- **The targeted edict.** "Target player sacrifices a creature" (Liliana of
  the Veil's −2, Diabolic Edict) aims at a player; the walk asks that seat.
- **The edict of the greatest.** Soul Shatter, Flare of Malice, Professor
  Onyx's −3 and Crackling Doom (after its damage): the pool is the tie for
  greatest power or mana value.
- **The survivor wipes** (`engine/survivorWipe.js`): Cataclysm, Cataclysmic
  Gearhulk, Liliana, Dreadhorde General's −9, Single Combat, Divine
  Reckoning, Slaughter the Strong, Tragic Arrogance, The Eternal Wanderer's
  −4, Duneblast and Mount Doom — one question per slot, the rest sacrificed
  or destroyed at once; Single Combat's cast lock until the end of its
  caster's next turn (`castLocksUntil`).

Validation: 12,576 passing tests plus one expected failure across 681 files
(16 new). The fixed audit reads 980/1,000 and 1,787/1,825; the live top
3,000 reads 2,484/3,000 and 4,881/5,933 (six cards, eleven abilities).
Drive: scripts/drive-edicts-155.mjs. Next: cluster 156, mass returns and
qualified wipes.

**Development checkpoint after 0.33.0: cluster 154 — token counts
(2026-09-27).** [The milestone](milestones/edhrec-token-counts-154.md):
- **The bare X.** "Create X …" with no where-tail is the {X} spell's own X
  (Secure the Wastes, Grand Crescendo, Song of Totentanz); Awaken the Woods'
  Forest Dryads are Land Creatures that tap for {G}.
- **If X is N or more.** Finale of Glory's Angels gated on X; White Sun's
  Twilight's wipe of every other creature moved before its Mites.
- **The grant after the mint.** "Creatures you control gain …" reaches the
  tokens the same ability just made.
- **Counts and bodies.** Army of the Damned's thirteen; Wurmcoil Engine's two
  Wurms; Mahadi's deaths this turn (`creaturesDiedThisTurn`); Cavern-Hoard
  Dragon's damaged player's artifacts; Goldvein Hydra's power; Aura
  Mutation's destroyed enchantment's mana value (the casualty ledger);
  Urabrask's Forge's X/1.
- **Gold, Blood and Lander tokens** (Curse of Opulence, Voldaren Estate,
  Horizon Explorer).

Validation: 12,558 passing tests plus one expected failure across 680 files
(16 new). The fixed audit is unchanged at 980/1,000 and 1,786/1,825; the live
top 3,000 reads 2,478/3,000 and 4,870/5,933 (fourteen cards). Drive:
scripts/drive-token-counts-154.mjs. Next: cluster 155, the selective edicts.

**Release 0.33.0 — Gifts and Grudges (2026-09-25).** [The release
notes](milestones/gifts-and-grudges-0330.md): the 0.32.0 play report (the
parked-queue freeze and its backstop, The Beamtown Bullies, Illusionist's
Bracers) and clusters 149 (halves and life totals), 150 (puts from hand),
151 (graveyard tutors), 152 (control changes) and 153 (drawback creatures).
Validation: 12,542 passing tests plus one expected failure across 679 files.
The fixed audit reads 980/1,000 and 1,786/1,825. The live top 3,000 reads
2,464/3,000 and 4,856/5,933. Publication status is in
release/STATUS-0.33.0.md. Nine releases are up (0.25–0.33); the owner
should run the prune script. Next: Riftsweeper's target in exile, morph
(Ebonblade Reaper), Treasure Nabber's mana-ability trigger, or the next
mechanism family by frequency in the top 3,000's dead rows.

**Development checkpoint after 0.32.0: cluster 153 — drawback creatures
(2026-09-25).** [The milestone](milestones/edhrec-drawbacks-153.md):
- **Negator and Mindslicer.** "sacrifice that many permanents" (the damage
  event's number, read by the keep-sacrifice rung); "each player discards
  their hand".
- **Eater of Days.** SKIP_TURNS and `turnSkips` (a mirror key), spent in
  `nextTurnOf` wherever the seat's turn — an extra one too — would begin.
- **Leveler, Inverter of Truth, Worldgorger Dragon.** The library exiled
  (face down); the linked exile and its return to the owners.
- **Bane of Bala Ged.** `engine/defenderExile.js`, the defending player's
  choice. **Breaker of Armies.** The Lure requirement per blocker–attacker
  pair in `engine/blockRequirements.js`.
- **Hellcarver Demon, Boldwyr Heavyweights, Magus of the Wheel, Sting.** The
  free resolution cast, the opponents' search walk, the activated wheel, and
  "untap equipped/enchanted creature".

Validation: 12,542 passing tests plus one expected failure across 679 files
(16 new). The fixed audit is unchanged at 980/1,000 and 1,786/1,825; the live
top 3,000 reads 2,464/3,000 and 4,856/5,933. Drive:
scripts/drive-drawbacks-153.mjs. Next: release 0.33.0.

**Development checkpoint after 0.32.0: cluster 152 — control changes
(2026-09-25).** [The milestone](milestones/edhrec-control-152.md):
- **The anchor.** A plain "gain control of target creature" lasts after its
  source is gone (CR 611.2; it used to hand Keiga's creature straight back);
  only "for as long as you control …" anchors, the source by name too
  (Kellogg, `boundName`).
- **The riders and the gifts.** "Untap that permanent" (Zealous Conscripts),
  "It becomes a Vampire …" (Captivating Vampire), riders on a permanent the
  controller already controls; Humble Defector, Homeward Path, Insurrection.
- **Gilded Drake.** Its own no-fizzle arm: no exchange, and it is sacrificed.
- **Bronze Bombshell.** The state trigger (CR 603.8), raised with the
  state-based actions whatever put it under a non-owner's control.
- **Alexios.** The upkeep pass (`passSelf`); `engine/selfRestrictions.js` —
  "can't be sacrificed" in the sacrifice pools and MOVE_CARD, "can't attack
  its owner" in `canAttackSeat` (its walkers stay attackable).
- **Coveted Jewel.** The `unblockedOnYou` event, once per attacker/defender.

Validation: 12,526 passing tests plus one expected failure across 678 files
(19 new). The fixed audit is unchanged at 980/1,000 and 1,786/1,825; the live
top 3,000 reads 2,461/3,000 and 4,852/5,933. Drive:
scripts/drive-control-152.mjs. Next: cluster 153, drawback creatures, then
release 0.33.0.

**Development checkpoint after 0.32.0: cluster 151 — graveyard tutors
(2026-09-25).** [The milestone](milestones/edhrec-graveyard-tutors-151.md):
- **The filter.** "nonlegendary" in `parseSearchFilter` and both matchers
  (Unmarked Grave).
- **The split searches.** `engine/splitSearch.js`: the searcher picks (as
  many as printed, different names when printed), the chooser — the
  controller or the targeted opponent — splits the finds between hand and
  graveyard, then the moves, the rider, the shuffle. Final Parting, Jarad's
  Orders, Intuition, Gifts Ungiven, Oriq Loremage. `chooserSeat` is a mirror
  key; coverage-report credits `soleSplitSearch` spells.
- **The typed discard cost.** "Discard a creature card" (Fauna Shaman,
  Survival of the Fittest).
- **Old Stickfingers.** `REVEAL_UNTIL_COUNT`.

Validation: 12,507 passing tests plus one expected failure across 677 files
(8 new). The fixed audit is unchanged at 980/1,000 and 1,786/1,825; the live
top 3,000 reads 2,457/3,000 and 4,843/5,933 (six cards). Drive:
scripts/drive-graveyard-tutors-151.mjs. Next: cluster 152, control changes.

**Development checkpoint after 0.32.0: cluster 150 — puts from hand
(2026-09-25).** [The milestone](milestones/edhrec-hand-puts-150.md):
- **The walk.** `putFromHand` learns `count` ("any number of", "up to N") and
  `putter` (each opponent, each other player); `handPutWalkShape` (the put
  last, after self-emitting atoms) is served by `engine/handPutWalk.js`: the
  putters in APNAP order, the human asked which cards, engine seats by
  `aiPutPicks`, everything entering together. Ghalta, Wrenn and Seven's 0,
  Ugin's −10, Tempting Wurm, Hunted Wumpus.
- **Kodama of the East Tree.** The put capped by the entering permanent's
  mana value (`mvCap`), stamped `putBy` on what it brings, and the
  `notPutBySource` intervening condition.
- **The activated put-land.** Horizon of Progress and PuPu UFO resolve
  through the put-land rung.

Validation: 12,499 passing tests plus one expected failure across 676 files
(10 new). The fixed audit reads 980/1,000 and 1,786/1,825 (Kodama); the live
top 3,000 reads 2,451/3,000 and 4,837/5,933. Drive:
scripts/drive-hand-puts-150.mjs. Next: cluster 151, graveyard tutors.

**Development checkpoint after 0.32.0: cluster 149 — halves and life
totals (2026-09-25).** [The milestone](milestones/edhrec-halves-149.md):
- **The size.** `resolveXAmount`: `half` (another size halved, rounded as
  printed) over `playerLife` and `librarySize` (the addressed seat's, else
  the controller's); `parseXDescriptor` reads "half <size>, rounded up|down".
- **The templates.** Halved life loss (Ebonblade Reaper both ways,
  Unstoppable Slasher, Quietus Spike), halved mills (Traumatize, Overture —
  opponent-only when printed so — and Maddening Cacophony's kicked instead on
  the one mill atom), Peer into the Abyss (`drawLoseAmountsFor`), half X
  draws and tokens (Wan Shi Tong, The Goose Mother; `rebindCostX`), "life
  total becomes N" (`setLife`), Soulgorger Orgg's linked loss and regain
  (`REMEMBER_ENTRY_LIFE_LOSS`, `entryLifeLost`, scrubbed on a new object).
- **Master of Cruelties.** "attacks a player and isn't blocked" joins the
  unblocked trigger (not against a planeswalker); `NO_COMBAT_DAMAGE` stamps
  the combat and combatResolve.js skips a stamped unblocked attacker;
  `attacksOnlyAlone` (attackers.js) refuses it in company.
- **Sign in Blood's human path.** A player targeted at cast is not asked
  again at resolution.

Validation: 12,489 passing tests plus one expected failure across 675 files
(19 new). The fixed audit is unchanged at 979/1,000 and 1,785/1,825; the live
top 3,000 reads 2,448/3,000 and 4,831/5,933 (six cards, nine abilities).
Drive: scripts/drive-halves-149.mjs. Next: cluster 150, puts from hand
(the opponents' too).

**Development checkpoint after 0.32.0: the 0.32.0 play report
(2026-09-25).** [The milestone](milestones/play-report-0320.md):
- **The freeze.** An engine seat's plan parked behind the human's
  instant-speed play (the busy-stack guard) was never woken when the
  resolution ended in the graveyard pick: its completion was the one
  answering handler without `resumeAiQueueIfIdle`, so the seat stayed flagged
  executing, the loop answered "queue owns it", and the game froze with an
  empty stack. The pick's completion and close, the may-gate and the pay-gate
  answers resume a parked queue; the pick gates the priority loop
  (`COMPONENT_PROMPTS` `gates`); and a backstop effect arms the resume for any
  queue nothing will wake (entries parked, no run, no wake-up armed, an empty
  stack, no question open), recorded in the debug capture.
- **The Beamtown Bullies.** `engine/opponentReanimationShape.js` +
  `engine/opponentReanimation.js`: one rung-only atom for "Target opponent
  whose turn it is puts target nonlegendary creature card from your
  graveyard onto the battlefield under their control. It gains haste. Goad
  it. At the beginning of the next end step, exile it." The card is the
  activation's graveyard target (followed as that object); the player is the
  active opponent, enforced as an activation condition
  (`activeOpponentTarget`); the resolution re-checks both, moves the card
  with the put riders (`putHaste`, the delayed exile) and goads it for the
  activator. The reanimation entry no longer claims "under their control".
- **Illusionist's Bracers.** `equippedAbilityCopyOf` (stackCopies.js) reads
  the free, mandatory copy beside Battlemage's paid one; only the copy's
  targets are asked.
- **Drive.** `scripts/drive-opponent-reanimation.mjs` (scenario
  `opponent-reanimation`): Necromancy flashed in an engine seat's main phase
  with its plan parked — the pick wakes the plan (the 0.32.0 Tabletop times
  out there); the Bullies with the Bracers give that seat two hasty, goaded
  creatures, exiled into the human's exile at the end step.

Validation: 12,470 passing tests plus one expected failure across 674 files
(20 new); lint is clean of errors (three stale imports removed). The fixed
audit is unchanged at 979/1,000 and 1,785/1,825; the live top 3,000 reads
2,442/3,000 and 4,822/5,933 (Illusionist's Bracers). Next: clusters 149–153
toward 0.33.0.

**Release 0.32.0 — Discovery and Dilemma (2026-09-25).** [The release
notes](milestones/discovery-and-dilemma-0320.md): clusters 144 (intervening
conditions), 145 (discover and granted cascade), 146 (the Nth time an
ability resolves, with mana kept between steps), 147 (the punishers and the
Courts' monarch branch) and 148 (statics that hold "as long as").
Validation: 12,450 passing tests plus one expected failure across 673 files.
The fixed audit reads 979/1,000 and 1,785/1,825. The live top 3,000 reads
2,442/3,000 and 4,821/5,933. Publication status is in
release/STATUS-0.32.0.md. Eight releases are up (0.25–0.32); the owner
should run the prune script. Next: the Courts still waiting (Court of
Garenbrig's distributed counters, Court of Cunning's any number of target
players, Regal Behemoth's monarch-gated mana), an Equipment's own "as long
as" (Caduceus), or the next mechanism family by frequency in the top
3,000's dead rows.

**Development checkpoint after 0.31.0: cluster 148 — statics that hold "as
long as" (2026-09-25).** [The milestone](milestones/edhrec-conditional-148.md):
- **The condition.** `engine/staticConditions.js`: `staticConditionOf`
  (leading and trailing "as long as"), `staticConditionHolds` (life, an
  opponent's life, the city's blessing from its stamp, graveyard types and
  counts, life over the starting total, untapped, counters on it, controlled
  counts, your commander, an opponent's permanent); statics.js
  conditionalGrants pushes `{ text, condition }` for any line the older forms
  did not take; activeGrantSentences asks it as the map is built.
- **The static.** An anthem the lord path reads, or the new self static
  (`selfStaticOf`, refused whole unless every keyword reads —
  `wholeKeywordTail`); `mustAttack` read by attackers.js. The audit credits a
  line through the `ownsStaticGrant` recursion over conditionalGrants.
- **The review.** A sentence with its own "unless"/"if" is no self static;
  "has …" must be keywords only; attached subjects are left to the attach
  path; `cardTypeLinesOf` (engine/cardTypes.js) gives a split card both
  halves' types in a graveyard; a forced attacker never pays an attack tax;
  Tabletop's PASS_PHASE declares for every seat and `advanceStepFrom`
  declares at an undeclared declare-attackers step (the ribbon walk stops if
  anything attacked); `grantedKeywordsNow` feeds the preview's "Has now:"
  line and the prompt's; the grant and self-static parses are cached per text.

**Development checkpoint after 0.31.0: cluster 147 — the punishers and the
Courts' monarch branch (2026-09-25).** [The milestone](milestones/edhrec-punisher-147.md):
- **The punishers.** `engine/punisherParse.js` (a leaf) reads "… loses N life
  / deals N damage … unless they sacrifice a <type> or discard N cards",
  "Repeat the following process X times.", "Then for each <kind> counter on
  it,"; the `punisher` atom is rung-only (`punisherShape`: the punisher last
  after emitting pre-effects; a spell escape); `engine/punisher.js` walks
  rounds × APNAP seats — the human via a resumable 'options' then 'cards'
  request (resumer `punisher`, the next question parked by settle), engine
  seats via `punisherPolicy` — and applies each round's choices together.
  Torment of Hailfire, Painful Quandary, Tergrid's Lantern, Rottenmouth
  Viper, Court of Ambition, Mogis.
- **The monarch branch.** `engine/conditionBranches.js`: ". If you're the
  monarch, … instead" / "Then if you're the monarch, …" onto
  `ability.conditionBranches`; asked at resolution; the variant (stamped
  `conditionHolds`, also on originalCard for re-matches) re-enters the rungs.
  Court of Grace, Court of Ambition.
- **Review.** The walk's players are `facingSeats` (registered in mirror.js
  SIDE_VALUE_KEYS — an ai2/ai3 walk resolved on its seat view had punished
  its caster); rounds and pre-effects apply with `punisherDeferred` (triggers
  stacked, announcement and SBAs deferred to `finish`); each question has its
  own `payload.index`; a departed seat is walked past; the rung re-matches
  the curse scan's ability-less items (Torment of Scarabs).

**Development checkpoint after 0.31.0: cluster 146 — the Nth time an
ability resolves (2026-09-24).** [The milestone](milestones/edhrec-nth-146.md):
- **The count.** `engine/nthResolution.js`: `nthResolutionClause` splits "If
  this is the second time this ability has resolved this turn, …" off the
  clause; abilities.js `classifyClause` compiles the base and parses each
  branch onto `ability.nthResolution` (an unread branch unreads the whole);
  a card stamped `nthOrdinal` compiles as that resolution's variant. The
  counting rung (top of `resolveScriptedItem`) stamps the count —
  `nthResolutions[key]` on the source object (enteredAt), `nthBefore` on its
  waiting triggers — and re-enters with the chosen ability; a request-only
  result carries the count as an `NTH_RESOLUTION_STAMP` mutation; a fizzle
  is not counted. Rumor Gatherer, Tannuk, Scythecat Cub, Nissa, Ashling,
  Sephiroth.
- **Also.** The rummage ("discard a card, then draw a card": the human's
  draw parks on the discard request's `thenMutations`); "each opponent and
  each creature (and planeswalker) they control" damage; `leadingAnyColorMana`
  (a colour asked or chosen, the rest applied with it); doubling "that
  creature" (the branch's own target).
- **Mana retention.** `engine/manaRetention.js` read by
  `emptyManaAtBoundary(pool, nextTurn, retention)` at every pool reset in
  services/gameEngine.js and combatDamage.js: a colour (Ashling, Leyline
  Tyrant, Electro, Omnath), all (Upwelling), or colorless instead (Kruphix),
  restricted lots kept; pools now also empty entering the draw step.
- **Review.** The chosen variant keeps `nthOrdinal` (stackedEffectRequired,
  so an unforced trigger still resolves) and `nthBranches`; the trigger's
  own snapshot keeps the count if the source died; `countedOutsideRungs` for
  the enactor and "Resolve It Myself"; everything after a rummage's discard
  is marked `afterDiscardOf` and parked; scenarios round-trip
  `nthResolutionsThisTurn`.

**Development checkpoint after 0.31.0: cluster 145 — discover and granted
cascade (2026-09-24).** [The milestone](milestones/edhrec-discover-145.md):
- **Discover.** `engine/discover.js`: `discoverAtomOf` (a number, X off the
  event's subject, "you may"), `discoverWithTreasuresOf` (Hit the Mother
  Lode), `beginDiscoverResolution` (cascade's walk, limit inclusive, the same
  `pendingResolutionCast` window with a `discover` record);
  `finishResolutionCast` puts the card not cast into the hand and pays the
  Treasures; the rung sits beside cascade's (resolution.js) and takes
  triggers, activated abilities and spells (copies too). `discover` is a
  rung-only kind (a gate cannot pay into it). Chimil, Trumpeting Carnosaur,
  Hit the Mother Lode, Monstrous Vortex, Pantlaza, Quintorius Kand's −3,
  Buried Treasure.
- **Pantlaza.** "Do this only once each turn" is the discover's
  (`onceEachTurn` on the atom): every Dinosaur triggers; the once is stamped
  on the source object (`discoveredTurn`, guarded by `enteredAt`) and on its
  waiting triggers (`discoverSpentTurn`); the human is asked the may
  (`discoverMayRequest`, resumer `discoverMay`); the practice seat waits for
  a larger pending discover.
- **Granted cascade.** `cascadeGrantOf`/`cascadeGrantsFor` (resolutionCast.js),
  counted at cast (events.js), the statics only when a grantor is out:
  Imoti, Zhulodok.
- **Also.** `castStatQualifierOf` (abilityTriggers.js) reads a cast
  qualifier after "spell" — "with power 5 or greater", "N or less", "with
  mana value 4, 5, or 6" (the splitter keeps the list); Up the Beanstalk's
  "enters and whenever you cast" compound; "a permanent spell";
  `entrySelfOrTypeOf` takes the card's own name; the audit credits the
  discover spell, activated discovers and keyword-plus-grant cards
  (Wild-Magic Sorcerer).
- **Seats.** The human's window: "Put <card> into your hand"; the engine
  answers for the AI seats as it does for cascade.
- **Not done.** Digsite Conservator's paid discover (refused whole), the
  mana-source discovers (Tecutlan, Rain of Riches).

**Development checkpoint after 0.31.0: cluster 144 — intervening
conditions (2026-09-24).** [The milestone](milestones/edhrec-conditions-144.md):
- **The reader.** `engine/boardTriggerConditions.js` gains a parameterized
  list (`parameterized`: lifeGained, lifeLost, tokenCreated, attacked,
  lifeAtLeast, lifeOverStarting, handExactly, opponentMonarch,
  subjectMoreCreatures, subjectEmptyHand, opponentCreatures,
  graveyardCreatures, permanentsNotOwned, noCreatures, colorPermanent,
  sourceCounters) returning `{kind, effect, params}`; the
  params ride `interveningIf` and `boardTriggerConditionHolds(kind, ctx,
  params)` reads the trackers. `state.startingLife` is recorded at game start.
- **When it is asked.** At the event and at resolution; `conditionedOut`
  (events.js) gives the observed events the phase scan's rule — a false
  condition triggers nothing, no enactor wrapper.
- **Effects.** "each player this creature attacked this turn loses the game"
  (`attackedBySource`, reading the new `attackedPlayersThisTurn`), "that
  player draws N cards" (Horn of Greed, Forced Fruition, Ghirapur Orrery),
  Cosmos Elixir's otherwise-branch, Roiling Vortex's "to cast that spell"; the
  damage template refuses a leading "If …," it would drop.
- **Seats.** The may-gate (engine and the human's request) carries the event's
  actor for "that player" outside combat; an optional any-target trigger
  offers the human "Deal no damage" and the practice seat never hits itself.
- **Audit.** A condition beside an unread effect is not credited
  (`decisionServedTrigger`); Claim Jumper demoted honestly.

A review (two reviewers) found a read condition beside an unread effect
resolving as a silent no-op, the damage template dropping a leading "If …,"
(Fevered Visions, Roiling Vortex — now served —, Grab the Prize, Reckless
Handling), Valakut undercounting Mountains entering together (withdrawn),
Angel of Destiny counting a planeswalker's controller, the practice seat
aiming at its own creature, and a scenario losing the starting life and the
turn's tallies; all fixed with tests.

Validation: 12,362 passing tests plus one expected failure across 669 files.
The live top 3,000 reads 2,418/3,000 and 4,780/5,935 (twelve cards and twenty
rows gained; Claim Jumper, Grab the Prize and Reckless Handling honestly
demoted); the fixed top 1,000, the corpus and the presets are unchanged.
Three scenes were driven; four-seat Practice pods passed. Next: cluster 145.

**Release 0.31.0 — Quotes and Casualties (2026-09-24).** [The release
notes](milestones/quotes-and-casualties-0310.md): clusters 139 (the casualty
ledger), 140 (what a sacrifice took), 141 (event amounts), 142 and 143
(quoted granted abilities, with emblems). Validation: 12,333 passing tests
plus one expected failure across 668 files. The fixed audit reads 977/1,000
and 1,783/1,825. The live top 3,000 reads 2,408/3,000 and 4,763/5,935.
Publication status is in release/STATUS-0.31.0.md. Seven releases are up
(0.25–0.31); the owner should run the prune script. Next: the quotes still
open (Thornbite Staff's untap trigger, Zombie Master's swampwalk for every
Zombie, the Tezzeret/Tamiyo/Wrenn/Sephiroth emblems) or the next mechanism
family by frequency in the top 3,000's dead rows.

**Development checkpoint after 0.30.0: cluster 143 — quoted granted
abilities, part two (2026-09-24).** [The milestone](milestones/edhrec-grants-143.md):
- **Mana grants.** `manaGrants` learns "creature tokens", "Foods", "each land
  and Ally" and a basic land type (MANA_GRANT_RE), and the permanent an Aura
  or Equipment is on (`attachedManaGrantOf`): Insidious Roots, Springleaf
  Parade, Night of the Sweets' Revenge, Great Divide Guide, Paradise Mantle,
  Abundant Growth.
- **Activated grants.** `engine/grantedActivations.js` reads "Equipped/
  Enchanted creature has "<cost>: <effect>"", "Lands/Creatures you control
  have …" and "Other <Type>s have …"; statics stamps `grantedActivations`,
  `compileAbilities(card, statics)` compiles them as the receiver (id
  `#granted.`, marker `activationGrant`, existence checked by
  `activationAbilityExists`). Umbral Mantle, Thornbite Staff's ping,
  Bootleggers' Stash, Zombie Master.
- **Ability loss.** `grantSurvivesLoss`: a grant older than the receiver's
  loss of all abilities is dropped, a newer one stays, a printed-only loss (a
  basic land type set) drops none and a control lock drops all; the mana
  stamps run after the land type grants (Urborg's Swamps); the mana solver
  reads the survivors.
- **Emblems.** `engine/quotedEmblem.js`: "You get an emblem with "…"" is an
  `ADD_QUOTED_EMBLEM` (`state.emblems` kind `quoted`) when `quotedEmblemServed`;
  statics reads the emblem as a virtual source (`quotedEmblemCard`,
  `isEmblem` in staticClauses) for keyword and mana grants; the bus stacks its
  trigger (`quotedEmblemTriggersFor`) and counts Ral's storm
  (`emblemStormCount`); `withoutEmblemQuotes` keeps a planeswalker from
  observing its own emblem's quote (Chandra's cast, Tezzeret's combat).
- **Seats.** Prompt rows say "granted by"; each seat's emblems are in the
  prompt; the card menu and ability picker name a grant's source; the
  scoreboard's emblem badge carries its text.
  The practice seat pings after combat when its creature could attack; a
  stale granted id is refused; a land's Treasure tap is not a response.

A review (two reviewers) found a control lock's loss read as no loss, a
basic land type removing grants it must leave, Liliana's emblem missing
Urborg's Swamps, an emblem cast trigger ignoring its spell qualifier and a
dies one the resolver declined, audit over-claims (irregular plurals, attach
wordings), a stale granted id swapped for the remaining ability, the
practice seat's main-phase ping and a Treasure tap holding response windows
open; all fixed with tests.

Validation: 12,333 passing tests plus one expected failure across 668 files
(29 new). The live top 3,000 reads 2,408/3,000 and 4,763/5,935 (+5 cards, +13
rows, no regression); the fixed top 1,000 (977/1,000, 1,783/1,825), the
supplied corpus (294/310, 538/586) and the presets are unchanged. Four scenes
were driven; four-seat Practice pods passed. Next: RELEASE 0.31.0 (clusters
139–143).

**Development checkpoint after 0.30.0: cluster 142 — quoted granted
abilities, part one (2026-09-24).** [The milestone](milestones/edhrec-grants-142.md):
- **Tokens with an ability.** "Create a … token with "<quote>"": the quote is
  the token's own printed line beside its keywords (`tokenQuoteServed`: one
  trigger, activated or mana ability that compiles whole; `parseSentence`
  asks the token spec first). Beledros Witherbloom, Sedgemoor Witch, Circle
  of Power, Mage Siege, Fable's Goblin Shaman, Freyalise's Elf Druid. The
  dies observer skips a created token's quote in its creator's text.
- **Death returns.** One template for "Until end of turn, target creature
  [gets +N/+M and] gains "When this creature dies, return it …[ with a +1/+1
  counter][ and you create a Treasure token]."" and Malakir Rebirth: the
  pump, the counter (`entryCounters`), the Treasure (departureReturnShape /
  departureReturnResolution).
- **An Aura's or Equipment's trigger.** A quote after a keyword list
  (`QUOTE_AFTER_KEYWORDS`); combat damage to a player delivered for the host
  (`combatDamageWatches`, attachment grants only, the host's controller only,
  `hostQuoteDeliverable`); "exile that creature" is the damaged one
  (`damagedBackReference`, Kaldra); the audit owns such a sentence
  (`hostQuotesServed`). A back-reference whose creature is gone does nothing.
- **Also.** One creature type for a mass pump's noun ("Wizards you control
  get +1/+0 and gain lifelink": Circle of Power, Elvish Warmaster, Lathliss).
- **Seats.** The practice seat answers removal with a death-return spell and
  keeps helpful Auras on its own creatures; the model is told of a
  death-return grant.

A review (two reviewers) found Security Bypass's counter on the Aura, lost
self triggers and enactor paths, a loose keyword list, Kaldra handing a dead
creature to the enactor and the practice seat's Aura and death-return play;
all fixed with tests.

Validation: 12,303 passing tests plus one expected failure across 667 files
(23 new). The fixed audit gains Bear Umbra's line (977/1,000, 1,783/1,825);
the live top 3,000 reads 2,403/3,000 and 4,750/5,935 (+6 cards, +20 rows, no
regression); the supplied corpus reads 294/310 and 538/586. Three scenes were
driven; four-seat Practice pods passed. Next: cluster 143, granted mana and
activated abilities (Paradise Mantle, Abundant Growth, Insidious Roots,
Bootleggers' Stash, Zombie Master) and emblems.

**Development checkpoint after 0.30.0: cluster 141 — event amounts
(2026-09-24).** [The milestone](milestones/edhrec-events-141.md):
- **The number.** "That much" and "that many" read the event's payload
  (`engine/eventAmount.js`: `eventAmountOf`, `eventFactsOf`) — an ordinary X
  (`xFrom: { kind: 'eventAmount' }`) handed on by every rung (inline, stacked,
  may-gate with the human's `eventFacts`, E7, E7b). A damage trigger naming
  its recipient reads the source→recipient total (`damageToRecipient`),
  otherwise `damageBySource`. Vilis, Body of Knowledge, Cold-Eyed Selkie,
  Starwinder.
- **What fires.** A damage condition is scoped by its subject
  (`damageSubjectOf`); recipient-named triggers fire once per source and
  recipient (`firstForRecipient`); "noncombat damage"; commander and creature-
  type gates; "during your turn" / "during an opponent's turn" gate any
  trigger; the damage-received observer reaches every listener; Simic
  Ascendancy's counters. Coastal Piracy, Kediss, Questing Beast and
  Obliterator no longer fire for other seats' combat.
- **Faces and bodies.** "It" is the trigger's subject (`sourceIsSubject`):
  each other opponent, the chosen player (Stuffy Doll), that creature's
  controller, each creature that player controls (Balefire), "you and that
  player each gain"; that many counters and tokens (Hornet Nest, Quilled
  Greatwurm, Power Fist's grant, Nykthos Paragon); aimed at the damaged seat
  (Questing Beast, Chandra's Incinerator) or any non-Dragon (the Wrathful
  Dragons).
- **Also.** "One or more … enter" once each turn fires (Welcoming Vampire,
  Tocasia's Welcome, Elvish Warmaster); Alela and Wavebreak Hippocamp read
  their turn; "destroy it" destroys the damage's source (No Mercy, Mikaeus).
- **Audit.** Each trigger is probed with its own event's facts only; an
  event-sized trigger on an event with no number is never a decision.

A review (two reviewers) found phantom triggers (a regression with The Cabbage
Merchant), an engine seat naming itself for Stuffy Doll and decking itself
off Starwinder, and a crediting hazard; all fixed with tests.

Validation: 12,280 passing tests plus one expected failure across 666 files
(43 new). The fixed audit is unchanged at 977/1,000 and 1,782/1,825; the live
top 3,000 reads 2,397/3,000 and 4,730/5,935 (+12 cards, +21 rows; Ingenious
Artillerist demoted honestly); the supplied corpus reads 294/310 and 535/586.
Four scenes were driven; four-seat Practice pods passed. Next: cluster 142,
quoted granted abilities (tokens with a quoted ability, temporary death
returns, triggers an Equipment or Aura grants its creature).

**Development checkpoint after 0.30.0: cluster 140 — what a sacrifice took
(2026-09-24).** [The milestone](milestones/edhrec-sacrificed-140.md):
- **One record.** A spell's additional sacrifice and an activated sacrifice
  cost record the same last-known record as the casualty ledger
  (`lastKnownRecord`: power and toughness with counters and anthems, mana
  value, legendary, controller, owner); the spell rung passes `costPaid`.
- **The readers.** Fling and Kazuul's Fury (the target chosen at cast), Life's
  Legacy, Momentous Fall, Nasty End (`legendaryInstead`), Sacrifice's mana,
  Birthing Pod, Neoform and Oswald (`mvExact: 'X'` + `mvFromSacrifice`;
  Neoform's `entryCounters`), Jarad, Dina (named by its own name), Syr Ginger
  and Conclave Mentor ("its power", `bindItsStat`), Chatterfang's +X/-X.
- **The gate.** "(You may) sacrifice another creature. (If you do,) …" asked
  as it resolves (`engine/sacrificeGate.js`, resume key `sacrificeGate`):
  Disciple of Bolas and Freyalise, Ruthless Technomancer, Sephiroth; Nissa,
  Voice of Zendikar's −7 on the way.
- **Seats.** One pick rule (`engine/sacrificePreference.js`): the smallest
  creature worth giving up (3+), never a draw past the library, the commander
  last; Fling only for a kill; mana-only sacrifice spells held; sized
  activated payoffs weighed (Syr Ginger at 10 life, Jarad for a kill, Greater
  Good past its discards). A model is shown what the spell reads.
- **Bug fixed.** A human's Neoform lost its +1/+1 counter on the table's
  deferred entry path (`completeLibraryEntry`).

Two reviewers found the engine seat drawing past its library, the wrong
creature given up by several picks, the newly read Syr Ginger and Jarad fired
for nothing (Jarad with the commander), Craterhoof flung at a full-life face,
and template and prompt nits; all fixed with tests.

Validation: 12,237 passing tests plus one expected failure across 665 files
(31 new). The fixed audit gains Disciple of Freyalise (977/1,000,
1,782/1,825); the live top 3,000 reads 2,386/3,000 and 4,710/5,935 (+14
cards, +18 rows, no regression); the supplied corpus and presets are
unchanged. Six scenes were driven; four-seat Practice pods passed in 89 s and
90 s. Next: cluster 141, event amounts ("that much", "that many").

**Development checkpoint after 0.30.0: cluster 139 — the casualty ledger
(2026-09-24).** [The milestone](milestones/edhrec-casualties-139.md):
- **One record of what left.** A removal tagged `casualtyKey` writes a
  batch-local ledger (`batchCasualties` in `applyMutations`): each permanent
  that actually left, as it last existed (`engine/lastKnown.js`
  `lastKnownRecord`/`casualtyRecord`), with the verb and where it went. It is
  never passed to a nested batch; a paused rest carries `priorCasualties`.
- **The counts.** `casualtyCountOf` (not the shared vocabulary) is read by the
  life, draw, counter and token "for each" templates; a post-pass binds each
  count to the removal atom before it or refuses it; `COUNT_SIZED` reads the
  ledger (`casualties`, `casualtyStat`, `perSeat`). Fumigate, Decree of Pain,
  Blood Money, Bane of Progress.
- **Per controller, after an exile, returns.** Terastodon (fixed targets +
  per-controller Elephants); Winds of Abandon and its overload, Settle the
  Wreckage (`who: 'casualtyControllers'`, sized from a dry run of the exile);
  Starfall Invocation (`RETURN_CASUALTY`, resume key `casualtyReturn`); Rise
  of the Witch-king (the edict's `returnAfter`).
- **Game bugs fixed.** Noxious Gearhulk's life and Demonic Junker's counters
  were paid when the destroy failed; an overloaded Damn destroyed one
  creature. "You don't control" in a wipe is every other seat (Vandalblast's
  overload, Plague Wind).
- **Seats.** The practice seat weighs a sweep with the applier's own filter
  (`wipeTakes`, `sweepWorth`, payoffs counted) and holds a losing one; aims
  Terastodon only at an opponent's nonland of mana value 4+; casts Settle in
  an opponent's real attack; promises Starfall's gift only when it pays. A
  model's removal cannot carry the ledger key or the wipe riders.
- **Audit.** A gift-gated row is served only when its promised form emits
  (Wildfire Howl, outside the top 3,000, is demoted honestly).

A review (three reviewers) found two game bugs (the overloaded Damn and
Vandalblast, the engine seat's Terastodon on opponents' lands), a sweep veto
costing a whole resolution per decision, Settle spent on a 1/1, several
binding risks no printed card reaches, and a save-validation hole; all fixed
with tests.

Validation: 12,206 passing tests plus one expected failure across 664 files
(41 new). The fixed audit is unchanged at 976/1,000 and 1,781/1,825; the
supplied corpus gains Terastodon (294/310, 533/586). The live top 3,000 reads
2,372/3,000 and 4,692/5,935 (+9 cards, +9 rows, no regression). Seven scenes
were driven; four-seat Practice pods passed in 79 s, 100 s and 106 s. Next:
cluster 140, what a sacrifice took (Fling, Birthing Pod, Neoform, Disciple of
Bolas).

**Release 0.30.0 — Faces and Figures (2026-09-23).** [The release
notes](milestones/faces-and-figures-0300.md): clusters 134 (library digs), 135
(the modal second pass), 136 (transforming double-faced cards), 137 (counts
that size an effect) and 138 (static power and toughness counts). Validation:
12,165 passing tests plus one expected failure across 663 files. The fixed
audit reads 976/1,000 and 1,781/1,825. The live top 3,000 reads 2,363/3,000
and 4,683/5,935. Publication status is in release/STATUS-0.30.0.md. Six
releases are up (0.25–0.30); the owner should run the prune script. Next: the
"this way" family (casualty counts and a sacrificed creature's stats) as
cluster 139's head.

**Development checkpoint after 0.29.0: cluster 138 — static power and
toughness counts (2026-09-23).** [The milestone](milestones/edhrec-statics-138.md):
- **Counts that stay true.** The count vocabulary learns a graveyard union, a
  sum, Auras attached to a creature and the greatest mana value. The statics
  read four subject-relative counts (`relativeCountOf`, `evaluateStaticCount`:
  attached Auras/Equipment, counters on it or on the source, same name). One
  name rule (`cardNames.selfNamesOf`) backs `namesCard` and the CDA subject.
  Toughness-only CDAs read.
- **Per creature.** Per-creature anthems (`perSubjectCountOf`: Bruenor,
  Heroes' Podium, Toxrill, Mirror Box), "Each … you control gets" lords, and
  +X/+X lords (`lordXOf`: Jodah).
- **Layer 7b.** Base sets (`attachBaseOf`, `massBaseOf`: Wrecking Ball Arm,
  Super State, Aettir, Maha, Porcelain Gallery) are applied after every 7a
  stamp, in timestamp order, with a toughness-only stamp.
- **Game bug fixed.** Wrecking Ball Arm's "can't be blocked by creatures with
  power 2 or less" is a blocker floor, not unblockable.
- **Honesty.** `attachSentenceRest` makes the audit refuse attach sentences it
  half reads (Colossus Hammer, Eldrazi Conscription, Dance of the Dead, Blade
  of Selves).
- **Also:** tokens with a quoted definition (Wrenn and Seven, the Smithy);
  Toxrill's sweep on other seats; the legend-rule exemption (Mirror Box,
  Sakashima).

A review found six defects, fixed with tests:
- a Ring-bearer was legendary to counts but not to subjects;
- a later Oko +1 lost to older base sets;
- Archfiend of Ifnir's cycle-or-discard trigger never fires, so it is left
  unread;
- the practice seat's walker budget read printed power;
- the practice seat put a helpful Aura on an opponent's Kor;
- the blocker floor was re-checked at damage.

Validation: 12,165 passing tests plus one expected failure across 663 files
(39 new). The fixed audit reads 976/1,000 and 1,781/1,825 (Colossus Hammer
honestly partial). The live top 3,000 reads 2,363/3,000 and 4,683/5,935. Eleven
scenes were driven. Four-seat Practice pods passed in 100 s and 114 s. Next:
release 0.30.0 (clusters 134–138).

**Development checkpoint after 0.29.0: cluster 137 — counts that size an
effect (2026-09-23).** [The milestone](milestones/edhrec-counts-137.md):
- **Vocabulary.** The shared count (`parseCountPhrase`) reads a closed list
  of adjectives (colour, colorless, legendary, basic, snow, token/nontoken,
  non-types). "Tokens" is the token flag. `parseXDescriptor` reads the "for
  each" counter tallies, "this creature's power", "<Name>'s power", draws and
  tokens this turn. "Other" counts know their source. `creatureTypeNames`
  builds no regular expression per call.
- **Read as it applies.** `COUNT_SIZED` wraps a count-sized atom that follows
  a sibling changing its count (Assemble the Legion, The Battle of Bywater,
  Fists of Flame). A shared X rides one wrapper (Descent into Avernus). Saves
  holding a wrapper are shape-checked.
- **Honesty.** Fixed:
  - a counter's "for each" (Immaculate Magistrate; Bane of Progress refuses);
  - a bare or tailed X on counters (Blast Zone, Black Sun's Zenith, Railway
    Brawler);
  - a token's "for each" (Hangarback Walker);
  - X mana of one colour (Sanctum Weaver, Kami, Baldur's Gate, Arbor Adherent;
    The Core makes none);
  - Cabal Stronghold;
  - the damage template swallowing an earlier instruction (Descent, Vivi).
- **New atoms.** Count-sized tokens, damage ("equal to"), shared-X damage and
  life, mill, pumps, and `doublePower` (CR 701.9).
- **Seats.** `engine/countNotes.js` gives the model's "Now: X = n" note and the
  card menu's. The practice seat values a count by its current value, holds
  shrinks that hurt it, and pumps an attacker before combat.
- **Audit.** Modal credit on both measures requires a reachable trigger, and
  a "… When you do" header is not one (Caesar).

A review found six defects, fixed with tests:
- a late-bound draw squared its X;
- Elenda's last known power;
- zero dropping Fists of Flame's trample;
- the practice seat holding The Battle of Bywater;
- activated pumps aimed at a creature that could not attack;
- the exile-castable note's seat.

Validation: 12,125 passing tests plus one expected failure across 662 files
(61 new). The fixed audit and the presets are unchanged. The live top 3,000
reads 2,353/3,000 and 4,660/5,935 (+21 cards, +30 rows). The losses are honest
refusals: Bane of Progress, Circle of Power and Transpose. Ten scenes were
driven. Four-seat Practice pods passed in 123 s and 108 s. Next: cluster 138,
static power/toughness counts, then release
0.30.0.

**Development checkpoint after 0.29.0: cluster 136 — transforming
double-faced cards (2026-09-23).** [The milestone](milestones/edhrec-transform-136.md):
- **Back-face access.** The audit reaches a back face through any front
  activated or triggered ability that carries a transform, and only when that
  ability's own row is served. A permanent turned back has the full card name
  (`transformFace`), so the legend rule groups it with a fresh copy.
- **Activation conditions.** A generic "Activate only if …" template reads six
  bodies (a creature-type count, permanents, permanent types in the graveyard,
  a player's small hand, an opponent's graveyard, instants and sorceries cast
  this turn; `spellsCastThisTurn[seat].instantSorcery`).
- **Routes.** Westvale Abbey's transform-then-untap (`TAP_UNTAP_CARD` learns an
  `enteredAt` guard); Dowsing Dagger's "this Equipment"; `EXILE_RETURN_SELF`
  for Urabrask, Sheoldred and Fable's chapter III (a new object, same-object
  checked, one deferred context); Kefka's edict with the transform as an
  `after` rider on the keep-sacrifice walk (`completeTwoSeatKeepSacrifice`).
- **Seats.** The practice seat never takes a Saga back face, guards Westvale's
  sacrifice, values Venat and Kefka, and weighs a transform beside another
  effect by that effect; the model is told the other face; the card menu and a
  chip show a transformed permanent.

A review found four defects (the practice seat's Westvale check crashing on
the keyed cost choices, the exile-and-return triggers never ordered or
announced — Phthisis's destroy-and-drain too — the practice seat dropping
Arlinn Kord's transform-beside-a-Wolf, the chip under the counter chips),
fixed with tests.

Validation: 12,063 passing tests plus one expected failure across 661 files
(27 new). The fixed audit is unchanged at 976/1,000 and 1,782/1,825; the
supplied corpus gains Kefka (532/586). The live top 3,000 reads 2,332/3,000
and 4,630/5,935 (+29 rows, no regressions; The Core's mana row is a known
over-credit and not claimed). Six scenes were driven; four-seat Practice pods
passed in 105 s and 78 s. Next: cluster 137, count expressions.

**Development checkpoint after 0.29.0: cluster 135 — modal spells and
triggers, second pass (2026-09-23).** [The milestone](milestones/edhrec-modal-135.md):
- **The collapse.** A one-mode trigger whose modes each resolve alone collapses
  to its mode as it goes on the stack (`collapsedModeAbility`, `modeSlice`,
  `collapseAnnouncedMode`). The engine seat's fight is preferred and locked to
  its target (`setAnnouncedModePreference` in fight.js).
- **Once each turn.** Once-per-turn modes are served whenever every mode
  resolves alone (Gala Greeters).
- **Spell-mode adapters** (`modeAdapterShape`) and player and any-target mode
  specs (Jeska's Will, Prismari Command, Insatiable Avarice). A modal spell's
  search opens the human's ordinary search request, with the later modes as
  `presetMutations`.
- **Tiered** (Restoration Magic).
- **A table fix.** A resolution-time modal trigger no longer asks its mode
  twice.

A review found four defects (a mandatory fight declined, the "any target"
source, the practice seat's one-mode Prismari response, the enactor's
player-target text), fixed with tests.

Validation: 12,035 passing tests plus one expected failure across 660 files
(38 new). The fixed audit reads 976/1,000 and 1,782/1,825 (Jeska's Will). The
live top 3,000 reads 2,331/3,000 and 4,601/5,935. Nine scenes were driven
three times. Four-seat Practice pods passed in 71 s and 122 s. Next: cluster
136, transforming double-faced cards.

**Development checkpoint after 0.29.0: cluster 134 — library digs
(2026-09-23).** [The milestone](milestones/edhrec-digs-134.md): one
`libraryDig` atom folded at parse time from a dig's head, picks and rest
(`engine/libraryDigShape.js`). `LIBRARY_DIG` parks a human per slot and for
the bottom order, the way scry does, and an engine seat decides by policy
(`engine/libraryDig.js`, `engine/libraryDigResolution.js`). `FINISH_DIG`
enters every battlefield pick in one batch and replays whole after an Aura or
Clone choice. The old look-pick trio reads back unchanged through
`soleLookPick`. The search vocabulary learns typed creature cards, historic
and permanent, and reads creature subtypes through the type catalog
(Changeling). A review found three defects (counts in a single pick,
Changeling, the practice seat's Fomori Vault), fixed with tests; the routing
sweep found gains past the plan and two audit over-claims, now honest.
Validation: 11,996 passing tests plus one expected failure across 659 files
(49 new); the fixed audit unchanged; the live top 3,000 2,320/3,000 and
4,591/5,938 (+17 cards, +29 rows, no regressions); seven scenes driven three
times; four-seat Practice pods passed in 111 s and 120 s with no stalls or
refusals. Next: cluster 135, the modal second pass.

**Release 0.29.0 — Rings and Restraints (2026-09-23).** [The release
notes](milestones/rings-and-restraints-0290.md): clusters 129 (the other face,
and the table-talk level asked for from the last play-through), 130 (the modal
leftovers, modal credit made honest), 131 (the Ring tempts you), 132 (the stax
locks, cast limits, and attack and block limits) and 133 (flashback granted,
and flashback exiled on every path). 11,946 passing tests plus one expected
failure across 658 files; the fixed audit 975/1,000 and 1,781/1,825, the live
top 3,000 2,303/3,000 and 4,562/5,938, the corpus 292/310 and 527/586. 0.29.0
is the release baseline; running copies of 0.28.0 are offered it by the
in-app updater.

**Development checkpoint after 0.28.0: cluster 133 — flashback, granted and
on every path (2026-09-23).** [The milestone](milestones/edhrec-flashback-133.md):
the stack's exile rides the card (`castExile`, honoured by every filing,
stripped by `restoreCastFace`), so the flashback loop guard is retired and
printed flashback is offered on every instant and sorcery; a card leaving the
graveyard sheds its stamps (`engine/graveyardObject.js`); flashback with life
or sacrifice costs; Snapcaster Mage, Flashback, Past in Flames and Lier's
granted flashback (one route, the card's mana cost) and Lier's uncounterable
spells; Torrential Gearhulk's free cast exiled only in place of the graveyard.
A review found eighteen defects (handlers filing flashback spells to the
graveyard, Gearhulk charged the flashback cost, X-count costs, Daredevil's
scope, the named save, Dread Return's own sacrifice, the practice seat's
graveyard routes) — fixed with tests. Validation: 11,946 passing tests plus
one expected failure across 658 files (21 new); the fixed audit unchanged, the
live top 3,000 2,303/3,000 and 4,562/5,938; six scenes driven in the dev
browser three times; a four-seat Practice pod passed in 81 s with no stalls or
refusals. Next: release 0.29.0.

**Development checkpoint after 0.28.0: cluster 132, second half — the attack
and block limits (2026-09-23).** [The milestone](milestones/edhrec-stax-132.md):
`engine/combatLimitShape.js` and `engine/combatLimits.js` — attack caps
(Silent Arbiter, Crawlspace, The Eternal Wanderer, a tapped Mirri) refused
before the tax with required attackers first and redirected to room, block
caps (Silent Arbiter across a pod, Mirri's attack trigger for its combat),
"three or more blockers" (Pathrazer of Ulamog, Troll of Khazad-dûm) on
menace's generalized checks, keyword attack restrictions (Moat, Stormtide
Leviathan and its Islands, Sandwurm Convergence), Brazen Borrower's block
restriction — at every declaration surface, the practice seat and the model's
prompt. A review found seven defects (requirements within the caps, a second
declaration, Mirri's key under a seat swap, the practice seat's block order, an
uncompletable first blocker) — fixed with tests. Validation: 11,924 passing
tests plus one expected failure across 657 files (17 new); the fixed audit
unchanged, the live top 3,000 2,299/3,000 and 4,550/5,938; ten scenes driven in
the dev browser three times; a four-seat Practice pod passed in 100 s with no
stalls or refusals. Next: cluster 133 (flashback grants), then release 0.29.0.

**Development checkpoint after 0.28.0: cluster 132 — the stax locks and cast
limits (2026-09-23).** [The milestone](milestones/edhrec-stax-132.md): the type
activation locks stamped by the statics scan on the battlefield permanents they
cover (Cursed Totem, Null Rod, Collector Ouphe, Stony Silence, Damping Matrix,
Clarion Conqueror, Linvala, Karn; The Immortal Sun's loyalty lock), read with
the ability in hand so a lock that spares mana abilities (Damping Matrix,
Pithing Needle, which may now name a land) is exact; Grand Abolisher's
ability half on the same stamp (an opponent's mana creature is stopped, cycling
from the hand is not); the cast limits in `engine/castLimitShape.js` (Archon of
Emeria, Rule of Law, Deafening Silence, Ethersworn Canonist; Teferi, Time
Raveler's sorcery timing, its +1 and "up to one" −3; Void Winnower's even mana
value, judged again once X is chosen, and its block lock) at every cast site,
the response windows and the model's prompt; the lands that enter tapped
(Archon of Emeria, Kismet). An adversarial review found eleven defects (free X
casts at X=0, a stale X, the X clamp, a block judged again at damage, the
Needle's autosave, the practice seat's removal under Teferi, a warped card first)
— fixed with tests. Validation: 11,907 passing tests plus one expected failure
across 656 files (36 new); the fixed audit unchanged at 975/1,000 and
1,781/1,825, the live top 3,000 2,294/3,000 and 4,538/5,938; seven scenes driven
in the dev browser three times; a four-seat Practice pod passed in 87 s with no
stalls or refusals. Next: the attack and block limits (Silent Arbiter,
Crawlspace, Mirri, Pathrazer, Stormtide Leviathan, Moat, Brazen Borrower), then
cluster 133 (flashback grants), then release 0.29.0.

**Development checkpoint after 0.28.0: cluster 131 — the Ring tempts you
(2026-09-23).** [The milestone](milestones/edhrec-ring-131.md): the Ring
(`engine/theRing.js`) as an emblem whose level counts the tempts, the
Ring-bearer (asked of the human through the card modal, chosen by
`engine/ringPolicy.js` for an engine or model seat; the stamp moves on the next
tempt and comes off on a change of control or zone), the four Ring abilities
(legendary and the power block restriction at declaration, the attack loot, the
blocker sacrificed at a new end-of-combat step event by its controller, the
3-life drain), "whenever the Ring tempts you" / "whenever you choose a creature
as your Ring-bearer" / "other than X", a life pay-gate ("you may pay 2 life. If
you do") and deckbuilding rules as properties. A legendary card's first name
now reads as itself (Samwise, Galadriel). An adversarial review found eight
defects (a phased-out bearer losing its stamp, the end-of-combat record lost
in a save, stale RING badges, Frodo's own entry, a battlefield Ringwraiths'
phantom trigger) — fixed with tests. Validation: 11,870 passing tests plus one
expected failure across 654 files (22 new); the fixed audit reads 975/1,000 and
1,781/1,825, the live top 3,000 2,284/3,000 and 4,522/5,938, the corpus
292/310 and 527/586; six scenes driven in the dev browser three times; a
four-seat Practice pod passed in 88 s with no stalls or refusals. Next: cluster
132 (stax statics — activation locks, cast limits, attack and block limits),
cluster 133 (flashback grants), then release 0.29.0.

**Development checkpoint after 0.28.0: cluster 130 — the modal leftovers
(2026-09-23).** [The milestone](milestones/edhrec-modal-130.md): modal credit
made honest (a mode whose atom only a dedicated rung serves did nothing when
chosen — Jeska's Will, Prismari Command, Bushwhack and eight more are now
refused and reach the enactor with a model; counter-unless-pay and edict modes
go to their rungs), and the mode atoms and headers the top 3,000 printed:
Cryptic Command (the engine seat counters with it choosing two modes), Crux of
Fate, Split Up, Perplexing Test, Golgari Charm, Null Elemental Blast, Dawn
Charm, Sheoldred's Edict, Warping Wail and the Scion/Spawn tokens, Will of the
Sultai, Drown in Dreams, the Confluences' repeated modes, Flame of Anor's
Wizard bonus, entwine and combat-only timing. An adversarial review found
seven more defects (entwine blocking Tooth and Nail's cast, a split half's
colours, the engine seat's targeted second mode, a Confluence judged copy by
copy, the practice seat's entwine, a repeated destroy) — fixed with tests.
Validation: 11,847 passing tests plus one expected failure across 653 files
(27 new); the fixed audit reads 975/1,000 and 1,780/1,825, the
live top 3,000 2,282/3,000 and 4,515/5,939, the corpus 292/310 and 527/586, the
Golgari Elves preset gains Golgari Charm; six scenes driven in the dev
browser; a four-seat Practice pod passed in 105 s with no stalls or refusals.

**Development checkpoint after 0.28.0: cluster 129 — the other face, and
how much the table talks (2026-09-22).** [The milestone](milestones/edhrec-other-face.md):
an adventurer cast as its Adventure (exiled on an adventure when it resolves,
its card cast from exile afterwards, a Town's land played from there;
countered or fizzled it goes to the graveyard, a copy ceases to exist) and a
modal double-faced card cast as its nonland back face (Birgi's Harnfel,
Tergrid's Lantern, Halvar's Sword of the Realms, Esika's Prismatic Bridge,
Explore the Vastlands) — one face answer (`engine/castFaces.js`) for the
human's prompt, card menu and commander button, the engine seat, the practice
seat, the priority walk and the model's prompt. **A real-play bug under it:**
the deck importer dropped every card's faces, so split halves, aftermath,
modal land backs and transforming cards had only ever worked in scenarios and
tests; it keeps them now. And [the table-talk level](milestones/table-talk-level.md)
asked for this release: chatty, "only when it matters" (the default — the
model is asked to stay quiet unless a play is worth a remark, and the table
posts only remarks that rode a spell, an ability or an attack, two per seat a
turn) or quiet. An adversarial review found five more face reads (mana-value
caps, top-of-library permissions, the practice land drop, old cached records,
an adventuring AI commander) — fixed with tests. Validation: 11,819 passing
tests plus one expected failure across 652 files; lint and build pass with the standing warnings; the fixed
audit gains Harnfel (976/1,000, 1,781/1,825, 38 gap cards), the live top 3,000
reads 2,277/3,000 and 4,511/5,955 (24 rows gained; the Towns' and Westvale
Abbey's false land credit corrected), the corpus 291/310 and 526/586, presets
unchanged; five scenes driven three times in the dev browser; a four-seat
Practice pod passed in 93 s with no stalls or refusals.

**Release 0.28.0 — Titans and Wards (2026-09-22).** The new [card
menu](milestones/card-menu.md) and clusters 125–128: [the bite and the
fight](milestones/edhrec-bite-fight.md), [ward paid with permanents or
cards](milestones/edhrec-ward-costs.md), [instead of the
graveyard](milestones/edhrec-instead-of-graveyard.md) and [the
Eldrazi](milestones/edhrec-eldrazi-cast.md). See the [release
notes](milestones/titans-and-wards-0280.md).

Validation: 11,786 passing tests plus one expected failure across 650 files;
lint and the vite build pass with the standing warnings. The fixed audit gains
Dauthi Voidwalker and Blightsteel Colossus (976 executable buckets,
1,779/1,825 served rows, 38 gap cards), the seven presets are unchanged and the
supplied corpus reads 291/310 and 524/586, no regressions; the live top 3,000
reads 2,277/3,000 cards and 4,498/5,961 rows. 0.28.0 is the release baseline,
offered to 0.27.0 copies by the in-app updater. Next by frequency: the modal
leftovers (Archdruid's Charm, Sheoldred's Edict, Cryptic Command, Crux of Fate,
Glissa Sunslayer), the token copies, and the Ring's temptation. Neither support
milestone is complete.

**Development checkpoint after 0.27.0: cluster 128 — the Eldrazi
(2026-09-22).** [The milestone](milestones/edhrec-eldrazi-cast.md): the titans'
cast-trigger effects (Ulamog, the Ceaseless Hunger's two targets on the
fixed-target session; Kozilek, the Great Distortion's draw to seven; Hydroid
Krasis's half X; Ulamog, the Defiler's half library for an opponent asked as
the trigger stacks; Ugin's coloured permanent; Emrakul, the World Anew's
control of a player's creatures; Conduit of Ruin's search with the new "mana
value N or greater" cap), Ulamog's attack exile, Ulamog, the Defiler's entry
counters and annihilator X, Emrakul's departure sacrifice and Conduit's
first-creature discount; the cast matcher reads colour-qualified casts.
Validation: the full suite passes (12 new tests); the fixed audit is
unchanged at 976/1,000 and 1,779/1,825, the live top 3,000 reads 2,277/3,000
and 4,498/5,961, the corpus 291/310 and 524/586, presets unchanged, no
regressions; four scenes driven in the dev browser; a four-seat Practice pod
passed in 134 s with no stalls or refusals. Next: release 0.28.0.

**Development checkpoint after 0.27.0: cluster 127 — instead of the
graveyard (2026-09-22).** [The milestone](milestones/edhrec-instead-of-graveyard.md):
the self-shuffle replacement (Blightsteel Colossus, Darksteel Colossus, Nexus
of Fate), the exile-instead replacements (Rest in Peace, Leyline of the Void,
Dauthi Voidwalker with its void counter, Valgavoth), the would-die
replacements (Liesa, Gisa, The Darkness Crystal with its 2 life) — a death is
exiled at the death site so it never dies, every other arrival is settled
first thing in `observeGraveyardArrivals` — the self-arrival shuffles
(Kozilek, Ulamog, the Infinite Gyre, Vigor, Worldspine Wurm) and Dauthi's
free play of a void-counter card. The replacement module takes the mutation
applier from mutations.js instead of importing it (a new import edge reordered
the dice tests' mocked module graph). Validation: the full suite passes (13
new tests); the fixed audit reads 976/1,000 and 1,779/1,825 (Dauthi
Voidwalker, Blightsteel Colossus), the live top 3,000 2,270/3,000 and
4,484/5,961, the supplied corpus 291/310 and 524/586, presets unchanged, no
regressions; four scenes driven in the dev browser; a four-seat Practice pod
passed in 82 s with no stalls or refusals. Next: the Eldrazi cast triggers or
the modal leftovers, then release 0.28.0.

**Development checkpoint after 0.27.0: the card menu (2026-09-22).**
[The card menu milestone](milestones/card-menu.md), asked for the next
release ("ugly and doesn't respect context"): a labelled popover drawn full
size beside the card (`components/CardActionMenu.jsx`) whose items come from
`components/cardMenuModel.js`, asking the handlers' own questions — Play land
and Cast with their gates, hand abilities by their printed keyword, Tap for
mana / Untap to take back floated mana, each activated ability with its cost
(activating that one directly), Attack only in the declare attackers step,
Block only when attacked in the declare blockers step, the back face; a
disabled item says why; the manual tools are sandbox-only; another seat's
card offers nothing but its back face. Double-clicking a permanent now only
taps a mana source with the rules on. Validation: the full suite passes (16
new tests); five scenes driven in the dev browser; the transmute, channel,
suspend, modal-land and shared-exile drives pass unchanged. Next: the next
biggest mechanisms, then release 0.28.0.

**Development checkpoint after 0.27.0: cluster 126 — ward paid other than
with mana (2026-09-22).** [The ward milestone](milestones/edhrec-ward-costs.md):
"Ward—Sacrifice …" and "Ward—Discard …" join the ward costs; the human pays by
picking exactly what the ward names (or none, and the spell is countered), an
engine seat pays with its least valuable permanents or cheapest cards and does
not aim at such a permanent, model seats are told what targeting a warded
permanent costs; Gold-Forged Thopteryx's legendary ward and Nowhere to Run's
hexproof and ward suppression come from the statics layer. Validation: the full
suite passes; the fixed audit and presets are unchanged, the supplied corpus
reads 290/310 and 523/586, the live top 3,000 2,262/3,000 and 4,470/5,961, no
regressions; three scenes driven in the dev browser through the real controls;
a fresh four-seat Practice pod passed in 99 s with zero stalls or validator
refusals. Next: the card menu redesign asked for the next release.

**Development checkpoint after 0.27.0: cluster 125 — the bite and the fight
gaps (2026-09-22).** [The bite and fight milestone](milestones/edhrec-bite-fight.md):
the one-sided bite as the fight spell's `oneSided` shape (creature or
planeswalker targets, Ram Through's trample excess, Infectious Bite's poison),
the fight trigger with an optional target (the engine seat takes a kill it
survives, marked damage counted; the human clicks), the two-target fight on
activated and loyalty abilities, power-sized damage to players (Gleeful
Arsonist, Giggling Skitterspike's attack/block/spell-target compound with a new
`block` event), and Ezuri's Predation. Validation: the full suite passes; the
fixed audit and presets are unchanged, the supplied corpus gains Ezuri's
Predation (290/310, 522/586), the live top 3,000 reads 2,261/3,000 and
4,463/5,961, no regressions; three scenes driven in the dev browser through the
real controls; a fresh four-seat Practice pod passed in 122 s with zero stalls
or validator refusals. Next: ward paid other than with mana, then the card menu
redesign asked for the next release.

**Release 0.27.0 — Turns and Toxins (2026-09-22).** Clusters 122–124:
[extra turns](milestones/edhrec-extra-turns.md), [toxic and the poison
family](milestones/edhrec-toxic.md) and [ninjutsu](milestones/edhrec-ninjutsu.md)
— the three asked for next. See the [release notes](milestones/turns-and-toxins-0270.md).

Validation: 11,713 passing tests plus one expected failure across 645 files;
lint and the vite build pass with the standing warnings. The fixed audit gains
Trouble in Pairs (974 executable buckets, 1,776/1,825 served rows, 40 gap
cards), the seven presets and the supplied corpus (289/310, 521/586) are
unchanged, no regressions; the live top 3,000 reads 2,252/3,000 cards and
4,451/5,961 rows. 0.27.0 is the release baseline, offered to 0.26.0 copies by
the in-app updater. Next by frequency: the one-sided bite (Ram Through, Stump
Stomp, Bite Down, Soul's Fire, Archdruid's Charm), ward paid other than with
mana, and the ninjas' combat-damage payoffs. Neither support milestone is
complete.

**Development checkpoint after 0.26.0: cluster 124 — ninjutsu
(2026-09-22).** [The ninjutsu milestone](milestones/edhrec-ninjutsu.md): a hand
ability (commander ninjutsu from the command zone too) open once blockers are
declared, returning an unblocked attacker as its cost and recording whom it
attacked; the ninja enters tapped and attacking that player, unblocked, with
no attack trigger; Silver-Fur Master's {1} discount. The human uses the hand
card's menu or Yuriko's command zone button and picks the attacker to return;
the engine seat is asked in its own declare blockers step and swaps its
weakest unblocked attacker for a better ninja; model seats name
`returnCardId`. Validation: the full suite passes; the fixed audit, presets and
corpus are unchanged, the live top 3,000 reads 2,252/3,000 and 4,451/5,961,
no regressions; three scenes driven in the dev browser through the real
controls; a fresh four-seat Practice pod passed in 102 s with zero stalls or
validator refusals.

**Development checkpoint after 0.26.0: cluster 123 — toxic and the poison
family (2026-09-22).** [The toxic milestone](milestones/edhrec-toxic.md): toxic
N adds its poison beside a creature's combat damage to a player (per damage
step, summed over instances, never for a blocked, prevented or ability-less
creature); the Phyrexian Mite token; "each opponent / target opponent / that
player gets N poison counters" (Fynn's trigger now reads "a creature you
control with deathtouch"); Vraska's −9; Vraska's Fall, whose edict filter
learns "creature or planeswalker"; corrupted as an activation condition
(Glistening Sphere) and a conditional grant (Skrelv's Hive); and infect and
wither as grantable keywords (Tainted Strike, Triumph of the Hordes, Inkmoth
Nexus). Validation: the full suite passes; the fixed audit, presets and corpus
are unchanged, the live top 3,000 reads 2,252/3,000 and 4,442/5,961, no
regressions; three scenes driven in the dev browser through the real
controls; a fresh four-seat Practice pod passed in 94 s with zero stalls or
validator refusals. Next: ninjutsu, then the one-sided bite.

**Development checkpoint after 0.26.0: cluster 122 — extra turns
(2026-09-22).** [The extra-turns milestone](milestones/edhrec-extra-turns.md):
a queue of extra turns taken newest first, the turn order resuming after the
chain, and a clock that gives an extra turn its slot's ordinal plus a fraction
so every earlier duration still names its turn; the per-turn keys of a
same-seat, same-round extra turn are tagged apart (its upkeep triggers fire,
its once-per-turn abilities reset). Served: "take an extra turn" (Nexus of
Fate, Temporal Mastery, Time Sieve, Rise of the Eldrazi, Teferi's −10), "target
player takes …" (Time Warp), Final Fortune's loss at that turn's end step,
Savor the Moment's skipped untap step, Perch Protection's extra-turn gift,
Trouble in Pairs' skip and its three-event draw trigger, and Teferi, Master of
Time's instant-speed loyalty. The human sees "Extra turn" on the tracker; the
engine seat aims Time Warp at itself and holds Final Fortune; model seats are
told in the phase header. Validation: the full suite passes; the fixed audit
gains Trouble in Pairs (974 executable buckets, 1,776/1,825 served rows, 40
gap cards), the presets and the corpus are unchanged, the live top 3,000 reads
2,242/3,000 and 4,421/5,961, no regressions; three scenes driven in the dev
browser through the real controls; a fresh four-seat Practice pod passed in
88 s with zero stalls or validator refusals. Next: toxic, then ninjutsu.

**Release 0.26.0 — Force and Formation (2026-09-22).** Clusters 119–121:
[Station and Warp](milestones/edhrec-station-warp.md), [the pitch
costs](milestones/edhrec-pitch-costs.md) and [banding](milestones/edhrec-banding.md)
(a user's request). See the [release notes](milestones/force-and-formation-0260.md).

Validation: 11,649 passing tests plus one expected failure across 642 files;
lint and the vite build pass with the standing warnings. The fixed audit gains
Evendo's two rows (973 executable buckets, 1,774/1,825 served rows, 41 gap
cards), the seven presets and the supplied corpus (289/310, 521/586) are
unchanged, no regressions; the live top 3,000 reads 2,235/3,000 cards and
4,409/5,961 rows. 0.26.0 is the release baseline, offered to 0.25.0 copies by
the in-app updater. Next by frequency: extra turns, toxic, ninjutsu, ward paid
other than with mana. Neither support milestone is complete.

**Development checkpoint after 0.25.0: cluster 121 — banding
(2026-09-22).** [The banding milestone](milestones/edhrec-banding.md), at a
user's request: bands declared with the attackers (the human's Band button,
the engine seat's policy, a model seat's `band` label), a band blocked as a
group, a band's blocker dealing its damage once divided by the band's
controller, and an attacker blocked by a creature with banding having its
damage divided by the defender — the human in the damage modal (opening on
the split that loses the least), an engine seat by that same division.
Validation: the full suite passes; the fixed audit, presets, corpus and live
top 3,000 are unchanged (no banding card is in it), no regressions; three
scenes driven in the dev browser through the real controls; a fresh four-seat
Practice pod passed in 139 s with zero stalls or validator refusals. Next by
frequency: extra turns, toxic, ninjutsu, ward paid other than with mana.

**Development checkpoint after 0.25.0: cluster 120 — the pitch costs
(2026-09-22).** [The pitch-costs milestone](milestones/edhrec-pitch-costs.md):
the alternative costs paid with life, a card of the colour exiled from hand, a
creature sacrificed, or other mana under a condition — Force of Will and the
Forces, Misdirection, Commandeer, Snuff Out, Mindbreak Trap, Blasphemous
Edict, Baleful Mastery (with its gift), the Flares — and evoke by pitching
(Solitude, Endurance, Fury, with their entries), until now hard-cast only.
The human picks "Pay alternative cost" and the card to exile; the engine seat
pitches counters and removal in response and falls back on a pitch in its main
phase; model seats name `pitched`/`evoked`. Validation: the full suite passes;
the fixed audit, presets and corpus are unchanged (an alternative cost is not a
row), no regressions; the live top 3,000 reads 2,235/3,000 and 4,409/5,961;
two scenes driven in the dev browser through the real controls; a fresh
four-seat Practice pod passed in 105 s with zero stalls or validator
refusals. Next: banding (a user's request), then extra turns, toxic,
ninjutsu, ward paid other than with mana.

**Development checkpoint after 0.25.0: cluster 119 — Station and Warp
(2026-09-22).** [The Station and Warp milestone](milestones/edhrec-station-warp.md):
Station's charge counters from the tapped creature's power, the "N+ |" bands
as stages the charge counters open (triggers, activated and mana abilities,
statics, keywords, the extra land), a Spacecraft's creature band through the
statics layer, and warp's end-step exile with the cast from exile on a later
turn — for the human (the Warp / Cast normally choice), the engine seat and
model seats. Fifteen of the sixteen cards whole; Exploration Broodship's
graveyard cast is left. On the way, tutor restrictions the filter could not
hold stopped being dropped (Imperial Recruiter, Recruiter of the Guard,
Protean Hulk's total, Waterlogged Teachings, Moonsilver Key — all read now;
any other "card with …" refuses). Validation: the full suite passes; the
fixed audit gains Evendo's two rows (973, 1,774/1,825), the presets and the
corpus are unchanged, no regressions; the live top 3,000 reads 2,231/3,000
and 4,405/5,964; three scenes driven in the dev browser through the real
controls; a fresh four-seat Practice pod passed in 87 s with zero stalls or
validator refusals. 0.25.0 is the release baseline. Next by frequency: the
pitch alternative costs, extra turns, toxic, ninjutsu, ward paid other than
with mana.

**Release 0.25.0 — Mirrors and Mists (2026-09-22).** The desktop app updates
itself ([the update checker](milestones/update-checker.md): a startup check
that can be turned off, a manual check on the version number, Download and
install, Restart to update — the Windows installer and the AppImage in place,
the .deb by its download page), and the Commander work moves past the fixed top
1,000 with [the token-copy vocabulary](milestones/edhrec-token-copies.md)
(cluster 117) and [the prevention family](milestones/edhrec-prevention.md)
(cluster 118). See the [release notes](milestones/mirrors-and-mists-0250.md).

Validation: 11,571 passing tests plus one expected failure across 639 files;
lint and the vite build pass with the standing warnings. The fixed audit (973
executable buckets, 1,772/1,825 served rows, 41 gap cards), the seven presets
and the supplied corpus (289/310, 521/586) are unchanged with no regressions;
the live top 3,000 reads 2,226/3,000 cards and 4,381/5,971 rows (2,202 /
4,352 before cluster 117). 0.25.0 is the release baseline; later releases can
arrive through the in-app updater. Next by frequency past the top 1,000:
Station and Warp, the pitch alternative costs, extra turns, toxic, ninjutsu,
ward paid other than with mana. Neither support milestone is complete.

**Release 0.24.1 — Paid in Full (2026-09-22).** A patch release for the
five failures of [the 0.24.0 play report](milestones/play-report-0240.md)
(cluster 116): the human's Pay button for every intervention tax (the partial
cost threw in the mana solver) and compiled taxes such as Esper Sentinel's
(their answer was dropped); targeted reanimation spells cast by an engine
seat (a graveyard target was looked for on the battlefield) and the graveyard
ids in the model's prompt; Priest of Fell Rites' refusal naming the ids;
Threefold Thunderhulk's Gnomes; Deflecting Swat's redirect of an Archon of
Cruelty trigger aimed at its caster. See the [release
notes](milestones/paid-in-full-0241.md).

Validation: 11,529 passing tests plus one expected failure across 635 files;
lint and the vite build pass with the standing warnings. The fixed audit
(973 executable buckets, 1,772/1,825 served rows, 41 gap cards) and the
seven presets are unchanged; the supplied corpus gains one row (521/586); no
regressions. Five scenes driven in the dev browser through the real controls,
three runs; a fresh four-seat Practice pod passed in 86 s with zero stalls or
validator refusals. 0.24.1 is the release baseline. Next: the survey past
the fixed top 1,000 toward arbitrary decklists, most common mechanism first.
Neither support milestone is complete.

**Release 0.24.0 — Halves and Offers (2026-09-22).** This release adds EDHREC
clusters 109–115: [the graveyard family](milestones/edhrec-graveyard-family.md),
[the counters leftovers](milestones/edhrec-counters-leftovers.md), [vows and
ripples](milestones/edhrec-vows-and-ripples.md), [Breach and
Tempt](milestones/edhrec-breach-and-tempt.md), [Dusk // Dawn's aftermath
half](milestones/edhrec-dusk-dawn.md), [the half
choice](milestones/edhrec-split-halves.md) and [the modal
costs](milestones/edhrec-modal-costs.md). See the
[release notes](milestones/halves-and-offers-0240.md).

Validation: 11,512 passing tests plus one expected failure across 633 files;
lint and the vite build pass with the standing warnings. The fixed audit has
973 executable buckets, 1,772/1,825 served rows and 41 gap cards (965 / 1,759
of 1,830 / 53 at 0.23.0), with no regressions; the seven presets are
unchanged and the supplied corpus gains two cards. Every new choice was
driven in the dev browser through the real controls. Fresh four-seat
Practice pods finished in 102, 96, 132, 95, 143, 79 and 83 s with zero stalls
or validator refusals.

The user requested this release after cluster 115. Next work is to complete
the [41 remaining top-1,000 gaps](EDHREC_GAPS.md) — Archdruid's Charm's
typed-destination search and counter-then-bite modes, the equipment
combat-damage triggers (Sword of Hearth and Home, Buster Sword), the
draw-step family (Sylvan Library, Necropotence, Trouble in Pairs), the
replacement family (Blightsteel Colossus, Dauthi Voidwalker, Mox Diamond,
Gemstone Caverns) — then expand toward arbitrary valid Commander decks.
Neither support milestone is complete.

**Development checkpoint after 0.24.1: cluster 118 — the prevention family
(2026-09-22).** [The prevention milestone](milestones/edhrec-prevention.md):
static prevention (Iroas, Dolmen Gate, Glacial Chasm, Crystal Barricade, Fog
Bank), "can't be prevented" (Frenzied Baloth, Questing Beast, Sunspine Lynx)
and the this-turn spells (Obscuring Haze, Arachnogenesis, Galadhrim Ambush,
Riot Control, Selfless Squire's entry), all in the one damage replacement
layer. Validation: the full suite passes; fixed audit, presets and corpus
unchanged with no regressions; live top 3,000 +11 cards / +14 rows
(2,226/3,000, 4,381/5,971); two combat scenes driven through the real
controls, three runs; a fresh four-seat Practice pod passed in 108 s with
zero stalls or validator refusals.

**Development checkpoint after 0.24.1: cluster 117 — the token-copy
vocabulary (2026-09-22).** [The token-copies milestone](milestones/edhrec-token-copies.md)
is the first cluster past the fixed top 1,000: `coverage-report.mjs --top
3000 --dead-rows` surveyed the live ranking and token copies with riders were
the largest shared family. Kiki-Jiki, Molten Duplication, Quantum
Misalignment, Electroduplicate, Orthion, Jaxis's activation, The Jolly Balloon
Man, Miirym, Extravagant Replication and Three Steps Ahead now copy, with their
riders; Clever Impersonator, Glasspool Mimic and Phantasmal Image clone.
Validation: the full suite passes; the fixed audit, presets and corpus are
unchanged with no regressions; the live top 3,000 gains 13 cards and 15 rows
(2,215/3,000, 4,367/5,971); four scenes driven in the dev browser through the
real controls, three runs; a fresh four-seat Practice pod passed in 85 s with
zero stalls or validator refusals. Next by frequency: the pitch alternative
costs, extra turns, damage prevention, non-mana ward, quoted equipment grants,
ninjutsu, toxic.

**Development checkpoint after 0.24.1: the update checker and installer
(2026-09-22).** [The update-checker milestone](milestones/update-checker.md):
the desktop app checks the newest gitgud release at startup (a saved
preference) and on demand (the version number), downloads it only when asked,
and restarts into it — the Windows installer and the AppImage in place, a .deb
by its download page. Verified on a packaged AppImage against the real feed and
a local feed with a newer version. For the next release. Next: continue the
survey past the fixed top 1,000.

**Development checkpoint after 0.24.0: cluster 116 — the 0.24.0 play
report (2026-09-22).** [The play-report milestone](milestones/play-report-0240.md)
fixes five failures from a four-seat game against model seats: the human's
Pay {1} for Rhystic Study (every intervention tax's partial cost threw in the
mana solver) and compiled taxes such as Esper Sentinel's (their answer was
dropped); targeted reanimation spells cast by an engine seat (Zombify and
Unburial Rites fizzled because a graveyard target was looked for on the
battlefield, and the prompt had no graveyard ids to name); Priest of Fell
Rites' refusal now lists the ids; Threefold Thunderhulk's "a number of …
tokens equal to its power"; and Deflecting Swat's redirect of an Archon of
Cruelty trigger aimed at its caster. Validation: 11,529 passing tests plus
one expected failure across 635 files; lint and the vite build pass with the
standing warnings; the fixed audit and presets are unchanged, the supplied
corpus gains one row (521/586), no regressions; five scenes driven in the
dev browser through the real controls, three runs; a fresh four-seat
Practice pod passed in 86 s with zero stalls or validator refusals. 0.24.0
is the release baseline. Next: the survey past the fixed top 1,000 toward
arbitrary decklists, most common mechanism first.

**Development checkpoint after 0.23.0: cluster 115 — the modal costs
(2026-09-22).** [The modal-costs milestone](milestones/edhrec-modal-costs.md)
serves escalate as mana (Collective Resistance pays {G} more for each mode
beyond the first, announced in the mode chooser, charged on both cast paths)
and spree (Return the Favor's "+ {1} —" lines are a costed modal; its copy
mode reaches the targeted-copy rung, its change-target mode the change-target
rung, one mode per cast — casting both at once is the stated limitation).
Validation: 11,512 passing tests plus one expected failure across 633 files; lint and the vite build pass with the standing
warnings; the fixed audit is 973 executable buckets, 1,772/1,825 served rows
and 41 gap cards (971 / 1,770 of 1,828 / 43 after cluster 114) with no
regressions; presets and the supplied corpus unchanged; three scenes driven
in the dev browser through the real controls; a fresh four-seat Practice
pod passed in 83 s with zero stalls or validator refusals. Left on
the list: the remaining multi-row cards in docs/EDHREC_GAPS.md (Archdruid's
Charm's typed-destination search and counter-then-bite modes are the next
modal step), fuse, and both spree modes at once. 0.23.0 is still the release
baseline; a new release needs the user. Neither support milestone is
complete.

**Development checkpoint after 0.23.0: cluster 114 — the half choice
(2026-09-22).** [The half-choice milestone](milestones/edhrec-split-halves.md)
casts a split card without aftermath as either half: the human is asked
which (with Cancel), an engine seat names it on its action and the validator
holds it to a half the card can be cast as, the practice seat weighs each
half, the model's prompt lists both; each half costs and does what it says,
and the whole card is filed afterwards. Fuse is not offered. Validation:
11,504 passing tests plus one expected failure across 632 files; lint and
the vite build pass with the standing warnings; the fixed audit, presets and
supplied corpus are unchanged (971 executable buckets, 1,770/1,828 served
rows, 43 gap cards; Dusk // Dawn is the only split card in any of them) with
no regressions; three scenes driven in the dev browser through the real
controls; a fresh four-seat Practice pod passed in 79 s with zero
stalls or validator refusals. Left on the list: the multi-row cards in
docs/EDHREC_GAPS.md, and fuse. 0.23.0 is still the release baseline; a new
release needs the user. Neither support milestone is complete.

**Development checkpoint after 0.23.0: cluster 113 — Dusk // Dawn's
aftermath half (2026-09-22).** [The Dusk // Dawn milestone](milestones/edhrec-dusk-dawn.md)
casts a split card as one face: Dusk from the hand for its own cost (four
mana, not the nine of both halves joined, which is what the card cost before),
Dawn from the graveyard for its own cost and exiled afterwards, the physical
card restored whenever a face leaves the stack; the aftermath half is a
graveyard-cast option beside flashback, escape and retrace for the human,
the executor, the practice seat and the model's prompt. Validation:
11,498 passing tests plus one expected failure across 631 files; lint and the vite build pass with the standing warnings; the
fixed audit is 971 executable buckets, 1,770/1,828 served rows and 43 gap
cards (971 / 1,768 of 1,829 / 44 after cluster 112; the Aftermath line is a
property) with no regressions; presets and the supplied corpus unchanged;
three scenes driven in the dev browser through the real controls; a fresh
four-seat Practice pod passed in 143 s with zero stalls or validator
refusals. Left on the list: the multi-row cards in docs/EDHREC_GAPS.md, and
the choice of half for split cards without aftermath. 0.23.0 is still the
release baseline; a new release needs the user. Neither support milestone is
complete.

**Development checkpoint after 0.23.0: cluster 112 — Breach and Tempt
(2026-09-21).** [The Breach-and-Tempt milestone](milestones/edhrec-breach-and-tempt.md)
serves Breach the Multiverse (each player mills ten; the caster takes one
creature or planeswalker card from every graveyard that has one, the human
asked one graveyard at a time; the caster's creatures become Phyrexians for
good) and Tempt with Discovery (the tempting offer: engine opponents answer
by policy and search, a human caster searches once for the offer plus one
land per acceptance, a human opponent may search and hands the caster one
more land if they do). Validation: 11,489 passing tests plus one expected failure across 630 files; lint and the vite build pass
with the standing warnings; the fixed audit is 971 executable buckets,
1,768/1,829 served rows and 44 gap cards (969 / 1,766 / 46 after cluster
111) with no regressions; presets unchanged, the supplied corpus up one
card; the human's scenes driven in the dev browser through the real
controls (a modal-key fix came out of it: consecutive card choices of one
kind now remount the cards modal); a fresh four-seat Practice pod passed in
95 s with zero stalls or validator refusals. Left on the list:
Dusk // Dawn's aftermath face and the multi-row cards in
docs/EDHREC_GAPS.md. 0.23.0 is still the release baseline; a new release
needs the user. Neither support milestone is complete.

**Development checkpoint after 0.23.0: cluster 111 — vows and ripples
(2026-09-21).** [The vows-and-ripples milestone](milestones/edhrec-vows-and-ripples.md)
serves Promise of Loyalty (every seat vows one creature and sacrifices the
rest; the vowed creatures cannot attack the caster or their planeswalkers
for as long as the vow counter stays, a lock the one attack-legality reader
consults) and Ripples of Potential (proliferate, then a second choice over
exactly the chooser's own permanents that grew, which phase out and return
at the next untap step; an engine seat hides them when it cast the spell in
response). Validation: 11,477 passing tests plus one expected failure
across 629 files; lint and the vite build pass with the standing warnings;
the fixed audit is 969 executable buckets, 1,766/1,829 served rows and 46
gap cards (967 / 1,764 / 48 after cluster 110) with no regressions; presets
and the supplied corpus unchanged; three scenes driven in the dev browser
through the real controls; a fresh four-seat Practice pod passed in
132 s with zero stalls or validator refusals (the practice actor's
per-window ask counter is now keyed by the active seat as well — its
round-keyed window had let a seat attacked in three combats of one round
log a false "refused 3 times" pass). Left on the list:
Dusk // Dawn's aftermath face, Breach the Multiverse, Tempt with Discovery,
and the multi-row cards in docs/EDHREC_GAPS.md. 0.23.0 is still the release
baseline; a new release needs the user. Neither support milestone is
complete.

**Development checkpoint after 0.23.0: cluster 110 — the counters leftovers
(2026-09-21).** [The counters-leftovers milestone](milestones/edhrec-counters-leftovers.md)
serves Forgotten Ancient (the upkeep movement of any number of counters onto
other creatures, a division session with counters as the currency, the human
choosing the creatures and the shares, the engine seat moving everything onto
its best other creature) and Elspeth, Storm Slayer's 0 ("those creatures gain
flying until your next turn", the first grant that outlives the turn, ended
when its controller's next turn begins or by a zone change). Validation:
11,468 passing tests plus one expected failure across 628 files; lint and the
vite build pass with the standing warnings; the fixed audit is 967 executable
buckets, 1,764/1,829 served rows and 48 gap cards (967 / 1,762 / 50 after
cluster 109) with no regressions; presets unchanged, the supplied corpus up
one row; both human choices driven in the dev browser through the real
controls; a fresh four-seat Practice pod passed in 96 s with zero stalls or
validator refusals. Left on the list: Ripples of Potential and Promise of
Loyalty (counters), Dusk // Dawn's aftermath face, Breach the Multiverse,
Tempt with Discovery. 0.23.0 is still the release baseline; a new release
needs the user. Neither support milestone is complete.

**Development checkpoint after 0.23.0: cluster 109 — the graveyard family
(2026-09-21).** [The graveyard-family milestone](milestones/edhrec-graveyard-family.md)
serves Life from the Loam (the up-to-three land return with distinct grouped
targets, and dredge as a draw replacement read from the graveyard and parked
as a choice at every draw), Agadeem's Awakening (the graveyard X session: X
first, then creature cards of distinct mana values, on both seats) and
Conduit of Worlds (the once-only cast window: no window after a spell this
turn, a stamp that closes once one is cast, and a self lock on further casts
that turn). Validation: 11,455 passing tests plus one expected failure across
627 files; lint and the vite build pass with the standing warnings; the fixed
audit is 967 executable buckets, 1,762/1,829 served rows (the dredge line is
a property now, one row fewer) and 50 gap cards (965 / 1,759 of 1,830 / 53 at
0.23.0) with no regressions; presets and the supplied corpus unchanged; the
four human choices driven in the dev browser through the real controls; a
fresh four-seat Practice pod passed in 102 s with zero stalls or validator
refusals. Not served: Dusk // Dawn's aftermath face (a split card's second
face cast from the graveyard — no face-casting path exists), Breach the
Multiverse, Tempt with Discovery. 0.23.0 is still the release baseline; a new
release needs the user. Neither support milestone is complete.

**Release 0.23.0 — Tutor and Tally (2026-09-21).** This release adds EDHREC
clusters 107–108: [the shared searches](milestones/edhrec-shared-searches.md)
and [the counters family](milestones/edhrec-counters.md). See the
[release notes](milestones/tutor-and-tally-0230.md).

Validation: 11,434 passing tests plus one expected failure across 626 files;
lint and the vite build pass with the standing warnings. The fixed audit has
965 executable buckets, 1,759/1,830 served rows and 53 gap cards (962 / 1,748 /
62 at 0.22.0), with no regressions; the seven presets and the supplied corpus
are unchanged. Every new choice was driven in the dev browser through the
real controls. Fresh four-seat Practice pods finished in 115 s and 102 s with
zero stalls or validator refusals.

The user requested this release after cluster 108. Next work is to complete
the [53 remaining top-1,000 gaps](EDHREC_GAPS.md) — Forgotten Ancient's
counter movement onto several creatures, Elspeth's "until your next turn",
and the graveyard family (Life from the Loam, Agadeem's Awakening, Dawn,
Conduit of Worlds) are the nearest — then expand toward arbitrary valid
Commander decks. Neither support milestone is complete.

**Development checkpoint after 0.22.0: cluster 108 — the counters family
(2026-09-21).** [The counters milestone](milestones/edhrec-counters.md)
serves The Earth Crystal (the distribution decided by the target count, an
activated ability with several targets of one spec on both seats), Midnight
Clock (counters of every kind are an event; the twelfth hour shuffles hand
and graveyard away, draws seven and exiles the Clock), Innkeeper's Talent
(ward for countered permanents at level 2; the putter-keyed, level-gated
doubling of every counter kind on permanents and players at level 3) and
Terrasymbiosis (the observed counters-you-put trigger, the may-draw of that
many, once each turn). Validation: 11,434 passing tests plus one expected
failure across 626 files; lint and the vite build pass with the standing
warnings; the fixed audit is 965 executable buckets, 1,759/1,830 served rows
and 53 gap cards (964 / 1,754 / 57 after cluster 107) with no regressions;
presets and the supplied corpus unchanged; the three human choices driven in
the dev browser through the real controls; a fresh four-seat Practice pod
passed in 102 s with zero stalls or validator refusals. Left on the list:
Forgotten Ancient's counter movement onto several creatures (a division
session for counters), Elspeth, Storm Slayer's "until your next turn"
(no duration outlives the turn today), Ripples of Potential, Promise of
Loyalty. Neither support milestone is complete.

**Development checkpoint after 0.22.0: cluster 107 — the shared searches
(2026-09-21).** [The shared-searches milestone](milestones/edhrec-shared-searches.md)
serves Field of Ruin (every player searches: the engine seats by policy, as
pre-atoms of the human's own request, or inline with no human at the table),
The World Tree (any number of God cards, the picker sized to the library),
Wishclaw Talisman (its three wish counters; the opponent who takes it chosen
by the controller before the search, the tutored card in hand, the Talisman
handed over) and Finale of Devastation (the graveyard offered beside the
library, the pick lifted from whichever zone held it, the +X/+X and haste at
X ten or more reaching the fetched creature); Last March of the Ents' row was
credited (report fix). Validation: 11,418 passing tests plus one expected
failure across 625 files; lint and the vite build pass with the standing
warnings; the fixed audit is 964 executable buckets, 1,754/1,830 served rows
and 57 gap cards (962 / 1,748 / 62 at 0.22.0) with no regressions; presets
and the supplied corpus unchanged; the four human choices driven in the dev
browser through the real controls; a fresh four-seat Practice pod passed in
115 s with zero stalls or validator refusals. Next: the graveyard family
(Life from the Loam's targeted land return, Agadeem's Awakening, Dawn's
return and aftermath, Conduit of Worlds) and the counters family (Forgotten
Ancient, The Earth Crystal, Terrasymbiosis, Innkeeper's Talent, Ripples of
Potential). Neither support milestone is complete.

**Release 0.22.0 — Age and Arrows (2026-09-20).** This release answers the
first 0.21.0 play reports (the AI backend's rate limit retried on the
provider's clock and the free Gemini tier described honestly; arrows from
every stack object to its target; a dual land that would not tap in the
packaged app) and adds EDHREC clusters 104–106: [cumulative
upkeep](milestones/edhrec-cumulative-upkeep.md), [the removal
riders](milestones/edhrec-removal-riders.md) and [the hand as the
resource](milestones/edhrec-hand-and-diamond.md). See the
[release notes](milestones/age-and-arrows-0220.md).

Validation: 11,400 passing tests plus one expected failure across 624 files;
lint and the vite build pass with the standing warnings. The fixed audit has
962 executable buckets, 1,748/1,830 served rows and 62 gap cards (958 / 1,745 /
65 at 0.21.0), with no regressions; the seven presets and the supplied corpus
are unchanged. Every new choice was driven in the dev browser through the
real controls. A fresh four-seat Practice pod finished in 87 seconds with zero stalls or
validator refusals.

The user requested this release after cluster 106. Next work is to complete
the [62 remaining top-1,000 gaps](EDHREC_GAPS.md) — Field of Ruin's
each-player basic-land search, Wishclaw Talisman's hand-over and Finale of
Devastation's library-or-graveyard search are the nearest — then expand toward
arbitrary valid Commander decks. Neither support milestone is complete.

**Release 0.21.0 — Local Magic (2026-09-19).** This release includes the
[local-pod audit fixes](milestones/local-pod-0200-audit.md) and EDHREC clusters
68–103, ending with Urza’s shuffle/exile activation. See the
[release notes](milestones/local-magic-0210.md).

Validation: 11,335 passing tests plus one expected failure across 617 files;
56 browser scenarios; lint/build pass with standing warnings. A fresh four-seat
Practice pod finished in 95 seconds with zero stalls or validator refusals.
The fixed audit has 958 executable buckets, 1,745/1,830 served rows and 65 gap
cards, with no measured regressions. Supplied corpus: 288/310 buckets and
518/586 rows; all five included precons remain free of classified gaps.
Linux AppImage, Debian and Windows packages pass archive, payload, metadata,
manifest and packaged-source checks. The packaged desktop passes first-run
Practice setup, preferences persistence, native save/Resume through completed
mulligans and the absence of development hooks.

The user requested this release after cluster 103. Next work is to complete
the [65 remaining top-1,000 gaps](EDHREC_GAPS.md), then expand toward arbitrary
valid Commander decks. Neither support milestone is complete.

**Implementation record for 0.21.0 (2026-09-19): local pod fixes and
EDHREC clusters 68–103.** The [game-log audit](milestones/local-pod-0200-audit.md)
identified local 60-second timeouts, Cyberdrive's missing animation, The
Valeyard's missing repeated choices, Golbez's missing drain/late target, and
replayed debug history. All five have fixes and regression coverage.
[Clusters 68–72](milestones/edhrec-support-68-72.md) add targeted stack copies,
Consultation/Pact, Oracle, improvise, and Vesuva/Mockingbird.
[Clusters 73–77](milestones/edhrec-support-73-77.md) add devotion/turn statics,
dice-result tokens, library-top casting, variable attack taxes and emblems.
[Cluster 78](milestones/edhrec-mobilize.md) adds mobilize and grouped delayed
token sacrifice.
[Clusters 79–80](milestones/edhrec-echo-life-ward.md) add echo and life-paid
ward, including grants to other creatures.
[Cluster 81](milestones/edhrec-creature-land.md) fixes casting lands as spells
and verifies Dryad Arbor's existing land/creature behavior.
[Cluster 82](milestones/edhrec-graveyard-permission.md) adds Gravecrawler's
conditional graveyard casting.
[Cluster 83](milestones/edhrec-self-sacrifice.md) adds stacked self-sacrifice
with object-identity checks.
[Cluster 84](milestones/edhrec-graveyard-grants.md) adds granted escape and
retrace with selected casting costs.
[Cluster 85](milestones/edhrec-mill-selection.md) adds Six's mill and land pick.
[Cluster 86](milestones/edhrec-mill-payment.md) adds Ripples of Undeath's
optional mana/life payment to recover a milled card.
[Cluster 87](milestones/edhrec-counter-anthems.md) fixes Banner of Kinship's
entry count and its counter-scaled anthem.
[Cluster 88](milestones/edhrec-counter-grants.md) adds Felidar Retreat’s
announced modes and counter/keyword grants.
[Cluster 89](milestones/edhrec-restricted-modes.md) adds Monument to
Endurance’s per-turn mode restrictions.
[Cluster 90](milestones/edhrec-temporary-characteristics.md) adds Mirror
Entity and Liquimetal Torque’s temporary base values and type changes.
[Cluster 91](milestones/edhrec-continuous-types.md) adds Maskwood Nexus’s
continuous creature types across zones, casting costs and selection.
[Cluster 92](milestones/edhrec-creature-land-grants.md) adds Ashaya’s
creature-land grants, including mana, landfall and land counts.
[Cluster 93](milestones/edhrec-attack-requirements.md) adds Bident/Kardur’s
continuous attack requirements and fixes phased-out attackers.
[Cluster 94](milestones/edhrec-transmute.md) adds transmute with exact mana-value
searches, sorcery timing and payment from hand.
[Cluster 95](milestones/edhrec-library-searched.md) adds searched-library
events and Archivist of Oghma’s stacked life/draw trigger.
[Cluster 96](milestones/edhrec-riot.md) adds printed and granted riot,
including multiple independent choices completed before entry.
[Cluster 97](milestones/edhrec-equip-grants.md) adds granted and restricted
equip, timestamped attachment creature types and accurate preview stat bonuses.
[Cluster 98](milestones/edhrec-land-animation.md) adds targeted land animation,
including derived stats, type dependencies, state-based deaths and AI prompts.
[Cluster 99](milestones/edhrec-modal-target-ranges.md) adds modal target ranges
and single-mode retargeting with restorable new-target choices.
[Cluster 100](milestones/edhrec-counter-movement.md) adds announced counter
movement, counter keyword timestamps and zero-loyalty removal deaths.
[Cluster 101](milestones/edhrec-counter-storage.md) adds The Ozolith’s departure
counter storage and optional all-counter transfer at combat.
[Cluster 102](milestones/edhrec-mana-tap-targets.md) fixes Forbidden Orchard’s
targeted Spirit trigger for manual floating and automatic payment.
[Cluster 103](milestones/edhrec-shuffle-impulse.md) adds Urza’s shuffle/exile
activation and its free-play window.
The fixed top-1,000 audit is **958 executable buckets, 1,745/1,830 served rows,
and 65 gap cards**. Kappa and Monument merge four rows in the denominator.
No measured card/ability regressions; supplied corpus 288/310 buckets and
518/586 rows; included precons remain gap-free by the classifier. The suite
passes 11,335 tests plus one expected failure in 617 files. Fifty-six real
browser scenarios pass. Lint/build pass with existing warnings.
The fresh four-seat Practice pod passes in 95 seconds with zero stalls and
zero validator refusals. This batch is included in 0.21.0. Continue the shared mechanisms in
[EDHREC_GAPS.md](EDHREC_GAPS.md); neither top-1,000 completion nor arbitrary
Commander support is being claimed.

**Release checkpoint 0.20.0 — Chain and Iteration (2026-09-18).** Tagged
v0.20.0 from this commit with clusters 66–67 (the card-selection spells;
the self-copy riders) and the tracker's first two bug fixes (the mulligan
zoom's layer; the window fitted to a short display) inside it; the release
notes are
[milestones/chain-and-iteration-0200.md](milestones/chain-and-iteration-0200.md).
Validation at the tag: 10,861 tests plus one expected failure across 579
files; lint/build with standing warnings; precon audit zero gaps; fixed
top-1,000 937 buckets and 1,697/1,834 served rows with 109 gap cards; the
last four-seat Practice pod passed in 132 s on turn 13 with zero stalls or
refusals and no fallback lines over a 126-line log. 0.20.0 is the release
baseline; clusters continue on main (next: the consultation tutors or the
copy-an-ability family).

**Development checkpoint after 0.19.0: cluster 67 — the self-copy riders
(2026-09-18).** [The copy-riders milestone](milestones/edhrec-copy-riders.md)
serves Sevinne's Reclamation, Chain of Vapor and Mizzix's Mastery: "If this
spell was cast from a graveyard, you may copy this spell and may choose a
new target for the copy" rides Sevinne's graveyard return — a flashback cast
carries its origin on the stack item, the other legal cards in the caster's
graveyard are the copy's targets (a human chooses one or none, a practice
seat copies at the most expensive), the copy is minted while the original
is still on the stack and lands above it, the return follows with its entry
triggers above the copy, the original is exiled by its flashback, and a
copy never copies again; the spell-copy applier now follows a graveyard
target by its object identity. Chain of Vapor's line is read whole (its
"may sacrifice" sentence would otherwise reach the generic may-handler
first): the bounce, then the bounced permanent's controller decides — a
human answers a land picker (none declines) and then the copy's target, a
practice seat gives up a land, a tapped one first, when it controls four or
more and an opposing nonland permanent worth three or more is there — and
the copy, under the copier's control at the new target, runs the same rung
when it resolves, so the chain goes on until a controller declines or has
no land. Mizzix's Mastery is the copy-cast the graveyard-spell rung already
ran for the any-graveyard printing, read from the caster's own pile with
the self-exile on the same line; overloaded, every instant and sorcery card
in that graveyard is exiled and copied into one cast window. 10,861 tests
pass plus one expected failure across 579 files (21 new); lint with
standing warnings. Fixed audit: 937 executable buckets, 1,697/1,834 served
rows, 109 cards with gaps (from 934, 1,693/1,834 and 112; the report now
credits the graveyard copy-cast at the card level); deck D's corpus
513/586 and the presets unchanged; no regressions. A fresh four-seat
Practice pod reached GAME OVER on turn 13 after 132 s with zero
stalls, zero refusals and zero fallback lines over a 126-line log. The
chain was driven in the browser from a loaded scenario: the practice seat
cast Chain of Vapor at the human's dragon, the human paid a land and sent
the copy at a rival's Sol Ring, and the next controller, landless, ended
it. Next: the consultation tutors (Tainted Pact, Demonic Consultation) or
the copy-an-ability family (Strionic Resonator, Return the Favor). 0.19.0
remains the release.

**Development checkpoint after 0.19.0: cluster 66 — the card-selection
spells (2026-09-18).** [The card-selection
milestone](milestones/edhrec-card-selection.md) serves Gitaxian Probe,
Expressive Iteration, Valakut Awakening and Sea Gate Restoration: "Look at
target player's hand" is a player-target spell whose cast names the seat
(as Sign in Blood's does) — a human caster sees the chosen hand in the card
picker with nothing to pick and confirms into the draw, a practice seat
looks by policy, and the log records the look by count alone so an
opposing hand is never spelled out; "put one of them into your hand, put
one on the bottom, and exile one … you may play the exiled card this turn"
is the library-selection rung's third form, the hand pick then the exile
pick then the last card under, the exiled card stamped with the impulse
rungs' play permission (lands included) until the turn ends; "put any
number of cards from your hand on the bottom … then draw that many plus
one" is the controller's count, any subset for a human (none is the printed
minimum, the chosen cards go under in that order unrevealed) and a
board-sized policy for a practice seat; "draw cards equal to the number of
cards in your hand plus one" is sized at resolution, and "you have no
maximum hand size for the rest of the game" is the seat flag the hand-size
reader asked for — set once, honoured by the cleanup discard, mirrored,
captured, saved, never seeded at game start. 10,839 tests pass plus one
expected failure across 578 files (26 new); lint with standing warnings.
Fixed audit: 934 executable buckets, 1,693/1,834 served rows, 112 cards
with gaps (from 930, 1,690/1,834 and 115); deck D's corpus 513/586 and the
presets unchanged; no regressions. A fresh four-seat Practice pod reached
GAME OVER on turn 18 after 149 s with zero stalls, zero refusals and zero
fallback lines over a 143-line log. The three human pickers were driven in
the browser from a loaded scenario (the Probe's look, Valakut's any-number
choice, Iteration's two stages). Next: the self-copy riders (Sevinne's
Reclamation, Chain of Vapor, Mizzix's Mastery). 0.19.0 remains the release.

**Development checkpoint after 0.19.0: the tracker's first two bug reports
(2026-09-18).** Two work items filed on the project's issue tracker on
2026-09-12 against 0.14.0, both fixed on main. #1 "UI overlay during
mulligan": the hovered-card preview — the readable copy that follows the
pointer — rendered at layer 3000 while the mulligan panel sits at 4000 with a
16-px backdrop blur, so a card hovered in the opening hand showed as a frosted
shape behind the panel. The preview now declares one named layer, 6000:
above every overlay a card can be hovered inside (the zone browser and the
search modal at 2000, the mulligan panel at 4000, the resolution portal at
5000) and below only the Judge modal (9999), which shows no cards;
`card-preview-layer-source.test.js` pins that ordering against every
`zIndex` in the components. #2 "Fullscreen bottom area blocked by taskbar"
(Windows 10): the window was created with a fixed 1280×800 minimum whatever
the display, and Windows enforces a window's minimum on its own maximize and
fullscreen resizes, so on a display shorter than 800 logical pixels — a
1366×768 panel less its taskbar, or a 1080p panel at 150% scaling, 1280×720
to the app — the window was laid out taller than the screen with the hand
under the taskbar. The sizing half reproduced on a 1280×720 virtual X
display, where the app opened a 1280×800 window; the taskbar half is
Windows' and is the reporter's to confirm. `electron/windowGeometry.cjs` now
clamps the initial and minimum size to the work area of the display the
window opens on, and lifts the minimum altogether while the window is
fullscreen, restoring it against the display the window is on when it leaves
(on Windows both fullscreen events fire before the bounds change, which is
what lets the lift land first); the same 1280×720 display now gets a
1280×720 window, 1366×768 gets 1366×768, and a 1920×1080 display keeps the
1512×900 design size, with `window-geometry.test.js` pinning the rules.
Neither fix is in a published build: 0.19.0 remains the release, and the
reporter needs the next one to see them. Both items are answered on the
tracker and stay open on purpose; the next release closes them, with a note
naming the version, as its last step after the anonymous verify. 10,814 tests pass plus one expected
failure across 577 files (8 new); lint with standing warnings. (A git-ignored
scratch test under tmp/ from an earlier session reads a /tmp fixture that no
longer exists and fails to load; it is not part of the suite.)

**Release checkpoint 0.19.0 — Rally and Ruin (2026-09-18).** Tagged v0.19.0 from
this commit with clusters 63–65 (the attack payoffs; the symmetric mass
reanimation; the conditional spells) and the fifth and sixth faceoff
hardening passes (the refusal named; the round-3 game's two misresolutions)
inside it; the release notes are
[milestones/rally-and-ruin-0190.md](milestones/rally-and-ruin-0190.md).
Validation at the tag: 10,830 tests plus one expected failure across 576
files; lint/build with standing warnings; precon audit zero gaps; fixed
top-1,000 930 buckets and 1,690/1,834 served rows with 115 gap cards; the
last four-seat Practice pod passed in 133 s on turn 14 with zero stalls or
refusals and no fallback lines over a 136-line log. 0.19.0 is the release
baseline; clusters continue on main (next: the card-selection spells or the
self-copy riders).

**Development checkpoint after 0.18.0: cluster 65 — the conditional spells
(2026-09-18).** [The conditional-spells
milestone](milestones/edhrec-conditional-spells.md) serves Flare of
Fortitude, Unbreakable Formation, Tragic Slip, Culling Ritual, All Is Dust
and Approach of the Second Sun: the life lock Teferi's Protection stamps now
carries a clock of its own (a turn-long row lapses at the cleanup step's
teardown, a next-turn row keeps its other halves, and the lock alone grants
no protection from everything); a rider printed as its own clause of an
instant or sorcery folds onto the clause before it across the card's
clauses — "Morbid — … instead if a creature died this turn" onto the pump,
read off the turn's death flag, and "Addendum — If you cast this spell
during your main phase …" onto the mass grant, read off a fact every cast
now records on its stack item and a capture carries; "destroy each …" is
the wipe reader's other verb and "with mana value N or less" its cap;
"Add {B} or {G} for each permanent destroyed this way" rides the sweep as
Deadly Tempest's life loss does, one colour added outright and a choice
parked as the mana allocation the table asks; "each player sacrifices all
permanents … that are one or more colors" is a sacrifice sweep by colour;
Approach reads "cast from your hand" as a cast with no other origin stamped
and "another spell named … this game" off the seat's casts by name this
game, a map the cast bookkeeping keeps, mirrors and captures — the second
such cast wins, any other tucks the card seventh from the top and gains the
life. 10,830 tests pass plus one expected failure across 576 files (13
new); lint with standing warnings. Fixed audit: 930 executable buckets,
1,690/1,834 served rows, 115 cards with gaps (from 924, 1,686/1,836 and
121; two cards now compile as one ability rather than two); deck D's corpus
513/586 and the presets unchanged; no regressions. A fresh four-seat
Practice pod reached GAME OVER on turn 14 after 133 s with zero stalls,
zero refusals and zero fallback lines. Next: the card-selection spells
(Gitaxian Probe's look, Expressive Iteration, Valakut Awakening, Sea Gate
Restoration), or the self-copy riders (Sevinne's Reclamation, Chain of
Vapor). 0.18.0 remains the release.

**Development checkpoint after 0.18.0: cluster 64 — the symmetric mass
reanimation (2026-09-18).** [The mass-reanimation
milestone](milestones/edhrec-mass-reanimation.md) serves Living Death,
Twilight's Call, Rally the Ancestors, Thrilling Encore and Balthor the
Defiled's activation: Living Death is one applier that exiles every seat's
creature cards, sacrifices every creature as one simultaneous batch through
the wipe applier (tokens cease to exist, the look-back lets a creature see
the others die beside it) and returns the exiled cards under their owners
as new objects, the return its own step so an entry question parks only
that step; "each player returns all creature cards from their graveyard"
extends the mass-return applier to every live seat's own pile (Balthor's
colour pair behind an "Exile Balthor" cost the short-name reader now
accepts on a legendary permanent); Rally's X cap records one delayed exile
per returned object at the caster's next upkeep (a spell resolved during
its own upkeep waits for the next one; an object that left and came back is
not the one the record names); Thrilling Encore reads the turn a card
reached its graveyard from the battlefield, stamped by the move and the
wipe appliers and scrubbed when it leaves. 10,817 tests pass plus one
expected failure across 575 files (13 new); lint with standing warnings.
Fixed audit: 924 executable buckets, 1,686/1,836 served rows, 121 cards
with gaps (from 923, 1,685/1,836 and 122); deck D's corpus 513/586 and the
presets unchanged; no regressions. A fresh four-seat Practice pod reached
GAME OVER on turn 13 after 118 s with zero stalls, zero refusals and zero
fallback lines. Next: the conditional spells (Flare of Fortitude's turn-long
life lock, Unbreakable Formation's addendum, Tragic Slip's morbid, Culling
Ritual, All Is Dust, Approach of the Second Sun). 0.18.0 remains the
release.

**Development checkpoint after 0.18.0: cluster 63 — the attack payoffs
(2026-09-17).** [The attack-payoffs
milestone](milestones/edhrec-attack-payoffs.md) serves Adeline, Resplendent
Cathar, Hero of Bladehold, Goblin Rabblemaster, Legion Warboss, Shared
Animosity and Reconnaissance: one attacking token per opponent with its
defender named, tokens "tapped and attacking" whose defender defaults to the
trigger's own for a practice seat while a human controller still chooses,
"Other Goblin creatures you control attack each combat if able" as a static
the declaration compels, the attacking-count pumps ("for each other attacking
Goblin", "that shares a creature type with it") counted on resolution, the
haste-and-must-attack token rider, battle cry and mentor as keyword triggers
(mentor's target chosen at announcement against effective power, never the
source), "attacking creature" as a target filter that keeps Eiganjo's
blockers, and a REMOVE_FROM_COMBAT applier the enactor cannot use. 10,804
tests pass plus one expected failure across 574 files (11 new); lint with
standing warnings. Fixed audit: 923 executable buckets, 1,685/1,836 served
rows, 122 cards with gaps (from 921, 1,682/1,836 and 125); deck D's corpus
513/586 and the presets unchanged; no regressions. A fresh four-seat Practice
pod reached GAME OVER on turn 9 after 88 s with zero stalls, zero refusals
and zero fallback lines. Next: the symmetric mass reanimation (Living Death,
Twilight's Call, Rally the Ancestors), then the free-spell payoffs (Flare of
Fortitude, Veil of Summer, Unbreakable Formation's addendum). 0.18.0 remains
the release.

**Development checkpoint after 0.18.0: faceoff hardening, sixth pass — the
round-3 game's two misresolutions (2026-09-17).** The first full round-3
game on the refusal build (`debug-2026-09-18T04-14-24-310Z.json`: Claude
Fable 5.1, GPT-6 Astra, GLM 5.3, DeepSeek; Astra's Aurelia won by commander
damage on turn 8 with 104 lifelink life) had no refusals, no enactor lines
and seven validator refusals, all model-side (a sorcery played as a land, a
loyalty ability twice, a stale Swan Song id, taps of tapped lands). Two
resolutions were the engine's: GLM cast Sign in Blood "targeting spell ID:
ai" — a seat — and it fizzled "with no legal targets", because the compiler
had no cast-time target spec for "target player draws two cards and loses 2
life" (the seat id was checked as a permanent) and the spell rung drew for
the caster regardless; and Fable cast Angel of Finality with the target its
ENTRY trigger wants (`targetCardId: "ai3"`), stamped on the creature spell,
which fizzled the creature itself into the graveyard. Now: the draw-lose
spell is a player-target spell whose rung honours the seat the caster named
(a seat that left the game fizzles it, CR 608.2b); a permanent spell with no
cast-time target of its own casts untargeted and keeps such an id as an
entry hint (`entryTargetHint` on the cast card, riding the etb event's
payload, forwarded by the compiled-trigger emitter, answering the entry
trigger's "target player" through the audience resolver when it is a live
unprotected seat, scrubbed on entry), a stray id that still reaches the
fizzle check never fizzles a permanent, Angel of Finality's "exile all cards
from target player's graveyard" joins the Bojuka Bog template, and a
graveyard exile aimed by the practice policy goes where the cards are (the
threat ranking had sent it at an empty graveyard). Fable's three "empty
content" retries were the 4,096-token first cap eaten by its thinking (an
Anthropic model's first attempt gets 8,192 now; every reply of the game fit).
10,769 tests pass plus one expected failure across 572 files (nine new); lint with standing warnings. 0.18.0 remains the release.

**Development checkpoint after 0.18.0: faceoff hardening, fifth pass — the
refusal (2026-09-17).** The round-3 game's capture
(`debug-2026-09-18T02-52-32-272Z.json`: Claude Fable 5.1 behind OpenRouter,
GPT-6 Astra, GLM 5.3, DeepSeek): not a connection issue. Every one of the
Fable seat's twelve actor calls came back in two to four seconds with
`finish_reason: "content_filter"` and no content, while its five chat calls
with the same persona went through — Claude Fable 5.1's safety classifier
declining the request (an HTTP 200 refusal). The service read it as an
empty completion, paid for the roomy retry (another 17k-token prompt,
refused again) three times a turn, told the table "the model returned an
empty completion, a reasoning-only reply does this", and the seat passed
every turn. Now: a `content_filter` / `native_finish_reason: "refusal"`
reply fails at once as a named refusal (src/services/gemini.js), never
retried; the capture carries the provider's reason, the refusal text, its
`stop_details` and the reply's head, so the next capture names the
category; the health notice has a REFUSAL class ("The model declined to
play the turn … a different model for that seat fixes it",
src/services/aiHealth.js). The likeliest trigger — inferred, not
confirmed — is the actor prompt's "run a step-by-step Rules Audit inside
your thoughtProcess block", which reads as an attempt to extract the
model's reasoning; the actor and enactor prompts now ask for a SHORT rules
checklist "a summary for the table rather than your private reasoning"
(snapshots follow). If the next capture still refuses, `stopDetails.category`
says which classifier, and the persona line ("the personification of Claude
Fable … the elite among LLMs") is the next suspect. 10,760 tests pass plus
one expected failure across 571 files (three new); lint with standing
warnings. 0.18.0 remains the release.

**Release 0.18.0 — Encore and Interlude (2026-09-16).** Tagged v0.18.0 from
this commit with the Goldspan Dragon fix, clusters 61–62 (the additional
combat phase, the multi-target blink and mass phase-out), the fourth faceoff
hardening pass and the round-3 showcase pod inside it; the release notes are
[milestones/encore-and-interlude-0180.md](milestones/encore-and-interlude-0180.md).
Validation at the tag: 10,758 tests plus one expected failure across 571
files; lint/build with standing warnings; precon audit zero gaps; fixed
top-1,000 921 buckets and 1,682/1,836 served rows with 125 gap cards; the
last four-seat Practice pod passed in 105 s on turn 14 with zero stalls or refusals and no fallback lines over a 1,692-line log. 0.18.0 is the release baseline;
clusters continue on main (next: Mox Diamond's entry replacement, or Kodama
of the East Tree's conditional put; Smothering Tithe's intervention should
be routed past the enactor).

**Development checkpoint after 0.17.0: the /lmg/ round-3 showcase pod, and
what its pods found (2026-09-16).** [decks/showcase-lmg/round3/](../decks/showcase-lmg/round3/README.md):
the champion keeps round 2's Aesi list (re-audited 89/89, 146/146 on this
checkout) and three challengers get new lists built on clusters 61 and 62 —
Fable's Brago, King Eternal (WU blink: Ghostly Flicker, Eerie Interlude,
Displace, Clever Concealment and the entry-value creatures; 88/88, 141/141),
Astra's Aurelia, the Warleader (RW additional combats: Aggravated Assault,
Relentless Assault, Seize the Day, World at War, Combat Celebrant, Moraug,
Port Razer, Scourge of the Throne, Hellkite Charger, Karlach, Godo, Goldspan
Dragon; 86/86, 145/145) and the third challenger's Teysa Karlov (WB doubled
death triggers; 87/87, 137/137) — 350/350 card entries and 569/569 rows
summed, every list passing count, singleton, colour-identity and
Commander-legality checks. Six rotated practice pods: four reached GAME OVER
(Teysa on turn 19 after 203 s, Teysa on turn 14 after 128 s, Dipsy on turn 12 after 115 s, Astra on turn 15 after 136 s, Aurelia again on turn 14 after 161 s — the last two with zero fallback lines, six additional combats and five blinks in the last) with zero stalls and zero refusals; the pods themselves found
three things, all fixed here: Smothering Tithe's draw trigger was routed to
the enactor before the intervention rule resolved it (swapped out of both
lists — the misroute stands as a follow-up), Aurelia's attack trigger on her
second attack of a turn reached the stack unstamped for the enactor (a
gated self attack trigger that does not fire now reaches the stack neither
stamped nor unstamped — `gatedAttackTriggerOff` in src/engine/events.js,
pinned), and the practice actor's response rung aimed Return to Dust at the
biggest attacker without the fixed-target session's list and re-proposed it
on every pass for a thousand refusals (the rung aims fixed-target removal
through the session now, and the table bounds the practice actor to three
asks per response window). Port Razer's attack restriction is owned by the
statics module so the audit credits it. 10,758 tests pass plus one expected failure across 571 files (one new); lint/build with
standing warnings. 0.17.0 remains the release.

**Development checkpoint after 0.17.0: cluster 62 — the multi-target blink
and the mass phase-out (2026-09-16).** [The multi-blink
milestone](milestones/edhrec-multi-blink.md) serves Ghostly Flicker, Eerie
Interlude and Clever Concealment, and with them Displace, Brago's
combat-damage trigger and Guardian of Faith's entry: the five sentences
compile to the fixed-target atom Curse of the Swine's session opened — the
count words ("two", "up to two", "any number of"), a closed type list that
now includes "nonland permanent" and "permanent", "you control" as an
own-side spec and "other" as the source's exclusion — so the human's click
session, the validator, the LLM validator, the practice seat's aim on a
trigger and the rung all read one spec. The rung re-checks every target,
blinks them all (under the caster or the owner as printed, each a new object
whose entry trigger fires again; the declared defender is scrubbed on entry
now beside the attack flag), or exiles them and records one delayed return
per card that the next end step's trigger brings back under its owner, or
phases them out together; the records survive save, capture and the seat
transposition. 10,756 tests pass plus one expected failure across 571 files
(15 new); lint/build with standing warnings; the precon audit keeps zero
gaps. Fixed audit: 921 executable buckets, 1,682/1,836 served rows, 125
cards with gaps (from 918, 1,679/1,836 and 128); deck D's corpus 513/586
and the presets unchanged; no regressions. A fresh four-seat Practice pod
reached GAME OVER on turn 14 after 143 s with zero stalls, zero refusals and
zero fallback lines over a 2,135-line log, and `scripts/drive-multi-blink.mjs`
plays the human's three casts through the real table, convoke's payment
picker included. Next: Mox Diamond's entry replacement, or Kodama of the
East Tree's conditional put. 0.17.0 remains the release.

**Development checkpoint after 0.17.0: the Goldspan Dragon trigger and
cluster 61 — the additional combat phase (2026-09-16).** Goldspan Dragon's
"Whenever this creature attacks or becomes the target of a spell" was
classified as a became-target trigger only, so its attack half reached the
stack unstamped and fell to the enactor four times in the round-2 pod while
the audit credited the card; it is one ability on both events now, and a
"becomes the target of a spell" trigger refuses an ability aimed at the
subject (src/engine/abilityTriggers.js; a corpus sweep found no other
one-event compound). [The extra-combat milestone](milestones/edhrec-extra-combat.md)
serves Aggravated Assault, Aurelia, Moraug and Combat Celebrant's exert, and
the family that prints the same sentences (Relentless Assault, Seize the
Day, World at War, Port Razer, Godo, Scourge of the Throne with dethrone,
Hellkite Charger, Karlach, Najeela): the four grant sentences compile to one
`extraCombat` atom, the `ADD_COMBAT_PHASE` applier keys the grant to the
phase group it follows, and `progressPhase` lays the rest of the turn out
as a queue of steps as that group ends (combat, its additional main phase,
then what the turn owed), with a combat ordinal, the step trigger latch
re-keyed by it, the "at the beginning of that combat" untap, and every
record cleared by the turn wrap and carried through save, capture and the
seat transposition. Beside it: "untap all attacking creatures / creatures
that attacked this turn / other creatures / it and all Samurai", the
declaration's per-object attack tally and attacked seats (Moraug's anthem,
Port Razer's restriction), "attacks for the first time each turn", the
`attackDeclared` event for "whenever you attack" (which also served
Hollowmurk Siege's Abzan mode), three intervening-ifs, "Activate only
during combat", and the exert as an optional attack trigger the rung asks
the human and answers for the practice seat. The practice seat activates an
additional combat in its own second main phase with an attacker still
standing; a main-2 DECLARE_ATTACK with a grant pending walks to that
combat, and the actor prompt says so. 10,741 tests pass plus one expected
failure across 570 files (33 new); lint/build with standing warnings; the
precon audit keeps zero gaps. Fixed audit: 918 executable buckets,
1,679/1,836 served rows, 128 cards with gaps (from 914, 1,674/1,836 and
132); deck D's corpus 512/586 → 513/586; presets unchanged; no regressions.
A fresh four-seat Practice pod reached GAME OVER on turn 13 after 113 s
with zero stalls, zero refusals and zero fallback lines over an 1,827-line
log, and `scripts/drive-extra-combat.mjs` plays the seat's second combat of
a turn live. Next: multi-target blink and mass phase-out (Ghostly Flicker,
Eerie Interlude, Clever Concealment) on the fixed-target session. 0.17.0
remains the release.

**Development checkpoint after 0.17.0: faceoff hardening, fourth pass
(2026-09-16).** Round 2's capture (MiniMax M3, DeepSeek v4.1-flash, Kimi K3,
Muse Glimmer; Dipsy won in round 13): M3 returned an empty completion on 17
of its 42 actor calls and DeepSeek on 3 of 40, each after ~30 s of hidden
reasoning that spent the 4,096-token cap and left no content — twice per
turn, then an offline turn; DeepSeek wrote its reasoning INTO the content and
was cut off before the JSON five times; nine DECLARE_ATTACK actions from a
main phase were refused "not Begin Combat", because the 2026-09-15 walk
passed priority once and re-entered after a beat, which ends the step at
two seats and only hands priority along at four; a chat reply's text sat on
an actor error's raw head; and Glimmer channeled Boseiju with no target. Now:
a contentless or cut-off first reply is asked again with four times the
output room (16,384 tokens) and 180 s to fill it, the reasoning INCLUDED, and
a reply whose content is empty again but whose reasoning ends in the JSON
object is read from there (src/services/gemini.js); every capture entry
carries the reply's finish reason, usage and reasoning length, and the raw
head is the call's own; the combat walk passes priority from the seat's own
main-phase window and PARKS the declaration, the table's priority loop walks
to the declare-attackers step, and the parked declaration validates there
(Tabletop `parkRunExit(seat, owned, rest)`; `scripts/drive-attack-walk.mjs`
proves it at a four-seat table through the new DEV verbs `aiActions` and
`holdAi`); the prompt says a targeting channel needs `targetCardId`. Kimi K3
answered all 58 actor calls in 2.6 s median; the Goldspan Dragon attack
trigger went to the enactor four times (Gemini answered it correctly). 10,707
tests pass plus one expected failure across 568 files; lint/build with
standing warnings; a fresh four-seat Practice pod reached GAME OVER on turn 9
after 93 s with zero stalls, refusals or fallbacks over a 1,594-line log.
0.17.0 remains the release.

**Development checkpoint after 0.17.0: the /lmg/ round-2 showcase pod
(2026-09-15).** [decks/showcase-lmg/round2/](../decks/showcase-lmg/round2/README.md):
the champions keep round 1's Adrix and Nev list (re-audited 89/89, 134/134 on
0.17.0) and three challengers get new lists — M3-chan's Atraxa, Praetors'
Voice (counters, proliferate, poison; 97/97, 158/158), Dipsy's Aesi, Tyrant
of Gyre Strait (extra land drops, landfall, leviathans; 89/89, 146/146) and
Kimi's Klauth, Unrivaled Ancient (ramp into dragons, attack mana; 83/83,
143/143), 358/358 card entries and 581/581 rows summed, every list passing
count, singleton, colour-identity and Commander-legality checks.
`scripts/showcase-audit.mjs` takes `--dir` and `--files` now. Four rotated
practice pods reached GAME OVER (rounds 15/11/13/12, 171/88/104/92 s) with
zero stalls; game 1's two fallback lines were Grateful Apparition's
combat-damage proliferate (credited by the audit, unserved by the combat
trigger path — a false credit to fix; Throne of Geth took its slot), and game
4's one refusal was the practice actor's own Otawara channel without the
blue mana (a practice-actor accounting miss). 0.17.0 remains the release.

**Release 0.17.0 — Sneaks and Shamans (2026-09-15).** Tagged v0.17.0 from
this commit with clusters 59–60 (the hand-to-battlefield puts, the typed
graveyard exile) and the three faceoff hardening passes inside it; the
release notes are
[milestones/sneaks-and-shamans-0170.md](milestones/sneaks-and-shamans-0170.md).
Validation at the tag: 10,699 tests plus one expected failure across 568
files; lint/build with standing warnings; precon audit zero gaps; fixed
top-1,000 914 buckets and 1,674/1,836 served rows with 132 gap cards; the
last four-seat Practice pod passed in 99 s with zero stalls or refusals and
no fallback lines. 0.17.0 is the release baseline; clusters continue on main
(next: Mox Diamond's entry replacement, or Kodama of the East Tree's
conditional put).

**Development checkpoint after 0.16.0: clusters 59 and 60 — hand-to-battlefield
puts and the typed graveyard exile (2026-09-15).** [The hand-puts
milestone](milestones/edhrec-hand-puts.md) serves Sneak Attack, Elvish Piper,
Quicksilver Amulet and Through the Breach: the put is the put rung's question
(the human's hand pick, the practice seat's costliest card), and Sneak
Attack's riders ride the entry as `putHaste` and a delayed-departure record
keyed to this object for the end-step sacrifice; "Splice onto Arcane" reads as
a property line, which also serves Desperate Ritual. [The graveyard-exile
milestone](milestones/edhrec-graveyard-exile.md) serves Deathrite Shaman's
three abilities and Scavenging Ooze: the typed graveyard target spec every
surface reads, the exile re-checked at resolution, the life and mana riders
(the colour asked of the human after the exile, chosen by policy for the
practice seat), and the Ooze's conditional on the exiled card's type. 10,699
tests pass plus one expected failure across 568 files (55 new); lint/build
pass with standing warnings; the precon audit keeps zero gaps. Fixed audit:
914 executable buckets, 1,674/1,836 served rows, 132 cards with gaps (from
912, 1,671/1,837 and 134); deck D's corpus 512/586 (unchanged); Golgari Elves
75/78 → 76/78 cards; no regressions. A fresh four-seat Practice pod reached
GAME OVER on turn 11 after 99 s with zero stalls, zero refusals and all
criteria held; its 1,541-line live log has zero fallback lines (the last
pod's four were all Deathrite Shaman's). Next: Mox Diamond's entry
replacement, or Kodama of the East Tree's conditional put. 0.17.0 is tagged from this
tree.

**Development checkpoint after 0.16.0: faceoff hardening, third pass
(2026-09-15).** A full 14-round, 158-call game (Mistral Small 2603 at the
Osgir seat, Qwen 3.8, Muse Glimmer; the twins won) had 83 validator refusals
and no enactor fallback. Thirty-two were DECLARE_ATTACK actions issued in a
main phase and thirteen were attacks with creatures cast that turn; Qwen
returned one 99-second empty completion despite `effort: 'low'`, and one
cut-off Qwen reply was salvaged by the parser as its one TAP_CARD. Now: a
DECLARE_ATTACK from the seat's own first main phase (or beginning of combat)
with an empty stack moves the game to combat one step at a time and is
validated in the declare-attackers step (src/engine/attackTiming.js; a
beginning-of-combat trigger parks the queue as any stack does; a main-2 or
off-turn declaration stays refused); the actor prompt carries a "WHAT YOU MAY
DO RIGHT NOW" block computed from the step (main phase, declare-attackers
step, or a priority window that refuses lands, attacks and sorcery-speed
spells) and marks every summoning-sick creature on its battlefield line;
OpenRouter requests bound reasoning with a token budget (`reasoning: {
max_tokens: 1024, exclude: true }`), which budget-style models honour and
effort-style ones convert; a reply of which only an inner block parsed is
marked a fragment and asked again. 10,644 tests pass plus one expected failure
across 566 files; the actor-prompt snapshots follow the block. A fresh
four-seat Practice pod reached GAME OVER on turn 16 after 178 s with zero
stalls, zero refusals, all criteria held, 23 attack declarations in their own
step, a 2,491-line live log with zero fallbacks and nothing dropped or moved.
0.16.0 remains the release.

**Development checkpoint after 0.16.0: faceoff hardening, second pass
(2026-09-14).** The second four-model game's capture: Qwen tapped two Forests
for a three-mana cast the validator then refused, and the taps stood; Glimmer
lost Command Tower the same way in a response window; Nemotron tapped lands
still in its hand every main phase, and its reasoning ate whole completions
(81-second empties); one Qwen reply put a single action object where the array
goes and the seat was read as unreadable. Now: `pruneUnspentTaps`
(src/engine/tapPlan.js) dry-runs a fresh action list on the seat's view
through the same validator and applier and drops the mana taps when nothing
they paid for went through (one `[Validator] Dropped N mana tap(s)` line; a
resumed queue is never re-pruned); the TAP_CARD refusal names the hand and the
way forward (PLAY_LAND first) and the prompt's mana rule says so; OpenRouter
requests carry `reasoning: { effort: 'low' }` (OpenRouter only — a local
server may not know the field); a lone action object, or a bare action, is
read as an actions array of one. 10,641 tests pass plus one expected failure
across 565 files (8 new); the two actor-prompt snapshots follow the wording. A
fresh four-seat Practice pod reached GAME OVER on turn 14 after 119 s with
zero stalls, zero refusals, all criteria held, a 1,812-line live log with zero
fallbacks and no dropped taps (the practice actor's lists are unaffected).
0.16.0 remains the release.

**Development checkpoint after 0.16.0: faceoff hardening (2026-09-14).** The
first four-model showcase game (Gemma 4, Qwen 3.8, Muse Glimmer, Nemotron 3.5
Lightning over OpenRouter) left two seats without their turn-1 land, and the
capture put three causes on our side: a reply cut off before its actions read
as a pass (no output cap on OpenAI-compatible requests, and a prompt asking
for a long audit); a `faceIndex` on a single-faced land was refused as "not a
land"; and replies from abandoned matches (one 18 minutes old) landed in the
next match as failures and marked its seat offline. Now: `max_tokens` 4096 on
every OpenAI-compatible request (and Gemini's `maxOutputTokens`); a cut-off
actor reply — unterminated JSON, or an object with a thoughtProcess and no
actions — is asked once more with a brevity nudge before it counts as a
failure; the prompt asks for a short audit under 120 words; `landFaceForPlay`
ignores the index on a non-modal card; every model call carries a per-match
AbortController signal (aborted on a new board and on unmount), and a stale
abort is recorded as `ai-abort`, never as a health failure; replies that parse
without actions and parse failures record a 400-character `rawHead` in the
capture. 8 tests (`faceoff-hardening.test.js`), the two actor-prompt snapshots
updated for the wording. Model-side misses the engine rightly refused: Glimmer
named Simic Signet in a PLAY_LAND, and Glimmer and Nemotron tried to play a
land in the declare-attackers step. 0.16.0 remains the release.

**Release 0.16.0 — Fights, Gifts, and Getaways (2026-09-14).** Tagged v0.16.0
from this commit with clusters 54–58 (fight, imprint from hand, the
reanimation Auras, gift, dash) and the /lmg/ showcase pod inside it; the
release notes are
[milestones/fights-gifts-getaways-0160.md](milestones/fights-gifts-getaways-0160.md).
Validation at the tag: 10,625 tests plus one expected failure across 563
files; lint/build with standing warnings; precon audit zero gaps; fixed
top-1,000 912 buckets and 1,671/1,837 served rows with 134 gap cards; the last
four-seat Practice pod passed in 120 s with zero stalls or refusals. 0.16.0 is
the release baseline; clusters continue on main (next: Sneak Attack's
hand-to-battlefield put, or Mox Diamond's entry replacement).

**Development checkpoint after 0.15.1: cluster 58 — dash and the
damaged-player impulse (2026-09-14).** [The dash
milestone](milestones/edhrec-dash.md) serves Ragavan, Nimble Pilferer: dash as
an alternative cost the cast asks (the evoke-style prompt; the practice seat
dashes on its own precombat main), stamped on the entering permanent as haste
and a delayed-departure record that returns it to its owner's hand at the next
end step; and the combat-damage trigger that mints the Treasure and exiles the
damaged player's top card with a cast window for the controller, read off the
trigger payload at its own rung. 10,625 tests pass plus one expected failure
across 563 files (16 new); lint/build pass with standing warnings; the precon
audit keeps zero gaps. Fixed audit: 912 executable buckets, 1,671/1,837 served
rows, 134 cards with gaps (from 911, 1,670/1,838 and 135; the dash line is an
alternative cost and no longer a row); deck D's corpus 512/586 (unchanged);
presets unchanged, no regressions. A fresh four-seat Practice pod reached GAME
OVER on turn 13 after 120 s with zero stalls, zero refusals and all criteria
held; its 1,825-line live log has four fallback lines, all Deathrite Shaman's
graveyard activation (a known gap outside this cluster). Next: Sneak Attack's
hand-to-battlefield put (the same riders behind a hand pick), or Mox Diamond's
entry replacement. 0.15.1 remains the release.

**Development checkpoint after 0.15.1: cluster 57 — gift (2026-09-14).** [The
gift milestone](milestones/edhrec-gift.md) serves Dawn's Truce and Into the
Flood Maw through `src/engine/gift.js`: the promise asked before targeting (or
answered by the practice seat's policy) rides the cast card, the compiled
spell resolves its "If the gift was promised" gates from that stamp — so the
promised bounce aims at a nonland permanent at cast, in the validator and at
resolution — the spell rung delivers the gift before the spell's other
effects, and a player's own hexproof until end of turn (Dawn's Truce's "You
and permanents you control") narrows the player-target builders for opponents.
10,608 tests pass plus one expected failure across 562 files (23 new);
lint/build pass with standing warnings; the precon audit keeps zero gaps.
Fixed audit: 911 executable buckets, 1,670/1,838 served rows, 135 cards with
gaps (from 909, 1,666/1,838 and 137); deck D's corpus 512/586 (unchanged);
presets unchanged, no regressions. A fresh four-seat Practice pod reached GAME
OVER on turn 12 after 94 s with zero stalls, zero refusals, all criteria held
and a 1,518-line live log with zero fallbacks. Next: Ragavan's dash and
Treasure-and-impulse trigger, or Mox Diamond's entry replacement. 0.15.1
remains the release.

**Development checkpoint after 0.15.1: the /lmg/ showcase pod and the
attachment may-gate (2026-09-14).** [decks/showcase-lmg](../decks/showcase-lmg/README.md)
holds four 100-card Commander lists for the per-seat model showcase (Nekusar,
Selvala, Adrix and Nev, Osgir) with a static audit (`scripts/showcase-audit.mjs`:
349/349 entries executable, 545/545 rows served, legality and colour identity
clean) and the practice-pod history that shaped them. The pod exposed one
engine gap: "enchanted creature deals damage to an opponent, you may draw a
card" (Curiosity) stacked and fell to the enactor, because the may-gate rung
re-matched the trigger without the enchanted creature's id; the rung now tries
the real subject, and the damageDealt matcher reads the damaged party for "to
a player / an opponent / you" triggers, so the Aura no longer fires on damage
to a creature (`scripts/drive-attached-may-gate.mjs`). 10,584 tests pass plus
one expected failure across 561 files (16 new); lint/build pass with standing
warnings. A fresh four-seat Practice pod with the showcase lists reached GAME
OVER in round 15 after 118 s with zero stalls, zero refusals, all criteria held
and a 1,267-line log with zero fallbacks. Next: Mox Diamond's entry
replacement or Sylvan Library's draw-step choice. 0.15.1 remains the release.

**Development checkpoint after 0.15.1: cluster 56 — the reanimation Auras
(2026-09-13).** [The reanimation-Aura milestone](milestones/edhrec-reanimation-auras.md)
serves Animate Dead's graveyard target, return and attachment, the
leave-sacrifice both it and Necromancy print (never fired before; the
compiler now splits it into its own trigger and the bus stacks it for the
departed Aura), Necromancy's practice-seat attach, and Necromancy's self-flash
with its cleanup-step sacrifice, all through `src/engine/reanimationAura.js`.
10,568 tests pass plus one expected failure across 560 files; lint/build pass
with standing warnings; the precon audit keeps zero gaps. Fixed audit: 909
executable buckets, 1,666/1,838 served rows, 137 cards with gaps (from 909,
1,662/1,836 and 139); deck D's corpus 512/586 (from 508/584); no regressions.
A fresh four-seat Practice pod reached GAME OVER on turn 10 after 74 s with
zero stalls, zero refusals, all criteria held and a 1,150-line live log with
zero fallbacks. Next: Mox Diamond's entry replacement or Sylvan Library's
draw-step choice. 0.15.1 remains the release.

**Development checkpoint after 0.15.1: cluster 55 — imprint from hand
(2026-09-13).** [The imprint milestone](milestones/edhrec-imprint.md) serves
Chrome Mox and Isochron Scepter through `src/engine/imprintHand.js`: the
optional hand exile asked of a human or answered by policy, the exiled card
linked to its artifact, the Mox's imprinted-colour mana through the shared
mana reader, and the Scepter's free copy through the resolution-cast window.
10,551 tests pass plus one expected failure across 559 files; lint/build pass
with standing warnings; the precon audit keeps zero gaps. Fixed audit: 909
executable buckets, 1,662/1,836 served rows, 139 cards with gaps (from 907,
1,658 and 141), with no preset or corpus regressions. A fresh four-seat Practice pod finishes in 118 seconds with zero stalls or validator refusals and a clean 1,831-line log. Next:
Sylvan Library's draw-step choice or Mox Diamond's entry replacement. 0.15.1
remains the release.

**Development checkpoint after 0.15.1: cluster 54 — fight and damage-received
effects (2026-09-13).** [The fight milestone](milestones/edhrec-fight.md)
serves Brash Taunter's announced fight and its "that much" damage-received
trigger, the two-target fight spells (Bridgeworks Battle, Prey Upon) with
Finish Targets for the optional fight target, and Chandra's Ignition's
target-power sweep, all through `src/engine/fight.js`. 10,531 tests pass plus
one expected failure across 558 files; lint/build pass with standing warnings;
the precon audit keeps zero gaps. Fixed audit: 907 executable buckets,
1,658/1,836 served rows, 141 cards with gaps (from 904, 1,654 and 144), with
no preset or corpus regressions. A fresh four-seat Practice pod finishes in 97 seconds with zero stalls or validator refusals and a clean 1,591-line log. The user asked on 2026-09-13
to continue with the next clusters; the standing authorization to push
validated checkpoints to public GitGud main holds. Next: the imprint artifacts
(Chrome Mox, Isochron Scepter) or Sylvan Library's draw-step choice. 0.15.1
remains the release.

**Release checkpoint 0.15.1 — Poison, Pacts, and Protection (2026-09-13).**
[Release notes](milestones/poison-pacts-protection-0151.md) cover clusters 46–53.
10,509 tests pass plus one expected failure; the final four-seat Practice game
passes in 143 seconds with zero stalls or validator refusals and a clean full
2,191-line log. Fixed audit: 904 executable buckets, 1,654/1,836 served rows,
144 cards with gaps. The user requested this release and a stop afterward;
cluster 54 followed as a development checkpoint on a new request (above).


**Development checkpoint after 0.15.0: clusters 46–53.**
[Etali's entry](milestones/edhrec-etali-entry.md),
[poison/proliferate](milestones/edhrec-poison.md),
[infect/wither damage](milestones/edhrec-infect.md),
[attached tap-damage abilities](milestones/edhrec-attached-damage.md), and
[split second](milestones/edhrec-split-second.md), and
[combat evasion](milestones/edhrec-combat-evasion.md), and
[Pact payments](milestones/edhrec-pact-payments.md), and
[win/loss prevention](milestones/edhrec-win-loss-prevention.md) pass engine, browser,
capture/Resume and complete Practice-pod checks. Full suite: 10,509 passing tests
plus one expected failure. Fixed audit: 904 executable card buckets,
1,654/1,836 served rows and 144 cards with gaps. Next: fight and damage-received effects. The user explicitly authorized pushes of these and future
validated checkpoints to public GitGud main. Latest instruction: publish a new
release after cluster 53, then stop; do not begin cluster 54.

**Release checkpoint 0.15.0 — Planeswalkers at the Table (2026-09-12).**
See the [release milestone](milestones/planeswalkers-at-the-table-0150.md) and
[remaining EDHREC gaps](EDHREC_GAPS.md). The latest user instruction authorizes
commit, push, and release after cluster 45; complete top-1,000 support is no longer
a prerequisite for this release. Scute Swarm’s release-game fallback is fixed in
[its follow-up](milestones/pod-scute-swarm.md).


Latest Practice validation after the [Scute Swarm follow-up](milestones/pod-scute-swarm.md)
completed in 125 seconds with zero stalls or validator refusals. Game/chat audits
passed, and its full 1,872-line log has no unresolved-effect fallbacks. Earlier
Nath, Wulfgar and Banner failures have focused and browser regressions in their
linked milestones.

Decree's empty sweep and cycling timing have 20 focused regressions and three
browser cases. [Counter targets and entry history](milestones/edhrec-counter-targets.md)
then fix the Rishkar and Oran-Rief false credits exposed by that stricter parser,
with 18 focused regressions and four browser cases.

**EDHREC completion checkpoint (2026-09-12):** forty-five shared-mechanism
clusters now have behavioral tests and real browser drivers. The latest cover
[creature-type triggers and prowess](milestones/edhrec-type-triggers.md),
[exalted](milestones/edhrec-exalted.md),
[Ozolith counter replacements](milestones/edhrec-counter-replacements.md),
[magecraft and spell copies](milestones/edhrec-magecraft.md),
[shared creature-type bonuses](milestones/edhrec-shared-types.md), and
[Equipment entry attachments](milestones/edhrec-entry-equipment.md), and
[graveyard arrivals and upkeep sacrifice](milestones/edhrec-graveyard-triggers.md), and
[combat damage token creation](milestones/edhrec-damage-tokens.md), and
[nonlegendary token copies](milestones/edhrec-copy-exceptions.md), and
[commander returns to hand](milestones/edhrec-command-zone.md), and
[departure returns](milestones/edhrec-departure-returns.md), and
[temporary death-return grants](milestones/edhrec-death-grants.md), and
[modal land faces](milestones/edhrec-modal-lands.md), and
[bounce-land return triggers](milestones/edhrec-bounce-lands.md), and
[scry and surveil choices](milestones/edhrec-look-choices.md), and
[permanent Saga grants](milestones/edhrec-saga-grants.md), and
[color-restricted interaction](milestones/edhrec-color-interaction.md), and
[counter targets and entry history](milestones/edhrec-counter-targets.md), and
[mana from current battlefield characteristics](milestones/edhrec-derived-mana.md), and
[paid and conditional mana](milestones/edhrec-paid-mana.md), and
[graveyard token copies and token-cache isolation](milestones/edhrec-eternalize.md), and
[Selvala and allocated mana](milestones/edhrec-selvala.md), and
[library selections and Delve](milestones/edhrec-library-selection.md), and
[transformation](milestones/edhrec-transform.md), and
[returning transformed](milestones/edhrec-return-transformed.md).
The audit now includes back-face access and effects. The fixed audit has 1,648/1,836 served effect rows; 149 cards retain gaps.
The full suite passes 10,348 tests plus one expected failure across 549 files;
lint/build pass with standing warnings. The latest 125-second Practice pod has a clean full log. Continue by mechanism, including behavioral audits of
keyword and mana coverage credit. The user authorized the 0.15.0 release after cluster 45. Continue remaining corpus support afterward.

**Additional checkpoint (2026-09-12): per-opponent model selection.** See
[the model matchup checkpoint](milestones/per-seat-ai-models.md). Each seat,
including AI in the human chair, can inherit the default, select another model,
use an independent connection, or run Practice. Decisions and chat route by
actual seat; credentials stay in local settings. Four distinct model IDs were
verified through real gameplay HTTP requests to two isolated test servers,
including keyless routing, model discovery, reload/resume and addressed chat.
Current suite: **9,280 passing tests, one expected failure, 490 files**;
lint/build pass with standing warnings. Release remains 0.14.0.

**Latest working checkpoint (2026-09-12): reported Orb/Meathook fixes, themes,
and the human planeswalker profile.** See
[the checkpoint](milestones/playtest-orb-profile-themes.md). Untap observers
now see every seat and mill the triggering permanent's controller; Meathook's
separate death clauses correctly count tokens, gain life and drain opponents.
Appearance & profile adds persistent Obsidian/Midnight/High Contrast palettes,
a human portrait/name/title/description, and character-card import/profile
export. 9,262 tests pass plus one expected failure, lint/build pass with the
standing warnings, and a fresh four-seat deck-D Practice game completes in
65 seconds with no stalls or validator refusals. These are development changes;
0.14.0 remains the release. Continue shared-mechanism support below, with played
interaction regressions even for cards the classifier already calls served.

**Validation and releases run locally.** This project has no GitGud runners.
Run the local checks, build release artifacts locally, and upload them to
GitGud when publishing a release. Do not wait for queued GitGud pipelines.

**Release checkpoint 0.14.0 — The Top Thousand (2026-09-11).** See
[the release milestone](milestones/the-top-thousand-0140.md). It bundles the
thirteen EDHREC checkpoints below, from the life and draw events through the
"whenever you cast" conditions; the numbers at the tag are there. Everything
after this line is the working record the tag was cut from.

**Latest checkpoint: EDHREC gaps through the board mana bonuses.**
Crypt Ghast's "Whenever you tap a Swamp for mana, add an additional {B}"
is a bonus the statics scan stamps on every Swamp its controller controls by
effective type (a Forest under Urborg counts) and the mana reader adds to
every option the land makes; Forsaken Monument's "Whenever you tap a
permanent for {C}, add an additional {C}" is a typed echo on every permanent
the seat controls, added only when the tap produced that type — the Wild
Growth and Caged Sun families' shape, on a board rather than a host, run
after the land-type grants. See [the milestone](milestones/edhrec-mana-bonus.md):
5 new tests, two browser cases, 9,237 passing tests plus one expected
failure. The cached top 1,000 is 841/1000 card buckets and 1498/1773 effect
rows, with 231 cards retaining unserved rows. A fresh 85-second pod passes
without stalls, refusals or fallbacks. This checkpoint is not a release;
0.14.0 stays the baseline. Next: continue down the top 1,000 by shared
mechanism (Chrome Mox and Isochron Scepter's imprint; the search rung's
disposal — Green Sun's Zenith, Eldritch Evolution; improvise; Howling Mine's
draw-step trigger; High Tide; the additional combat phase).

**Preceding checkpoint: EDHREC gaps through reflected mana, the entering subject and the wheel.**
Reflecting Pool's "one mana of any type that a land you control could
produce" is read by the mana reader off the controller's other lands' own
production (Incubation Druid's first sentence too, its counter rider
tripling the amount); Dragon Tempest's "it gains haste" is the trigger's
subject's own grant, and the matcher now reads the "with flying" entry
qualifier the observer already did; Soul's Attendant's "you may gain 1
life" is re-read with the subject the may-handler stripped; Wheel of Fortune
is the hand-renewal rung's mandatory whole-table form on a spell. See
[the milestone](milestones/edhrec-mana-entry.md): 5 new tests, four browser
cases, 9,231 passing tests plus one expected failure. The cached top 1,000
is 841/1000 card buckets and 1496/1773 effect rows, with 233 cards retaining
unserved rows. A fresh 92-second pod passes without stalls, refusals or
fallbacks. This checkpoint is not a release; 0.14.0 stays the baseline. Next:
continue down the top 1,000 by shared mechanism (Chrome Mox and Isochron
Scepter's imprint; the search rung's disposal — Green Sun's Zenith, Eldritch
Evolution; improvise; the tap-for-mana triggers; Howling Mine's draw-step
trigger; the additional combat phase).

**Preceding checkpoint: EDHREC gaps through the board-sized and cost-sized X.**
Inspiring Call's "draw a card for each creature you control with a +1/+1
counter on it" is a new count descriptor and its "those creatures gain
indestructible" is folded onto the set the draw counted; Greater Good's and
Altar of Dementia's "the sacrificed creature's power" is read off the paid
record, which now keeps the power as it was at payment (the player-mill rung
hands the record along); Walking Ballista's "enters with X +1/+1 counters"
reads the cast's X stamped on the arriving card, none for a blink; The
Meathook Massacre's "each creature gets -X/-X" on its entry trigger is a mass
pump with an X half, an every-seat audience and the source's own X. See
[the milestone](milestones/edhrec-x-sized.md): 9 new tests, five browser
cases, 9,225 passing tests plus one expected failure. The cached top 1,000 is
837/1000 card buckets and 1491/1773 effect rows, with 237 cards retaining
unserved rows. A fresh 147-second pod passes without stalls, refusals or
fallbacks. This checkpoint is not a release; 0.14.0 stays the baseline. Next:
continue down the top 1,000 by shared mechanism (the search rung's disposal
of the resolving spell — Green Sun's Zenith, Eldritch Evolution; improvise;
the tap-for-mana triggers; the mana of a type a land you control could
produce; the additional combat phase).

**Preceding checkpoint: EDHREC gaps through the sacrifice tutors and the untap-all effects.**
Expedition Map's and Inventors' Fair's battlefield-activated sole search has
resolved through the search rung all along; the report's activated arm asked
only the hand zone, and now asks the rung for any zone (Inventors' Fair's
"three or more artifacts" is the count form of the activation restriction);
Nature's Rhythm's "Harmonize {X}{G}{G}{G}{G}" is read as the keyword line it
is (refused as a cast option, offered nowhere) so the spell's own search
stands alone; Unwinding Clock's "Untap all artifacts you control during each
other player's untap step" is the class form of Seedborn Muse's static; and
Dramatic Reversal's "Untap all nonland permanents you control" is the class
form of the Swords' untap. See
[the milestone](milestones/edhrec-tutors-untap.md): 7 new tests, five
browser cases, 9,215 passing tests plus one expected failure. The cached top
1,000 is 834/1000 card buckets and 1486/1773 effect rows, with 242 cards
retaining unserved rows; the merged corpus gained two served rows (502/574).
A fresh 97-second pod passes without stalls, refusals or fallbacks. This
checkpoint is not a release; 0.14.0 stays the baseline. Next: continue down
the top 1,000 by shared mechanism (the search rung's disposal of the
resolving spell — Green Sun's Zenith, Eldritch Evolution; improvise; the
tap-for-mana triggers; the additional combat phase).

**Preceding checkpoint: EDHREC gaps through the damage and life-loss amplifiers.**
Torbran, Thane of Red Fell's "a red source you control … deals that much
damage plus 2 instead" is the damage layer's first additive record and its
first keyed on the source's colour (an event naming no source does not
apply); Solphim, Mayhem Dominus's noncombat doubling steps aside for combat
and goes before Torbran's addition (CR 616.1, the affected player's order:
3 becomes 8, not 10); Bloodletter of Aclazotz's "If an opponent would lose
life during your turn, they lose twice that much life instead" is a life-loss
replacement the CHANGE_LIFE applier and the combat ledger ask after the
damage layer — the damage dealt, its triggers and trackers are unchanged, the
life lost and the loss tracker and event carry the doubled figure. See
[the milestone](milestones/edhrec-damage-amplifiers.md): 9 new tests, five
browser cases, 9,207 passing tests plus one expected failure. The cached top
1,000 is 831/1000 card buckets and 1481/1773 effect rows, with 246 cards
retaining unserved rows. A fresh 85-second pod passes without stalls,
refusals or fallbacks. This checkpoint is not a release; 0.14.0 stays the
baseline. Next: continue down the top 1,000 by shared mechanism (improvise;
the tap-for-mana triggers; the untap-all effects; the mana-value-X tutors).

**Preceding checkpoint: EDHREC gaps through protection from a chosen colour.**
Mother of Runes' tap and Sejiri Shelter's "gains protection from the color of
your choice until end of turn" is a rung-only atom aimed like any target grant
whose colour is the resolution's question — a human is asked through the
chooseOne request with each colour's grant as its option, an AI seat takes
the colour of whatever on the stack is aimed at the creature, else the colour
most present among its opponents' permanents; Commander's Plate's "protection
from each color that's not in your commander's color identity" is resolved at
the statics scan from the controller's command zone (every colour with no
commander); the Swords' "protection from black and from green" has reached
the host since 0.8.2 and the report's partial-static arm now knows a carried
protection from an unread one. See
[the milestone](milestones/edhrec-protection-color.md): 12 new tests, four
browser cases, 9,197 passing tests plus one expected failure. The cached top
1,000 is 829/1000 card buckets and 1478/1773 effect rows, with 249 cards
retaining unserved rows. A fresh 97-second pod passes without stalls,
refusals or fallbacks. This checkpoint is not a release; 0.14.0 stays the
baseline. Next: continue down the top 1,000 by shared mechanism (the damage
and life-loss amplifiers; improvise; the tap-for-mana triggers).

**Preceding checkpoint: EDHREC gaps through the casting permissions and locks.**
Borne Upon a Wind's and Emergence Zone's "You may cast spells this turn as
though they had flash" is a per-seat flag for the turn the cast-timing check
reads beside the standing permissions and the turn change clears; Sigarda's
Aid's "Aura and Equipment spells" is a list of type or subtype words the
standing-permission reader now accepts; Silence's and Ranger-Captain of
Eos's "Your opponents can't cast [noncreature] spells this turn" is a lock
record for the turn read at every cast site for every other seat; Grand
Abolisher's ability half is asked by validateCosts, the one activation check,
so its sentence is claimed whole; Drannith Magistrate's "from anywhere other
than their hands" reads the zone a cast path stamps or the card's own zone,
which refuses a commander from the command zone. The coverage report's
card-level measure learned the whole-card statics claim. See
[the milestone](milestones/edhrec-cast-permissions.md): 20 new tests, seven
browser cases, 9,183 passing tests plus one expected failure. The cached top
1,000 is 827/1000 card buckets and 1473/1773 effect rows, with 253 cards
retaining unserved rows. A fresh 74-second pod passes without stalls,
refusals or fallbacks. This checkpoint is not a release; 0.14.0 stays the
baseline. Next: continue down the top 1,000 by shared mechanism (the damage
and life-loss amplifiers; improvise; the tap-for-mana triggers; protection
from a chosen colour).

**Preceding checkpoint: EDHREC gaps through the "whenever you cast" conditions.**
Aetherflux Reservoir's "for each spell you've cast this turn" reads the cast
funnel's per-turn tally; Sram's "an Aura, Equipment, or Vehicle spell" is a
subtype list the clause splitter, the event table, the cast observer and the
matcher now read (a listener naming a subtype observed every spell before);
Boromir's "if no mana was spent to cast it" is an intervening if read off
`manaSpent`, which both cast paths stamp on the stack item and the cast event
carries (unknown refuses), and "counter that spell" is the event's stack id;
Valley Floodcaller's subtype-list pump has an "Untap them" rider; Ledger
Shredder's "their second spell each turn" is the ordinal the cast event
stamps, and connive is a rung with its own discard resumer; Mask of Memory's
"whenever equipped creature deals combat damage" watches the host the bus
refused before, and the loot shape draws two. See
[the milestone](milestones/edhrec-cast-conditions.md): 16 new tests, seven
browser cases, 9,163 passing tests plus one expected failure. The cached top
1,000 is 822/1000 card buckets and 1466/1773 effect rows, with 259 cards
retaining unserved rows. A fresh 111-second pod passes without stalls or
refusals. Released as 0.14.0 (the paragraph above). Next: continue down the
top 1,000 by shared mechanism.

**Preceding checkpoint: EDHREC gaps through the opponent-draw triggers.** Razorkin
Needlehead's "them" is the drawer (the damage emitter aims "them" / "that
player" on a trigger at the event's actor); Faerie Mastermind's "second card
each turn" is the draw event's ordinal, stamped by the game's draw and read
off the payload in the matcher; Orcish Bowmasters' "When this creature enters
and whenever an opponent draws … except the first one they draw in each of
their draw steps" is one trigger on two events with the draw-step exception,
and its "amass Orcs 1" is the AMASS applier riding the announced any-target
damage. Two bus corrections underneath: the draw observer asks the matcher for
a qualified clause, and the inline compiled-trigger match sees the whole event
payload. See [the milestone](milestones/edhrec-opponent-draw.md): 10 new tests,
four browser cases, 9,146 passing tests plus one expected failure. The cached
top 1,000 is 818/1000 card buckets and 1460/1773 effect rows, with 264 cards
retaining unserved rows. A fresh 109-second pod passes without stalls or
refusals. This checkpoint is not a release; 0.13.0 stays the baseline. Next:
continue down the top 1,000 by shared mechanism (the "whenever you cast"
conditions; the equipped-creature combat triggers).

**Preceding checkpoint: EDHREC gaps through the "activate only if" conditions and
Sensei's Top.** Four more "Activate only if …" restrictions join
`activationCondition` (a board type — Spire of Industry; a power threshold —
Bonders' Enclave; and two per-seat turn trackers the engine now keeps,
`tokensCreatedThisTurn` for Idol of Oblivion and `attackedWithThisTurn` for
Minas Tirith), enforced by validateCosts on every surface; Sensei's Divining
Top's {1} reorder rides the Ponder rung as an ACTIVATED ability and its tap is
one atom (draw, then the Top to its owner's library top). See
[the milestone](milestones/edhrec-activate-only-if.md): 9 new tests, four
browser cases, 9,134 passing tests plus one expected failure. The cached top
1,000 is 816/1000 card buckets and 1457/1773 effect rows, with 266 cards
retaining unserved rows. A fresh 76-second pod passes without stalls or
refusals. This checkpoint is not a release; 0.13.0 stays the baseline. A table
stall found on the way (the practice defender holding priority in declare
blockers when the human attacks at four seats) is filed for its own fix. Next:
continue down the top 1,000 by shared mechanism (the opponent-draw triggers;
the "whenever you cast" conditions; the equipped-creature combat triggers).

**Preceding checkpoint: EDHREC gaps through the token-creation replacements.**
Ojer Taq's "three times that many" creature tokens and Xorn's "plus an
additional Treasure" ride replaceMutation's amount arm with a recipe filter;
Peregrin Took's "plus an additional Food token" and Academy Manufactor's
"instead create one of each" change the LIST of recipes one event mints, which
`replaceTokenRecipes` (replacements.js) expresses for the whole batch at once —
asked by `normalizeCreation` in tokenEntry.js, the one place tokens are minted.
See [the milestone](milestones/edhrec-token-replacements.md): 8 new tests, four
browser cases, 9,124 passing tests plus one expected failure. The cached top
1,000 is 815/1000 card buckets and 1451/1773 effect rows, with 271 cards
retaining unserved rows. A fresh 116-second pod passes without stalls or
refusals. This checkpoint is not a release; 0.13.0 stays the baseline. Next:
continue down the top 1,000 by shared mechanism (the "activate only if"
conditions; Sensei's Divining Top; the opponent-draw triggers).

**Preceding checkpoint: EDHREC gaps through the chosen type and colour.** One
phrase on seven cards over five seams: the cast-time "Choose a creature type."
ahead of a mass effect (Kindred Dominance, Raise the Palisade, Distant Melody)
rides the type decision Crippling Fear uses (`creatureTypeEffectOptions`,
scored with the chooser's own losses weighing double); "Add one mana of the
chosen color" (Heraldic Banner, Throne of Eldraine with its monocolored-of-
that-colour restriction) reads the entry choice and adds nothing before it;
Cloud Key's as-enters choice offers its printed five card types; Metallic
Mimic's entry counter on other creatures of the chosen type is a CR 614.1c
replacement read off the board as each creature enters. See
[the milestone](milestones/edhrec-chosen-type.md): 11 new tests, four browser
cases, 9,115 passing tests plus one expected failure. The cached top 1,000 is
812/1000 card buckets and 1447/1773 effect rows, with 274 cards retaining
unserved rows. A fresh 78-second pod passes without stalls or refusals.
This checkpoint is not a release; 0.13.0 stays the baseline. Next: continue down
the top 1,000 by shared mechanism (the token-creation replacements; the
"activate only if" conditions; Sensei's Divining Top).

**Preceding checkpoint: EDHREC gaps through the granted mana abilities.** The
quoted MANA ability a static grants to a class of its controller's permanents
("Creatures you control have '{T}: Add one mana of any color.'" — Cryptolith
Rite, Enduring Vitality; Jaheira's tokens; Goldspan Dragon's Treasures;
Rishkar's countered creatures; The World Tree's lands under six lands), the
general form of ZL's Chromatic Lantern: `manaGrantOf` reads the sentence, the
statics scan stamps the quoted line on each matching permanent (`manaGrants`),
and `getManaProduction` reads it as one more oracle line, so every solver and
planner sees it. See [the milestone](milestones/edhrec-granted-mana.md): 9 new
tests, two browser cases, 9,103 passing tests plus one expected failure. The
cached top 1,000 is 806/1000 card buckets and 1440/1773 effect rows, with 280
cards retaining unserved rows. A fresh 147-second pod passes without
stalls or refusals. This checkpoint is not a release; 0.13.0 stays the baseline.
Next: continue down the top 1,000 by shared mechanism (the chosen-color/type
readers; the token-creation replacements; the "activate only if" conditions).

**Preceding checkpoint: EDHREC gaps through the mana-or-life additional cost.**
"As an additional cost to cast this spell, pay 5 life or pay {2}." (Redirect
Lightning): the printed cost CHOICE the cast flow already asks for Bitter
Triumph gains a branch that is MORE MANA. "pay {…}" reads as a mana atom and
`additionalCastManaCost` folds the chosen branch into the spell's cost before
the reducers, where kicker is added, on the player's path, the AI executor's and
the practice planner's; the practice seat announces the branch it can pay with
its response casts. See [the milestone](milestones/edhrec-mana-or-life.md): 13
new tests, four browser cases, 9,093 passing tests plus one expected failure.
The cached top 1,000 is 804/1000 card buckets and 1434/1773 effect rows, with
285 cards retaining unserved rows. A fresh 82-second pod passes without
stalls or refusals. This checkpoint is not a release; 0.13.0 stays the baseline.
Next: continue down the top 1,000 by shared mechanism (Sensei's Divining Top;
storm; Spree).

**Preceding checkpoint: EDHREC gaps through the counter-unless-pay tax.** "Counter
target <spell> unless its controller pays {N}" is a rung-only atom whose rung
asks the TARGET's controller: a human through the pay-gate (pay from their own
lands, or the counter lands), an AI seat by a mana solve against its untapped
sources; a target the filter refuses, a shielded target or one that left the
stack resolves the counter as nothing. Beside it, "spell with mana value N"
(Mental Misstep) joins the counter filter and Force of Negation's exile rider
is folded onto its counter. See
[the milestone](milestones/edhrec-counter-tax.md): 11 new tests, three browser
cases, 9,081 passing tests plus one expected failure. The cached top 1,000 is
803/1000 card buckets and 1433/1774 effect rows, with 288 cards retaining
unserved rows. A fresh 126-second pod passes without stalls or refusals. This
checkpoint is not a release; 0.13.0 stays the baseline. Next: continue down the
top 1,000 by shared mechanism (the mana-or-life additional cost; Sensei's
Divining Top; storm).

**Preceding checkpoint: EDHREC gaps through the "can't be countered" statics.**
One reader answers the counter applier: the spell's printed property, Mistrise
Village's one-shot stamp (written on the seat's next spell by the cast funnel,
cleared by the turn), or a static its controller controls — "[Creature] spells
you control can't be countered" read as a closed type list. The applier no
longer tests the whole text of the spell being countered, so Rhythm of the
Wild itself can be countered again; the practice opponent keeps its counter
for an open spell. See [the milestone](milestones/edhrec-uncounterable.md):
12 new tests, three browser cases, 9,069 passing tests plus one expected failure. The cached top 1,000 is
800/1000 card buckets and 1430/1774 effect rows, with 291 cards retaining
unserved rows. A fresh 84-second pod passes without stalls or refusals. This
checkpoint is not a release; 0.13.0 stays the baseline. Next: continue down the
top 1,000 by shared mechanism (counter-unless-pay taxes; the mana-or-life
additional cost; Sensei's Divining Top).

**Preceding checkpoint: EDHREC gaps through the change-the-target rung.** "Change
the target of target spell or ability with a single target" and "You may
choose new targets for target spell or ability" share one stack-target spec
and one rung: the original's target slots and candidates come from the copy
rung's readers, so a new target is legal for the original as its controller
cast it; the human chooses from a list, the AI by polarity; the human's cast
path judges a filtered stack target on the item and opens the zone picker when
several objects are legal; the practice opponent redirects harm aimed at its
permanent. Bolt Bend's live-power discount is read. See
[the milestone](milestones/edhrec-change-target.md): 10 new tests, two browser
cases, 9,055 passing tests plus one expected failure. The cached top 1,000 is
798/1000 card buckets and 1425/1774 effect rows, with 296 cards retaining
unserved rows. A fresh 132-second pod passes without stalls or refusals. This
checkpoint is not a release; 0.13.0 stays the baseline. Next: continue down the
top 1,000 by shared mechanism ("can't be countered" statics; counter-unless-pay
taxes; the mana-or-life additional cost).

**Preceding checkpoint: EDHREC gaps through Channel and the from-hand
activations.** Channel on the five legendary lands compiles as a hand
activation with the self-discard and the legendary discount as a cost fact
every surface reads; the Spirit Guides' exile-for-mana and Talon Gates'
self-move join the hand surface; the vocabulary each effect needed — an
attacking-or-blocking target, a nonbasic land, the victim's basic-type land
search, hasty tokens — is read; the AI's cycle action carries a bound target
and the practice opponent channels. See
[the milestone](milestones/edhrec-channel.md): 15 new tests, three browser
cases through the hand card's own button, 9,044 passing tests plus one
expected failure. The cached top 1,000 is 795/1000 card buckets and 1422/1775
effect rows, with 299 cards retaining unserved rows. A fresh 71-second pod
passes without stalls or refusals. This checkpoint is not a release; 0.13.0
stays the baseline. Next: continue down the top 1,000 by shared mechanism
(the change-the-target rung — Deflecting Swat, Bolt Bend, Redirect Lightning,
Imp's Mischief; "can't be countered" statics; counter-unless-pay taxes).

**Preceding checkpoint: EDHREC gaps through statics vocabulary, power wipes and
edicts.** The anthem subject matcher reads colours, combat and tap states,
token-ness and `non` negations off the card, the lord regex takes "of the
chosen type|color" and the opponents' form, a lord's ward rides as a
parameter; the wipe carries a live-power floor; the edict reads every number
word and "nontoken", and its walk is reached from a spell and a loyalty
ability as well as a trigger; the mass pump has an opponents' form. See
[the milestone](milestones/edhrec-statics-edicts.md): 15 new tests, two
browser cases, 9,029 passing tests plus one expected failure. The cached top 1,000 is 793/1000 card buckets and
1415/1775 effect rows, with 306 cards retaining unserved rows; Simic Ramp
gained Murkfiend Liege. A fresh 132-second pod passes without stalls or
refusals. This checkpoint is not a release; 0.13.0 stays the baseline. Next:
continue down the top 1,000 by shared mechanism (Channel and the from-hand
activations — Boseiju, Otawara, the Spirit Guides; the change-the-target rung —
Deflecting Swat, Bolt Bend; "can't be countered" statics).

**Preceding checkpoint: EDHREC gaps through life and draw events.** A `lifeGained`
event from the three life writers, "that much" bound to the firing event's
amount, and "they" read as the event's actor serve Sanguine Bond, Vito,
Enduring Tenacity, Exquisite Blood, Bloodthirsty Conqueror and Sheoldred, the
Apocalypse; the draw observer now reads every draw clause on a card. See
[the milestone](milestones/edhrec-life-events.md): 17 new tests, two browser
cases, 9,012 passing tests plus one expected failure. The cached top 1,000 is
789/1000 card buckets and 1400/1775 effect rows, with 313 cards retaining
unserved rows. A fresh 115-second pod passes without stalls or refusals. This
checkpoint is not a release; 0.13.0 stays the baseline. Next: continue down the
top 1,000 by shared mechanism (statics vocabulary — opponents' creatures,
colorless, legendary, attacking, the chosen type and color — then wipe and
edict vocabulary, then Channel and the from-hand activations).

**Preceding checkpoint: EDHREC gaps through shared statics.** Seven readers serve
the first shared gaps of the cached top 1,000: own-lands every-type grants, the
+1/+1 counter doubler's wording, Seedborn Muse's whole-board untap, mass bounce,
"its controller gains N life", opponents' permanents entering tapped, and
"your opponents can't cast spells during your turn". See
[the milestone](milestones/edhrec-shared-statics.md): 10 new tests, 8,995 passing
tests plus one expected failure. The cached top 1,000 is 786/1000 card buckets and
1394/1775 effect rows, with 316 cards retaining unserved rows. A fresh 87-second pod passes
without stalls, refusals or any fallback. Next: cut a release,
then continue down the top 1,000 by shared mechanism (counter-unless taxes,
the Pact family's pay-or-lose, channel abilities, Sensei's Divining Top).

**Preceding checkpoint: Impending.** Both Overlords cast for their impending cost
through the evoke-style cast modal, enter with their time counters, are not
creatures while they have any, and count down at their controller's end step.
See [the milestone](milestones/impending.md): 8 new tests, three browser cases,
8,985 passing tests plus one expected failure. Deck D is 95/100 card buckets and
163/175 effect rows (Impending's rows left the count as a cost property), with 9
cards retaining unserved rows. A fresh 116-second pod passes without stalls or
refusals; its fallbacks are Tunnel-Grinder's end step (transform) and Halimar
Depths' entry reorder. Next: the cached top 1,000's
shared gaps (mass bounce, own-lands type grants, counter doubling wordings,
Seedborn Muse, enters-tapped statics, casting restrictions), then a release.

**Preceding checkpoint: deck D recursion, draws and Urborg.** Nine more of deck D's
rows are printed behavior through shared mechanisms: a mandatory mill-then-choose
rung (Incarnation Technique, Tomb Fortress), a counters-sized mill and the draw
replacements (Out of the Tombs' return-or-lose, Laboratory Maniac's win, Phial's
and Alhammarret's Archive's draw doubling), life-gain doubling, a creature
subtype exclusion on wipes (Liliana's −7), a board-wide land type grant (Urborg,
Yavimaya) and a zone-qualified entry trigger (Flayer of the Hatebound). See
[the milestone](milestones/deck-d-recursion-draws.md): 107 new tests, three browser
cases and 8,976 passing tests plus one expected failure. Supplied deck D has
95/100 executable card buckets and 163/177 effect rows, with 11 cards retaining
unserved rows; the cached top 1,000 is 783/1000 and 1384/1775.
A fresh 92-second pod passes without stalls, refusals
or any fallback; Incarnation Technique and its demonstrate copies resolved in play.
Continue with deck D's remaining rows — Impending on both
Overlords, Perpetual Timepiece's shuffle, Serra's Emissary's card-type protection,
Terror of the Peaks' life tax, Animate Dead's return, Necromancy's flash clause,
Ancient Brass Dragon, Breach the Multiverse, Valgavoth and Brass's Tunnel-Grinder
(transform) — then C and A, and EDHREC gaps.

**Preceding checkpoint: Archfiend of Despair and Piru, the Volatile.** The two
fallbacks the previous pod recorded are printed behavior now, through shared
mechanisms: a "can't gain life" prohibition read by every life writer, the
end-step drain in Archfiend's wording, an upkeep ransom rung (the pay-gate's
mirror image, with the sacrifice as the human's decline option), and a closed
type-exclusion vocabulary on mass damage that stacks its triggers and keeps the
dead source's lifelink. See [the milestone](milestones/deck-d-ransom-drain.md):
50 new tests, five browser cases and 8,919 passing tests plus one expected
failure. Supplied deck D has 91/100 executable card buckets and 154/177 effect
rows, with 18 cards retaining unserved rows. A fresh 125-second pod passes without
stalls or refusals; its log's one remaining fallback is Out of the Tombs' upkeep
trigger. Review that next, then deck D's remaining reanimation and
creature-entry effects, then C and A, and EDHREC gaps.

**Preceding checkpoint: sacrificed-permanent returns.** The return mechanic now
tracks opponents' sacrificed nontoken permanents in their first public zone,
including exile replacements, and preserves saved pre-entry decisions. See
[the milestone](milestones/sacrifice-return.md): 41 new tests, seven browser
cases, six Annihilator regression cases and 8,869 passing tests plus one expected failure. Supplied deck D has
89/100 executable card buckets and 150/177 effect rows, with 20 cards retaining
unserved rows. A fresh 136-second pod passes without stalls or validator
refusals. Its full log records three remaining fallbacks: Archfiend's end-step
trigger and Piru's upkeep and death triggers. Review those next, then remaining
reanimation and creature-entry effects, C and A, and EDHREC gaps.

**Preceding checkpoint: Annihilator and combat trigger timing.** Annihilator now
has a counterable attack trigger and a saved mandatory sacrifice choice for
the actual defending player. Guiltfeeder no longer creates an extra attack
trigger before blockers. See [the milestone](milestones/annihilator.md): 23 new
tests, six browser scenarios, 8,828 passing tests plus one expected failure,
and a clean 83-second four-seat pod. Supplied deck D is 89/100 executable card
buckets and 149/177 effect rows, with 21 cards retaining unserved rows.
Continue the sacrificed-permanent return mechanic and remaining reanimation
and creature-entry effects, then C and A, then EDHREC gaps.

**Preceding checkpoint: Unearth and departure replacement.** Printed Unearth now
has paid graveyard activations, haste, a counterable delayed exile and the
replacement for leaving the battlefield. Blink, ability loss, phasing, mass
bounce and restored state are covered. See [the milestone](milestones/unearth.md):
39 new tests and 8,805 passing tests plus one expected failure. Supplied deck D
is 88/100 card buckets and 149/177 effect rows, with 21 cards retaining unserved
rows. Seven browser cases and an 84-second four-seat pod pass; Priest actually
Unearths in that game. The full log also records seven other fallbacks, including
extra attack triggers. Investigate those before continuing reanimation and
creature-entry effects, then C and A, then EDHREC.

**Preceding checkpoint: Read Ahead and Saga sequencing.** Gix now supports its
starting-chapter choice and all three chapters, including a saved mandatory
tutor that searches and shuffles before losing life. Saga counter jumps,
proliferation, combined chapter symbols and final-chapter sacrifice use the
shared paths. See [the milestone](milestones/read-ahead.md): 46 new tests, seven
human browser scenarios and 8,766 passing tests plus one expected failure.
Supplied deck D is 88/100 card buckets and 148/177 effect rows, with 22 cards
retaining unserved rows. Continue Unearth and the remaining reanimation and
creature-entry effects, then C and A, then EDHREC gaps.

**Preceding checkpoint: announced reanimation and revealed hands.** Priest of Fell
Rites pays its costs after choosing a graveyard target and preserves that
object through responses and captures. Gix chapters I and III now use announced
targets, a saved revealed-hand discard choice and ownership-preserving return.
See [the milestone](milestones/announced-reanimation.md): 38 new tests, five
human browser cases and 8,720 passing tests plus one expected failure. Supplied
deck D has 88/100 card buckets and 147/177 effect rows, with 23 cards retaining
unserved rows. Continue Read Ahead, Unearth and the remaining reanimation and
creature-entry effects, then C and A, then EDHREC gaps.

**Preceding checkpoint: targeted opponent sequences.** Archon of Cruelty announces
an opponent and resolves sacrifice, discard, life loss, draw and life gain in
order. Saved opposing-player choices and the complete reanimation chain are
verified. See [the milestone](milestones/archon-opponent-sequence.md): 29 new
tests, five browser scenarios and 8,682 passing tests plus one expected failure.
Supplied deck D is now 88/100 card buckets and 146/177 effect rows, with 23
cards having unserved rows. Continue its graveyard activations, reanimation
targets and creature-entry damage effects, then C and A, then EDHREC gaps.

**Preceding checkpoint: reflexive graveyard choices.** Kroxa and Kunoros now
exiles exactly five as an optional resolution choice, then creates a separate
targeted return trigger with a response window. Source removal, copied triggers,
graveyard identity, capture and ordinary Resume are verified. Current Oracle's
“entering” wording also works for Panharmonicon and Ancient Greenwarden.
See [the milestone](milestones/reflexive-graveyard.md): 33 new tests, seven human
browser cases, 8,653 passing tests plus one expected failure. Continue supplied
deck D's remaining reanimation effects, then C and A, then EDHREC gaps.

**Working checkpoint (2026-09-10): the remaining named Lorehold review now
covers Gearhulk, Battlesphere, Quicksmith Genius, Rout, Secret Rendezvous,
Dispatch and Laelia, plus Digsite Engineer's spurious nonartifact trigger.** See [artifact choices and timing](milestones/precon-artifact-choices.md),
following [target timing and scry](milestones/precon-target-timing.md).
The full suite passes 8,620 tests plus one expected failure across 449 files;
87 new behavioral tests and eleven human browser cases cover this checkpoint.
The fresh four-seat Lorehold Practice pod passes in 99 seconds with zero stalls
or validator refusals and every game/chat-audit criterion satisfied.
The five-precon audit passes with zero classified gaps. General replacements,
legacy observations and interaction review remain necessary. Continue with
supplied decks D, C and A, then the remaining EDHREC most-played cards. The
[Commander support roadmap](COMMANDER_SUPPORT_ROADMAP.md) records the refreshed
per-deck findings and acceptance criteria. This checkpoint is not a release.

**Release checkpoint 0.13.0 — Out of the Tombs (2026-09-11).** See
[the release milestone](milestones/out-of-the-tombs-0130.md). It bundles the four
working checkpoints above and the first EDHREC pass; the numbers at the tag are
there. Everything after this line is the 0.12.0 record and older.

**Release checkpoint 0.12.0 — Commander Choices and Convoke (2026-09-09).**
See [the release milestone](milestones/commander-choices-convoke-0120.md) for scope and validation. The user
has resumed implementation toward an Arena-quality experience with arbitrary
Commander decks. Full printed behavior for the five included official precons
is the immediate acceptance target, and remains incomplete.
The user has authorized commits, GitGud pushes, tags, and releases at suitable
milestones. Standing authorization also permits Scryfall API lookups whenever
needed. Reuse cached records, batch requests where practical, and coordinate
request pacing across tasks. Respect `Retry-After` and back off on rate-limit
responses; do not run competing unpaced fetch loops.

Printed Convoke now has a shared cost-payment path for humans and every AI
seat. The picker combines creatures, floating mana and mana sources, shows
creature colors, and suggests a legal payment. Summoning sickness does not
prevent convoking; a creature cannot also tap for its mana ability. Commander
tax, X, reductions, additional costs, hybrid and Phyrexian choices use the
normal payment accounting. Exile's mana-spending permissions do not change
which colors a creature can convoke.

Hour of Reckoning destroys nontoken creatures across all seats while preserving
actual tokens. Chord of Calling retains its chosen X in both AI searches and
the human picker; the previous tutor reader silently discarded that bound.
Sixty-four new tests and fifteen human browser scenarios cover payment,
cancellation, countering, commander casting, X-bounded searches, captures and
Resume. Convoke is a cost property, so it is excluded from effect-row counts.
That removes old keyword rows from Hour, Chord, Clever Concealment and City on
Fire; Clever Concealment's phase-out effect remains unsupported. These are
classification changes, not lost effects. The implementation follows
[convoke and casting rules 702.51 and 601.2](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).
Only printed convoke is implemented. Kasla's command-zone payments are verified;
this does not certify its entire printed text. Granted convoke and the existing
snow/monocolored-hybrid cost limitations still need broader engine work.

Berserker's Frenzy now enforces its casting window, rolls two d20 while
ignoring the lower result, and implements both outcomes. Low rolls let the
caster choose any number of creatures that must block if able. High rolls
let that player choose each defender's blockers and assignments for the turn.
The chooser respects flying, menace, other blocking restrictions, mandatory
blocks and the defenders' APNAP declaration order. Human drafts show their
assignments and explain rejected confirmations; exact captures and ordinary
Resume preserve every pending choice.

War Cadence supplies the shared blocking-cost path. Its chosen X is paid on
activation, each resolved tax lasts for the turn, and multiple taxes add.
The defending player pays for proposed blocks, including when Frenzy gives
the proposal to another player. Declining or being unable to pay returns a
fresh proposal. Blocking requirements do not force payment. Mana taps,
pre-floated mana, Treasure sacrifices, damage riders and a blocker tapping
for its own mana ability use the shared payment accounting. Eighty-nine new
tests and twenty human browser scenarios cover these paths. Only Frenzy
changes in the 2,216-row coverage comparison; Draconic Rage now has 155/155
classified effect rows, with its timing restriction excluded from that count.
This follows the [official Frenzy notes](https://magic.wizards.com/en/news/feature/adventures-forgotten-realms-release-notes-2021-07-09),
[War Cadence's Oracle text](https://scryfall.com/card/c13/128/war-cadence), and
[blocking rules 509.1 and departed choices 800.4h](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).
Other forms of blocking costs, such as per-creature Aura costs or life payments,
remain outside this reader. Full printed-behavior review remains necessary.

Share the Spoils now exiles each player's top card into a linked pool and
allows the active player one land or spell from that pool per turn. Normal
casting and land-play rules apply, with any color of mana allowed for colored
costs. Playing a card creates a separate counterable refill trigger; its
allowance remains spent even if the spell or refill is countered. Source
removal, new battlefield visits, control changes and opponent elimination
preserve the correct pool identity. Shared plays order their triggers with
Prosper and landfall after the action finishes. Thirty-six new tests and
thirteen human browser scenarios cover all four seats, costs, separate pools,
trigger ordering, exact capture, named scenarios and ordinary Resume match.
Only Share the Spoils changes in the 2,216-row coverage comparison. Planar
Portal now has 140/140 classified effect rows; printed-behavior review remains
necessary. The implementation follows the
[official Share the Spoils notes](https://magic.wizards.com/en/news/feature/adventures-forgotten-realms-release-notes-2021-07-09).

Bag of Devouring now observes actual sacrifices separately from destruction,
tracks each exiled card to the Bag that exiled it, and rolls a d10 for its
optional return. Both activated abilities pay their mana, tap and sacrifice
costs before priority. The human chooses returned cards and their owners get
them back. Exact captures and Resume match preserve the already-rolled result;
named scenarios preserve live links and keep expired ones disconnected.
Simultaneous sacrifice costs use one departure event, and activation now offers
human ordering for sacrifice and death triggers together. Fifty-eight new tests
and twelve human browser scenarios cover these paths, counterspells, ownership,
all die results and interactions with Lorcan. Only Bag changes in the 2,216-row
classification comparison. The implementation follows the
[Bag release notes](https://magic.wizards.com/en/news/feature/adventures-forgotten-realms-release-notes-2021-07-09)
and [Teysa's sacrifice-trigger ruling](https://magic.wizards.com/en/news/feature/commander-masters-release-notes).
The exile-replacement edge currently follows the published graveyard requirement;
a reported later clarification about following a sacrificed card into another
public zone could not be verified and remains on the rules-review list.

Lorcan now observes opposing creature cards entering graveyards from any
zone, offers its optional life payment, and returns the same graveyard object
under the payer's control with the Warlock type. Native and collected Warlocks
are exiled instead of dying while their controller has Lorcan, including a
simultaneous board wipe. Ability loss, phasing, ownership, control changes,
trigger doublers and fresh entry choices use the shared engine. Card-menu
battlefield moves now use the same departure rules as spells. Combat deaths
also notify suspended Nihilith. Fifty-six new tests and eleven human browser
scenarios cover these paths, exact captures and ordinary Resume match. Only
Lorcan changes in the 2,216-row classification comparison. The implementation
follows the [official Lorcan notes](https://magic.wizards.com/en/news/feature/adventures-forgotten-realms-release-notes-2021-07-09)
and [Teysa's from-anywhere trigger ruling](https://media.wizards.com/2023/downloads/MOM_Release_Notes/EN_MTGMOM_ReleaseNotes_20230412.pdf).

Suspend now pays a hand-only special action, exiles the card with its printed
time counters, and creates separate counterable upkeep and final-counter
triggers. The final trigger offers free casting with normal targets and costs;
creatures gain haste until their controller loses control. Nihilith observes
each card entering an opponent’s graveyard and offers an optional counter
removal. Phthisis destroys its target and uses its current or last-known power
plus toughness for the controller’s life loss, including failed destruction.
Sixty-six new tests and ten human browser scenarios cover four seats, timing,
restricted mana, counterspells, target identity, control changes, capture and
Resume match. Named scenarios preserve Suspend haste. Only Nihilith and
Phthisis change in the 2,216-row coverage comparison; Suspend costs are
properties excluded from effect-row totals. Fixed numeric mana costs are
supported; variable and nonmana Suspend costs remain outside this reader.
The implementation follows [Suspend, rule 702.62](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Psionic Ritual now pays its optional Horror taps as part of casting and puts
replicate on the stack as a separate trigger. Each copy can keep or change its
graveyard target. Resolution checks the target’s graveyard identity, exiles
that card, and offers its spell copy for free casting with normal targets and
additional costs. Countered or illegal-target Rituals go to the graveyard;
successfully resolved Rituals exile themselves. Unused card copies disappear.
Human controls, Practice, model prompts, exact captures and ordinary Resume
match share the implementation. Forty-nine new tests and nine human browser
scenarios cover payment, independent targets, responses, cancellation and
saved choices. Only Psionic Ritual changes in the 2,216-row coverage comparison.
The rules follow [replicate and card copies, 702.56 and 707.12](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Mana abilities with self-damage now resolve immediately, including Talisman
colored mana, pain lands, and borrowed versions. The mana and damage use the
same activation transaction, so there is no response window between them.
Damage prevention, lifelink, source sacrifice, mana multipliers, and tap costs
remain enforced. Twenty-seven new tests and six human browser scenarios cover
all four seats, both color choices, normal and borrowed taps, exact capture,
and ordinary Resume match. Coverage totals are unchanged; affected mana-source
rows move to the mana classification.

Grell Philosopher now announces an opposing artifact target for its entry and
upkeep trigger, then grants that artifact’s current activated abilities to the
Horrors present when it resolves. Each recipient uses its own tap, sacrifice,
counter and loyalty costs. The grant survives the donor leaving, follows
ability-loss timestamps, and ends at cleanup or a zone change. Blue mana can
pay colored symbols only for the granted abilities and only for the player
who resolved the grant; production and surplus keep their actual colors.
Human controls and AI use the same ability list and payment rules. The chooser
shows the donor and duration. Exact captures and ordinary Resume match preserve
both the announced target and paid activations. Sixty-four new tests and nine human browser scenarios
cover those paths, including all five Staff of Domination abilities, Pyrite
Spellbomb, Universal Solvent, Sol Ring and summoning sickness. Only Grell changes
in the 2,216-row coverage comparison. The implementation follows the
[official Grell rulings](https://magic.wizards.com/en/news/feature/commander-legends-battle-baldurs-gate-release-notes-2022-06-01).

Choose a Background now works in two-seat and four-seat deck setup. A legal
selected Background starts beside its commander, with both removed from the
library. Each keeps its own cast count, command-zone presence and damage total;
color-identity mana uses their combined colors. Human controls, Practice,
model prompts, elimination, exact captures and ordinary Resume match read both
entries. The original single-commander save format remains compatible.
Unanswered commander recovery choices now survive capture and autosave by
rebuilding the dialog from the saved graveyard or exile. Declining the return
cannot be reversed later in normal play; manual recovery remains a Sandbox tool.
Thirty-seven new regressions and eight human browser scenarios cover these
paths, including Haunted One's granted ability after command-zone casting.
The setup and command-zone layouts were inspected visually. The 2,216-row
comparison changes only Zellix and Jaheira: their Background permissions are
now deck-construction properties, excluded from effect-row totals. Card-level
coverage is unchanged. Other partner variants remain on the arbitrary-deck roadmap.
The implementation follows [rules 702.124b–k, 903.3 and 903.8–9](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Haunted One now grants its commander tap ability through attacks, activations,
manual mana, automatic mana payment, crew, other tap costs and regeneration.
The trigger waits until costs and state-based actions finish, offers a response
window, and joins simultaneous triggers in APNAP order. Its resolution uses the
commander's current creature types or its last known types after departure.
Other creatures must still share a type when the ability resolves. Control
changes, ability loss, phasing, copies, repeated grants and new object identities
are covered. The bonus and undying expire at end of turn. Spending already
floated mana does not tap its source again or change the amount when its power
changes. Fifty-two new regressions and nine human browser scenarios cover
these paths, including exact captures and ordinary Resume match. The trigger
order picker shows full names and readable ability text. Only Haunted One
changes in the 2,216-row comparison; the other card records are unchanged.

Undying now creates a counterable death trigger from the departing creature's
abilities and counters. It returns only the same graveyard object under its
owner's control, with the +1/+1 counter included in entry replacements. Tokens,
exile responses, ability loss, repeated grants and simultaneous deaths use the
shared engine. A commander can stay in the graveyard or move to the command
zone before the trigger resolves. Returned permanents make fresh entry choices;
exact captures and ordinary Resume match preserve the verified naming choice.
Thirty-three new regressions and seven human browser scenarios cover these
paths, including Undying Evil, Young Wolf, Doubling Season and Phyrexian Revoker.
All 2,216 compared per-card coverage records remained unchanged at the undying checkpoint.

Aboleth Spawn now observes each opposing entering creature's own triggered
abilities and stacks its optional copy trigger above them in the second APNAP
pass. Copies retain the original mode and damage allocation, use their new
controller, and can choose new legal targets or keep unchanged illegal ones.
The original ability's last targets survive countering; an entry trigger
removed for lack of legal targets still supplies its required target slots to
the copy. Simultaneous entry collects the full group before human ordering.
Fifty-five new regressions cover seats, observers, doublers, ability loss,
control changes, target identities, modes, divided damage and exact captures.
Nine human browser scenarios verify flash responses, accept/decline, retargeting,
no original target, optional returns, capture and ordinary Resume match. The
copy dialog displays the original ability and its selected mode. Only Aboleth
changes in the 2,216-row comparison; the other card records are unchanged.
The timing follows [Aboleth's official release notes](https://magic.wizards.com/en/news/feature/commander-legends-battle-baldurs-gate-release-notes-2022-06-01).

Miracle, Inquisitor Eisenhorn and Launch the Fleet are now implemented and
tested at the working checkpoint above. Continue the legacy printed-behavior review.
Full arbitrary-deck support remains the active goal.

The reusable Background pod starts the included Mind Flayarrrs list with Zellix
and Haunted One at the player's AI seat. Run it with
`node scripts/drive-aivai.mjs --pod-config scenarios/pods/backgrounds.json --provider practice --capture --chat-audit --max-rejections 0`.
The optional JSON config also accepts custom decklists through the normal pod setup path.


Outpost Siege now obeys its chosen mode throughout event dispatch. Khans
cannot create the Dragons departure trigger, and inactive named modes or
chapters cannot fall through to a broad text matcher. Mandatory fixed-amount
"any target" damage triggers announce their target before priority and follow
that object's battlefield incarnation. They cannot repick when the target
leaves, gains protection or becomes phased out. Their source may leave without
canceling an already triggered ability. Twenty-four new regressions and six
human browser scenarios cover mode selection, departures, responses, source
removal, exact capture and ordinary Resume match. All 2,216 compared card rows
remain unchanged for that checkpoint.
The latest pod also reached Plaxcaster Frogling's existing unsupported trigger;
it remains classified ability-cost-only in the seven-preset report.

Spellskite now announces its target spell or ability before priority, then
changes one legal target to its original battlefield object on resolution.
The original controller's targeting rules apply, including protection,
hexproof, Aura restrictions and ward. Other targets, modes, X and damage
allocations remain unchanged. Multiple legal occurrences give the human an
explicit choice with assigned damage shown; captures and ordinary Resume
match preserve that choice and its paid cost. Unreadable target structures
still use manual resolution. Practice responds to supported harmful effects
aimed at another permanent it controls and avoids redundant activations.
Fifty-three new regressions and seven human browser scenarios verify these
paths. The shared copy-target patch also preserves divided damage and target
incarnation stamps.

Activated Phyrexian costs now use the controller's available life and life
lock in AI execution, Practice planning and priority checks. Life reserved for
a separate activated cost cannot also pay a Phyrexian symbol. Automatic
payments avoid spending the last life; an explicit human choice may still do
so, and priority preserves that legal option. A life lock prevents paying life
while allowing the colored-mana alternative. Ability labels use the shared
mana formatter and retain hybrid and Phyrexian symbols.
Thirty-five new regressions cover these shared payment paths. Nine human
browser scenarios verify Souleater and Moltensteel activations, Lashwrithe's
mixed payment, target-before-payment order, cancellation, low life, life locks
and a separate fixed life cost. The payment chooser was inspected visually.
These checks verify costs; they do not claim complete card behavior or teach
Practice to spend life on an otherwise unhelpful self-pump.

Sun Titan and Celestine now announce their required graveyard target before
players receive priority. Returning a card with Sun Titan remains optional;
the human makes that decision only when its trigger resolves. Celestine's
return is mandatory and checks life gained this turn when choosing a target
and again on resolution. A trigger without an eligible target leaves the
stack. A targeted card that leaves the graveyard and returns is a new object,
so the old trigger cannot return it or choose another card. Copied triggers
preserve the original target's identity, while choosing a new target records
that card's identity. Removing the source does not remove its trigger.
Exact captures and ordinary autosave preserve both target announcement and the
verified optional return. The sequence follows [rules 603.3d, 603.5 and 608.2b](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).
Thirty new regressions cover the shared behavior, response legality, copies,
seat views and restored choices. Eight human browser scenarios verify the
controls and production Resume match; the return dialog was visually inspected.

Token creation now prepares every copy, name, type, color, mode, attachment
and attacking-defender choice before any token in the event enters. Second
Harvest preserves simultaneous entry for different token definitions. Esix
makes one replacement choice for the creation event; token multipliers apply
once, and their counts survive an interrupted choice. Each copied Clone or
Copy Enchantment can choose its own form. Co-arriving objects cannot be copy
or attachment candidates. Once the choices finish, all tokens enter before
token-creation and individual entry triggers are delivered.
Exact captures and ordinary Resume match preserve these verified token choices,
including Esix and multiple Roaming Throne type choices. Restoring clears an
unconfirmed selection while preserving confirmed answers. Twenty-nine new
engine and continuation tests and ten human browser cases verify the flow;
the type picker was visually inspected at desktop size.

Auras put onto the battlefield now choose a legal attachment before leaving
their source zone. The shared flow covers reanimation, blink, library entry,
simultaneous returns and Aura token creation. With no legal attachment, the Aura
stays in its source zone; a resolving spell goes to its owner's graveyard and
a token is not created. An explicitly supplied illegal host is refused.
These choices do not target, so shroud and hexproof do not exclude a host;
protection, current types, controller restrictions and phasing still matter.
The chooser rechecks the same object incarnation when the human confirms.
All choices in a simultaneous batch finish before any card arrives, so a
co-arriving permanent cannot become an attachment or copy candidate.
Copy Enchantment uses the shared copy-then-attachment sequence, preserving
the original card if entry fails. Simple supported enchant predicates are
recognized explicitly; richer predicates and graveyard attachments remain gaps.
The behavior follows [rules 303.4f/g/i](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt)
and [Copy Enchantment's rulings](https://scryfall.com/card/rvr/39/copy-enchantment).
Exact captures and ordinary autosave admit verified Aura MOVE_CARD and library
continuations. The token choices described above are now verified too; other
unverified batch and reveal requests remain excluded.
Later instructions still follow each supported effect's printed remainder
handling. Future reveal grammars must explicitly distinguish a chosen card
from every card that was not put onto the battlefield.
This slice adds 144 engine and continuation tests. Fourteen human browser
scenarios cover all six included Auras, shroud/hexproof, Copy Enchantment,
library failure and success, missing hosts, exact capture and ordinary Resume
match. The attachment picker was visually inspected at desktop size.

Versioned exact game captures now preserve the full engine state: every library
card, object identity, stack item, death snapshot, mode, paid cost, attachment,
linked exile permission and supported pending continuation. Loading an exact
capture does not hydrate cards, remint IDs, deliver events or run state actions.
The older name-authored scenario format remains available. The capture boundary
rejects unsafe/non-JSON data and unknown versions, while omitting the one known
reconstructible removal-target callback that live card matching caches.
The dev Scenario panel uses exact captures and reports unfinished local choices.
Production autosave can now preserve verified engine-owned requests: single-card
Revoker naming, Dusk Mangler opponent sequences, trigger ordering, announced
zone targets and resolved mana allocation. Other unfinished request shapes keep
the earlier safe save until they finish. Loading clears local choices and undo
state, and generation checks prevent old timers, AI replies or delayed loads
from changing the restored board. Same-ID dialogs start without stale selections.
The slice adds 126 capture, continuation and resolution regressions. Seventeen
human browser scenarios verify exact restores, ordinary Resume match, stale
replies, concurrent loads, local selections, Judge reset and fresh Undo history.

Dead Man's Chest now restricts its host by current controller and creates a
separate counterable death trigger. It records the creature's effective power
before departure and exiles from that creature's owner's library, including
borrowed creatures, tokens, simultaneous deaths, legend choices and vanishing.
The paid, nonland casting permission survives the Aura leaving play and later
turns. Any mana can pay colored or explicit colorless requirements; ordinary
spell timing and additional costs remain in force, and casting consumes the
permission. Human and Practice paths use the same legality and payment rules.
The implementation follows the [official card rulings](https://scryfall.com/card/afc/97/dead-mans-chest).
Shared Aura checks now revalidate current control at casting, resolution,
attachment cleanup and copy retargeting. Illegal supplied token hosts prevent
entry. The shared noncast attachment chooser is described above.
The permission payment fix preserves each Phyrexian symbol's mana-or-life
alternative instead of charging both. Human spell and ability payments offer
per-symbol choices, show the exact life payment and support Escape cancellation.
Automatic payments avoid lethal life payments; deliberate legal choices may
spend the last life. Colored squad and multikicker costs also honor permissions.
This slice adds 56 death/permission tests, 54 Aura legality tests, 26 Practice
checks and 34 shared mana tests. Seventeen human browser scenarios pass,
including explicit colorless costs, mixed Phyrexian choices, additional costs,
foreign ownership, saved permissions and gaining control of an enchanted host.
The exile permission labels and payment dialog were visually inspected.
Exact captures now preserve the pending stack and its trigger snapshots.

Collective Effort now announces unique modes and their targets before paying
one additional creature tap for each mode beyond the first. The cost accepts
summoning-sick creatures, reserves them against mana activation, and rejects
stale, duplicate, tapped, phased-out, or opposing selections before payment.
Free casts still pay Escalate; spell copies retain modes without paying again.
Practice chooses useful affordable mode combinations and jointly plans creature
taps with mana. Paid-AI prompts describe those costs and player targets.
The final mode puts counters on the targeted player's current creatures after
the earlier destruction modes. Counter replacements read current creature types.
State actions wait until the whole spell finishes, and death triggers stack so
their later tokens cannot receive premature counters. Tests cover changed targets,
partial fizzles, protection, copies, JSON, all seats, and disappearing type effects.
General exile-until-source-leaves behavior remains an engine prerequisite; its
specific interaction with this spell is not claimed as implemented.
The implementation follows the [official Escalate rules and rulings](https://magic.wizards.com/en/news/feature/eldritch-moon-release-notes-2016-07-08).
Fifty mode/resolution tests, 42 casting/payment tests, and 18 Practice/prompt
tests cover this slice. Fourteen human browser scenarios cover every mode subset,
player targets, free casting, mana conflicts and cancellation. Mode and cost
pickers now support keyboard selection, focus containment and Escape cancellation;
cast-time mode selection says Continue and offers Cancel cast.

Phyrexian Revoker now asks for a verified nonland card name before it enters.
The human picker accepts cards outside the game, rejects land names, and uses
printed face metadata for split and double-faced card names. Choices survive
completed-board scenario reloads; copies choose afresh and re-entry clears the
old name. The shared prohibition applies to every seat and all zones, including
mana abilities, Equip, cycling and graveyard abilities. It does not stop casting,
triggered/static abilities, abilities already on the stack, or ordinary tapping
that produces no mana. Phasing, ability loss and departure release the lock.
Mana floated before the prohibition remains spendable with its exact colors,
amount and printed restrictions. Spending it neither reactivates nor retaps its
source; human and AI payments share that behavior. Eleven human browser scenarios
verify the controls, and the five existing Sewer Nemesis scenarios pass again.
The name picker was visually inspected in the browser. Six mocked-network tests
cover printed face metadata, warm-cache reuse and legacy combined-name refresh.
General transformation and interchangeable Oracle-name aliases remain separate
engine gaps; the current double-faced object represents its front face.

The current changes add shared alternative additional-cost choices. Dusk Mangler
requires exactly one of sacrificing a creature, discarding another card, or
paying four life, alongside its mana cost. Human and Practice casting paths
use the same legal alternatives, and cancellation must preserve all resources.
Free casting still pays the additional cost, while noncast entry does not.
Countering a completed cast does not refund its payment; cost and cast triggers
are collected above the spell before priority resumes. This also includes
state-based deaths caused by sacrificing a creature that granted toughness.
Fixed-count alternatives can sacrifice several creatures together, preserving
simultaneous death observations, ownership, and commander recovery.
The entry trigger is independent and counterable: all opponents choose their
sacrifices, those creatures are sacrificed together, all opponents choose hidden
discards, those cards are discarded together, then each opponent loses four life.
An impossible instruction does not cancel the remaining ones. Death and discard
triggers, including final state-based deaths, wait until the sequence finishes.
Choices and ordering survive JSON and seat views; this does not establish complete
scenario round trips of arbitrary pending/stack state. The effect order follows
the [official Dusk Mangler ruling](https://media.wizards.com/2022/downloads/SNC_Release_Notes/EN_MTGSNC_ReleaseNotes_20220331.pdf).
Bitter Triumph now uses the same casting-cost infrastructure for its discard-or-
three-life choice and announces a creature or planeswalker target before payment.
Eighteen behavior tests cover both costs, both target types, response windows,
invalid and changed targets, countering, indestructible and object identity.
Six additional parser admission tests keep unsupported cost alternatives from
being claimed. Human browser verification found a legacy picker rejecting
planeswalkers; it now uses the shared additional-cost target specification.
All 14 new human browser scenarios pass, including both target types, all cost
choices, keyboard/cancel behavior, mana-shortage cancellation, free casting,
countering, the opponent's separate sacrifice/discard choices, and simultaneous
two-creature sacrifice costs with human trigger ordering. The four
existing Redemptor Dreadnought browser scenarios also pass again.

**Current validation:** the full suite passes 8,401 tests plus one expected
failure across 443 files, adding 1,699 tests since 0.11.4. Lint has no errors and
the two standing warnings; the production build passes. All three coverage JSON
snapshots pass the real-report gate. The new browser scenarios bring the
cumulative total to 483. The final four-seat Practice pod passes in 88 seconds
with zero stalls and zero validator refusal lines; all driver and chat-audit
criteria pass with `--max-rejections 0`.
The chat audit covers 11 turns with 170 logged lines and observes both reply
caps. The preceding checkpoint verified four combat-damage distribution browser regressions. All ten Suspend browser regressions passed at the preceding checkpoint. The nine shared-copy Aboleth browser regressions passed at the preceding checkpoint. Sixty-one earlier browser cases also pass for Background commanders, Haunted One, undying, Revoker naming, Phyrexian payments and exact captures.
The first game exposed two blocked casts caused by treating a just-played land
as untapped before its entry effects finished. Practice now plays the land and
replans from the committed state. Sixteen land-planning regressions cover all
seats, conditional entry and bounce lands; a further Key to the City regression
prevents discarding a land that has just been played. The driver now counts
`[Validator] Blocked` messages as refusals.
Diagnostic Scryfall caching also recognizes explicit front/back face names while
retaining one canonical card record. Eight mocked-network tests verify cache
reuse and name matching without making API requests.
The application's Scryfall endpoints now share a request queue with 120 ms
spacing, 600 ms after collection requests, cached/in-flight name reuse, and
shared `Retry-After` cooldowns. Retries are bounded; exhausted rate limits pause
further network work, and rate-limited or access-blocked batches do not fan out
into individual lookups.
Request timeouts include response-body reads. The pacing follows the
[Scryfall access FAQ](https://scryfall.com/docs/faqs/i-m-having-trouble-accessing-the-scryfall-api-or-i-m-blocked-17).
Twenty-two mocked-network tests cover concurrent endpoints, a 160-card cold
load, cache reuse, rate-limit recovery, local fallback, and stalled responses.

The current five-precon audit reports **0 cards with classified gaps**; Dusk
Mangler, Phyrexian Revoker, Collective Effort, Dead Man's Chest, Spellskite, Aboleth Spawn, Haunted One, Zellix, Grell Philosopher, Psionic Ritual, Nihilith and Phthisis are no longer on that list. Mind Flayarrrs has 151/151 effect rows, with
additional costs and Background deck-construction permissions correctly excluded from the effect-row denominator. The
seven presets measure **536/553 cards and 968/994 ability rows**; the cached public top
1000 measures **777/1000 cards and 1376/1775 ability rows**. Baseline comparisons show no card regressions; cost-property exclusions are documented above. Changes are the Dusk Mangler,
Revoker, Collective Effort, Dead Man's Chest, Spellskite, Aboleth Spawn and Haunted One support, plus additional-cost
row exclusions for Dusk Mangler, Bitter Triumph and Collective Effort, and deck-construction property exclusions for Zellix and Jaheira.
The current checkpoint additionally serves Triumph's graveyard pile, Eisenhorn
and Launch, and excludes three Miracle rows and one Strive row as tested cost
properties. See its milestone for the exact comparison against 0.12.0.
The complete 310-card corpus comparison remains **276/310 cards and 481/576
ability rows** in both the 0.11.4 baseline and current tree, with no per-card or
per-ability differences. The two missing records were fetched and cached before
the full offline comparison; all three coverage comparisons are complete.

## Previous released checkpoint: 0.11.4

**0.11.4 "Commander Stack and Exploit" (2026-09-07)** is the previous tested release.
The released checkpoint contains Mana Drain’s counter/delayed mana fix and the
mechanics documented in [PRECON_SUPPORT.md](PRECON_SUPPORT.md): 218 human
browser scenarios, 6,702 passing tests plus one existing expected failure,
lint with no errors and two standing warnings, and a clean production build.
A full four-seat practice pod passed in 121 seconds with no stalls or validator
refusal lines. See [PROJECT_STATE.md](PROJECT_STATE.md) for the measured corpus totals.

Since 0.11.0, Warlock Class and the shared Class level model have been
completed: 42 new behavior tests and four human browser scenarios. Levels are
designations, migrate from old saves, reset on re-entry, and display on cards.
Warlock has separate, orderable end-step triggers and a mandatory top-three
card choice. Barbarian Class's third level grants haste. Trigger resolution
uses the recorded ability instead of re-running every matching source ability.
Indomitable Might adds 27 tests and three browser scenarios for flash casting,
optional assignment through blockers, separate double-strike choices, and
preserved block declarations/links on scenario reload.
Callidus Assassin adds 33 tests and five browser scenarios for optional copying,
announced same-name destruction, copied/added entry trigger ordering, departure
identity restoration, and persisted permanent copies. Copied ordinary entry
abilities resolve through the compiler when stacked with its added ability.
The obsolete blocker-order picker has been replaced with free combat damage
allocation: 36 behavior tests and four browser scenarios. Explicit amounts,
trample requirements, marked damage, deathtouch, planeswalkers, and separate
first-strike/regular choices use serializable engine requests. Existing
Indomitable Might browser checks still pass. Legacy order data only influences
the default policy; it is not a rules restriction.
Uchuulon adds 25 tests and three browser scenarios: creature-type union counts,
announced optional graveyard exile, source/current copy information, distinct
graveyard objects, and Endless Evil's 1/1 copies. Effective stats can evaluate
characteristic definitions outside the battlefield too.
Since 0.11.1, Defenders of Humanity adds 33 behavior tests and five human browser
scenarios. Casting and activation bind independent X values; entry triggers
remain on the stack, noncast re-entry has X=0, and the source can be exiled in
response to its entry trigger. Own-turn timing is distinct from sorcery speed,
the no-creatures condition reads current types, and phased sources cannot
activate. Practice Mode chooses a positive affordable X for both abilities.
Redemptor Dreadnought adds 28 behavior tests and four browser scenarios for its
optional creature exile during casting and its linked attack bonus. The link
survives scenario reload, clears on recast/re-entry or when the exiled card
leaves, and is not copied with the creature. Its current power is read in exile.
Self-trigger fallback now respects intervening conditions before stacking.
Hellish Rebuke adds 38 behavior tests and four browser scenarios for temporary
granted damage triggers, distinct caster/controller identities, multiple
grants, independent sacrifice/life loss, ability removal, and reload. Damage
snapshots preserve simultaneous casualties and exclude departed sources.
Locked life totals preserve damage/lifelink but do not record life loss.
Granted-trigger cleanup handles live command-zone flags as well as card lists;
the browser caught that shape mismatch, now tested through all seat views.
Sewer Nemesis adds 38 behavior tests and five human browser scenarios for
choosing a live player before entry, its graveyard-based characteristic size,
and a stacked mill trigger on that player's casts. Entry and remaining spell
instructions wait for the answer, including independent choices for simultaneous
tokens and reanimation batches. Choices survive JSON, seat transposition, and
completed-board scenario reload. Endless Evil's copies remain 1/1; Cursed Mirror
chooses afresh. Entry thresholds now read effective power and toughness.
Sludge Monster adds 43 behavior tests and five browser scenarios: announced
optional entry/attack targets, global non-Horror counter effects, restored
abilities when conditions end, and suppressed static/mana abilities. Transform
Auras are read before counter effects and suppressed sources before static
grants. Keyword grants and Equipment reattachment record timestamps, share the
entry sequence, and survive scenario reload. Later grants remain usable under
the counter effect; adding a counter does not reset the source's timestamp.
These changes improve the supported layer interactions; they do not establish
a general dependency/timestamp engine for every legacy effect.
Bogardan Hellkite adds 33 behavior tests and four human browser scenarios for
announced targets and locked damage division. Each target receives at least one
damage, illegal targets lose their assigned share, and zero targets are legal.
Damage and resulting deaths are simultaneous, including their APNAP trigger
order. Copies with unchanged targets retain their amounts; general copy
retargeting remains outstanding. Pending division survives JSON and seat views.
The Shadow classifier now recognizes the existing tested combat restrictions.
Since 0.11.2, Crucible of the Spirit Dragon adds 40 behavior tests and six
human browser scenarios. Players choose counters and colors together, including
zero, before costs are paid. Its mana resolves immediately and retains its
Dragon spell/Dragon permanent activation restriction after source departure or
scenario reload. Human and AI payments share the rule, including chosen-X
abilities and funding a Dragon mana ability during another spell payment.
Supported multipliers and extra mana preserve their separate restrictions.
Practice Mode plans the storage payment before spending that mana. The payment
dialog explains the restriction when floating mana cannot pay for a spell.
A fresh four-seat Practice pod passed in 92 seconds with zero stalls or
validator refusals. Older cached self-name cost wording is also supported.
Klauth's Will adds 48 behavior tests and five human browser scenarios for
announced X and variable optional targets, printed mode order, whole-spell
fizzles, and copied target counts/identities. Modes resolve without damage state
actions between instructions. Practice Mode chooses affordable useful modes.
The Klauth checkpoint four-seat Practice pod passed in 166 seconds with zero stalls or
validator refusal lines; the chat audit passed too.
Inquisitorial Rosette's attack ability adds 26 behavior tests and three human
browser scenarios. Every attacking token's defender is chosen before entry,
including independent choices after token doubling. Menace reads the attacking
set after entry. The trigger survives source departure, and creating a token
attacking does not trigger attack observers. Choices compose with Sewer Nemesis
and survive JSON and seat views. Scenario saves preserve planeswalker defenders,
including departed ones without redirecting damage to the player. Battles
still need shared support work.
Since 0.11.3, Equip uses the ordinary activated-ability stack for human and AI
players. Its targets and costs are announced before responses, and existing
attachments remain until resolution. Same-object checks, protection, phasing,
control changes, current types, and copied target identities have behavior tests.
Equipping the same host does not reset its timestamp; actually moving Equipment
does. Skullclamp's death draw now stacks separately and survives source departure.
Practice Mode announces a legal target and avoids repeatedly equipping an already
attached Equipment. This adds 35 behavior tests and five human browser scenarios.
A full four-seat Practice pod passed in 92 seconds with zero stalls or validator
refusal lines; the chat audit passed.
Overcharged Amalgam now has separate stacked exploit and counter triggers.
The optional creature sacrifice happens on resolution and can include itself.
Earlier source departure, blinking, phasing, and ability loss prevent the payoff;
current control and last known trigger multipliers are respected. Human and AI
flash casts have no premature counter target. The counter can hit spells or
activated/triggered abilities and remains independent after source departure.
Generic exploit and draw payoffs, copies, ordering, JSON and seat views have
47 behavior tests and six human browser scenarios. The new effect uses the
shared sacrifice mutation; generic sacrifice observers remain outstanding.
A Practice pod exposed a separate Return to Nature response loop: its graveyard
mode was being aimed at a battlefield attacker. The zone guard now excludes
that mode from combat removal; two regression tests cover the mistake and the
legal artifact-creature mode. The corrected full four-seat pod passed in 121 seconds with zero stalls and
validator refusal lines; all driver and chat-audit criteria passed.
Grouped lands now show a slight card offset and a readable count outside the
scaled card. The reported untap capture retained one Mountain and two Swamps;
the identical untapped Swamps had simply regrouped. Two browser scenarios check
both table layouts, expansion and individually tapping without losing cards.
Release validation: 6,702 passing tests plus one expected failure, 218 browser
scenarios, no lint errors, and a clean production build.
Linux AppImage/deb and Windows NSIS packages built successfully. Both packaged
application archives passed content/privacy and version checks; both update
manifests match the actual filenames, SHA-512 hashes and sizes. Debian metadata
uses the public project identity. A fresh isolated packaged Linux profile passed
onboarding, Practice configuration, four-seat precon startup and keeping a hand,
with development hooks absent. Windows runtime behavior was not tested.

At the 0.11.4 release, the classifier reported **22 cards with gaps**. Mind Flayarrrs had
142/155 classified rows, and Draconic Rage has 152/156. Planar Portal has
132/141 classified rows. Forces of the Imperium
has 149/157 classified rows; Redemptor's casting cost is now excluded from
effect rows and tested as a cost. Lorehold Legacies has
150/150 classified ability rows, but its legacy behavior still needs scrutiny.
The next implementation work is the legacy precon behavior review followed by
the supplied-deck roadmap. `node scripts/precon-support.mjs --check` now passes;
passing that audit alone does not certify complete printed behavior.

The 0.11.0 mechanics, including Bracers/Demonstrate, Bosh, Daretti, Extract from
Darkness, and Danse Macabre, remain documented in the prior release milestone.
The 0.11.4 coverage pin is 276/310 cards and 481/576 rows for the deduplicated
private corpus, 518/553 and 943/1006 for the seven presets, and 774/1000 and
1377/1780 for the public top 1000. All three per-card/per-ability diffs against
0.11.3 have no regressions. See [Commander Stack and Exploit](milestones/commander-stack-exploit-0114.md).

Important remaining shared gaps: battles; generic sacrifice observers;
additional/alternate costs beyond the verified printed Miracle/Convoke paths; arbitrary inline trigger timing;
several older target-at-resolution paths; generic copy-spell retargeting beyond
the new Bracers/Demonstrate path; exact timestamp layers; and complete scenario
round trips of stack/pending state. Never read “classified” as “fully supported.”

## Restart checklist

1. Resume from the latest Commander support checkpoint above; `v0.12.0` is the
   preceding release baseline. Publication
   preserves the separate public branch ancestry; compare trees before pushing
   explicit refs. Do not merge unrelated historical ancestry.
2. Run `node scripts/precon-support.mjs --gaps` to refresh the list below. Noncast
   Aura attachment choices preserve source zones, and token entry now completes
   all copy and as-enters choices before simultaneous arrival. Sun Titan and
   Celestine now announce their graveyard targets before priority. Spellskite's
   single-target redirection and Phyrexian payment are verified. Outpost Siege
   now respects its mode and announces fixed damage targets. Aboleth Spawn's
   opposing entry-trigger copies are implemented. Those use the second APNAP
   pass in CR 603.3b and must always sit above the entering creature's trigger,
   as confirmed in the [official release notes](https://magic.wizards.com/en/news/feature/commander-legends-battle-baldurs-gate-release-notes-2022-06-01).
   Exact captures now preserve the stack, verified pending requests and identity
   links without changing legacy named scenarios. Chest and
   Collective Effort are verified; add behavior tests and real human-control
   browser scenarios for every claimed card.
3. Recreate development/browser processes after reboot. Do not depend on old
   process IDs, temporary profiles, or reports in the system temporary directory.
   Durable behavior drivers include `scripts/drive-mana-bonus.mjs`, `scripts/drive-mana-entry.mjs`, `scripts/drive-x-sized.mjs`, `scripts/drive-tutors-untap.mjs`, `scripts/drive-damage-amplifiers.mjs`, `scripts/drive-protection-color.mjs`, `scripts/drive-cast-permissions.mjs`, `scripts/drive-cast-conditions.mjs`, `scripts/drive-opponent-draw.mjs`, `scripts/drive-activate-only-if.mjs`, `scripts/drive-token-replacements.mjs`, `scripts/drive-chosen-type.mjs`, `scripts/drive-granted-mana.mjs`, `scripts/drive-mana-or-life.mjs`, `scripts/drive-counter-tax.mjs`, `scripts/drive-uncounterable.mjs`, `scripts/drive-change-target.mjs`, `scripts/drive-channel.mjs`, `scripts/drive-edict-vocabulary.mjs`, `scripts/drive-life-drain.mjs`, `scripts/drive-impending.mjs`, `scripts/drive-deck-d-recursion.mjs`, `scripts/drive-piru-ransom.mjs`, `scripts/drive-first-draw.mjs`, `scripts/drive-precon-final-gaps.mjs`, `scripts/drive-shared-exile.mjs`, `scripts/drive-sacrifice-archive.mjs`, `scripts/drive-outpost-departure.mjs`, `scripts/drive-target-redirection.mjs`, `scripts/drive-phyrexian-activation.mjs`, `scripts/drive-graveyard-targets.mjs`, `scripts/drive-token-entry.mjs`, `scripts/drive-aura-entry.mjs`, `scripts/drive-state-capture.mjs`,
   `scripts/drive-state-capture-ui.mjs`, `scripts/drive-precon-dead-mans-chest.mjs`,
   `scripts/drive-precon-collective-effort.mjs`, `scripts/drive-precon-revoker.mjs`, `scripts/drive-precon-dusk-mangler.mjs`,
   `scripts/drive-precon-equip.mjs`, `scripts/drive-precon-exploit.mjs`, and
   `scripts/drive-land-fan.mjs`.
4. Run focused tests during implementation, then the full suite, lint, build,
   corpus diffs and a fresh four-seat Practice pod at the next checkpoint.
   `scripts/drive-aivai.mjs` accepts `--seats 4 --personas jace,liliana,nissa
   --my-seat-persona chandra --provider practice --chat-audit --max-rejections 0`. It does not have
   a presets flag. Classification gains must also have tested printed behavior.

Remaining classified cards, grouped by deck:

| Deck | Cards and needed behavior |
|---|---|
| Planar Portal | No classified gaps; legacy behavior review remains necessary, including the documented Bag exile-replacement ruling |
| Draconic Rage | No classified gaps; legacy printed-behavior review remains necessary |
| Mind Flayarrrs | No classified gaps; legacy behavior review remains necessary |
| Forces of the Imperium | No classified gaps; Miracle, Triumph's graveyard pile, Eisenhorn and Launch are implemented; legacy behavior review remains necessary |
| Lorehold Legacies | No classified gaps, but legacy behavior still needs the review below |

The named Lorehold legacy review now verifies Laelia's one-or-more exile
trigger, Quicksmith Genius's optional discard, Combustible Gearhulk's opponent
choice and actual damage, Myr Battlesphere's Myr tap/X damage, Rout's extra
timing cost, Secret Rendezvous's opponent announcement, and Dispatch's metalcraft
branch. See [the checkpoint](milestones/precon-artifact-choices.md) for validation
and remaining shared limitations. Alibou's announced target/full-group scry, Scrap Trawler's lesser-value
graveyard target/last known value, and Sanctum Gargoyle's optional targeted return
are verified in the latest checkpoint. The ordered-scry continuation currently
serves Alibou; other generic multi-card scry paths retain their older limitations.

Additional shared findings to retain: actual-draw counting and first-draw
tracking are implemented; arbitrary draw replacements still need work.
Generic sacrificed and life-gained observations are incomplete. Some legacy
keyword rows are classified without complete payment/rules support; the printed
Miracle and Convoke paths now have independent payment verification.
Some multi-move and sacrifice paths still process entries/deaths sequentially.
Generic copy retargeting must preserve object identities and divided amounts.
Mindcrank's life-loss trigger now handles an eliminated affected opponent as
a deterministic no-op. All four recipient seats have lethal-loss regressions;
the earlier Practice fallback finding is closed for that recorded event shape.
Walker death observations, regeneration tap observations and legacy
characteristic definitions need review. Multiple new targeted counter triggers
can currently see all newly formed stack items while announcing targets; general
announcement ordering needs review beyond the tested exploit cases.

Frenzy's ignored-die, blocking-requirement and replacement-chooser paths are
implemented and tested above. The shared blocking-cost path currently reads
War Cadence's turn-wide generic cost. Printed Convoke payment is implemented;
granted Convoke and the documented broader mana-cost limitations remain open.

Implementation notes:

- Keep `untap.js` a leaf. Importing compiler/events/statics there creates a
  gameEngine/dice cycle and breaks the dice spies throughout the suite.
- New seat-valued fields belong in `mirror.js`; pending multi-seat payloads
  use arrays of controller/seat records, not nested seat-keyed maps.
- Browser drivers use `scripts/lib/cdp.mjs` and the real human controls.
  Await committed stack state after payment before passing priority. Select a
  card and confirm in separate browser calls so React can commit the selection.
- Do not edit engine/UI files while a browser driver is running.
- Set an explicit desktop viewport before visual browser checks. A small default
  headless viewport can collapse the battlefield while DOM-only assertions pass.
- The CDP helper's `evaluate` takes a JavaScript body with `return`; `send`
  returns a protocol wrapper, so screenshot bytes are in `result.data`.
- Scenario resources use `mana`, not `manaPool`. Include enough library cards
  for draw effects to avoid an unintended empty-library loss during a fixture.
  Reserve colored mana on untapped lands when testing generic pool payments;
  the solver can spend colored floating mana first.
- Coverage reachability calls event matchers without an event object; new
  matchers must handle that. Exploit's deferred announcement collects death and
  payoff triggers before choices, but does not repair every legacy inline path.
- Use `--merge` for the private corpus; summing four separate deck reports
  double-counts shared cards. Keep private provenance and debug captures out of Git.
- The card-level report now recognizes fixed target sessions, matching its
  per-ability audit and the tested Return to Dust/Hex resolution paths.

The prior four-seat series and its 0.10.1 release are recorded in
[milestones/pods-0100.md](milestones/pods-0100.md). The standing anonymity and
release rules follow; they remain operative.

---

## 0a. THIS PROJECT IS DEVELOPED ANONYMOUSLY. READ THIS BEFORE COMMITTING.

Development is on `gitgud.io/PunishedChuckle/ChuckleMagic`, public, with a
flattened history. **The following must never appear in any tracked file,
commit message, or commit identity:** the owner's real name, email or old
account name; absolute paths under a home directory, and the flattened form
of one that tool-generated directory names carry; the word for the
session's untracked working area; an API key, or any line of a debug
capture that could carry one; anything tying the corpus decks to a real
person (the four playtest decks are **decks A–D**, the 0.3.2 convention — do
not re-letter); hardware or local-tooling fingerprints; links back to the
old repository (pre-flatten SHAs, its tag inventory, agent branch names,
GitHub Actions references).

A card NAME is not a fingerprint. "Kefka enters or attacks" is a rules fact and
stays; "the Kefka deck" was provenance and went.

**Commit identity** is the local `user.name`/`user.email` — check
`git config --local -l` before the first commit and do not override it.

**Commit in UTC, every commit.** git has no setting for it:

```bash
D="$(date -u +%Y-%m-%dT%H:%M:%S+0000)"; GIT_COMMITTER_DATE="$D" TZ=UTC git commit --date="$D" -m "…"
git log --format=%ci | awk '{print $3}' | sort -u     # must print only +0000
```

**Push explicit refspecs only.** `git push <remote> gitgud-main:main` and
`git push <remote> refs/tags/vX.Y.Z`. Never `--all`, `--tags` or `--mirror`:
the pre-flatten branch and its 42 tags are still in the local clone, five tags
carry the real name in the tagger field, and they have COME BACK after being
deleted (a detached `gc --auto` rewrites `packed-refs` from a stale snapshot).
Before any push, and before every commit, over the ARCHIVE of `HEAD` rather
than the working tree (untracked symlinks and caches must not count):

```bash
git for-each-ref refs/heads --format='%(refname:short)' | while read -r b; do
  git merge-base --is-ancestor "$b" gitgud-main 2>/dev/null || echo "OFF-LINE: $b"; done
git for-each-ref refs/tags --format='%(refname:short) %(taggername)' | grep -v 'PunishedChuckle$'
# The widened tripwire (the series plan's §0.4 M24; PROJECT_STATE §6). The
# pattern is two literals joined at run time so this recipe never matches
# itself: a home path, its flattened form, and the word for the session's
# untracked working area.
P='/home/[a-z]|-home-[a-z]|scratch'; P="$P"'pad'
git archive HEAD | strings -n 3 | grep -icE "$P"                        # must print 0
git archive HEAD | strings -n 3 | grep -icE '<name>|<email>|<oldaccount>'  # 0 with the REAL values substituted
#   (run verbatim it counts the placeholder words themselves — this line, two older
#    records, three code comments: 6 at 0.10.1 — and that is not a leak)
git log -1 --format=%B | grep -icE "$P"                                 # must print 0
K='sk-or'; K="$K"'-v1-'
git archive HEAD | strings -n 3 | grep -cE "$K[0-9a-f]{8}"              # must print 0
```

Anything the first two print is pre-flatten history; push only what you just
created, by name. The last line is the OpenRouter key's real prefix followed
by eight hex characters — a key is that prefix and 64 hex — because the bare
prefix IS in the tree on purpose: `SetupWizard.jsx`'s key-field placeholder
is the prefix and an ellipsis (not hex), which a grep for the prefix alone
counts as 1 — and this paragraph does not spell it, for the same reason. The 0.7.16 health test's fixture in `zo-ai-health.test.js` and
the onboarding test's carry the prefix without the `v1`; neither matches.
6B and the release gate ran all four lines on the archive of `77728ef`: 0, 6 (the placeholder words themselves — 0 once the real values are substituted), 0, 0. **Audit the artifact too**, not only the tree — every
`.deb` through 0.7.17 carried the old host's URL from the untracked
`.git/config`: `dpkg-deb -I release/*_amd64.deb | grep -iE
'Homepage|Maintainer|Vendor'`. Do not "clean" other people's names out of a
built artifact: six matches on the first name are upstream authors whose
licences require the attribution.

---

## 1. The release process

`npm run build` is VITE; nothing electron-builder reads has a local gate. gitgud
has no working CI runner, so releases are built locally and uploaded:

```bash
npx electron-builder --linux AppImage deb --win nsis --publish never
```

Then rename the NSIS installer (and its `.blockmap`) to hyphens and `sed` the
two `latest.yml` references — the registry rejects filenames with spaces —
upload each of SIX assets (AppImage, deb, exe, exe.blockmap, `latest-linux.yml`,
`latest.yml`) to the generic package registry under `chucklemagic/<version>/`
with `--http1.1`, POST the release with `assets.links`, and verify every link
anonymously with `curl -r 0-0` and NO token. The registry caps assets at 100
MiB; 0.7.19's were 90.5–91.7 MiB, so ~9 MiB of headroom remains. Windows builds
need wine on PATH (`/etc/eselect/wine/bin`).

---

If NSIS terminates with SIGBUS while adding its archive, check temporary-file
mapping capacity and per-user filesystem quotas as well as free space. Its
native temporary data can still use the system temporary directory when
`TMPDIR` points elsewhere. Remove only disposable generated inspection copies,
then rebuild. A failed combined build can leave an older update manifest behind;
verify both manifest versions, hashes, and sizes before upload.
