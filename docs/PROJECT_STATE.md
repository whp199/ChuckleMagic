# ChuckleMagic — Project State

**Release 0.100.1 — Clean Casts and Splices (2026-12-06).** [The release
notes](milestones/clean-casts-and-splices-01001.md): hotfix point release
resolving the 0.100.0 null cast-selection crash on untargeted human casts
(Turn 1 `Wayfarer's Bauble`) and commander casts (`abilities.js`, `bargain.js`,
`statics.js`, `strive.js`, `Tabletop.jsx`) plus seventeen pre-release audit
fixes across splicing (`CostChoiceModal` keying, `spliced`/`beheld` stamp
cleanup, `pendingSplice` + deferred host disposal across interactive
resolution modals and `completeLibraryEntry`, host-cost reservation,
`spliceChoice`/`eachOpponentTapGoad` continuations), `{X}` and Offering
commanders, `ManaPaymentModal` `xValue` / `Toxic Deluge` life-X and Overload
flag preservation, interactive human-controlled Auras on opponents'
permanents (`SeatLane.jsx`), Behold `chosenType` filtering, `dummyAi`
Offering double-discounting, `canCastNow` free casts for no-mana-cost spells,
Epic scenario round-trips, and four-seat `candidateIds` transposition.
Validation: 22,551 passing tests plus one expected failure across 1,160 files.
Lint has no errors and one existing hook warning (`Tabletop.jsx:1335`); build
and included-precon checks pass (zero gaps across 353 unique cards). Coverage
comparisons with 0.100.0 are card-for-card unchanged with zero regressions
across fixed top 1,000 (995/1,000; 1,822/1,822), top 3,000 (2,906/3,000;
5,748/5,886), presets (547/553; 988/993), and supplied corpus (306/310;
570/583); `src/data/engine-support.json` is rebuilt from
`output/release01000/pool-563.json` for `0.100.1`. Live Electron smokes cover
Turn 1 `Island` -> `Wayfarer's Bauble`, targeted spells, `{X}` and Offering
commanders, targeted and interactive splices, `Toxic Deluge` via
`ManaPaymentModal`, human Auras on opponent creatures, updater check, save
resume, and Brew Night with zero console errors. Publication status is in
release/STATUS-0.100.1.md. Cluster work stays paused at 563.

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
release/STATUS-0.40.0.md. The former stop is superseded by the continuing five-cluster release direction.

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
clusters 109–115: [the graveyard family](milestones/edhrec-graveyard-family.md)
(Life from the Loam's distinct land return and dredge, Agadeem's Awakening's
graveyard X, Conduit of Worlds' once-only window), [the counters
leftovers](milestones/edhrec-counters-leftovers.md) (Forgotten Ancient's
counter movement, Elspeth's grant until her controller's next turn), [vows
and ripples](milestones/edhrec-vows-and-ripples.md) (Promise of Loyalty's
vow lock, Ripples of Potential's phase-out choice), [Breach and
Tempt](milestones/edhrec-breach-and-tempt.md) (Breach the Multiverse's
per-player take and Phyrexians, Tempt with Discovery's offer), [Dusk //
Dawn's aftermath half](milestones/edhrec-dusk-dawn.md), [the half
choice](milestones/edhrec-split-halves.md) and [the modal
costs](milestones/edhrec-modal-costs.md) (escalate as mana, spree). See the
[release notes](milestones/halves-and-offers-0240.md).

Validation: 11,512 passing tests plus one expected failure across 633 files;
lint and the vite build pass with the standing warnings. The fixed audit has
973 executable buckets, 1,772/1,825 served rows and 41 gap cards (965 / 1,759
of 1,830 / 53 at 0.23.0), with no regressions; the seven presets are
unchanged and the supplied corpus gains two cards (289/310, 520/586). Every
new choice was driven in the dev browser through the real controls. Fresh
four-seat Practice pods finished in 102, 96, 132, 95, 143, 79 and 83 s with
zero stalls or validator refusals.

The user requested this release after cluster 115. Next work is to complete
the [41 remaining top-1,000 gaps](EDHREC_GAPS.md) — Archdruid's Charm's
modes, the equipment combat-damage triggers, the draw-step family, the
replacement family — then expand toward arbitrary valid Commander decks.
Neither support milestone is complete.

**2026-09-22 (after 0.24.1, latest) — EDHREC cluster 118, [the prevention
family](milestones/edhrec-prevention.md).** replacements.js: `STATIC_PREVENTION`
(line regex → record: toOwnAttackingCreatures [+combatOnly], playerOnly,
toOwnOtherCreatures + noncombatOnly, fromOrToSelf, toSelf, cannotPrevent
combatOnly [all | fromOwnCreatures]; "damage can't be prevented" listed with no
builder, it was already collected) collected in `collectReplacements` and read
by `hasReplacementEffect` via `staticPreventionLines`; `replaceDamageAmount`
scopes toOwnAttackingCreatures, toOwnOtherCreatures, fromOrToSelf, toSelf,
fromOpponentCreatures, fromCreaturesNotOfSubtype (changeling excluded).
combatPrevention.js records: `combatOnly: !allDamage`, `sourceScope`,
`nonSubtype`; PREVENT_COMBAT_DAMAGE carries them and logs what is prevented;
abilities.js sentence templates (anywhere in a spell) → combatShield {allDamage,
sourceScope} / {sourceScope:'fromCreaturesNotOfSubtype', nonSubtype} /
{audience:'you', allDamage}; X descriptors `creaturesAttackingYou`,
`attackingCreatures`. Tests `edhrec-prevention.test.js` (13; all fail on the
old source); drive `scripts/drive-prevention.mjs` + `scenarios/prevention.json`
×3 (2 scenes); pod 108 s clean. Audits: fixed/presets/corpus unchanged; live
top 3,000 2,215 → 2,226 cards, 4,367 → 4,381 rows. DRIVE TRAP: in combat under
full priority stops the human holds priority with an EMPTY stack — pass on
`priorityPlayer==='player'&&!prompt`, not only when the stack is full.

**2026-09-22 (after 0.24.1) — EDHREC cluster 117, [the token-copy
vocabulary](milestones/edhrec-token-copies.md), the first cluster past the
fixed top 1,000.** Survey tooling: `coverage-report.mjs --top` up to 5,000 and
`--dead-rows <file>` (every unserved row with `full` clause text;
output/survey2000/ holds the top-3000 run and dead-by-rank listing). Compiler:
the general `tokenCopyOfTarget` template (count, `another`, `nonlegendary`,
creature | artifact or creature | nonland permanent | artifact | permanent,
`you control`, `except` via `copyExceptionsOf` → exceptKeywords / nonLegendary
/ addTypes / addSubtypes / exceptPT / addColors / addedAbilities, emitted by
`applyCopyExceptions`); `tokenCopyOfSubject` takes the same `except`; the bare
rider template "(it|they) gain(s) <kw>[ and "<quote>"]" → `lastTokenKeywords`
{bare, addedAbility}, kept only after a mint (else unparsed), and grantHasteIt
/ grantKeywordsIt after a mint fold into `lastTokenKeywords` untilEndOfTurn;
sentences also split at `."␠[A-Z]`; `legalForFilter` refuses legendary for
"nonlegendary"; `quotedAbilityServed` gates every quoted ability written onto
a copy (token or clone). Clones: FILTER "nonland permanent" (cloneCandidates:
not a land), multi-word added types, `it has "<quote>"` → addedAbilities, the
rider capture quote-aware. Tests `edhrec-token-copies.test.js` (15; 14 fail
on the old source); drive `scripts/drive-token-copies.mjs` +
`scenarios/token-copies.json` ×3 (4 scenes); pod 85 s clean. Audits: fixed
top 1,000 / presets / corpus unchanged; live top 3,000 2,202 → 2,215 cards,
4,352 → 4,367 rows. DRIVE TRAP: to reach the end step, load in main2 and one
`nextStep()` — from main1 the walk stops at beginCombat.

**2026-09-22 (after 0.24.1) — [the update checker and
installer](milestones/update-checker.md), requested by the user for the next
release.** `electron-updater` 6.8.9 (runtime dependency) over its GitLab
provider: the release permalink, then the `latest*.yml` asset link, then the
package-registry file with its SHA-512. `electron/updateCore.cjs` (pure rules:
`installModeFor` — win32 and an AppImage 'install', other packaged copies
'download', unpackaged 'none'; `targetFor`; `testFeedFrom` — loopback-http
`CHUCKLEMAGIC_UPDATE_FEED` only; `reduce` over checking/available/none/
download-started/progress/downloaded/error) and `electron/updater.cjs` (NsisUpdater
or AppImageUpdater chosen explicitly, `autoDownload` false,
`autoInstallOnAppQuit` true, forced active in 'download' mode for the check;
IPC `updater-state|check|download|install|open-page` and the `updater-state`
broadcast); preload `chuckleNative.updates`; `src/services/updates.js` (one
startup check per session, the manual flag, plain-text notes);
`src/components/UpdateNotice.jsx` on the home screen; the version label is the
manual check (`#btn-check-updates`); the preference `checkForUpdates` (default
true) in Appearance & profile. `build.publish.projectId` is 50476 (the path form
404s in the provider's URL); `electron/__tests__` excluded from packages.
Tests: `update-core.test.js` (7), `updates.test.js` (5). Packaged E2E
(`output/updater-e2e/run.sh`, untracked): real feed → 'none' at 0.24.1; local
feed → found, downloaded, AppImage swapped byte for byte. RELEASE NOTE: the
updater needs all six assets with the manifests' names matching the uploads.

**2026-09-22 (after 0.24.0) — cluster 116, [the 0.24.0 play
report](milestones/play-report-0240.md).** Five failures from a four-seat
game against model seats, each reproduced from the debug capture first.
(1) `solveManaPayment` completes a partial cost (`completeManaCost`, rules.js)
— every intervention tax is `{ generic: N }` and the human's Pay button threw
on `[...cost.hybrid]`; the tax request carries `listenerId` and Tabletop's
`handleTaxChoice` compiles a registry-less tax back from that card
(`compileIntervention`), so a compiled tax (Esper Sentinel) is answered at all.
(2) effects.js exports `reanimatePiles` / `reanimateCandidates` /
`targetedReanimateSpell` (an instant or sorcery the `reanimate` entry resolves
whose clause says "target … creature card"); `allTargetsInvalid` holds such a
spell's named target to that pool instead of searching battlefields (every
graveyard target read as gone and Zombify fizzled with a correct id); the
`reanimate` resolve returns the NAMED card when one was named; aiValidation
refuses a named target outside the pool with the legal ids (`idList`) and a
cast with no creature card to target. (3) The ACTIVATE_ABILITY zone refusal
names the ids it accepts (Priest of Fell Rites was refused twice with the
bare "Choose a legal target in the required zone."). (4) `parseTokenSpec`
reads "create a number of <token> tokens equal to <X>" as `create X …, where X
is <X>` (Threefold Thunderhulk: `selfPower`); `queryAiEnactor` accepts a bare
mutation array. (5) changeTarget.js `polarityOf`: the player-aimed harms
(`opponentSequence`, `damageUnlessSacrifice`, `millPlayer`, `randomDiscard`,
`discard`) and any `opponentOnly` slot are HARM; `aiChangeTarget` sends a
harm aimed at the seat to the biggest threat (`threatScores`) and moves a
harm aimed elsewhere only to a bigger threat; the practice seat's
`protectiveChangeTarget` now casts Deflecting Swat on its own. Prompt:
GRAVEYARDS lists `[ID: …] "Name"` for every card; a targeted reanimation spell
in hand says to pass a graveyard id; a graveyard-target ability's hint points
at the section; the stack says Top/Bottom/below the top (every line said
"Top of Stack") and a seat target reads `YOU (seat "ai")` or the seat tag.
Tests: `play-report-0240.test.js` (14), `play-report-0240-prompt.test.js`
(3); pins updated: the two-seat prompt snapshots (the graveyard section
only), seats-prompts' graveyard line, seats-apnap's tax requests
(`listenerId`). Suite 11,529 + 1 expected fail / 635 files. Driven
(`scripts/drive-play-report.mjs`, `scenarios/play-report-0240.json`, five
scenes ×3). Audits: top 1,000 and presets unchanged; corpus 520 → 521/586
(Threefold Thunderhulk's trigger); no regressions. Pod 86 s, 0 stalls, 0
refusals. `coverage-report.mjs --top` now accepts up to 5,000 (the fixed
top-1,000 cache is keyed per N and unaffected). DRIVE TRAPS: `holdAi(true)`
does not hold a RESPONSE window (the practice seats answer a human pass);
an attack needs the declare-attackers phase (`load({...,phase:
'declareAttackers'})`); `do.zoneTarget('AI3','ai3')` names a player target;
an engine seat's view relabels its OWN ids (`ai3_…` reads `ai_…`).

**2026-09-22 (after 0.23.0) — EDHREC cluster 115, [the modal
costs](milestones/edhrec-modal-costs.md).** "Escalate {G}" is an
`additionalCost` with a MANA atom (`ESCALATE_MANA_LINE_RE`, beside the tap
form); `additionalCastCosts` repeats it per mode beyond the first and
`additionalCastManaCost` folds it into the cast on both paths;
`validateAdditionalCastPayment` holds the modes to the tap escalate's rule;
`escalateManaCost(card)`/`spreeModalOf(card)` exported. Spree:
`groupModalClauses` turns "Spree" + "+ {cost} — effect" lines into a
`choose:'any'` modal with `spree:true, modeCosts:[…]` (the keyword line is
a casting property), each chosen mode adding its cost through the same
pipeline; the four-way "copy target instant spell, sorcery spell,
activated ability, or triggered ability" is a `targetedStackCopy` with all
three types; `modeTargetSpecs` yields `targetedCopySpec` for a copy mode; a
modal spell whose ONE chosen mode is a targeted stack copy resolves through
`resolveTargetedStackCopy` with that mode as its ability (resolution.js,
beside the ability entry); the change-target mode goes through
`changeTargetForItem` as before. `modalChoiceRange` caps a spree with
decision modes at ONE mode (classifyModal admits decision modes in a spree
on that basis) — casting both at once is the stated limitation. The table's
mode chooser notes the escalate/spree costs, gemini.js lists them, dummyAi
casts one mode of a costed modal. Fixed audit 971 → 973 buckets, 1,770 of
1,828 → 1,772 of 1,825 rows (the escalate and spree lines are properties;
spree's two costed lines are one modal row), 43 → 41 gap cards; presets and
the supplied corpus unchanged; no regressions. Suite 11,512 + 1 expected fail / 633 files. Driven in
the browser (`scripts/drive-modal-costs.mjs`, three scenes); a fresh
four-seat Practice pod passed in 83 s with zero stalls or refusals.
DRIVE TRAP: an any-target spell (Lightning Bolt) asks through the
zone-target session OR click-to-target — wait for either.

**2026-09-22 (after 0.23.0, later) — EDHREC cluster 114, [the half
choice](milestones/edhrec-split-halves.md).** A split card without
aftermath is cast as either half (CR 709.3): engine/splitFaces.js gains
`castableHalves(card, zone)` (an aftermath card's front from anywhere but a
graveyard and its aftermath half from one; either half of any other split
card), `needsHalfChoice`, and `castFaceOf(card, zone, chosen)` (the one
castable half, or the chosen of two, the front when none). The human gets a
split-face prompt (`SplitFaceModal`, `#btn-split-face-<i>` /
`#btn-split-face-cancel`) at `handlePlayerCastSpell`'s entry, the answer
riding the card back as `chosenHalf`; an engine seat names `castFace` on
CAST_SPELL — aiValidation refuses a half the card cannot be cast as from
there and swaps the face in before targets and cost, aiExecutor swaps it
after the lookup; the practice seat (dummyAi) expands each split card in
hand into one candidate per castable half and carries `castFace` in its
cast choices; gemini.js lists the halves of every split card in hand.
"Fuse" is a casting property (fuse itself is not offered). The audit's face
rows gain `by:'splitHalf'`. The fixed audit, presets and corpus are
UNCHANGED (971 / 1,770 of 1,828 / 43; Dusk // Dawn is the only split card
in any of them) — the gain is for arbitrary decklists. Suite 11,504 + 1
expected fail / 632 files. Driven in the browser
(`scripts/drive-split-halves.mjs`, three scenes: the question and Cancel,
Tear at an enchantment with the artifact refused, Battery's Elephant, an
engine seat naming the half); a fresh four-seat Practice pod passed in
79 s with zero stalls or refusals.

**2026-09-22 (after 0.23.0, later) — EDHREC cluster 113, [Dusk // Dawn's
aftermath half](milestones/edhrec-dusk-dawn.md).** A split card is cast as
ONE face (engine/splitFaces.js): `castFaceOf(card, zone)` swaps in Dusk
from the hand ({2}{W}{W}) or the aftermath half Dawn from the graveyard
({3}{W}{W}, `exileOnResolve`), the face carrying the physical card
underneath (`splitPhysical`) and `restoreSplitFace` putting the whole card
back at every filing off the stack (the resolving-card disposal's graveyard
and exile writes, the counter applier, MOVE_CARD from the stack). Both cast
paths swap at their entry (Tabletop `handlePlayerCastSpell`, aiExecutor
CAST_SPELL after the lookup). `graveyardCastOptions` gains
`printed-aftermath` (the face's cost, alternative, exiled afterwards,
`faceName`/`faceText` for the model's graveyard rows); "Aftermath" compiles
as a casting property; Dawn's return is `graveyardToHandAll` →
`RETURN_GRAVEYARD_TO_HAND` (withheld from the enactor). The audit's face
rows learn the aftermath access path (deck-source.mjs loads splitFaces).
Before this the card was cast as a nine-mana Dusk and Dawn was unreachable;
a split card WITHOUT aftermath is still cast as its front face for the
joined cost — the half choice is the next split-card step. Fixed audit 971
buckets (unchanged), 1,768 of 1,829 → 1,770 of 1,828 rows (the Aftermath
line is a property), 44 → 43 gap cards; presets and the supplied corpus
unchanged; no regressions. Suite 11,498 + 1 expected fail / 631 files. Driven in the browser
(`scripts/drive-dusk-dawn.mjs`, three scenes); a fresh four-seat Practice
pod passed in 143 s with zero stalls or refusals.

**2026-09-21 (after 0.23.0, later) — EDHREC cluster 112, [Breach and
Tempt](milestones/edhrec-breach-and-tempt.md).** Breach the Multiverse is
the mill-then-reanimate rung per player (`millThenReanimate {perPlayer,
types:['creature','planeswalker'], addTypes:['Phyrexian']}`,
engine/millReanimate.js): after the mill the caster takes one card from
each graveyard that holds a candidate — the human one graveyard at a time
through parked one-card choices (`millReanimate`, capture-eligible), an
engine seat the biggest mana value from each — under the caster's control,
then `ADD_PERMANENT_TYPES` stamps `permanentAddedTypes` (the field
effectiveTypeLine reads and a zone change clears) on every creature the
caster controls. Tempt with Discovery is its own rung
(engine/temptingOffer.js, `temptingOfferSearch`): engine opponents answer by
policy (accept when holding a land and not ahead of the caster on lands) and
search through SEARCH_LIBRARY_POLICY; a human caster gets ONE library-search
request for the offer plus one land per acceptance, opened after the engine
opponents have searched; a human opponent's may is an OPTIONAL search whose
after-search `searchPolicy` atom (the caster's extra land) is dropped when
the search is declined (`onlyIfSearched`, libraryEntry.js). Table fix: the
cards modal (ResolutionChoiceModal → CostChoiceModal) is keyed by the
question's candidates, because two same-kind card choices in a row kept the
first question's picks. Fixed audit 969 → 971 buckets, 1,766 → 1,768 of
1,829 rows, 46 → 44 gap cards; presets unchanged; the supplied corpus gains
Breach (289/310, 520/586); no regressions. Suite 11,489 + 1 expected fail / 630 files. Driven in the
browser (`scripts/drive-breach-and-tempt.mjs`); a fresh four-seat Practice
pod passed in 95 s with zero stalls or refusals.

**2026-09-21 (after 0.23.0, later) — EDHREC cluster 111, [vows and
ripples](milestones/edhrec-vows-and-ripples.md).** Promise of Loyalty's
"each player puts a vow counter on a creature they control and sacrifices
the rest" is the keep-sacrifice walk keeping one, with two riders on the
printed shape: the survivor gets the counter (`ADD_COUNTER`) and a lock on
attacking the caster keyed to that counter (`LOCK_ATTACKS_WHILE_COUNTERED`
→ `counterAttackLocks` on the creature, read by `canAttackSeat` only while
the counter is there, dropped with the counters on a zone change, saved and
loaded by the scenario harness, withheld from the enactor); the human's
modal is worded for the vow, an engine seat keeps its strongest, a lone
creature is simply vowed, and an answer that keeps nothing while creatures
stand is read by the policy. Ripples of Potential's "proliferate, then
choose any number of permanents you control that had a counter put on them
this way; those permanents phase out" rides the proliferate atom as a flag:
once the picks land, the same continuation parks a second `resolutionChoice`
(`phaseOutProliferated`, an instruction park, capture-eligible) over exactly
the chooser's own permanents that grew; an engine seat hides them all when
it proliferated in response to another seat's stack item and otherwise
leaves them. Fixed audit 967 → 969 buckets, 1,764 → 1,766 of 1,829 rows,
48 → 46 gap cards; presets and the supplied corpus (519/586) unchanged; no
regressions. Suite 11,477 + 1 expected fail / 629 files. Driven in the
browser (`scripts/drive-vows-and-ripples.mjs`, three scenes). Side fix
from the pod: the practice actor's per-window ask counter
(`practiceResponseAsksRef`, Tabletop.jsx) keyed its window by the ROUND
number, so a seat attacked in three seats' combats of one round passed its
fourth legitimate ask with a "refused 3 times" line the pod gate reads as a
refusal; the key now carries the active seat. A fresh four-seat Practice
pod passed in 132 s with zero stalls or refusals (an earlier run on
the unfixed key tripped that line twice and was otherwise clean).

**2026-09-21 (after 0.23.0, later) — EDHREC cluster 110, [the counters
leftovers](milestones/edhrec-counters-leftovers.md).** Forgotten Ancient's
"move any number of +1/+1 counters from this creature onto other creatures"
is a division session on the trigger — the divided-damage session with
counters as the currency (`dividedCounters` atom; the announcement offers
every other creature on any side, one slot per counter, no counters no
session; the division modal is worded for counters and lets the total fall
short, `validDamageDivision(..., {atMost})`; an engine seat moves every
counter onto its most valuable other creature; the rung moves each share,
capped by the live count, and a choice of none moves nothing). Elspeth,
Storm Slayer's "Those creatures gain flying until your next turn" is the
first grant that outlives the turn: `GRANT_UNTIL_NEXT_TURN` writes
`nextTurnGrants: [{keyword, seat, expiresAtTurn}]` on the card, read by
`hasKeyword`, dropped by the turn wrap once the recorded ordinal is reached
and by a zone change (freshOnEntry), saved and loaded by the scenario
harness, withheld from the enactor. Fixed audit 967 buckets (unchanged),
1,762 → 1,764 of 1,829 rows, 50 → 48 gap cards; presets unchanged; the
supplied corpus gains Forgotten Ancient's row (518 → 519/586); no
regressions. Suite 11,468 + 1 expected fail / 628 files. Driven in the
browser (`scripts/drive-counters-leftovers.mjs`); a fresh four-seat Practice
pod passed in 96 s with zero stalls or refusals.

**2026-09-21 (after 0.23.0) — EDHREC cluster 109, [the graveyard
family](milestones/edhrec-graveyard-family.md).** Life from the Loam's "up
to three target land cards" (the grouped graveyard return with one group per
card and DISTINCT objects: a taken card leaves the next slot, the engine seat
skips it, the validator refuses a repeat) and its Dredge 3 (a draw
replacement read from the graveyard by the draw loop: every draw parks the
offer under a new draw-park key, `dredgeDraw` — one option per dredge card,
then the draw; an engine seat dredges when the library can spare it and its
hand holds no land, a human answers the choice modal; taking it mills N and
returns the card, declining draws once without a second offer; the keyword
line compiles as a property so the spell's text stands), Agadeem's
Awakening (a graveyard X session on the cast flow — X paid first, then up to
X+1 creature cards of distinct mana values through the zone-target choice, an
engine seat at its largest affordable X one card per value; engine/
graveyardVariable.js is the one legality answer for the table, the
validator, the executor and the rung; "any number" of none is not a fizzle;
the any-number refusal no longer applies) and Conduit of Worlds (Emry's
cast window with two riders: no window for a seat that has cast a spell this
turn, a stamp live only while it still has not, and a SELF lock beside
Silence's table locks once the cast is made — `castLockThisTurn` entries
with `self:true` bind their own seat; "nonland permanent" is a type class
the pick and the rung read). Fixed audit 965 → 967 buckets, 1,759/1,830 →
1,762/1,829 rows (the dredge line is a property now), 53 → 50 gap cards;
presets and the supplied corpus unchanged; no regressions. Suite 11,455 + 1
expected fail / 627 files. Driven in the browser
(`scripts/drive-graveyard-family.mjs`); a fresh four-seat Practice pod passed
in 102 s with zero stalls or refusals. Not served: Dusk // Dawn's aftermath
face (no face-casting path), Breach the Multiverse, Tempt with Discovery.

**Release 0.23.0 — Tutor and Tally (2026-09-21).** This release adds EDHREC
clusters 107–108: [the shared searches](milestones/edhrec-shared-searches.md)
(Field of Ruin's search by every player, The World Tree's any number of God
cards, Wishclaw Talisman's counters and hand-over, Finale of Devastation's
library-or-graveyard pick with its threshold pump) and [the counters
family](milestones/edhrec-counters.md) (The Earth Crystal's distribution,
Midnight Clock's twelfth hour, Innkeeper's Talent's ward and level-gated
doubling, Terrasymbiosis's draw of that many). See the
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
counter movement, Elspeth's "until your next turn", the graveyard family
(Life from the Loam, Agadeem's Awakening, Dawn, Conduit of Worlds) are the
nearest — then expand toward arbitrary valid Commander decks. Neither support
milestone is complete.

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

**2026-09-21 (later) — EDHREC cluster 108, [the counters
family](milestones/edhrec-counters.md).** The Earth Crystal's "Distribute two
+1/+1 counters among one or two target creatures you control" (the target
count decides the split; an activated ability whose one spec allows several
targets now reaches the zone-target choice for the human and a list the
validator and executor check as a whole; the engine seat puts everything on
its most valuable creature), Midnight Clock's twelfth hour (counters of every
kind are an event now; the ordinal trigger fires on the placement that crosses
it; hand and graveyard shuffled into the library, seven drawn, the Clock
exiled), Innkeeper's Talent (level 2's ward for permanents with counters, a
live keyword grant; level 3's doubling keyed on the putter, every kind,
permanents of any controller and players, gated on the line's Class level —
the replacement layer had no level gate) and Terrasymbiosis (the observed
counters-placed trigger with the putter in its payload, "draw that many" from
the event's amount through the may-gate, "Do this only once each turn"
hoisted). Fixed audit 964 → 965 buckets, 1,754 → 1,759 of 1,830 rows,
57 → 53 gap cards; presets and the supplied corpus unchanged; no
regressions. Suite 11,434 + 1 expected fail / 626 files. Driven in the
browser (`scripts/drive-counters.mjs`); a fresh four-seat Practice pod passed
in 102 s with zero stalls or refusals. Left on the list: Forgotten Ancient's
counter movement onto several creatures, Elspeth's "until your next turn"
flying, Ripples of Potential, Promise of Loyalty.

**2026-09-21 — EDHREC cluster 107, [the shared
searches](milestones/edhrec-shared-searches.md).** Field of Ruin's "each
player searches" (the search atom addressed to every player; the rung walks
the live seats — a seat the engine answers for searches by policy through a
new mutation that rides the human's own search request as a pre-atom, after
the destruction, or resolves inline at a table with no human; the pick policy
now lives in one module the rung and the applier share), The World Tree's
"any number of God cards" (a count the parser keeps; the human's slot sized
to the library's legal cards, the engine seat takes every one; God joins the
tutor vocabulary), Wishclaw Talisman (the entry seeder's name guard compared
"wish" to "Wishclaw" as a prefix and refused the three counters; "An opponent
gains control of this artifact" is an after-search effect whose opponent is
the controller's choice, settled before the search through the rung's parked
player choice, the weakest opponent for an engine seat) and Finale of
Devastation (the mana-value cap now ends at "and"; the graveyard is a second
pool — offered beside the library in the picker, badged, and lifted out by
the completion; the threshold pump is the spell's X gated on ten and rides
after the search so the fetched creature is pumped). Last March of the Ents'
row was served and scored dead (report fix). Fixed audit 962 → 964 buckets,
1,748 → 1,754 of 1,830 rows, 62 → 57 gap cards; presets and the supplied
corpus unchanged; no regressions. Suite 11,418 + 1 expected fail / 625 files.
Driven in the browser (`scripts/drive-shared-searches.mjs`); a fresh
four-seat Practice pod passed in 115 s with zero stalls or refusals.

**2026-09-20 (later) — EDHREC clusters 105 and 106.**
[Cluster 105](milestones/edhrec-removal-riders.md), the removal riders: Tear
Asunder's kicked target (the exile atom folds its "If this spell was kicked,
… instead" target; the spell target spec reads the cast card's `isKicked`; the
human's kicker question is asked for every printed Kicker line, before
targets, with the card's own cost and kicked sentence) and Sundering
Eruption's "creatures without flying can't block this turn" (a table-wide
`cantBlock` grant that skips the keyword, carried by the search rung as a
rider beside the removal riders). [Cluster 106](milestones/edhrec-hand-and-diamond.md),
the hand as the resource: Last March of the Ents (the toughness-sized draw,
then any number of creature cards from the drawn hand — a draw-then-put
shape on the put rung, the draw riding a human's pick as its pre-atoms) and
Lion's Eye Diamond ("Activate only as an instant" compiles as a timing line
that restricts nothing). Fixed audit 958 → 962 buckets,
1,745 → 1,748 of 1,830 rows, 65 → 62 gap cards; presets and the
supplied corpus unchanged; no regressions.

**2026-09-20 — from the first 0.21.0 games: the manual tap of a dual land in
the packaged app (the colour choice was a `window.prompt`, which Electron does
not implement — it now goes through the mana-colour modal), and EDHREC cluster
104, [cumulative upkeep](milestones/edhrec-cumulative-upkeep.md) (Mystic
Remora's age counters and priced bill on echo's upkeep-payment rung; Glacial
Chasm's life form; a seat the engine answers for pays {1} and {2} and lets a
Remora go at {3}). The audit is unchanged at 958 / 1,745 of 1,830 / 65 — the
Remora row was already credited before it worked.**

**2026-09-19 (after 0.21.0) — two reports from the first 0.21.0 games.**
(1) *A free AI Studio key at a four-seat table.* The capture: one 503
UNAVAILABLE ("high demand", Google's overload) and then six 429
RESOURCE_EXHAUSTED replies in 25 s, every one retried after `llmFetch`'s fixed
2 s pause and every retry a second 429 — the retry spent quota inside the very
window it was waiting out — and the 300-character error message cut Google's
body exactly before "Quota exceeded for metric: …, limit: N". Now `llmFetch`
reads the provider's own wait (`retryDelayMs`: the Retry-After header, a
Google `RetryInfo.retryDelay`, an OpenRouter `X-RateLimit-Reset`, or a "retry
in 23.5s" phrase), waits it out under a 30 s cap, and does not retry at all
above the cap (a per-day quota asks for hours); every choice is an `ai-retry`
capture entry (`waitMs`/`askedMs`/`retried`). A non-2xx reply's error carries
`status` and a redacted, 2,000-character `body` (`redactSecrets`: a `?key=`
query, a Google key, a provider key, a bearer token), and the `ai-error`
capture entry keeps both. The rate-limit copy names the fix for a Gemini key
(three AI seats need billing on the key's project, or Gemini through
OpenRouter); the README and the wizard no longer promise that the free tier
"easily covers casual play" — it covers a one-on-one game.
`rate-limit-retry-delay.test.js`. (2) *"Which spell on the stack is targeting
what."* `engine/stackTargets.js` (`stackTargetsOf`) is the one read of a stack
item's targets — `targetCardIds`, `targetGroups`, `targetCardId`; another
stack object, a seat, a permanent on ANY seat's battlefield, a card in a
graveyard/exile/hand, or gone — and `StackTargetLines.jsx` is the third
overlay beside `BlockAssignmentLines`/`AttackLines`: one arrow per target from
the cascade item (`data-cm-stack-item`) to the permanent (`data-cm-card`, with
a dashed ring), the seat (`data-cm-seat`) or the other stack object (an arc
over the cascade), in the caster's colour, at any table size; hovering a
cascade item dims the others' arrows. The cascade strip reads the same helper
(it used to search only the human's and the first AI's battlefield, so a spell
at a pod seat's permanent named nothing). Driven in the browser: Feed the
Swarm → Dauthi Horror (red, Chandra's accent, ring), Counterspell → Feed the
Swarm (cyan arc, "Counters"). `stack-targets.test.js`,
`stack-target-lines-source.test.js`. NOT done, reported in the same game:
**cumulative upkeep is not implemented at all** — Mystic Remora's tax on
opponents' spells is served (triggers.js), but no seat is ever asked to pay
{1} per age counter or sacrifice; Elspeth kept hers for free. That is the next
mechanic to serve if the user wants it.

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

**Release 0.20.0 — Chain and Iteration (2026-09-18).** Tagged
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

**Release 0.19.0 — Rally and Ruin (2026-09-18).** Tagged v0.19.0 from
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

**EDHREC completion work in progress, 2026-09-12:** forty-five further clusters cover
[search completion](milestones/edhrec-search-finish.md),
[combat pumps and keyword grants](milestones/edhrec-pump-grants.md),
[ritual mana](milestones/edhrec-ritual-mana.md),
[mass graveyard returns](milestones/edhrec-mass-return.md),
[token creation and sacrifice observers](milestones/edhrec-token-sacrifice.md),
[targeted recursion](milestones/edhrec-targeted-recursion.md),
[Storm](milestones/edhrec-storm.md),
[casting discounts](milestones/edhrec-cost-completion.md),
[counter growth](milestones/edhrec-counter-growth.md),
[targeted protection](milestones/edhrec-targeted-protection.md),
[sacrifice choices](milestones/edhrec-sacrifice-choices.md),
[Graft and Evolve](milestones/edhrec-graft-evolve.md),
[land activations](milestones/edhrec-land-activations.md),
[conditional board triggers](milestones/edhrec-board-conditions.md),
[resolution-time power effects](milestones/edhrec-power-effects.md),
[power restrictions and trigger doubling](milestones/edhrec-power-statics.md),
[draw-step and land-play observers](milestones/edhrec-land-play-draw.md),
[combat prevention](milestones/edhrec-combat-prevention.md),
[Inkshield](milestones/inkshield.md),
[draw limits](milestones/edhrec-draw-limits.md),
[creature-type triggers and prowess](milestones/edhrec-type-triggers.md),
[exalted](milestones/edhrec-exalted.md),
[counter replacements](milestones/edhrec-counter-replacements.md),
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
The audit now includes back-face access and effects. The fixed top-1000 audit has 1,648/1,836 served effect rows, with 149 cards
still carrying gaps. Current suite: 10,348 passing tests and one expected failure;
lint/build pass with standing warnings. The latest 125-second Practice pod has a clean full log. The
[Vengeful Ancestor](milestones/vengeful-ancestor-targets.md) and
[Nissa's Pilgrimage](milestones/pod-spell-mastery.md) fallbacks have tested fixes.
The user authorized the 0.15.0 release at this checkpoint; remaining clusters continue afterward.

**Additional development checkpoint 2026-09-12:**
[per-opponent model selection](milestones/per-seat-ai-models.md). Every AI seat
can use its own model and connection, with local discovery, optional testing,
model labels, persistent settings and separate connection health. Browser
verification covered four models across two HTTP backends and addressed chat.
Current validation: 9,280 tests pass plus one expected failure; lint/build
pass with standing warnings. The published release remains 0.14.0.

**Development checkpoint 2026-09-12:** [untap observers, death clauses, themes
and the human planeswalker profile](milestones/playtest-orb-profile-themes.md).
The reported Mesmeric Orb and Meathook Massacre interactions have full
four-seat regressions. Appearance & profile is available from setup and during
play. Validation: 9,262 tests plus one expected failure; lint/build and a fresh
65-second Practice pod pass. The published release remains 0.14.0.

**As of 2026-09-11 · release checkpoint 0.14.0 — The Top Thousand**

See [the release milestone](milestones/the-top-thousand-0140.md) for the combined scope and validation:
thirteen working checkpoints over the cached EDHREC top 1,000, each a shared mechanism read off
printed text. The 0.13.0 record follows.

**Release checkpoint 0.13.0 — Out of the Tombs (2026-09-11).**
See [its milestone](milestones/out-of-the-tombs-0130.md): four working checkpoints on supplied deck D
and a first pass over the cached EDHREC top 1,000. The 0.12.0 record follows.

**Release checkpoint 0.12.0 — Commander Choices and Convoke (2026-09-09).**
See [its milestone](milestones/commander-choices-convoke-0120.md).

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

The current work adds shared additional-cost choices and Dusk Mangler's complete
printed casting/entry sequence. Casting requires one legal sacrifice, discard,
or life payment. Its separate entry trigger collects simultaneous opponent
sacrifices, then hidden simultaneous discards, then life loss; impossible steps
do not cancel the others. Human and Practice paths, source departure, copies,
countering, JSON, seat views and final trigger ordering have engine coverage.
Deaths caused by losing a sacrificed creature's toughness bonus also stack
their triggers after payment, preserving a separate response window.
Multi-creature sacrifice costs move the selected creatures together so dying
observers see each other; ownership and commander recovery are preserved.
Bitter Triumph now pays its discard-or-three-life additional cost and announces
a creature or planeswalker target through the same infrastructure. Eighteen
behavior tests and six additional parser admission tests cover this extension.
The human browser exposed a legacy picker rejecting planeswalkers; the picker
now uses the shared additional-cost target specification. All 14 new human
browser scenarios pass, including keyboard and mana cancellation, and a
two-creature sacrifice cost followed by human trigger ordering.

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

The full suite passes **8,401 tests plus one expected failure across 443 files**,
adding 1,699 tests since 0.11.4. Lint has no errors and two standing warnings;
the production build and all three real coverage JSON gates pass. The final
browser total is 483 scenarios. Earlier checkpoints also verified four combat-damage distribution regressions, twelve Bag, eleven Lorcan and nine Haunted One cases. Earlier checkpoints verified 61 checks for Background commanders, Haunted One, undying, Revoker naming, Phyrexian payments and exact captures. The final four-seat Practice pod passes in 88 seconds
with zero stalls and zero validator refusal lines; all driver and chat-audit
criteria pass with `--max-rejections 0`.
The chat audit covers 11 turns with 170 logged lines and observes both reply caps.
All ten Suspend browser regressions pass against the current shared graveyard
and casting paths. The nine Psionic Ritual browser cases passed at the preceding checkpoint.
The application version is 0.12.0. Publication evidence is recorded in the release milestone.

Practice now plays a land and replans from its actual entry state, fixing casts
that incorrectly spent mana from a newly tapped or returned land. Seventeen
regressions cover land planning and Key to the City's discard interaction.
The driver now counts blocked validator actions in its rejection gate.
Diagnostic Scryfall caching recognizes explicitly requested card-face names;
eight mocked-network tests verify cache reuse without live API calls.
The app's Scryfall endpoints share a paced queue and rate-limit cooldowns,
reuse pending named lookups, bound retries, and time out stalled response bodies.
Rate-limited batches use local fallback without issuing per-card requests.
Twenty-two mocked-network tests cover concurrent endpoints, a 160-card cold
load, caching, retry/cooldown behavior, local fallback, and stalled responses.

The current audit has 5 cards with classified precon gaps. Public coverage is
533/553 cards and 964/998 rows for the seven presets, and 777/1000 cards and
1376/1775 rows for the top 1000. The baseline differences concern Dusk Mangler, Phyrexian Revoker, Collective Effort, Dead Man's Chest, Spellskite, Aboleth Spawn, Haunted One, Grell Philosopher, Psionic Ritual, Nihilith, Phthisis, Lorcan, Bag of Devouring, Share the Spoils and Berserker's Frenzy,
plus exclusions for additional costs, Suspend costs, Frenzy timing and Background deck-construction properties;
there are no card regressions; Convoke effect-row exclusions are described above. The complete corpus measures
**276/310 cards and 481/576 ability rows** in both the 0.11.4 baseline and current
tree, with no per-card or per-ability differences. The full comparison ran
offline after fetching and caching the two missing records.
The user permits Scryfall API lookups as needed, with coordinated request pacing,
cache reuse, batching where practical, and `Retry-After`/rate-limit backoff.

## Previous released checkpoint: 0.11.4 "Commander Stack and Exploit"

All seven included Equipment now use the ordinary activation stack, with
announced targets, paid costs, response windows and identity checks. Attachments
remain until resolution; equipping the same host does not renew its timestamp.
Skullclamp's death draw uses a separate, counterable stack trigger.

Overcharged Amalgam has separate exploit and counter triggers. Players choose
whether and what to sacrifice as exploit resolves, then announce a stack target.
Self-sacrifice, source departure/control/ability loss, copies, trigger multipliers,
JSON and all seat views are covered. Human and Practice flash casts have no
premature spell target; Practice can respond to activated and triggered abilities.

Grouped lands show a slight card fan and a readable count. The reported missing
land was still present: identical untapped Swamps had regrouped. A Return to
Nature response fix prevents its graveyard mode from targeting an attacker.

This adds 84 behavior tests and 13 human browser scenarios since 0.11.3.
Release totals are 6,702 passing tests plus one expected failure and 218 browser
scenarios. The corrected full four-seat Practice game passed in 121 seconds with
zero stalls and validator refusal lines; all chat-audit criteria passed.
The release retains Mana Drain and the earlier Commander mechanics. See
[the release milestone](milestones/commander-stack-exploit-0114.md) and
[PRECON_SUPPORT.md](PRECON_SUPPORT.md) for behavior and remaining limitations.
Full printed support for the five official decks remains incomplete.

This document is the standing snapshot. It records what the app genuinely does,
what it only appears to do, and where the distance to the stated goal — an
Arena-quality experience with arbitrary Commander decks, including multiplayer
pods — lies. Current gates are identified above; release evidence below retains
its original scope. **Keep it current at each milestone rather than re-deriving it.**

---

## 0. Anonymity is a project constraint, not a preference

This project is developed anonymously at `gitgud.io/PunishedChuckle/ChuckleMagic`.
Real names, email addresses, the previous GitHub account, home-directory paths,
personal deck provenance, local-rig fingerprints and links back to the old
repository must not enter any tracked file, commit message, or commit identity.
**`docs/NEXT_SESSION.md` §0a is the operative checklist — read it before your
first commit.**

The rule that keeps the docs usable while satisfying this: a card NAME is
engineering content and stays; a sentence saying whose DECK it is, is
provenance and goes.

---

## 1. Health check

| Gate | Result |
|---|---|
| `npm test` | **8,401 passed + 1 expected failure, 443 files**, adding 1,699 tests since 0.11.4. Fifteen cache-dependent tests may skip without the ignored Scryfall cache. |
| `npm run lint` | **0 errors, 2 standing hooks warnings.** |
| `npm run build` | **Clean production build**; the existing bundle-size advisory remains. |
| `coverage-report` (merged playtest decks A–D) | **276/310 cards · 481/576 ability rows**, measured with `--merge`; the complete offline baseline/current comparison has no per-card or per-ability differences. All required records are cached. |
| `coverage-report --presets` (seven included decks) | **533/553 cards · 964/998 ability rows** in the working tree; no card regressions against 0.11.4; cost-property exclusions are documented above. |
| `coverage-report --top 1000` | **777/1000 cards · 1376/1775 ability rows** in the working tree; no card regressions against 0.11.4; cost-property exclusions are documented above. Additional-cost and Background deck-construction rows are excluded from effect totals. |
| Coverage snapshot verification | **PASS for all three real JSON reports**: merged corpus, presets, and top 1000. |
| Five official precon audit | **5 cards with classified gaps** among 353 unique cards. Planar Portal 140/140 rows, Draconic Rage 155/155, Lorehold Legacies 150/150, Mind Flayarrrs 151/151, Forces of the Imperium 149/157. Classification does not certify full printed behavior. |
| Human browser checks | **483 completed scenarios**, adding 265 since 0.11.4; fifteen new checks cover Convoke payments, commander tax, Chord searches, countering, capture and Resume match. |
| Four-seat practice pod | **PASS in 88 seconds**, zero stalls and validator refusal lines with `--max-rejections 0`; all driver and chat-audit criteria held. |
| Published releases | The tag history has gaps where a milestone shipped inside the next release rather than its own (W8 is the example — it landed in 0.7.9, so there is no 0.7.8). A version number missing from the tags is not necessarily a version that was skipped. |

> **THIS TABLE WENT TWO RELEASES STALE and nobody noticed until 0.7.12 measured
> it.** It read "As of 2026-08-28 · shipped version 0.7.9" with a suite of
> 2345/173 while `package.json` said 0.7.11 and the real suite was 2416+1/176.
> The coverage tables below were fine; only this one rotted. That is the third
> time a row of this table has been wrong (see the 0.7.6 and 0.3.1 notes below),
> and the pattern is always the same — it is written from what the last session
> remembers rather than from a run. **Re-measure it at every tag.**
>
> **It nearly went stale a fourth time at 0.9.2.** The wave-4 chore commit
> bumped `package.json` to 0.9.2 and wrote §2ar, but left this row reading
> the 0.9.1 numbers (4358 / 275) and the document header reading "shipped
> version 0.7.19". A completeness critic caught it before the tag, not after.
> The lesson has not changed: the version bump and this row are ONE job.
> Whoever writes the `chore: <version>` commit re-measures every row in it.

**Release gotcha:** electron-builder leaves a release as a **draft** on every
host it can publish to, so a "finished" build is invisible until it is
explicitly published. And most hosts order releases by PUBLISH DATE, not
version, so publishing an older tag last steals the *latest* marker from the
newest one. Whatever pipeline this project ends up on, check both.

> **The 0.7.6 row of this table was also wrong** — it recorded 2213 / 156,
> and `v0.7.6` checked out into a clean worktree actually runs **2224 passed
> + 1 expected fail / 157 files**. The figure was written before the last
> 0.7.6 commit and never re-measured. Same lesson as the 0.3.1 entry below,
> and the reason 0.7.7's delta above was computed against a checkout of the
> tag rather than against this table.

> **The 0.3.1 snapshot's "572 passed / 35 files" was wrong** — vitest was
> collecting 5 stale test files (88 tests) out of a stray agent worktree,
> a 0.1-era checkout, exactly as eslint was linting it. Removing the worktree
> dropped the count to its true value. The real 0.3.1 baseline was **484 / 30
> files**. Nothing was lost; 34 test files on disk, 34 collected. Anything in
> `.claude/` is now ignored by both tools.

**Standing housekeeping debt: none.** Both long-running items closed in 0.3.2 —
`framer-motion` removed, and the stray agent worktree deleted
after its one uncommitted change was confirmed superseded (it was drafting the
AI-turn auto-resolve effect that `main` now implements in unified form at
`Tabletop.jsx:551`, complete with the load-bearing `isAiExecuting` note). The
eslint ignore on `.claude` stays as a guard for future worktrees.

---

## 1a. Coverage — the number this project now steers by

`npm run deck-report -- <deck.txt> …` measures how much of a real deck the
engine can read (`docs/DECK_REPORT.md`). 0.3.1 was the first release scoped
from it. Against two of the user's playtest decks:

| | 0.3.0 | 0.3.1 | 0.3.2 |
|---|---|---|---|
| deck A readable | 57.8% | 62.3% | 61.3% |
| deck B readable | 57.6% | 64.7% | 62.9% |
| deck A **silent** | 29 | 19 | **20** |
| deck B **silent** | 29 | 20 | **21** |

*Silent* = no registry entry and nothing compiled, so the card does nothing at
all in Practice Mode and is nondeterministic with an LLM.

**0.3.2 made these slightly WORSE on purpose, and that is the pass condition.**
Tightening the `wipe` template so it stops claiming filters `DESTROY_ALL`
cannot express moved one card per deck out of "readable" — Ruinous Ultimatum
among them, which had been counted as readable while doing literally nothing.
Refusing to over-claim always looks like a regression in this table.

**Which is exactly why `deck-report` alone can no longer be the yardstick.**
Use `npm run coverage-report` (0.3.3 U1) for release scoping: it asks whether a
rung will actually *execute* a card, so honesty scores as a gain rather than a
loss.

| executable | 0.3.2 | 0.3.3 |
|---|---|---|
| deck A | 70/87 (80.5%) | **72/87 (82.8%)** |
| deck B | 74/100 (74.0%) | **76/100 (76.0%)** |
| preset Elvish | 64/78 | **65/78** |
| preset Simic | 53/78 | **55/78** |
| **instants/sorceries executing** | **0** | **3** (decks) / **5** (presets) |

**But what "readable" MEANS changed in 0.3.2, and this is the important
entry in this section.** Until then the compiled rung was reachable only for
activated and triggered abilities: `resolution.js` had no branch for compiled
*spell* text, so an instant or sorcery the compiler read perfectly still went
to the LLM, and in Practice Mode fell through to the standard cleanup and did
nothing. The report was describing what the **parser** understood, not what the
**engine** did. 0.3.2 T3 added the missing rung. Historical readable % for
instants and sorceries before 0.3.2 should be read with that in mind.

**0.6.2 G6 added a SECOND number: per-ABILITY coverage.** `coverage-report`
prints both now, and the ability number is the one to steer by — a card counts
once even when half of it is dead, which flattered four of the five 0.6.2
milestones. The two HOUSE decks have the widest gap between the two numbers
(−6.8 and −7.8 points) precisely because they were tuned against the card
metric for five releases. The report also lists HALF-WORKING cards per deck,
which is a better roadmap than any bucket count.

**Re-measure before and after any coverage work.** A milestone that doesn't move
these was mis-scoped *unless it is structural and says so up front*. The
remaining silent cards are concentrated in modal spells, type-changing and
replacement effects, all of which are 0.4.0 structural work rather than
templates.

**The recurring trap, hit four times in 0.3.1 and twice more in 0.3.2:** the
report over-counts whenever it doesn't know which rung owns a clause. Registry
entries, bare keyword lines, `landEntry.js` special lands, and `statics.js`
cost modifiers each had to be taught; then 0.3.2 found a whole missing rung
(above) and a template claiming a clause it could not execute (the `wipe`
filter, below). Before treating something as a gap, check whether another rung
already claims it — and before trusting "readable", check that some rung can
actually *run* it.

## 2. What 0.3.0 changed

0.3.0 ("Ability Compiler") stopped implementing *cards* and started implementing
*card text*. Plan: `docs/milestones/ability-compiler-030.md`.

| Milestone | What it did |
|---|---|
| **R1** | `src/engine/abilities.js` — compiles oracle text into a cost → effect IR |
| **R2** | Player activation through the IR; `src/engine/abilityCosts.js` |
| **R3** | `ACTIVATE_ABILITY` for the AI; IR effects wired into resolution |
| **R4** | Compiled triggered abilities; `src/engine/abilityTriggers.js` |
| **R5** | Planeswalkers; `src/engine/planeswalkers.js` |

## 2a. What 0.3.1 changed

0.3.1 ("Deck Truth") was scoped from measurement on real decks rather than
intuition. Plan: `docs/milestones/deck-truth-031.md`.

| Milestone | What it did |
|---|---|
| **S1** | Oracle-wording drift: tapped/check lands, triome mana, `verify-oracle` in CI |
| **S2** | Moxfield import fails honestly; decklist parser extracted and hardened |
| **S3** | Graveyard recursion — to battlefield and to hand |
| **S4** | Cost adjustment layer; keyword-only grants |
| **S5** | Filtered wipes; blink |
| **S6** | Land ramp; compiler learns statics owns cost modifiers |

### Shipped bugs it fixed

| Bug | Effect |
|---|---|
| `landEntry.js` matched only the pre-2024 wording | **Triomes and check lands entered UNTAPPED** in every online game |
| Mana clauses split on `or` only | **A triome tapped for TWO mana** — free mana for both sides, every game |
| `isCheckLand` required "you control" | "unless you **have** two or more opponents" lands entered untapped |
| Decklist parser | Silently dropped **23 of 200 cards** from real Moxfield exports |
| `reanimate` registry patterns | **Reanimate did not match its own entry** ("from *a* graveyard") |
| A literal NUL byte in `abilities.js` | Made the file read as binary to grep and every text tool (shipped in 0.3.0) |

Cut from S5 and still open: Fabricate and Overload, both 2-card shapes needing
their own choice UI.

## 2b. What 0.3.2 changed

0.3.2 ("Ownership") is the twice-deferred R6 + R7 and nothing else. Plan:
`docs/milestones/ownership-032.md`. Structural, not coverage — see §1a.

| Milestone | What it did |
|---|---|
| **T1** | `src/engine/ownership.js`; `owner` stamped at the four card-minting sites |
| **T2** | CR 400.3 — a card leaving play goes to its **owner's** zone, at every site |
| **T3** | `GAIN_CONTROL` + reversion sweeps; the two printed control shapes; **the missing compiled-spell rung** |
| **T4** | `src/engine/aiExecutor.js` — the AI's eight verbs extracted from `Tabletop.jsx` (5853 → 5521 lines) |

### Shipped bugs it fixed

| Bug | Effect |
|---|---|
| Ownership was inferred from the array a card sat in | A permanent that changed control and died went to the **wrong graveyard** — permanently out of its owner's deck, and reanimatable by the thief. Latent until T3 made control change possible, but the same line also meant every "return to its **owner's** hand" in the compiler meant *controller's* |
| `resolution.js` had no compiled-spell rung | Every instant/sorcery the compiler read **still went to the LLM**, and did **nothing** in Practice Mode. See §1a — this is why the coverage metric overstated instants and sorceries |
| `progressPhase` clobbered its own end-of-turn cleanup | The combat-reset and untap branches read `state` (the untouched input) and assigned over `updatedState`. **Until-end-of-turn buffs granted to a player's own creatures during their opponent's turn never wore off** |
| The `wipe` template accepted any trailing text as a type | `DESTROY_ALL` got a filter matching nothing while the spell reported as resolved. **Ruinous Ultimatum was a confident no-op** — the exact failure the ladder's governing principle exists to prevent |

### The ladder, which is now the shape of the whole engine

Every resolution path follows the same three rungs, and they were all built
before 0.3.0 — the release's work was inserting a middle rung everywhere:

```
named registry (exact overrides)  →  compiled from oracle text  →  LLM enactor
```

- Stack resolution: `engine/resolution.js`
- Triggered abilities: `engine/events.js` (all three listener modes)
- Continuous effects: `engine/statics.js` (no enactor rung — see §4)

**The governing principle, stated once so it isn't relitigated:** *silence is the
safe answer.* Anything the compiler cannot read faithfully produces **no** result
and falls through to the next rung. A confident wrong answer is worse than
delegating. §3 lists where that principle earned its keep.

---

## 2c. What 0.3.3 changed

0.3.3 ("Spells") filled the compiled-spell rung 0.3.2 built and left empty.
Plan: `docs/milestones/spells-033.md`.

| Milestone | What it did |
|---|---|
| **U1** | `npm run coverage-report` — measures what the engine EXECUTES, not what the parser reads |
| **U2** | Discard + the swallowed-remainder bug class |
| **U2b** | Additional cast costs; predefined artifact tokens (Treasure/Clue/Food) |
| **U3** | Counterspells, generalised beyond the registry's four named entries |
| **U4** | Conditionals — optional effects and board predicates |

### Shipped bugs it fixed

| Bug | Effect |
|---|---|
| Templates were anchored at the start of a sentence, not the end | **A template matched a prefix and the rest of the sentence vanished.** ~20 cards: Cloudblazer lost its draw, Archon of Cruelty half its ETB, Sign in Blood drew two cards while nobody paid the life |
| The counterspell registry entry was name-matched to four cards | **Negate and every other counter ever printed did nothing.** `COUNTER_STACK_ITEM` also ignored "can't be countered" entirely |
| vitest collected `.claude/worktrees` | The documented 0.3.1 baseline of "572 / 35 files" was really **484 / 30** plus 88 stale tests from a 0.1-era checkout |

### The rule this release is built on

**A template must not claim a clause it cannot execute** — and its corollary,
found twice more here: a clause that is *deliberately doing nothing* must be
distinguishable from one we could not read. A known-false conditional emits an
explicit log line, because emitting nothing leaves zero mutations, which every
rung reads as "fall through to the enactor" — and the enactor would then do the
thing the condition just forbade.

## 2d. What 0.3.4 changed

0.3.4 ("Executable") is the first release scoped entirely from the play-rate
corpus. Plan: `docs/milestones/executable-034.md`.

| Milestone | What it did |
|---|---|
| **V1** | Tutors and library search — a request-shaped rung reusing the library modal |
| **V2** | Ritual mana (`ADD_MANA`) + alternative "pitch" casting costs |
| **V3** | Counters whose riders name the **countered spell's** controller |
| **V4** | Mass grants/pumps, exile-all wipes, and modal spells |
| **V5** | Protection, graveyard exile, variable draw |

Plus a three-bug fix to the OpenRouter setup flow that was blocking real play.

### Shipped bugs it fixed

| Bug | Effect |
|---|---|
| A `search` atom emits nothing, and the spell rung claimed the card anyway | **Vampiric Tutor paid 2 life and never searched.** A search atom is serviceable only by the search rung; if that rung declines, nobody may |
| `GRANT_TEMP` set arbitrary flags; cleanup deleted a hardcoded list | **A granted `flying` or `double strike` never wore off** |
| `classifyClause` did not tell an anthem from a pump | `STATIC_RE` matched "creatures you control get/gain" either way, so **"until end of turn" modes compiled to an empty static and did nothing** |
| Indestructible survived an *exile* wipe | Which is exactly why Farewell is played over a Wrath |
| `COUNTER_STACK_ITEM` ignored "can't be countered" | Counters hit things they legally could not |
| Connection test sent `max_tokens: 20` | A **reasoning model spends that on reasoning**, returning `content: null`. The test could never pass, and Save was gated on it — so **an OpenRouter key could never be saved** |
| "Change Provider" called `clearAiConfig()` first | **Destroyed a saved key without asking**, just for opening settings |

### The two habits this release earned

1. **When adding a rung that resolves by asking the UI, teach
   `coverage-report` in the same commit.** It happened twice — the search rung
   (V1) and the modal rung (V4) both scored zero until the report learned about
   them, making each milestone look like it moved nothing.
2. **Measure the cluster before building for it.** Four milestones were
   re-scoped by measuring first: tutors were 9 cards not 6 (22 were already
   covered), modal was blocked by its *modes* not its UI, delayed triggers were
   ~1 card against modal's 7, and a "~12-clause bucket" was `landEntry.js`'s
   already.

## 2e. What 0.4.0 changed

0.4.0 ("Priority") is the first release that taught the engine **no new cards
at all**. Plan: `docs/milestones/priority-040.md`. It is scoped from a different question:
not *can the engine read this card?* but *can the side holding it ever cast
it?* For 40 of the 111 non-land cards in the top 200 — every instant — the
answer was no.

| Milestone | What it did |
|---|---|
| **W1** | Real combat steps; `src/engine/phases.js` owns the turn structure |
| **W2** | `src/engine/priority.js` — the CR 117 machine, plus `canRespond` |
| **W3** | `src/engine/stops.js`; the priority loop replaces auto-resolve |
| **W4** | The AI holds priority; "Ask AI to Respond" retired |
| **W5** | `src/engine/manaHold.js` — the AI holds up mana on its own initiative |

### Shipped bugs it fixed

| Bug | Effect |
|---|---|
| `ACTIVATE_ABILITY` was missing from `KNOWN_ACTION_TYPES` | It is in the prompt, has a schema entry, and is fully validated — but `queryGeminiAi` **dropped every one the model returned** before the validator saw it. 0.3.0 R3's headline was "the AI can use its own board"; with a connected provider it never could. Practice Mode was unaffected (it returns before the filter), which is exactly why driving practice games never caught it |
| The AI's `PASS_PHASE` read `gameStateRef` to check the stack | The documented `shouldPause` race means that ref is stale, so **the phase advanced straight past a spell the AI had just cast**. An AI Brainstorm cast in main2 resolved during the PLAYER'S main phase the following turn. Auto-resolve papered over it by resolving on a timer regardless of phase |
| `executeAiActionList` parks its queue on a non-empty stack | Correct on the AI's own turn, fatal for a **response**: it parked forever on the very spell it was answering. The log said "AI responds!" and nothing happened |
| The practice actor cast instants at sorcery speed | It fired every Counterspell it drew into an empty stack — four in a row, each "resolves, but there was no spell to counter." A response policy is unreachable if the actor throws the cards away first |
| `hasTurnBasedAction` checked the stack in the main-phase branch only | **The 0.4.0 deadlock, from a reported game.** The AI cast Lightning Greaves in its own declare-attackers step, so its turn-based window stayed open with a spell on the stack: the priority loop deferred to the action queue, and the queue was parked waiting for the stack to drain. Neither moved. The same shape froze declare-blockers for whoever was being attacked — which means **a player casting a combat trick during the AI's attack step hung the game**, the flagship window of the release |
| Nothing checked WHEN the AI cast | The queue is asynchronous, so a decision about main1 arrives seconds later in whatever step the game has walked into and is executed there. That is how a sorcery-speed Lightning Greaves came to be cast during combat. `validateAiAction` now enforces CR 307.1 for the AI, as the UI already did for the player |
| **A pre-floated mana source was spent twice** | Older than 0.4.0 and it minted mana for *both* sides. Tapping a source floats its mana and tags the card (`floatingFrom`) so the solver can re-read a floated `{C}` as `{B}`; the reservation removed that mana from the anonymous pool during the **search** and nothing removed it from the pool on **payment**. So a tapped land paid for a spell and its floating mana survived to pay for the next one. Reported game: the AI floated `{U}{G}` off its only two lands, cast Explore for `{1}{G}` "tapping" those same two lands, and still had `{U}{G}` for Growth Spiral. **Two lands, four mana.** The AI hit it because it taps as separate actions before casting; a player who taps lands by hand before casting hit it identically |
| The AI was re-asked for a decision in a window it had just passed | The queue ending in `PASS_PHASE` immediately re-armed the phase-automation effect — same step, queue empty, not executing — costing a redundant model round-trip per phase and producing exactly the stale answer above. It now triggers only while the AI holds priority with an empty stack |

### The two rules this release added

1. **A turn-based decision is not a response.** `canRespond` answers
   "instant-speed play?", and a land drop is not one. Gating auto-pass on it
   alone passes straight through the player's own main phase and their own
   declare-attackers step — the game plays itself and nobody ever acts.
   `hasTurnBasedAction` names the three windows that are exempt — **all three
   only while the stack is empty.** A turn-based action is what you do when
   nothing is resolving; the moment an object is on the stack, the same window
   is a response window and belongs to the priority loop. Getting that
   qualifier onto the main phase but not onto combat cost the release its
   worst deadlock (above).
2. **The action queue owns the AI's own turn.** The priority loop auto-passing
   the AI's main phase RACES `triggerAiDecision` and wins, skipping the AI's
   turn entirely — non-deterministically, depending on which timer lands
   first. The loop defers; the queue ends with a proper priority pass. The
   corollary, learned the hard way: **the queue must be triggered on exactly
   the condition the loop defers on** — the same window, no wider. Two lists
   that mean the same thing will drift, and the drift is a deadlock.

## 2f. What 0.4.2 has changed so far

Plan: `docs/milestones/reach-042.md`. In progress — see §5 for the running measurement.

| Milestone | What it did |
|---|---|
| **Y1a** | Ability-word prefixes (`Landfall —`, `Magecraft —`) no longer silence a trigger |
| **Y1b** | `sacrifice` as an additional cast cost — Village Rites, Deadly Dispute |
| **Y1c** | Mana abilities with a real cost — Lotus Petal, Ashnod's Altar |
| **Y2** | Scenarios: spec + loader + action API + panel + committed fixtures |
| **Y3** | The search rung accepts a life rider — Vampiric Tutor |
| **Y4** | Attack taxes — Propaganda, Ghostly Prison |
| **Y6** | Frantic Search, Windfall (Ponder still outstanding) |
| **Y7** | Overload — Cyclonic Rift (#48) |
| **Y8** | The AI's combat response window — removal before damage, at last |
| **Y9** | `generic-removal` stops eating riders (correctness; lowers the count) |
| **Y10** | "Pay X life" no longer sets the life total to NaN — Toxic Deluge |
| **Y5** | Interventions compiled from oracle text — Esper Sentinel |

**+10 non-land cards: 83/111 (74.8%) → 93/111 (83.8%).** All 200:
162 → 173 (86.5%). Rank bands 94 / 90 / 81%. Instants and sorceries executing
11 → 17. Regression floor: preset Elvish 66 → 68/78.

**The number peaked at 95 and Y9 deliberately gave three back**, which is the
§1a pass condition rather than a regression — see below. Path to Exile, Feed
the Swarm and Assassin's Trophy were "executable" while silently skipping the
rider that pays for them; they are now honestly on the enactor.

### Shipped bugs it has fixed

| Bug | Effect |
|---|---|
| An ability word broke trigger detection | `Landfall — Whenever…` compiled as an unparsed SPELL, so **Storm-Kiln Artist did nothing at all** despite its text parsing perfectly the moment the prefix is removed |
| Stripping it then over-claimed | The newly-readable trigger would have made **Scute Swarm produce a 1/1 Insect on its sixth land** where the card says "a copy of this creature **instead**". A CR 614 replacement in a *later sentence* rewrites what an earlier one does, so the whole ability must refuse. Caught by a test that had been passing for the wrong reason |
| `matchesFilter` could not read a compound type filter | "an artifact or creature" matched **nothing**, so a cost the parser had just accepted could never be paid — the picker offered zero candidates on a board full of them |
| A cast cost was applied with `resolvingCard` set | `applyMutations` treats a `resolvingCard` the mutations didn't move as a spell that just FINISHED, so **Village Rites landed in the graveyard while still on the stack** — never resolved, never drew. A cost paid on the way to the stack is not a resolution |
| **"Pay X life" set the life total to NaN** | Toxic Deluge. `parseCostAtoms` returns a variable amount as the STRING `"X"` and the cast flow did `playerLife - "X"` — NaN, and `Math.max(0, NaN)` is NaN too. The log read *"PLAYER pays X life as an additional cost (now NaN)"*. Shipped from 0.3.3 U2b, which assumed every life amount was a number; no test cast a card whose X lives in the COST rather than the mana cost, which is the same reason the ordinary X-spell prompt never opened. That zero `cost.x` then made the wipe give every creature **-0/-0**, so the card destroyed nothing AND destroyed the life total. Found by auditing every registry entry after Y9 |
| **A double-blocked attacker could not damage the blocker you wanted** | Reported from a live game with a debug log. Lathril (2/3) blocked by a 0/4 Wall and a 1/1: the engine dealt BOTH points to the Wall, killed nothing, and offered no choice. CR 510.1c gives the ATTACKING player the damage assignment order and this engine never asked — it used the order the blocks happened to be declared in. Blockers are now ordered by ascending lethal requirement. ~~Still the engine choosing rather than asking; a real damage-assignment prompt is the proper fix and is the top carried item~~ **Closed in 0.4.3 Z2** — the prompt exists, and the ascending-lethal sort survives as the AI's policy and as the prompt's default |
| **`generic-removal` silently ate riders on five top-200 cards** | It destroys one permanent and does nothing else, and guarded that with a hand-written NAME list — the implement-cards-not-card-text anti-pattern 0.3.0 exists to remove — which was incomplete. **Anguished Unmaking and Feed the Swarm skipped their life cost** (free removal for the caster); **Swords to Plowshares, Pongify and Stroke of Midnight denied the victim** their life, Ape and Human. The Ruinous Ultimatum failure in friendlier clothes: the card reports success while handing somebody a better deal than the one printed. Found while verifying Y8 — the AI's Pongify killed an attacker and no Ape appeared |
| `sideFor` resolved "its controller" from the STACK only | Correct for 0.3.4 V3's counter riders, wrong for REMOVAL: the target is a permanent, so Pongify's token had nowhere to go and vanished |
| `getEffectTargetSpec` was tied to registry membership | A removal card the registry declined lost its click-to-target spec entirely, even though the spec is a pure read of "destroy target creature". Swords lost targeting the moment Y9 stopped claiming it — caught by the X3 test, not by anything being looked at |
| **The AI had no combat response window at all** | `aiHasResponseWindow` opened an ambient window only at the player's END step, so **the AI could never answer an attacker before damage** — by the time it got a window the damage was dealt. `dummyAi`'s own reasoning says "Removing X before damage", which was unreachable, and no combat trick had ever been demonstrated live. The flagship window 0.4.0 was built for, never once executed until Y8 |
| **A priority pass ate the log line written just before it** | `passPriorityFor` derives its next state from `gameStateRef` (a SNAPSHOT) and the hand-over branch assigned it plainly. `addLog` is a functional update, so React applied the append and the plain assignment then **replaced** it. **"AI passes priority." never once appeared in the game log** — against a live model the AI reasoned for ten seconds, its thought process rendered, priority moved, and the log said nothing. Architecture rule 11. The RESOLVE branch immediately above had already been fixed for this and carries a comment saying so; HAND_OVER and ADVANCE_STEP were missed — the same shape as the 0.3.2 `progressPhase` clobber |

### The rules this release adds

1. **A tool that removes a verification step pays for itself faster than a
   feature.** Y2 moves zero cards. It found, within minutes of existing, a bug
   that had been silently eating log lines since 0.4.0 and that neither 946
   unit tests nor several hand-driven sessions had noticed — because reaching
   the exact window cost 6–10 clicks and nobody reached it twice. It then
   found Y4's bad auto-tap choice the same way.
2. **A card owned by nobody is a whole failure class, distinct from a card
   nobody can read.** Y1c's Lotus Petal and Ashnod's Altar were refused by
   `getManaProduction` and excluded from `activatableAbilities` — *both
   decisions correct* — and therefore did nothing at all. Before treating
   something as unreadable, check whether two rungs are each correctly
   declining it. Probing the compiler directly (`compileAbilities`,
   `compiledSpellEffects`, `activatableAbilities`, `getManaProduction`) tells
   the two apart in seconds.
3. **Widening what a rung ACCEPTS is not the same as relaxing who owns a
   clause.** Y3 let the search rung take a life rider without touching
   0.3.4 V1's rule that only that rung may service a search. The rider is
   charged by the rung itself, through the `lifeCost` the request already
   carried for fetch lands.

### The count that keeps growing: rungs `coverage-report` had to be taught

Four now — the search rung (0.3.4 V1), the modal rung (0.3.4 V4), orphaned
mana abilities (Y1c) and attack taxes (Y4). Every one resolves without
emitting through `toMutations`, and every one measured as **zero** until the
report learned about it. **Teach it in the same commit**, or the milestone
looks like it moved nothing.

And in Y6 the report was wrong a fifth way, in the opposite direction: it
probed `toMutations` against **no state at all**, so every atom that reads the
BOARD — a mass grant's creatures, Windfall's redraw count, the untap's lands —
emitted nothing and scored as "parses but does nothing". Flawless Maneuver had
been under-reported that way since 0.3.4. The probe is a small plausible board
now. **Under-counting is the same failure as over-counting**; the report only
earns its authority by being wrong in neither direction.

## 2g. What 0.4.3 changed

0.4.3 ("Choices") · plan: `docs/milestones/choices-043.md`. Scoped from a third question —
not *can the engine read this card?* (0.3.x) nor *can the side holding it ever
cast it?* (0.4.0), but **when the rules say a player chooses, does anyone get
asked?**

18 non-land cards remained at v0.4.2, and probing the compiler showed each
fails on exactly ONE clause while the rest of the card already parses and
emits. With one exception every such clause is a decision the engine had no
way to ask for — and the top carried combat item was the same defect.

| Milestone | What it did | Cards |
|---|---|---|
| **Z1** | The decision channel (`engine/decisions.js`); opponent-directed search — Path to Exile (**#10**), Assassin's Trophy (#117) | 2 |
| **Z2** | CR 510.1c damage assignment order. Declared **0 cards** up front | 0 |
| **Z3** | Reorder-N — Ponder (#138) | 1 |
| **Z7** | Amounts read off the target — Feed the Swarm (#84) | 1 |
| **Z5** | A trigger that can ask a question — Tireless Provisioner (#180) | 1 |

**+5 non-land: 93/111 (83.8%) → 98/111 (88.3%).** All 200: 173 → 178 (89.0%).
Rank bands 96 / 92 / 84%. Regression floor: Elvish 67 (held), Simic **56 → 58**.

**Z4, Z6 and Z8 were cut** once Z5 showed what they actually cost — see
`docs/milestones/choices-043.md`. Black Market Connections needs a `precombatMain` event that
does not exist on the bus at all; Victimize is the one item that could pull on
the cast flow's single-target assumption.

Two features came from live play rather than the corpus: **Arena-style block
assignment lines**, and the illegal-block fix below.

### Shipped bugs it fixed

| Bug | Effect |
|---|---|
| **Every real landfall card classified as `etb`** | 0.4.2 Y1a strips the italic ability word before classification, which removed the literal "Landfall" `EVENT_PATTERNS` was matching on. What remains — "Whenever a land you control enters" — could not match the fallback `whenever a land enters` because of the words in between, so it fell through to the generic `\benters\b` rule. **The compiled rung never fired on a land drop for Lotus Cobra, Scute Swarm or Tireless Provisioner**, and the ability was instead consulted when the permanent ITSELF entered. Only the wording no printed card uses worked. Found by building Z5 on top of it; it moved the Simic preset floor 56 → 58 |
| **An illegal block was accepted, then refused three clicks later** | Reported live with a debug log. One creature was allowed to block a **menace** attacker and logged as a successful block; the refusal came at "Resolve Damage & Clash" as an `alert()`, which **never enters the game log** — so the one line explaining the whole report was the one line absent from the saved capture. The ruling was right and everything around it was wrong |
| **A pending blocker hijacked every click on the board** | With a blocker armed, clicking one of your OWN creatures was read as choosing an attacker and answered *"You can only block creatures that are currently attacking!"* — an error about the wrong thing entirely, and the message that made the Harald report so hard to read back |
| The cast log named its target by reading the **top of the stack** | That is the object BENEATH the spell — right only for a counterspell. **Every removal spell logged `Targeting "Unknown"`**, and with a spell on the stack it confidently named the wrong card |
| `onClick={handleResolveCombatDamage}` passed React's **synthetic event** as the first argument | Truthy, so Z2's `if (!damageOrder)` concluded the player had already answered and resolved combat with the old heuristic. **The prompt could never open**, and the failure is invisible because combat still resolves and still looks right |
| Ponder's optional shuffle was emitted unconditionally | Confirming an order immediately shuffled it away, which makes choosing one pointless |

### The rules this release adds

1. **A request that cannot be addressed, or cannot be answered, must decline
   the WHOLE clause — and that must be distinguishable from "answered, and
   the answer was nothing".** 0.3.3 U4's known-false-conditional lesson in a
   new place: zero mutations reads as "fall through to the enactor" at every
   rung, and the enactor would then do the thing the player just declined.
   `audienceFor` returns **null** rather than defaulting to the controller,
   because defaulting hands the opponent's ramp to the caster.
2. **Check what already owns a clause before writing a rung for it** — again,
   and twice. Z1's first draft added a third-person search template that never
   matched, because `parseSentence` had handled `Its controller …` since 0.3.4
   V3 and `may …` since 0.3.3 U4, both firing before the template loop. **The
   entire card fix was one word**, `your` → `(?:your|their)`. Z7 checked first
   and needed one template instead of two.
3. **A validation the player trips must fire where they trip it, and must land
   in the game log.** An `alert()` is invisible to a debug capture, so a rule
   the engine enforced correctly was indistinguishable from a bug.
4. **Fixtures come from real oracle text, never memory** — §6's standing
   warning, walked straight into. Z5's first unit fixture paraphrased Tireless
   Provisioner as "you MAY create", which it does not say. The engine was
   right and the test was wrong, and only driving the card and reading what
   the app actually loads caught it.

### The count that keeps growing: rungs `coverage-report` had to be taught

**Six** — the search rung (0.3.4 V1), the modal rung (0.3.4 V4), orphaned mana
abilities (Y1c), attack taxes (Y4), the library reorder (Z3) and a trigger's
choice (Z5). Every one resolves by ASKING rather than emitting through
`toMutations`, and every one measures as **zero** until the report learns
about it. **Teach it in the same commit.**

## 2h. What 0.4.4 changed

0.4.4 ("The Table") · plan: `docs/milestones/table-044.md`. Scoped entirely from one live
testing session rather than the corpus, and **declared a non-coverage release
up front** — it held 98/111 non-land exactly flat, which was the pass
condition.

Scoped from a different question again: *does the table work like a table?*
Three rules the engine never had, and three places the player could not take
over when it got something wrong.

| Milestone | What it did |
|---|---|
| **A1** | ONE funnel out of a step (`advanceStepFrom`), so upkeep/end-step triggers cannot be raced away |
| **A2** | Maximum hand size and the cleanup discard, CR 514.1, both sides (`engine/handSize.js`) |
| **A3** | Affinity and self-referential cost reduction (`selfCostReductionFor`) |
| **A4** | "Resolve It Myself", plus scry/surveil/mill by hand |
| **A5** | Judge & Rules Office moved to a pop-out |
| **A6** | The card preview follows the cursor (`CardPreview`) |
| **A7** | Debug capture records mana, hands, graveyards and the decklists |

### Shipped bugs it fixed

| Bug | Effect |
|---|---|
| **Upkeep and end-step triggers fired only if a timer won a race** | Reported as "my Cemetery Tampering did not do my upkeep trigger". The card parses correctly and correctly wants the stack — it was never asked. TWO paths out of the step: the passive-phase automation fired triggers on an 800ms timer, the priority loop's `ADVANCE_STEP` fired nothing, and the log shows the loop winning at ~525ms. Live since 0.4.0 |
| **A player's own end-step triggers never fired at all, ever** | Unreported, found by A1's funnel: end-step triggers were only fired on the branch that handles the AI's turn |
| **Affinity was unread, so the AI could not cast Emry** | The validator blocked it four times on the printed `{2}{U}` while the AI controlled Vault of Whispers — an ARTIFACT land — and an Island. Emry cost `{1}{U}` and it had exactly two mana. `statics.js` has owned cost modifiers since 0.3.1 S4 but scans PERMANENTS, and a spell being cast is in hand |
| **No maximum hand size existed at all** | Not a bug, an absence, for both sides. `phases.js` said so: "there is no cleanup step, deliberately" |
| The AI's discard order was board-only | A2 promoted it from a rarely-hit path to every-turn, and driving it showed an AI with one land in play, seven in hand and three spells pitching **all three spells** |

### The rules this release adds

1. **A turn-based action needs ONE funnel out of a step.** Not "add the call to
   the other path as well" — that is a third list, and two lists that mean the
   same thing drift (architecture rule 10's corollary). `advanceStepFrom` is
   now the only way to leave a step, and `phaseTriggerEventFor` states which
   steps owe an event where it can be tested. Getting that list wrong is
   invisible: a step that owes an event and is not asked just produces a game
   where those triggers do not happen.
2. **A trigger that goes on the stack keeps its step open**, and therefore
   triggers must fire exactly once per step. Without the hold, the next tick
   walks past it and the result looks almost identical to never firing;
   without the latch, the same scan re-pushes forever.
3. **The manual override belongs everywhere the engine can be wrong.** "Resolve
   It Myself" applies the DEFAULT PLACEMENT only, through the same
   `resolveWithFallback` the enactor's failure path uses, and never guesses at
   the effect — guessing is what the enactor is for. The library tools ship
   with it because without scry/surveil/mill the escape hatch is not usable.
4. **A capture that cannot answer the question is not a capture.** Both of this
   release's diagnoses were constrained by what the debug log omitted, so it
   now records mana, hands, graveyards and the decklists — the last recorded
   ONCE, and re-recorded wherever the board is replaced wholesale, because a
   stale decklist is worse than none: it reads as fact.

## 2i. What 0.5.0 changed

0.5.0 ("Replacement") · plan: `docs/milestones/replacement-050.md`. The CR 614 layer, deferred
from 0.4.0, 0.4.2 and 0.4.3 each time as "structural work that would eat a
release for 3 cards".

**Scoping it found the cluster was SIX, not three.** The roadmap had been
counting only the pure replacement cards; `As ~ enters, choose …` is CR 614.12
— the same layer — which Roaming Throne, Herald's Horn, Chrome Mox and Cavern
of Souls all need.

| Milestone | What it did | Cards |
|---|---|---|
| **B1** | The CR 614 layer, in `applyMutations` in front of its switch — Doubling Season, Hardened Scales | 2 |
| **B2** | `As ~ enters, choose …` (CR 614.12), stamped in `enterBattlefield` | **0**, declared |
| **B3** | Restricted mana — closes the **Cavern of Souls over-claim** | **0** |
| **B4** | Herald's Horn — a discount keyed to the chosen type | 1 |
| **B5** | Roaming Throne — a replacement on a TRIGGERING event | 1 |

**+4 non-land: 98/111 (88.3%) → 102/111 (91.9%).** All 200: 178 → 182 (91.0%).
Rank bands 96 / 92 / 88%. Floor held: Elvish 67, Simic 58.

### The design that made the layer cheap

**In `applyMutations`, in front of its switch.** Architecture rule 2 says there
is exactly one state applier, and every rung already funnels through it — so
Doubling Season doubles tokens made by the named registry, the compiled IR and
the LLM enactor alike, without any of them knowing the module exists.

B5 is the exception that proves it: "it triggers an additional time" replaces a
**triggering event**, which happens in `events.js` before any mutation exists,
so it could not live there. Two families, one module, and
`hasReplacementEffect` answers for both.

### Shipped bugs it fixed

| Bug | Effect |
|---|---|
| **Cavern of Souls was a five-colour land that paid for anything** | `getManaProduction` offered all five colours at cost 0 because nothing had ever read "Spend this mana only to cast a creature spell of the chosen type" — a grep for the phrase returned nothing. The Ruinous Ultimatum failure again, and unlike a card that does nothing, nobody playing it would notice |
| Herald's Horn discounted **nothing at all** | "Creature spells you cast **of the chosen type** cost {1} less" — the qualifier sits between "you cast" and "cost", which the 0.3.1 S4 pattern had no room for |
| The scenario loader could not express an as-enters choice | It mints straight onto the battlefield and never runs `enterBattlefield`, so a scenario's Cavern had no chosen type and its restricted mana paid for nothing |

### The rules this release adds

1. **A replacement applies once per event; two different ones both apply, and
   the ORDER changes the answer** (CR 614.5, 616.1). Doubling Season plus
   Hardened Scales on one +1/+1 counter is 4 or 3 depending which goes first.
   The rules give that choice to the affected player; prompting on every
   counter is unplayable, so additive applies first — the order that favours
   them — and the log says which order it took.
2. **An as-enters choice is a REPLACEMENT, not a trigger.** A trigger uses the
   stack, can be responded to, and leaves a window in which Cavern of Souls is
   in play with no chosen type. Stamped in `enterBattlefield`, the card is
   never on the battlefield without its choice. `enterBattlefield` is
   synchronous, so the player gets a DEFAULT plus a prompt to change it — a
   default that can be corrected is a different thing from the engine quietly
   deciding.
3. **A qualifier the parser cannot read must narrow the effect, not widen it.**
   An unstamped Herald's Horn discounting every creature, an unstamped Roaming
   Throne doubling every trigger, an unread mana restriction becoming no
   restriction — all three are the same mistake, and all three are the
   direction nobody notices. Each is pinned by a test.

### The count that keeps growing: rungs `coverage-report` had to be taught

**Nine.** 0.5.0 added three, and the last two were new shapes:

- a **replacement effect** emits nothing of its own — it modifies other cards'
  mutations — so `emits` filed Doubling Season under "nothing at all";
- a **cost modifier** is filed by the compiler as unparsed SPELL text, because
  `statics.js` owns it, so the report's `static`-kind check never saw Herald's
  Horn. `hasCostModifier` asks the owning rung — the question the report should
  have been asking since 0.3.1 S4;
- and asking `collectReplacements` knew only ONE of this module's two families,
  so Roaming Throne filed as doing nothing. `hasReplacementEffect` is one
  question with one answer.

## 2j. What 0.5.1 changed

0.5.1 ("Deck Box") · plan: `docs/milestones/deck-library-051.md`. The recorded next-session
decision, verbatim: the home screen remembers decks, and the dead Moxfield
URL import is gone. **Declared a non-coverage release up front** — presets
re-measured at Elvish 67 / Simic 58, exactly the documented floor.

| Milestone | What it did |
|---|---|
| **C1** | Removed Moxfield URL import: the UI rows, `services/moxfield.js`, the `moxfield-fetch` IPC handler and preload bridge |
| **C2** | `services/deckLibrary.js` — Electron IPC to `userData/decks/library.json` (a separate file from the match slot), localStorage fallback, corrupt-reads-as-empty |
| **C3** | The Saved Decks shelf: a started match files both lists under the chosen commanders' names, deduplicated by normalized text; Load as Player / Load as AI / Delete, most recently used first; an empty library renders nothing |

Verified in a driven browser session end to end: import → start →
shelf filled with both commanders → load → delete, with the storage payload
matching the UI at each step.

**Design note:** `rememberDeck` is read-modify-write, so the two saves at
match start are awaited **sequentially** — concurrent calls would each read
the old list and one write would win.

### The 0.5.1 architecture review (C4, C5)

A six-lens adversarial review of the two big recent choices — the 0.5.0
CR 614 replacement layer and the 0.4.4 step funnel — with every finding
independently verified against the code before being acted on. **Verdict on
both: sound with caveats** — the layer's placement in front of
`applyMutations`' switch and the single step funnel are the right shapes;
every defect found was at an edge where a path bypassed the choke point.
One finding was refuted in verification (AI `PASS_PHASE` bypassing the
funnel — real guards make the scenario unreachable).

### Shipped bugs the review found, all fixed and test-pinned

| Bug | Effect |
|---|---|
| **The CR 514.1 cleanup discard ran only inside the trigger latch** | Any turn whose end-step trigger used the stack ended with NO discard at all — the latched re-entry returned `progressPhase` before the discard block. Verified live: Ziatora trigger, 9-card hand, no discard. Now runs on the way out of the step, after triggers resolve; the excess recomputation makes it once-per-turn by arithmetic |
| **Roaming Throne doubled only the compiled rung** | `extraTriggerTimes` was hand-inserted at 4 of ~10 emission sites — the observed- and scan-mode REGISTRY paths (Blood Artist, Scute Swarm: the most-played cards) never doubled. Now a funnel: `applyTriggerTimes` / `stackTriggerCopies` / an `extraCopies` hook in `fireTriggers` |
| **The AI's `ADD_COUNTER` verb skipped the replacement layer** | An inline applier predating CR 614 — the AI's counters ignored Doubling Season and Hardened Scales in live games only (dummyAi never emits the verb, so Practice Mode could not catch it — the 0.4.0 `ACTIVATE_ABILITY` blind-spot class again) |
| **A negative `ADD_COUNTER` matched "counters would be put on"** | Doubling Season doubled a REMOVAL; Hardened Scales cancelled a -1 into 0 with a confident log line |
| **Enters-with counters and starting loyalty bypassed the layer** | Stamped on the card object before insertion, never a mutation — **a planeswalker under Doubling Season entered with printed loyalty**, the canonical DS ruling and the reason it is a superfriends staple. `replaceCounterAmount` is the shared core; `enterBattlefield` asks it directly |
| **An as-enters choice was once per LIFETIME, not per entry** | CR 614.12: a blinked or reanimated Cavern is a new object and chooses again. The previous answer survives as the DEFAULT, so the prompt reopens pre-filled |
| **The scenario loader minted unstamped as-enters permanents** | A spec'd Cavern with no `chosenType` refused every coloured cast with no log line — a CR-impossible board misleading the exact investigations scenarios exist to speed up. The loader now stamps the default with a warning, and `toScenario` keeps the choice |
| **The AI end-step timer force-closed a held step** | No stack guard on the 1000ms timer: a fired end-step trigger could be walked past ~1s later, which looks almost identical to never firing. `advanceStepFrom` now owns the invariant itself — a step cannot end while anything is on the stack (CR 500.2) — and the ribbon jump refuses with a game-log line |
| **Floated restricted mana escaped as anonymous pool mana** | The restriction rides on the source's `floatingFrom` tag, and three call sites lost it: the manual payment modal solved with only selected sources, `castWithPayment` stripped unused floats' tags while leaving the mana in the pool, and `canRespond` passed only untapped sources. A floated Cavern paid for anything |
| **Restriction phrasings beyond "only to cast" parsed as NO restriction** | Rosheen Meanderer's "only on costs that contain {X}" — the pre-B3 bug class in the direction nobody notices. Now an unreadable restriction that refuses the mana |
| **Roaming Throne's type-granting clause was wired to nothing** | `effectiveTypeLine` had unit tests and zero engine call sites — a Throne stamped Elf got no Elf-lord anthem. `statics.js` and `extraTriggerTimes` now read the derived line |

### Known limits the review documented (deliberate, in-code comments)

- **Interventions are not doubled by Roaming Throne** — a pay/decline choice
  is not a re-applicable mutation list. Said so at the site.
- **A doubled trigger replays a mutation list computed once** against
  pre-event state; a state-dependent amount ("for each artifact you
  control") would under-count on the second instance. Latent with current
  cards.
- **`CREATE_TOKEN` does not run `enterBattlefield`**, so a token carrying an
  as-enters clause would arrive unstamped — the trap a token-copy feature
  will spring.
- **Manual token creation is doubled by Doubling Season; manual counter
  clicks are not** — the two judge-style overrides embody opposite answers
  to the same question. Needs a user decision on which philosophy wins.
- **Three step transitions still bypass the funnel** (the combat seams);
  safe today only because no bypassed step owes a trigger event, which
  nothing enforces at those exits.
- **`handSize.js` scans battlefields only** — a resolved sorcery granting
  "no maximum hand size for the rest of the game" (Praetor's Counsel) is
  not covered; a duration effect needs a state flag.

## 2k. 0.5.2 — "Verdicts": three reported bugs, adversarially reviewed — SHIPPED 2026-08-21 (v0.5.2 public, Latest)

Record: `docs/milestones/modal-targets-052.md`. Scoped from one live bug report
(2026-08-21, debug log attached); every diagnosis AND every fix reviewed by
independent probe-verified agents before landing.

| Milestone | What it did |
|---|---|
| **D1** | Multi-target modal casting: modes chosen at CAST (CR 601.2b), per-mode targets, per-target fizzle (CR 608.2b), full AI path — closes roadmap item 3 (the Victimize/Casualties structural gap) |
| **D2** | "Each upkeep" fires on BOTH upkeeps; per-ABILITY whose-step scoping in `triggerMatches`; `parseTokenSpec` reads "named X" — Koma, Cosmos Serpent works; Simic floor 58 → **59** |
| **D3** | `solveManaPayment`: lands before dorks, pre-floated mana consumed first, no wasted taps (the 7-for-6 line), color-aware activation sequencing at DFS accept |

### Shipped bugs it fixed

| Bug | Effect |
|---|---|
| `getEffectTargetSpec`'s removal fallback read the FIRST bullet of a modal card | **Casualties of War was single-target, artifact-only** — the player could not aim it at a creature or land at all, and one sacrifice in response fizzled the whole spell before the mode picker (resolution-time, CR 601.2b inverted) ever opened |
| The AI modal heuristic aimed every chosen mode at ONE shared target | Probe: the same Commander's Sphere "destroyed" five times, including by the destroy-target-CREATURE mode (no per-mode type re-check) |
| The upkeep scan read only the step-owner's battlefield | **"Each upkeep" was structurally impossible cross-side** — Koma made no Coil on any opponent upkeep, ever |
| `parseTokenSpec` refused "named Koma's Coil" | Correct rule-9 refusal, wrong outcome: even own-upkeep Coils depended on the LLM enactor |
| The solver comparator had no land-vs-creature term | Battlefield order decided — Elvish Mystic tapped while a Swamp sat untapped |
| A manually pre-floated source re-entered the search unprioritized | Hand-floated mana STRANDED while the solver tapped fresh lands (the exact reported complaint) |
| The "useless tap" guard admitted pure-surplus taps | **7 sources tapped for a 6-mana cost** with a stray {G} floated; minimal case `[Forest, Swamp]` paying {B} tapped both |

### And the bugs the post-fix review caught before they shipped

| Bug | Effect |
|---|---|
| The cross-side pass selected CARDS, but scoping is per ABILITY | **Sheoldred's "your upkeep" reanimation fired on her opponent's upkeep**, and an "each opponent's upkeep" card fired on its controller's own — both directions wrong |
| Verdant Force's registry entry | Fired on half its upkeeps AND credited the Saproling to the upkeep player, not its controller. Deleted; the compiled rung owns the card |
| The realizability check was color-blind | The new ordering picked a Gruul Signet whose {1} could only be fronted by the exact {G} the pips needed — a rules-illegal payment executed; now a color-aware simulation at DFS accept, so bad plans backtrack |
| Mode stamps rode the card into the graveyard | **A recast (Eternal Witness) skipped the mode prompt and auto-aimed at the dead old targets.** Stripped at stack push |
| Ward gate ran before the mode-legality check | An illegal-for-mode click on a warded permanent charged real mana for a target the mode would drop |
| Same permanent as two modes' targets accepted | CR 601.2c and the printed Casualties ruling forbid it; now refused at click and in `aiValidation` |
| A stray model `targetCardId` on a modal cast reached the stack item | An untargeted-mode cast (Farewell) gained a target it does not have — **one sacrifice would fizzle a board wipe**. Stripped by validation, never read by the executor |
| AI modal casts logged nothing | 0.4.4 rule 4: the log is what bug reports are read from; modes + target names now land there, and the enactor prompt renders the full per-mode choice |
| Practice AI cast modal sorceries modeless | Six mana for a Casualties that "chooses nothing" every practice game; `dummyAi` now builds a legal modal cast or holds the card |

## 2l. 0.6.0 — "Four Decks": the corpus milestone — SHIPPED 2026-08-22 (v0.6.0 public, Latest)

Record: `docs/milestones/four-decks-060.md`. Twelve milestones (E0–E12) in two days, each
one committed green, adversarially reviewed before landing, and driven in
a real game. **Merged four-deck corpus 226 → 247/310 (79.7%)**; three of the
four deck commanders execute; preset
floors Elvish 66 / Simic 62 / deck C 79 / deck A 71; 1113 → 1446 tests.

What the reviews caught is the real story of this release: an etb event
that had never fired for observers at all, a trigger silently swallowed
by a scan excision that could not tell a condition from an effect, a
second stacked trigger stranded forever by a missing effect dependency,
a permission that outlived its zone and became an infinite free-cast
loop, and a double striker's two combat damage steps merged into one —
harmless for a decade of token counts, wrong the instant a card used
that number as a threshold. Every one of them was found by adversarial
probe before a human ever saw it.

Plan: `docs/milestones/four-decks-060.md` (user-approved; the benchmark is now the pooled
deck-playtest.txt corpus). E0: `coverage-report deck-playtest.txt --merge`, the multi-deck
splitter, the Scryfall flavor-name fallback — 310/310 resolved. E1: the
report's five lies fixed; Missy and Davros stopped MIS-executing (an
unanchored damage template and a conditional-swallowing token tail); mass
grants stopped claiming "Target creature you control". E2: the reanimate
registry no longer claims permanents at cast (casting Kroxa performed a
free costless reanimation) nor reflexive "When you do" gates.

**Numbers after E2 (all honest movements):** merged corpus 226 → **220/310
(71.0%)**; deck-4 78 → 72; presets **Elvish 68** (E1 found an under-count;
new floor) / **Simic 59**; top-200 non-land **103/111 (92.8%)**, bands
98/92/93, 8 non-land cards remaining.

**E3 (template pass) landed the same day:** merged corpus **225/310
(72.6%)**; **Simic 60** (Rapid Hybridization) — floors now Elvish 68 /
Simic 60. Six single-clause fixes: Adrix and Nev's passive-voice token
doubling, "That creature's controller" as a V3 subject, Overprotect's
one-sentence pump+grant, Snakeskin Veil's "It gains …", One with the
Machine's board-max-MV draw, Scrapyard Recombiner's Construct tutor
(closed non-land subtype list, unknowns refuse).

**E4 (wipe exclusions + multi-card search) landed the same day:** merged
corpus **229/310 (73.9%)**. `notTypes` in DESTROY_ALL — **Ruinous
Ultimatum, the governing principle's poster card, finally compiles with
the RIGHT filter** (the 0.3.2 refusal pin now asserts the emission);
Deadly Tempest's life rider counted by the applier itself; "up to N"
searches to one destination (Buried Alive driven in the browser, three
creatures to the graveyard; Cultivate-style splits still refuse).

**E12b (Kotis, the Fangkeeper) landed 2026-08-22 — E0–E12 COMPLETE:**
merged corpus **247/310 (79.7%)**, deck A 71/88. All three deck
commanders now execute. No
payload plumbing was needed: the inline compiled path never forwards an
event payload, but `buildStackItem` already records it, and Kotis'
shape is rung-served. `soleImpulseExile` reports where X comes from so
Villainous Wealth and Kotis share one shape. **Two rules earned:** (a) a
multi-member shape must be narrowed at EVERY consumer — bare truthiness
was airtight with one member and wrong with two, and one of the
consumers was the shared answer coverage-report trusts; (b) **double
strike is two triggers, not one** — `resolveCombatSide` merged the two
damage steps, which was invisible while X only fed a COUNT (Lathril) and
became a rules violation the moment X fed a THRESHOLD (Kotis' free-cast
ceiling). Damage steps are reported per step now. Named follow-up: the
keyword-only attach path does not grant double strike, which is why
Fireshrieker (in deck A) does not reproduce it today.

**A verification habit this milestone added (§6 belongs here too):
COMBAT IS DRIVEN BY CONTROLS, NOT BY PASSING PRIORITY.** Declare-blockers
does not auto-advance while attackers exist — the defender must get the
window — so a drive that only calls `nextStep`/`pass` sits there and
looks like an engine hang. The controls were **AI Declare Blockers** then
**Resolve Damage & Clash**; since 0.51.0 AI seats declare blockers on their
own and the combat bar's primary action (`__chuckle.do.combat()`, or
`confirmBlocks()` / `aiBlocks(seat)`) moves combat on — read
`[data-cm-combat-primary]` rather than button text. Driven properly, Kotis' whole chain runs in
the UI: attack → 2 damage → trigger → two cards exiled and stamped →
CAST FREE out of the AI's exile onto the player's battlefield.

**E12a (cast from a non-hand zone) landed 2026-08-22:** merged corpus
**246/310 (79.4%)**, deck A 69 → 70. Villainous Wealth stamps
`castPermission` on impulse-exiled cards; **the permission travels on the
card**, so nothing models "a spell you may cast eventually" and it
survives a save. Exile is owner-keyed, so both piles are searched by
PERMISSION, never zone. `canCastNow` turned out to be pure timing (no
hand check), and only two removal sites assumed hand. The AI half is
real: `xValue` in the action schema (clamped, not refused), the
validator re-derives the permission, the prompt lists castable exiles.
**The review drove an infinite-free-cast loop**: nothing cleared the
stamp on zone change and the cast affordance was offered on the graveyard
browser too. The rule this earned: **a permission that rides on a card
must be spent explicitly and re-checked against the zone at every read
site** — `castableFromExile` is that one answer. Also fixed: an unknown
origin now refuses the cast (the `|| 'playerHand'` fallback duplicated
instanceIds), and AI exile casts pay their additional costs.

**E11b (Victimize + Scrap Trawler) landed 2026-08-22:** merged corpus
**245/310 (79.0%)**, deck C 78 → 79. Victimize as a STASH chain (the
first pick applies nothing; the return is contingent on the sacrifice, as
printed); Scrap Trawler's inverted recursion compared against the trigger
subject. **The dies event now reports EVERY permanent's
battlefield→graveyard move, not just creatures** — `MOVE_CARD` was gated
while `DESTROY_ALL` never was, so the same card was live through a wipe
and silent through a sacrifice; consumers gate on type instead
(`observesDies` shares `subjectTypeOf` with the compiled matcher), which
also stopped Blood Artist and Zulaport Cutthroat paying out for wiped
artifacts. `triggerContext` gained **`subjectController`**: a rung
re-matching an ability had been assuming the subject was its own
controller's, which fired "another artifact you control" off the
opponent's. And a mandatory own-board pick's Cancel now gives up the
cheapest — `autoPick` is the request's to state.

**E11a (the graveyard-pick family) landed 2026-08-22:** merged corpus
**244/310 (78.7%)** — **Kroxa and Kunoros, COMMANDER #2, executes
whole** (Simic 62, deck-4 69/88). Non-battlefield "targets" are
resolution-time picks (CR 115.10c: no ward/hexproof off-battlefield).
The "enters or attacks" compound fires both halves (the attack half was
silently dropped); the reflexive gate (whenYouDo, CR 603.12) chains
exile-five → the mandatory return over the live post-exile pool,
declining skips the reflexive half. Academy Ruins through
decisionServedActivated (the activated twin of the shared answer,
report taught same-commit). Review fix: RUNG_ONLY_EFFECT_KINDS is ONE
exported list (spell guard + toMutations head + the shape helpers) —
the compiled-ability rung had been guarding nothing. Natural attack
path driven.

**E10a (the villainous choice) landed 2026-08-22:** merged corpus
**257/310 (78.4%)** — **Dr. Eggman, deck 1's COMMANDER, executes whole**
(deck C 78/90). Missy honest over "chaos ensues"; Davros needs a
lifeLostThisTurn tracker (named); Valeyard declared. The review's
headline lesson, worth its weight: **scenario drives prove the RUNG,
only the natural path proves the DELIVERY** — the endStep scan's
each-opponent excision matched Eggman's EFFECT text and silently
swallowed the whole ability in real play while three scenario drives
passed green; the excision now targets only the possessive trigger
condition (Sheoldred pinned), and the natural path is driven. Also:
puts resolve at APPLY time (PUT_FROM_HAND) — a rung-time precompute
raced the pre-draw in its own option list.

**E9b (reveal-top-and-route) landed the same day — E9 COMPLETE:** merged
corpus **242/310 (78.1%)**. Coiling Oracle's trio → ONE deterministic
REVEAL_TOP_ROUTE mutation, inline; Chaos Warp via registry on the same
verb (empty-library boomerang driven). Risen Reef declared deferred
(compound observer + may). Review fixed six — four shared one cause,
closed at the SOURCE: parseEffectAtoms re-reads a partial/optional trio
as unparsed so every 'unparsed'-keyed acceptor refuses with no list to
drift; a commander tucked by Chaos Warp takes the command zone per CR
903.9b (MOVE_CARD learned to:'commandZone' — a library-buried commander
is unrecoverable in this engine); the entry's ownership answer now IS
ownerOf.

**E9a (put-land-from-hand) landed the same day:** merged corpus
**240/310 (77.4%)**, Simic floor 60 → 61. Growth Spiral (spell shape,
the pay-gate escape; pre-atoms at dispatch) + Cultivator Colossus (the
repeat pick loop, fresh remount per iteration; the AI never draws into
deck-out). The pick pool became a live `filterTypes` filter — frozen
ids missed the land the draw just added. Review fixed four: forced-
tapped puts now still fire land-entry ABILITIES (karoo bounce, surveil
— they were silently dropped; only the tapped-ness decisions evaporate
under the force); pendingLandRequests joined pendingDecisionOf (the AI
queue raced an open shock modal); targeted pre-atoms refuse in
solePutLandShape AND solePayGateShape (targetId-null half-resolution,
latent); the priority loop's deps lacked isBrainstorming — the second
stacked landfall trigger stranded forever (the Colossus + Provisioner
pairing found it). Plus the chooseOne double-click double-apply,
ref-guarded. Star P/T CDAs remain pre-existing (task-chipped).

**E8c commit 3 (Burning-Rune Demon's split search) landed the same day:**
merged corpus **238/310 (76.8%)** — **E8's opponent-picker family is
COMPLETE** (all six members). Exactly-two + not-named + distinct-names
as their own `searchTwoSplit` shape (parseSearchSpec structurally
refuses all three); the player searches through LibrarySearchModal's new
`reveal` slot (`notName`/`distinctNames` filters, `exact` Confirm gate),
the AI splits lower-mana-value-to-hand; the AI searches its two biggest
distinct names and the player splits via Z5 chooseOne with precomputed
outcomes. Review: zero confirmed findings. Both directions driven in the
real modal.

**E8c commit 2 (the per-player choose-and-destroys) landed the same day:**
merged corpus **237/310 (76.5%)** — Chaos Defiler and Demonic Junker up,
Nautiloid Ship honestly down. Defiler's "enters or dies" needed
`triggerEventsOf` (first-match order had made it dies-only) and the dies
selfMatches compound; Junker needed `vehicle` as a self-noun and chains
two declinable picks with the counter rider on the own side. The review's
three confirmed finds fixed: the chained pick now REMOUNTS the modal per
request (stale picked state had made request B unusable — caught clicking
the real UI, the dev verbs bypass modal state); the exile template refuses
ZONE nouns (Nautiloid's graveyard-exile had the AI exiling a battlefield
permanent; Return to Nature's graveyard mode was the same lie — Elvish
floor 67 → 66 declared, E11's graveyard targeting wins both back); warded
cross-side creatures are WITHHELD from pick candidates (the request
channel cannot charge the ward tax yet — named follow-up). Newly-live and
verified correct: Stitcher's Supplier, Ashen Rider, Reaver Titan.

**E8c commit 1 (the two Gearhulk decisions) landed the same day:** merged
corpus **237/310 (76.5%)**. Oildeep Gearhulk (peek the opponent's hand,
may pick, owner discards-then-draws) on the new `pendingCardPick`
game-state request — CostChoiceModal with the AI's hand face up, AI
policy takes the highest mana value; Combustible Gearhulk's punisher on
the Z5 channel with the mill outcome precomputed and the label hiding
the number (the opponent chooses blind), AI denies the draw above 9
life. `RUNG_ONLY_KINDS` now refuses spells carrying any rung-owned
decision atom. `scenario.js` stack entries accept `etbTrigger: true`.
**The rule this milestone extended, learned the third time and now
structural: the game-state decision requests must hold EVERYTHING, not
just the step funnel.** The review reproduced two stacked Oildeep
triggers where the second resolved behind the open modal and silently
overwrote the first; one shared predicate (`pendingDecisionOf` over
discard/look/keepSacrifice/cardPick) now gates stack resolution,
priority passing, the automation effects and the AI queue — and sits in
their effect deps so answering wakes the loop. Driven proof both ways.
Deferred with a name: per-ability trigger stacking (a card with an
inline-emitting sibling and a refused decision sibling drops the
decision — no corpus card has that pairing today; see docs/milestones/four-decks-060.md).

**E7b (any-target damage + player targets) landed the same day:** merged
corpus **235/310 (75.8%)**. Terror of the Peaks and Bloodgift Demon ride
the Z5 chooseOne channel. Two new machines: `DAMAGE_CREATURE` (marked
non-combat damage, CR 120.3 — lethal check, indestructible, dies, wears
off at end of turn; combat damage does not stack with marks, documented)
and **the etb event became 'observed'** — another-creature-enters
listeners had never fired at all under subject mode. Flayer of the
Hatebound honestly refused: zone-qualified "enters from your graveyard"
is unreadable (probed: over- AND under-fires), excluded via the shared
decisionServedTrigger answer.

**E8b (the opponent's keep-sacrifice choice) landed the same day:** merged
corpus **233/310 (75.2%)**. Archfiend of Depravity end to end — AI keeps
its biggest, the player gets the keep-picker, sacrifices fire `dies`.
The rule it re-taught, now twice-learned: **a decision the step funnel
cannot see is a decision the game walks over** — the request rides GAME
state (`pendingKeepSacrifice`), held by the funnel and save-resumable.
The report learned the decision-served trigger shapes (the ELEVENTH
ask-shape) in the same commit.

**E8a (controller pay-gates) landed the same day:** merged corpus **230/310
(74.2%)**. "You may pay {2} / discard two. If you do, <effect>" is a
payGate + ifYouDo shape only the pay rung serves — player prompt (with
auto-decline when unaffordable), AI pays-when-able, decline always logged.
Thrilling Discovery browser-verified whole; Mirrorworks mints a copy-LITE
token from the triggering card's snapshot (now recorded on every stacked
trigger). The 0.3.3 U4 refusal pins updated to assert the new ownership.
Mind's Eye deferred by name: no draw event exists on the bus.

**E7 (triggers that target) landed the same day:** merged corpus **229/310
(73.9%)**. A targeted compiled trigger stacks (inline emission cannot
ask) and the new resolution rung aims it: player via the click flow —
whose regex now reads the ORIGINAL card's text, fixing targeted ETB
triggers skipping to the enactor untargeted — AI picks its own target.
"Up to one" declines are a real answer. Noxious Gearhulk executes whole
(browser-verified: destroy + toughness gain, no LLM); tapped Powerstone
tokens exist. E7b (player targets + subject-power amounts: Bloodgift,
Terror of the Peaks, Flayer) declared, rides with E8.

**E6 ("can't be blocked") landed the same day:** merged corpus **227/310
(73.2%)** — a declared honest regression with the release's biggest catch:
widening the partial-claim check exposed **Combat Research applying its
"as long as … legendary" pump UNCONDITIONALLY and Thran Power Suit's
for-each pump applied as flat +1/+1** (both live mis-executions in
deck A, now refused by the report; the engine-side ATTACH_RE
all-or-nothing fix is named follow-up work). Unblockable is real in three
forms (statics grant / granted flag / own standalone sentence), qualified
forms deliberately excluded, blocks refused AT DECLARATION with a log
line; the scenario loader gained `attachedToName`.

**E5 (mill + scry/surveil served) landed the same day:** merged corpus
**230/310 (74.2%)**; floor **Elvish 68 → 67** — a DECLARED honest
regression: the new rule-9 guard at the trigger level (an ability with an
unreadable sibling refuses whole, mirrored into the report's probe in the
same commit) caught **Elvish Warmaster making a token on EVERY Elf
entry** against its printed "only once each turn", and would have caught
Cemetery Tampering milling three while dropping its hideaway payoff.
`MILL` is pure state; `LOOK_TOP` leaves `pendingLookRequest` on game
state for the player (autosave-safe; browser-verified) and uses the
scry-land policy for the AI. Emry, Stitcher's Supplier, Doom Whisperer,
Perpetual Timepiece, Simulacrum Synthesizer execute. Overlord of the
Balemurk deferred by name (RECURSION_TO_HAND needs the E2-style
registry guard first).

### The rule this session adds

**Feed scoping is not ability scoping.** A bus can select which CARDS see an
event, but a card is a bag of abilities with different scopes — Sheoldred
carries "your upkeep" and "each opponent's upkeep" in one text box. The
predicate that fires an ability must read THAT ability's wording;
"the feed already scoped it" is exactly how the wrong half fires on the wrong
step, in whichever direction the feed didn't think about.

---

## 2m. 0.6.1 — "The Table You Sit Down At": the front of the app — SHIPPED 2026-08-22 (v0.6.1)

The engine had been the whole project for five releases; the screens around it
had not been touched since 0.2. 0.6.1 is a UI milestone with no engine changes
at all, scoped from one sitting with the app rather than from measurement.

| Milestone | What it did |
|---|---|
| **F1** | One home screen. The splash page, the two-textarea importer and the separate "choose commander" screen collapse into `HomeScreen.jsx`: your side left, opponent right, start button bottom. Fits 100vh with no page scroll. |
| **F2** | `DeckBoxModal.jsx` — the deck box is a real shelf now: saved decks with rename/delete, the built-ins, and a paste panel with **Save to deck box** / **Save & use**. `deckLibrary.renameDeck` added. |
| **F3** | Decks resolve against Scryfall **when they are picked**, not when the match starts, which is what lets the commander picker live in the deck slot. Pipeline extracted to `services/deckImport.js`; name correction moved to `FixNamesModal.jsx`. |
| **F4** | `services/opponents.js` — seven planeswalkers (Jace, Liliana, Chandra, Nissa, Teferi, Saheeli, Elspeth). One entry carries the LLM persona prompt, the Practice-Mode banter and taunts, the greeting, the accent colour and the blurb. `gemini.js` reads all of it from there; the old four hard-coded `switch` personalities are gone. |
| **F5** | The chosen opponent is stored **in `gameState.opponentId`**, so a resumed match faces the same planeswalker. Their portrait is the nameplate above their battlefield, a watermark across their half of the table, the phase-ribbon avatar, and the loser's face on the game-over screen. The Khan is the *player's* icon now. |
| **F6** | `AIConsole.jsx` deleted — "Strategist Core" and "Cognitive Analytics Feed" are gone, thought-process output with them. Everything the opponent says goes to **Table Talk**, which inherits the space. "Tabletop Action Console" → "Game Log". |
| **F7** | First-run wizard: `SetupWizard` gains a `firstRun` mode with a welcome panel and a "what you'll see next" panel around the existing provider steps. Opens by itself when nothing is configured. |
| **F8** | Company/copyright/bug-report furniture removed from the UI, README and this document. `appInfo.js` is version data only. |

**Portraits are pending art.** `src/assets/planeswalkers/<id>.png` is picked up
automatically by `services/portraits.js` (`import.meta.glob`, so Electron's
`file://` origin gets a rewritten URL — a `/public` path would not). Any id
with no file falls back to a monogram sigil on the walker's accent colour, so a
half-filled folder is fine and the app never renders a broken image.

**One thing this surfaced rather than caused:** both preset decks were **101
cards**, one over a legal Commander deck. The old importer displayed *line*
count (78), which hid it; the new slot shows the expanded count. Seventeen
releases old, and fixed in §2n below.

---

## 2n. 0.6.1 — the two preset decks were 101 cards — FIXED, shipped in v0.6.1

Both shipped decklists in `src/services/presetDecks.js` expanded to **101
cards**. Each list includes its commander and `initializeGame` filters that
line out of the library (`gameEngine.js:49`), so every Practice Mode game on
a shipped deck dealt a **100-card library behind a commander instead of 99** —
one card over a legal Commander deck.

**Root cause: v0.2.0's "special lands (N5)".** That commit added
*two* nonbasic lands to each preset and paid for only *one* — Elvish gained
`Underground Mortuary` and `Verdant Catacombs` against `14 Forest` → `13`,
Simic gained `Hedge Maze` and `Misty Rainforest` against `13 Island` → `12`.
Both decks were legal at v0.1.0 and 101 cards in **every tag from v0.2.0
through v0.6.0 — seventeen releases**. It hid because each list is 78 lines
and only its two basic-land lines carry a quantity above 1: anything counting
lines, or counting the 78 unique names the deck reports resolve, saw a
legal-looking deck. The file header's claim that these are "script-verified
legal 100-card Commander decks" was the one thing about them no script had
ever verified.

**Surfaced by the 0.6.1 deck slot** (§2m), which shows a deck's expanded card
count where the old importer showed its line count — the one number that had
never been wrong. Note the correction to that section's first reading: the data
was not "wrong since the presets were written", it was right at v0.1.0.

**The fix is the cut that release owed — one basic land per deck, chosen against
the pip counts rather than by taking the last line off.** Both lists ran **39 lands** on top of a
heavy accelerant package — Elvish: 8 mana creatures/rocks + 4 land-search
spells; Simic: 6 mana creatures + 11 land-tutor effects — so the land is what
the deck misses least.

| Deck | Cut | Why that basic and not the other |
|---|---|---|
| **Golgari Elves** | `12 Swamp` → **11** | 60 green pips against 22 black, and green carries the tightest cost in the deck — `Llanowar Tribe` {G}{G}{G}, plus seven {G}{G} cards. Black peaks at {B}{B} (the commander, `Sign in Blood`, `Casualties of War`) and still sees **24 sources**: 20 producing black outright, plus `Evolving Wilds`, `Terramorphic Expanse`, `Verdant Catacombs` and `Myriad Landscape`. Cutting a Forest instead would have trimmed the color three quarters of the deck's pips ask for |
| **Simic Ramp** | `13 Forest` → **12** | Land sources were already dead even at **G 21 / U 21** — `Halimar Depths` is blue-only and cancels the extra Forest — but blue is the tighter color: the deck has **no nonland blue producer at all**, its double-pip costs are mostly instants that must be cast off lands alone, and `Blue Sun's Zenith` wants {U}{U}{U}. Green keeps 6 mana creatures and 11 effects that fetch a Forest out of the library |

Both decks are now **100 cards / 38 lands**, and `coverage-report --presets`
reports `100 cards · 78 unique resolved` for each. Executable coverage is
unchanged — **Elvish 66/78, Simic 62/78** — because a duplicate basic was
never a distinct rung. Gates after the fix: `npm test` 1446 passed + 1
expected-fail / 96 files, `npm run lint` 0 errors.

### The rule this fix adds

**A quantity is a card count, not a line.** Every check that had ever been run
over these lists counted names — the deck reports resolve 78 unique cards and
say so — and a legality bug lived in the two lines where quantity and line
count differ. Any future assertion about deck size must expand the quantities.

`src/services/__tests__/presetDecks.test.js` pins it: every preset is asserted
at 100 expanded cards, one copy of its commander, a 99-card library behind it,
and no repeat except basic lands — through the app's own `parseDecklist`, not a
second parser written for the test that could disagree with the one building
the real library.

---

## 2o. 0.6.1 F9 — five official precons, picked by measurement

The app shipped two decks, both built against this engine and both scoring
higher on `coverage-report` than anything nobody tuned. Five official
preconstructed decks now ship alongside them, transcribed verbatim from
MTGJSON's deck data (never typed out by hand, never reconstructed from memory).

**The field was 15 candidates, and the ranking flipped when the second number
was added.** Executable coverage alone puts these three on top:

| Deck | Executable | Commander |
|---|---|---|
| Animated Army | **75.0%** | Bello, Bard of the Brambles — **silent** |
| Food and Fellowship | **73.6%** | Frodo — **silent**, and the deck has *two* commanders |
| Blood Rites | **71.6%** | Clavileño — **silent** |

*Silent* means no rung at all: nothing in Practice Mode, enactor-dependent with
a model. Applied to the one card guaranteed to be cast every single game, that
is a worse deck to hand someone than a lower-scoring list whose commander
works. Six of the 15 commanders are silent (Bello, Clavileño, Atraxa, Hakbal,
Frodo, Pantlaza) and two more parse a cost but emit nothing (Osgir, Daretti).

**Selected — the best decks whose commander executes, spread across all five
colours:**

| Key | Deck | Commander | Colours | Executable | Silent | Commander rung |
|---|---|---|---|---|---|---|
| `prosper` | Planar Portal (AFC) | Prosper, Tome-Bound | BR | 52.0% | 12 | `abilityExecutes` |
| `vrondiss` | Draconic Rage (AFC) | Vrondiss, Rage of Ancients | RG | 62.7% | 14 | `abilityExecutes` |
| `osgir` | Lorehold Legacies (C21) | Osgir, the Reconstructor | RW | 68.3% | 12 | `abilityCostOnly` |
| `nghathrod` | Mind Flayarrrs (CLB) | Captain N'ghathrod | UB | 57.3% | 24 | `statics` |
| `greyfax` | Forces of the Imperium (40K) | Inquisitor Greyfax | WUB | 57.8% | 23 | `statics` |

Osgir is the one exception to the rule above: `abilityCostOnly` is a partial,
not a silence — the cost parses and the effect does not emit — and the deck
around him has the best coverage and the fewest silent cards of any list whose
commander is not fully dead. Planar Portal is the lowest-scoring deck here and
was kept deliberately: Prosper's end-step exile is exactly what 0.6.0 E12a
built (casting from a zone that is not your hand), and it is the most-played
commander in the field.

**Deliberately not shipped:** Elven Empire (KHC). It is a fine deck at 65.8%,
but its commander is Lathril — already the `elves` house deck's commander, at
84.6%. Two entries in the deck box for the same commander, one of them 19
points worse, is a worse shelf.

**The preset baseline is now seven decks**, and `--presets` scores all of them.
The two house decks keep their trend rows; the five precons are the new
untuned measurement, and they say something the house decks cannot: against a
real precon the engine executes roughly **55–68%** of the non-land cards, not
the ~80% the tuned decks report.

| | house | precon |
|---|---|---|
| Golgari Elves | 84.6% (66/78) | |
| Simic Ramp | 79.5% (62/78) | |
| Lorehold Legacies | | 68.3% (56/82) |
| Draconic Rage | | 62.7% (47/75) |
| Forces of the Imperium | | 57.8% (48/83) |
| Mind Flayarrrs | | 57.3% (47/82) |
| Planar Portal | | 52.0% (39/75) |

**Where the precons break, in order of how often it shows up:** saga lore
counters (`As this Saga enters and after your draw step`), `Squad {N}`, impulse
exile that grants permission to play (`Until end of turn, you may cast spells
from among those exiled cards`), cost reduction (`This spell costs {N} less`),
counter-doubling replacements (Corpsejack/Branching Evolution), and
`this creature gets +N/+0 until end of turn` inside an activated ability. That
list is the 0.6.2 roadmap, and it came from decks nobody wrote for this engine.

---

## 2p. 0.6.2 — "Precon Truth" — SHIPPED 2026-08-23 (v0.6.2)

Scoped from `coverage-report --presets` over the seven decks 0.6.1 shipped.
Full record, milestone by milestone, in `docs/milestones/precon-gaps-062.md`.

| Milestone | What it did |
|---|---|
| **G1** | Impulse exile that grants permission to PLAY, inside a window that closes. Turn ordinals in `engine/phases`; the sweep at the turn boundary; `castableFromExile` refuses a lapsed stamp. Prosper's Mystic Arcanum, Commune with Lava. |
| **G2** | Look at the top N, take one, bottom the rest — **not** the tutor rung: no shuffle, and the cards under the window keep their order. Harald and Elvish Rejuvenator, both in the HOUSE deck. |
| **G3** | Dice: the roll, the outcome table, and the `diceRolled` event. Component Pouch and Vrondiss's second ability. |
| **G4** | Modal TRIGGERED abilities, and stack targeting so a mode may target a spell. Hullbreaker Horror. |
| **G5** | Squad. Six cards in Forces of the Imperium, the most common single shape in that deck. |
| **G6** | **The per-ABILITY count in `coverage-report`**, plus `--abilities "<card>"` to inspect one card rung by rung. |
| **audit** | The measure audited against the engine, then the missing events built from what it found. |

### The two numbers, at release

`classify` answers a question about a CARD; the ability count asks the same
question one level down. **Steer by the second.**

| Deck | CARDS | ABILITIES |
|---|---|---|
| Golgari Elves (house) | 87.2% (68/78) | **80.3%** (94/117) |
| Simic Ramp (house) | 79.5% (62/78) | **71.6%** (96/134) |
| Lorehold Legacies | 64.6% | **64.1%** |
| Forces of the Imperium | 62.7% | **62.3%** |
| Draconic Rage | 57.3% | **59.9%** |
| Mind Flayarrrs | 58.5% | **52.5%** |
| Planar Portal | 52.0% | **50.0%** |
| playtest decks (merged) | 79.7% (247/310) | **72.5%** (421/581) |

**Three of these went DOWN during the release and that was the point.** 0.3.2's
rule, unchanged: refusing to over-claim always reads as a regression in this
table, and it is the pass condition.

### What the audit found, which is the real story of 0.6.2

Every item below was invisible to the card metric and none was on the plan.

- **A commander drained its own controller.** Vrondiss's "deal 1 damage to
  ITSELF" emitted `CHANGE_LIFE` on the controller, because `toMutations` read
  every damage target that was not an opponent or a player as "the controller".
  Nothing could see it until G3 gave the trigger an event to fire on.
- **Seventeen compiled triggers could never fire.** They parsed, they emitted,
  and no event on the bus reached them. `classify` had counted them as working
  cards since 0.3.3. Four events (`draw`, `discard`, `playFromExile`,
  `tokenEnters`) plus `combatDamageBatch` reached eight of them; eleven remain.
- **A whole deck's plan had never run.** Prosper's Pact Boon — "whenever you
  play a card from exile, create a Treasure" — had no event behind it, so
  Planar Portal's Treasure engine had never once fired. It works now, driven
  end to end.
- **Three cards reported executable and did nothing.** `amount: "X"` became
  `CHANGE_LIFE` with NaN, which the applier's own `!amount` guard swallowed:
  Scourge of Valkas, Chain Reaction and Magmaquake — two of them board wipes
  that had never dealt a point of damage.
- **The 101-card presets** (§2n) were the same class of finding, one release
  earlier: seventeen releases of an illegal deck behind a count that measured
  lines.

### The rule 0.6.2 adds

**A measure must know which rung owns a clause — and that now includes the
measure itself.** The per-ability count filed `Equip {0}`, "no maximum hand
size" and "Enchant creature" as dead on its first run, because `equipment.js`,
`handSize.js` and `auras.js` own them and nothing had asked. All three are
asked by RUNNING the rung rather than matching a phrase. That is the eleventh
time this project has been bitten by the same trap and the first time the
measure caught it the same day it was written.

**And one level down: a sentence that swallowed a second clause refuses whole.**
0.6.0 E1 applied that to statics; sentences went unchecked until now.

---

## 2q. 0.6.3 — "Granted Keywords" — SHIPPED 2026-08-24 (v0.6.3)

**Full record in `docs/milestones/granted-keywords-063.md` (milestone prefix H); the roadmap
lead in §5 carries the summary of H1–H7.** Scoped from one player debug log
rather than from the roadmap, and both halves were the same mistake a rung
apart: *a question about a game object, answered without asking which layer
owns the answer.*

### The rule this release adds

**Ask the layer that owns the answer, not the object.** `hasKeyword(card, …)`
is the wrong question whenever the keyword can be granted, and haste, shroud
and hexproof are granted far more often than printed. Every consumer that
decided something by a keyword — attacker legality on both sides, the vigilance
tap, the `{T}` gate, mana-source usability, block legality, indestructible —
now takes the statics map and asks it. H4's other half is the same rule pointed
at data rather than code: Scryfall's `keywords` array lists what a card HAS and
never what it GRANTS, so it is authoritative and the rules-text substring never
was. That one change corrected 114 wrong answers across the corpus with zero
regressions.

**The corollary, which cost three of the seven milestones:** running the corpus
finds what reading the patch does not. The adversarial pass refuted five of
seven, and three of the defects it found were *introduced by the milestone under
review* — H1 caused a hard combat stall in a shipped precon, H6 turned a clean
hand-off into a half-resolution that logged success, and H7's one new working
effect was 1 damage annihilating a planeswalker. Twice the patch looked right
and the measurement disagreed.

### What else the tag carries

**The opponent roster has faces.** Seven portrait slots have existed since
0.6.1 with nothing in them, so every opponent rendered as the monogram sigil
fallback. `src/assets/planeswalkers/*.webp` fills them — generated art at
768x1024 native, WebP q90 (6.6 MB of PNG becomes 677 KB). Adding an eighth
opponent is one entry in `opponents.js` and one image file.

This is content work sitting in an engine milestone's tag, which is worth
knowing when reading the history later.

---

## 2r. 0.6.4 — "Any Target" — SHIPPED 2026-08-24 (v0.6.4)

**Full record in `docs/milestones/any-target-064.md` (milestone prefix J).** Scoped from the
0.6.3 follow-up list, re-verified against the working tree rather than taken on
trust — which was worth doing, because one entry on that list was already fixed.

One defect wearing three hats: **0.6.3 H4 built a targeting layer and the rung
that most needed it never called it.** `"any target"` is a choice between a
permanent and a face (CR 115.4), and the rung serving it read every creature on
both battlefields with no `canTarget` call — the only targeting site in the
engine that did not ask. Warstorm Surge offered shroud and hexproof creatures
and offered no planeswalker at all.

**Cards that now execute:** Shivan Hellkite, Sanguinary Priest (J3), Scourge of
Valkas, Bosh, Iron Golem (J3b). Draconic Rage 37 → 39, Lorehold Legacies 50 →
51, Forces of the Imperium 48 → 49; the other four presets byte-flat, which was
the pass condition. Damage to a planeswalker outside combat now removes loyalty
per CR 306.8 — the half 0.6.3 H7a left open when it stopped the rung destroying
walkers outright.

### The rules this release adds

**An amount nobody can compute must refuse, not resolve.** `parseXCount` reads
"the number of [tapped] <noun> you control" and nothing else; Bosh's amount is a
property of the COST and travels on the stack item, and the rung refuses when no
record arrived. No record, no number. 0.6.2 already paid for the alternative — a
NaN amount the applier's own guard swallowed, reported as success.

**Serve a shape only where its consumer can reach it.** A scry rider built for
Alibou worked, and was reverted: its only corpus consumer is unreachable and it
broke 0.6.2 G8's deliberate refusal. Machinery whose consumer cannot reach it is
0.5.1's "tested but wired to nothing" class.

### What the DRIVES found that the patches did not

Three of this milestone's defects came from running the game, not reading the
diff — and **two were pre-existing bugs with the same author-shape: a rule fixed
at one call site and left at its siblings.**

| | |
|---|---|
| **J2b** | Shivan Hellkite KILLED a 3-loyalty Daretti in one activation. A walker placed straight onto the battlefield carries its printed `loyalty` string and no loyalty COUNTERS, so `loyaltyOf` read zero. Same defect H7 shipped and H7a fixed, through a new door — and the COMBAT path had the identical hole. |
| **J3b2** | Activating Bosh left TWO Bosh entries sharing one instanceId. `applyMutations`' resolving-spell fallback re-entered the source permanent. **0.4.2 Y1b fixed exactly this at ONE of its three call sites**; the player's non-mana path and the AI's kept passing `resolvingCard`. |
| **Alibou** | reclassified out of J3b entirely — not an amount problem. Its trigger has no event to fire on. |

### Deliberately deferred, with the reason written down

**J3c — mode-gated permanent abilities.** Outpost Siege's `• Dragons —` chapter
compiles as a `spell` ability. Making it `triggered` is nearly two lines and
would be WRONG: it would fire whether or not the player chose Dragons — the
over-claim direction, right half the time and silent about it. Doing it properly
needs a mode chosen on entry, stored on the permanent, gating which abilities
are live: the same machinery item 2c records as missing for **Class levels and
leveler bands**, and it would unblock Barbarian Class and the Saga chapter
family. A milestone, not a pre-tag fix, and it touches `matchTriggeredAbilities`.

**J3d — an `attackBatch` event.** Alibou is "whenever one or more artifact
creatures you control attack". The engine emits `attack` once PER ATTACKER, so
classifying it there fires it once per attacking artifact creature. It needs an
event fired when the declare-attackers step CLOSES, which belongs in the
`advanceStepFrom` funnel (0.4.4's rule), not bolted onto the three per-attacker
emission sites.

---

## 2s. 0.6.5 — "Staged Abilities" — SHIPPED 2026-08-24 (v0.6.5)

**Full record in `docs/milestones/staged-abilities-065.md` (milestone prefix K).** Scoped from
0.6.4's deferred J3c — "mode-gated permanent abilities, for Outpost Siege" — and
the measurement made it four times bigger: **five cards across four decks**, all
needing the same thing.

> A permanent carries a STATE, and that state decides which of its abilities are
> live.

Outpost Siege's chosen mode, Barbarian and Warlock Class's levels, Kiora Bests
the Sea God and Birth of the Imperium's chapters. This is the machinery 0.6.3
recorded as missing in item 2c.

Simic Ramp 61 → 62, Planar Portal 38 → 39, Draconic Rage 39 → 41, Forces of the
Imperium 49 → 50; the three decks with no staged card did not move, which was the
pass condition. A Saga was driven end to end on the natural path — Kraken on
entry, chapter II after the draw step with the step HELD until it resolved,
chapter III the turn after, sacrificed into the graveyard — and correctly ignores
the OPPONENT's draw step.

### The rules this release adds

**A permanent's state decides which of its abilities exist, and exactly ONE place
answers that.** `abilityIsLive` binds the trigger rung, `activatableAbilities`,
`manaAbilities` and `orphanedManaAbilities`. Gating only the trigger rung would
have left a Class's level-3 ACTIVATED ability on the click menu at level 1 — the
one-call-site-of-three shape that cost 0.6.4 two separate bugs.

**What the ENGINE can reach is a different question from what a permanent HAS.**
`stageReachable` is a second function on purpose: the rung needs the second,
`coverage-report` needs the first, and answering both with one would have counted
every band and chapter as working the moment it compiled. Each of K2/K3/K4
flipped its own machinery flag in the commit that built it, so the abilities
re-entered the denominator in the same change that made them reachable.

**Both new states are COUNTERS**, which is why they needed no plumbing: saves,
the counter UI and the CR 614 replacement layer already work on counters.

### Three defects, none of them in the plan

| | |
|---|---|
| **K1** | Barbarian Class's LEVEL 3 trigger fired at level 1 — classified, matched, `triggerReachable` true, no level counters on the card. Practice Mode was saved only by the accident that its effect is unparsed. 0.6.3 H3 closed this for the statics rung and left the trigger rung open. The one BUG here rather than a missing feature, which is why K1 landed first and alone. |
| **K2** | **`coverage-report` was lying in its SECOND measure.** The per-ability scorer called `decisionServedTrigger` with no reachability gate while the card-level scorer always had one — the exact drift that file's own header warns a second measure invites. Moved two numbers down, one of them unrelated to this milestone. |
| **K4** | **The first state-based action whose condition arrives without a mutation.** This engine runs SBAs at the end of `applyMutations` and nowhere else, which is not CR 704.3. It never showed before because whatever makes a creature die is itself a mutation. Measured: a finished Saga sat on the battlefield through a full turn cycle including the opponent's combat. |

### Deliberately deferred

**K5 — `leavesBattlefield` as a real event.** Outpost Siege's Dragons chapter
compiles correctly and cannot be delivered: that phrase has no event pattern.
`dies` alone has six emission points and this needs all of them plus bounce and
exile — miss one and the trigger fires in some places and not others.

**K6 — run the SBA loop at priority (CR 704.3).** K4 works around it with a
narrow Saga-only sweep in the step funnel, pinned by a test proving it cannot
disturb the creature or planeswalker sweeps. The general gap is open and now has
a measured example.

Both Classes and both Sagas remain honestly flagged HALF-WORKING; their band and
chapter EFFECTS are parser work, not more staging.

---

## 2t. 0.6.6 — "Priority and Departure" — SHIPPED 2026-08-24 (v0.6.6)

**Full record in `docs/milestones/sba-and-leaves-066.md` (milestone prefix L).** The two
follow-ups 0.6.5 left, taken in the order the measurement argued for rather than
the order they were written down — K5 was carried first and demoted, because
sweeping the presets found **exactly one** card that triggers on a permanent
leaving the battlefield.

**L1 — state-based actions where a player receives priority (CR 704.3).** This
engine checked them at the end of `applyMutations` and nowhere else. For every
SBA that existed before 0.6.5 the difference was unobservable, because whatever
makes a creature die is itself a mutation — the check and its cause arrived
together. A Saga is the first whose CONDITION arrives without one, which is how
0.6.5 K4 found it. K4's narrow Saga-only workaround is deleted; the full loop
runs. The cycle `priority → sba → events → priority` was broken by moving the two
pure grant primitives to a leaf, `engine/priorityCore.js`, with priority.js
re-exporting them so no import path changed — 0.6.3 H1's move one module over.

**L2 — `leavesBattlefield`, through ONE departure funnel.** `emitPermanentLeft`
asks both questions, `dies` (only into a graveyard, CR 700.4) and
`leavesBattlefield` (always). `dies` alone had six emission points and a
departure event needs all six plus the exits that are not deaths; six sibling
additions is six chances to miss one, and an under-firing trigger is invisible.
Draconic Rage abilities 92 → 93.

### The rule this release adds

**`X || default` and `if (x)` are the wrong shape for any value whose ZERO is
meaningful.** Third time for this class. `withStartingLoyalty` guarded with
`if (counters.loyalty)`, so a walker legitimately AT zero was re-stamped to its
printed loyalty and made immortal — the exact failure `planeswalkers.js`'s own
header warns about one function over, and exactly what `hasKnownLoyalty` exists
to distinguish. 0.6.4 J2b added that guard to `damagePlaneswalker`, did not add
it here, and in the same commit started calling this from the scenario loader,
which is what made a latent bug reachable. While it lasted, a scenario board
could not express a dying planeswalker at all — and scenarios are how this
project reproduces bugs.

### A test that asserts a REFUSAL is an asset, not a placeholder

Two tests failed when L2 landed: 0.6.4 J3's and 0.6.5 K2's, both pinning "Outpost
Siege cannot fire" with the reason in the comment. That is the property they were
written for. A refusal pinned by a test announces itself the moment something
starts serving it, instead of quietly becoming a lie. Three milestones closed one
card — J3 built the rung, K2 made the chapter a real trigger gated on its mode,
L2 gave the bus the event.

### Deferred

**L3** — `progressPhase` (services/gameEngine.js) re-implements the priority
grant inline instead of calling `beginStepPriority`. Unfixable from inside this
release: `gameEngine` cannot import `sba.js`, because `sba → events → gameEngine`
is another cycle. The step boundary is covered from the Tabletop funnel meanwhile.

---

## 2u. 0.6.7 — "Chapters and Bands" — SHIPPED 2026-08-24 (v0.6.7)

**Full record in `docs/milestones/chapters-and-bands-067.md` (milestone prefix M).** 0.6.5 and
0.6.6 made the Classes and Sagas REACHABLE — levels and chapters exist, arrive on
time, and gate correctly. All four then sat HALF-WORKING, because reaching an
ability is not the same as being able to run it. This is that parser work.

| card | before | after |
|---|---|---|
| Kiora Bests the Sea God | 2/3 | **3/3, fully served** |
| Warlock Class | 2/5 | 3/5 |
| Birth of the Imperium | 1/3 | 2/3 |
| Barbarian Class | 2/5 | unchanged |

**M1 — reminder text is not an ability.** The first dead row on all four cards
was parenthesised reminder text the compiler had minted into an ability. It has
to UNWRAP wholly-parenthesised lines, because that is how Scryfall prints a
land's mana ability — so the split was measured: thirteen such lines in the
corpus, eleven real mana abilities, two reminder text, and the two are exactly
the Class and Saga lines. The discriminator is what a parenthesised ABILITY
always has and reminder text never does: a cost separator or a mana symbol.

**M2 — "each opponent sacrifices a creature of their choice"**, through the rung
Archfiend already had. **M3 — a life-lost-this-turn tracker.** **M4 — "they don't
untap during their controller's next untap step."**

### The rules this release adds

**Scope a shape by its REACH, not by the card that prompted it.** Every remaining
clause was swept across the whole corpus before any was built; the three chosen
touched eight card-slots across four decks and the four rejected were one card
each. Two of those four turned out not to be parser work at all — a CR 614
replacement effect and a new trigger event.

**A shared answer, the fourth time.** "What may be picked" for a sacrifice was
computed in FOUR places — the rung, the AI policy, the modal, the completion
handler — and three hardcoded `creature`. Right while one card had the shape,
wrong the moment a `permanent` printing arrived. The completion handler was the
dangerous one: the selection means OPPOSITE things in the two printings, and
reading one as the other sacrifices the board.

### What the existing tests caught

**A pinned refusal caught a silent no-op.** Teaching the parser Earth-Cult
Elemental's sacrifice rows made them parse — and 0.6.2 G3's test failed, because
dice rows resolve as PLAIN MUTATIONS and a rung-only atom emits nothing inline.
The card would have rolled its die and done nothing while reporting executable.
`diceTable` now refuses any row carrying a RUNG_ONLY kind.

**The report had to be taught, again.** M3's first measurement moved nothing:
`coverage-report` probes with a synthetic state that had no tracker, so the atom
correctly refused at zero and the whole shape scored dead. `PROBE_STATE` supplies
the turn trackers now.

**And a correction worth keeping:** reading "not listed in the half-working
section" as "fully served" is wrong — that list TRUNCATES. The half-working COUNT
is the instrument.

---

## 2v. 0.6.8 — "One Question, Three Bugs" — SHIPPED 2026-08-24 (v0.6.8)

**Full record in `docs/milestones/one-question-three-bugs-068.md` (milestone prefix N).** Scoped
from a player's question rather than from a plan: *"does the AI believe it has to
play a land at the beginning of MAIN1 before doing anything else? Even when it
has a Lotus Cobra it plays a land first and loses out on the additional mana."*

**The harness was not forcing it, and the model was not being dumb.** Playing the
land first is the CORRECT play with a Lotus Cobra. Answering the question
properly turned up three independent defects stacked, any one of which alone
would have made the card look broken.

| | |
|---|---|
| **N1** | `applyAiAction`'s pause contract was maintained BY HAND at `CAST_SPELL` and `ACTIVATE_ABILITY`. `PLAY_LAND` routes through `enterBattlefield`, a landfall trigger goes on the STACK, and the queue ran straight on. Now asked of the stack itself, because "which actions can stack something" is not a list anyone keeps correct. |
| **N2** | Lotus Cobra adds "one mana of ANY COLOR" — a choice — and `toMutations` refuses every choice-shaped production. That refusal is right; what was missing is anybody to ASK. The activated half always had an asker (the click flow); a trigger has no click, so the decision rides GAME state through the chooseOne channel. |
| **N3** | `shouldPause` was assigned inside a lazy `setGameState` updater and read on the next line, so **N1 alone changed nothing a player could see**. Closed with `flushSync`, and the toasts moved out of the updater — StrictMode was double-firing them. |

For the record, the ordering question itself: no rule in the prompt, no sorting
in the executor. Practice Mode's `dummyAi` hardcodes land-first at literally
`// 1. Play a land`, but that is the scripted opponent, not the LLM path.

### The rules this release adds

**A contract stated in a doc comment is not enforced by the doc comment.**
`applyAiAction` described its pause invariant accurately since it was written and
maintained it at two of the branches that owed it. The fix was to ask the STACK —
the thing the invariant is about — not to add a third branch and hope the fourth
remembers.

**A fix nothing can hear is not a fix.** N1 was correct, tested, and completely
invisible in play. The only way to know was to drive it, and it was worth saying
so plainly rather than reporting it as done.

**Answer the question that was asked, then keep pulling.** Stopping at "no, the
harness does not force it" would have left "the model is being dumb" as the
accepted explanation for three real bugs.

### Driven

Before: land, tap a Forest, cast, and the Cobra trigger resolving afterwards
having done nothing. After: land, `[Trigger] "Lotus Cobra": AI adds 1×{G}`, then
the cast — paid entirely out of the trigger's mana, with all three Forests left
untapped and zero `[Mana]` tap lines in the turn.
`scenarios/cobra-landfall-mana.json` reproduces it.

---

## 2w. 0.7.0 — "Attached" — SHIPPED 2026-08-26 (v0.7.0 public, Latest)

**Full record in `docs/milestones/attached-070.md` (milestone prefix P).** Scoped from the
the scoping question — *make the four playtest decks playable* — by a measurement
fan-out over every dead-ability cluster in `deck-playtest.txt`, with three
adversarial critics attacking the reach claims before anything was written.

| | merged cards | merged abilities |
|---|---|---|
| baseline (v0.6.8) | 237/310 (76.5%) | 409/581 (70.4%) |
| **after 0.7.0** | **247/310 (79.7%)** | **434/581 (74.7%)** |

Per deck: deck C 78→**80** cards / 126→**131** abilities; **deck A 64→68 /
116→127** (67.8% → 74.3%, the deck the release was scoped around); deck D 58→57 /
88→**92**; deck B 79→**84** / 131→**137**. Preset floor: Elvish **67**, Simic 63,
Planar Portal **40**, Draconic Rage **42**, Lorehold 50, Mind Flayarrrs **47**,
Imperium **53** — six of seven up, and Lorehold's −1 is a live cheat removed.

| | |
|---|---|
| **P0** | The report re-fetched all 310 names per run, so the instrument **could not be run concurrently at all** — parallel probes rate-limited each other into HTTP 429 and the loader threw on the first. Disk cache + `Retry-After` backoff, 22s → 1.9s, cold and warm output byte-identical. |
| **P1** | **A rung that owns a CARD does not own every CLAUSE on it.** `classifyPerAbility` opened with `if (wholeCardRung) return { served: true }` for every row. Both narrowed arms ask the OWNING RUNG about the clause — the same predicate, handed a card wearing only that sentence. Five rungs it had never asked at all are asked now. |
| **P2(a)** | A registry entry read the whole card, and the scripted rung sits ABOVE the compiled one and answers `handled: true` — so a wrong match REPLACED the card's resolution. Casting **Tezzeret** returned a free artifact and **the planeswalker never entered**; all three of **Liliana**'s loyalty abilities reanimated. `etb-tutor-to-hand` was matching **Angel of the Ruins** on its PLAINSCYCLING reminder text in a shipped precon. |
| **P2(b)** | **Imprisoned in the Moon tapped for a free {C}** — `getManaProduction` split its line on the colon and read the QUOTED ability inside it. Exactly one card in 709 changes. |
| **P2(c)** | **Cultivator Colossus died the instant it resolved.** The real fix already existed on an abandoned branch, complete with 31 tests, **never merged**, 79 commits behind, and recorded in the project's own memory as landed. Recovered and conflict-resolved. |
| **P3** | **The Practice-Mode AI could not attach an Aura at all**, and `sweepOrphanedAuras` filtered on `attachedTo` being SET — so a never-attached Aura was never swept and sat on the battlefield all game, unremovable. |
| **P4** | Two atoms with working emitters were missing from `TARGETING_KINDS`, so nothing ever aimed them. The companion `ownSideOnly` was mandatory: it is the only place the targeting vocabulary WIDENED. |
| **P5** | The attach scan swept globally and inherited none of `staticClauses`' guards. Ancestral Mask granted +2/+2 for zero enchantments, Blackblade Reforged +1/+1 for zero lands. The keyword veto also threw away readable grants. Declared negative: −5 cards, presets untouched. |
| **P6** | The ceiling was the RECORD's shape. `keywordParams`, `addedTypes`, `blockExcept`. Conditional attach on a CLOSED vocabulary, granted ward with its cost, `can't be blocked except by`, the hexproof longhand, and "commander" as an anthem subject. |
| **P7** | `validateCosts` answered `{ok: true}` for **Crew 3 with zero creatures**. Five Vehicles across the decks could never attack. One seam, and crew is the first cost that is a THRESHOLD rather than a count. |

### The rules this release adds

**A rung that owns a card does not own every clause on it.** Five separate
scoping clusters each found a piece of P1 and each budgeted a fifth of one fix.

**An unserveable ITEM in a list is not a reason to refuse the list — but a
CONDITION is.** P5 split 0.6.3 H3's veto in half. Dragonfire Blade's +2/+2 is
real; *"gets +2/+2 and has flying if you control an Island"* still refuses whole,
because the condition governs the P/T exactly as much as the keyword.

**Build it, measure it, and then do not claim it if nothing reads it.** P6 built
`addedTypes` and `nonbasic landwalk`, measured both, and excluded both from the
coverage answer because no consumer passes the map or the board. That is the
difference between the projected +10 cards and the delivered +6, and it is the
right side to be wrong on. Both say in-code what would retire the exclusion.

**A finished fix can be sitting on a branch.** P2(c) was scoped as a three-line
containment and turned out to exist already, fully tested, unmerged since
2026-08-21 — while the project's memory recorded it as shipped. Check
`git branch -a --contains` before re-deriving anything the notes claim landed.

---

## 2x. 0.7.2 — "Ghost Hand" — SHIPPED 2026-08-26 (v0.7.2 public, Latest)

**Full record in `docs/milestones/ghost-hand-072.md` (milestone prefix R).** Scoped from the
user directly, and the first pure Arena-parity SURFACE milestone: coverage is
byte-identical (250/310 · 438/580) because no engine rung changed.

- **R1 — the ghost hand.** A card castable right now from another zone joins
  the hand fan wearing that zone's chrome (orange border + "Exile" badge +
  a tooltip naming the granter), the way Arena presents it. The list is
  `ghostHandEntries` in `abilities.js` — a read-only surface over
  `castableFromExile`, scanning BOTH exile piles because E12a's permissions
  are owner-keyed. Ghosts cast/play through the SAME handlers as hand cards
  (the 0.4.2 Y2b rule: never a second cast path), offer Cast but not Discard,
  and never count toward hand size. `GHOST_ZONE_CHROME` already carries a
  `graveyard` entry so flashback/escape land as a second map ENTRY, not a
  second surface. Verified in a driven game: free-cast from own exile,
  land-drop from the AI's pile, unstamped cards stay hidden.
- **R2 — standard MTG labels.** "Aether Battlefield" → Battlefield, "Aether
  Resolution Enactor" → AI Resolution, "Aether Stack" → Stack (board header
  and the `gemini.js` prompt line). Card names and chat flavour untouched.
- **R3 — scenarios can stamp an impulse permission.** `mintCard` whitelists
  `castPermission` (copied, never shared) — G1 anticipated hand-built
  scenarios reaching its read sites; now one can.

---

## 2y. 0.7.3 — "The May-Gate" — SHIPPED 2026-08-27 (v0.7.3 public, Latest)

**Full record in `docs/milestones/may-gate-073.md` (milestone prefix S).** One approved
milestone (the may-gate) plus SEVEN live reports from v0.7.2 play, each
diagnosed by an adversarially-verified read-only pass before any code moved,
and — as always — most naming a CLASS:

- **S1** three whole-card-text readers lacked the P2 gate: permanents asked
  for phantom cast-time targets; Reclamation Sage's optional ETB ran as
  mandatory cast removal; casting Y'shtola resolved as a blink spell.
- **S2** `observesAttack` swallowed the binding qualifier: every modern
  self-form attack trigger fired for every attacker (15 cached cards);
  host-bound observers fired for arbitrary attackers. Bear Umbra's
  granted-quote trigger now fires for exactly the host.
- **S3** "enchanted creature" had no host binding anywhere — Endless Evil
  copied the wrong creature; now a `tokenCopyOfHost` atom, a `'host'`
  trigger scope, and attachments serialized into the enactor prompts.
- **S4** Chaos Channeler's pinned dice refusal retired: impulse rows are
  TAGGED and rung-served via `selfImpulseMutation`, fanning ghosts into the
  0.7.2 ghost hand.
- **S5** every orphaned mana ability was triply dead (widget predicate,
  solver exclusion, AI): a TWO-PASS solver now eats token self-sac sources
  only when the cost is otherwise unpayable; ten applier sites consume
  stamped entries through the one applier so `dies` fires.
- **S6** visual identity joined the mint contract: copies carry the source's
  art, artless tokens back-fill real printings by EXACT name, every token
  wears a dashed frame + TOKEN badge.
- **S7 (the milestone)** the emitter never read `optional` — 22 mays took
  themselves, Frilled Mystic auto-countered, Vrondiss auto-self-damaged.
  `soleMayGateShape` + one funnel refusal + a rung that asks the player and
  judges the AI's answer off the actual emitted mutations. The corpus HELD
  at 250/310 · 438/580 because the report was taught in the same commit.
  Bounds recorded: registry mays and spell-tier optionals (Ponder's shuffle)
  still auto-take.
- **S8** pointer-drag: arrange both battlefield rows, drag-to-cast/play from
  the fan through the SAME handlers; "battlefield array order is
  presentation-only" is now a written invariant (reorderBattlefield.js).

---

## 2z. 0.7.4 — "Their Own Text" — SHIPPED 2026-08-27 (v0.7.4 public, Latest)

**Full record in `docs/milestones/their-own-text-074.md` (milestone prefix T).** Six live
reports from one evening of v0.7.3 play plus a seventh the user's debug log
revealed. The converging theme: a card's OWN text failing to bind the card.

- **T1** a trigger wrapper pushed into the graveyard as a phantom card (the
  one direct-push site without the wrapper guard).
- **T2** the reanimate entry's rider channel learns the GAIN twin — Sister
  Hospitaller pays out; the wider rider class is measured and named.
- **T3** "for as long as you control this creature" finally uses the marker
  that existed all along (`controlSourceId`), plus the you-control half in
  the SBA sweep. Mind Flayer's steal ends.
- **T4** Fabricate N expands into a real chooseOne ETB (Z5-served); the
  dies-gate accepts the long templating, waking Marionette's drain; the
  wider stripped-reminder keyword gap is measured and listed.
- **T5** the mute button gates the channel it names, through one choke
  point, persisted.
- **T6** blocker-side "can't block" and Defender enforced — the first
  self-restriction readers in combat legality.
- **T7** ability words no longer kill activated abilities: seven dead
  corpus activations revived, including the player's own commander.

Merged corpus deliberately unmoved; presets +5 cards / +6 abilities
(Imperium 53→55 / 106→110 the biggest mover). Deferred with measurements:
Laelia's exile-counter event, the reanimate rider class, the
permanent-steal inverse, the keyword-reminder list.

---

## 2aa. 0.7.5 — "Anchored" — SHIPPED 2026-08-28 (v0.7.5 public, Latest)

**Full record in `docs/milestones/anchored-075.md` (milestone prefix U).** Three live
reports plus one the log sweep found. A sentence's PLACE in the card
matters as much as its words:

- **U1** the Temple detector reads the ENTRY sentence — Path of Ancestry
  and Lorehold Campus stop scrying on ETB; the real mana-spent scry needs
  per-mana provenance (measured, deferred).
- **U2** the actions menu swallows its own opening gesture's second click —
  closing BOTH "Arcane Sanctum went to the graveyard when I played it" AND
  0.7.1's unreproducible Foreboding Ruins mystery. The swallowed click lets
  the dblclick complete: the accidental discard becomes the play.
- **U3** Fell the Mighty: a wipe thresholded on a target's stat now asks
  for its target and fells only strictly-greater power. TARGETING_KINDS
  gains `wipe`, field-disciplined so plain Wraths stay spec-less.
- **U4** "a +1/+1 counter on EACH …" is a board sweep — Steel Overseer had
  been buffing only itself; Avenger of Zendikar's claim is now EARNED, and
  the coverage probe synthesizes each-filter permanents (Q2/Q4
  generalized).

Merged corpus held at 250/310 · 438/580; Imperium 55→56 / 110→111.

---

## 2ab. 0.7.6 — "Seen and Unseen" — SHIPPED 2026-08-28 (v0.7.6 public, Latest)

**Full record in `docs/milestones/seen-and-unseen-076.md` (milestone prefix V).** Five live
reports, one Wayland console paste, and two defects the fixes uncovered.

- **V0** drag was dead on ALL of Linux: card art is an `<img>`, natively
  draggable, so the browser's own image drag ate the gesture. It shipped
  because S8 was verified with SYNTHETIC pointer events, which never engage
  that path — now proven with trusted CDP input against the real app, A/B.
- **V1** a `cardsExiled` event: Laelia's counter half was a dead claim (the
  first new 0.6.2-audit member since that sweep). Emitted at the appliers,
  batched per side.
- **V2** `observesDies` gains the S2 host arm — AND combat emits casualty
  events before its sweep, because that sweep detaches equipment and the arm
  alone would have silenced Skullclamp entirely.
- **V3** trigger wrappers carry the ability that fired, so Solemn
  Simulacrum's death stops resolving its enters half (Sheoldred and Cruelty
  of Gix, named since 0.7.0, are the same defect).
- **V4/V4b** token copies bring their own ETBs, behind four guards
  (Mirrorworks loop, Gruff runaway, Squad reminder, depth cap); a four-word
  ability word had kept them all on the enactor.
- **V5** the observer loop no longer fires a listener's own registry ETB
  when anything else enters — a plain Grizzly Bears was making Avenger of
  Zendikar create Plants.
- **V6** variable-target spells (Launch the Fleet) are refused at cast, by
  name, rather than resolving into nothing.

Merged corpus 438 → **436 abilities: two DELIBERATE rule-9 drops** (Bojuka
Bog, Nautiloid Ship losing a zone-exile over-claim), verified by a per-card
diff to be the only rows that moved. Presets: Imperium 111 → **113**,
Lorehold 95 → **96**.

---

## 2ac. 0.7.7 — "Said and Done" — SHIPPED 2026-08-28 (v0.7.7 public, Latest)

**Full record in `docs/milestones/said-and-done-077.md` (milestone prefixes W, I, O, H, P).**
One live report, eight cards, and one root cause under a third of it: **the
enactor narrated effects it had no vocabulary to perform.** The log said
"Player mills 4 cards" five times and the library never moved once.

- **W0/W1** MILL, DAMAGE_CREATURE, EXILE_TOP and EXILE_ZONE join the enactor
  schema and validator; six more appliers are documented in place as
  DELIBERATELY withheld, each with its reason, so the list is an argument
  rather than an omission.
- **W2** CR 400.7 — a permanent returning from a graveyard is a new object;
  entry scrubs battlefield residue, with each exclusion argued where it is made.
- **W3** Necromancy attaches itself to what it reanimates.
- **W4** graveyards and exile are rendered to the enactor with card IDs; an
  unknown id is rejected with a reason instead of `console.warn`-and-continue.
- **W5** Hideaway N expands at classification into look-N / exile-one /
  bottom-rest, and tags the hidden card `hideawayOf`.
- **I1/I2** Impending's REMINDER was being read as the card's ability by two
  raw-text gates — five phantom time counters and three real `REMOVE_COUNTER`s
  on a permanent that had none. Both gates read reminders on purpose (Vanishing
  and Fading state their counts nowhere else), so the fix refuses a CONDITIONAL
  entry clause and asks the printed ability first. The impending alternative
  cost stays unimplemented, and honestly counted as such.
- **O1/O2/O3** the Overlord's attack trigger, in three linked places: a filter
  the template could not read, a scripted rung that would have half-served it,
  and an atom the may-gate could not deliver. Fixing any ONE is a regression.
- **H1/H2/H3** hideaway's upkeep payoff — the first graveyard-size condition in
  the compiler, a `playHideaway` effect with a BOUNDED permission, and
  `splitAtCondition`, because the mill's three cards count toward its own
  twenty-card threshold.
- **H4** `isLandEntryOwned` stopped claiming lands whose only special property
  is entering tapped, which frees ten printed ETBs — including five gain-lands
  that had never gained their life.
- **P1** the enactor's action list had its closing note four actions early (my
  own W1 slip, fixed before shipping) and printed counter types as a closed
  enum the validator never enforced.

- **The whole-diff review** found FOUR regressions this release introduced —
  Haven of the Spirit Dragon becoming a no-op that eats the land, "return THIS
  card" filtering on the word "this", the two hideaway LANDS exiling a card
  permanently, and `GRANT_HIDEAWAY_CAST` stamping the oldest tagged card — plus
  one older defect of exactly O2's shape (the guard was wired into one of the
  two recursion entries, so Incarnation Technique and Extract from Darkness
  still dropped their mills). All fixed; five false claims corrected in place,
  including a W2 test proven VACUOUS by reversion.

Merged corpus stays at **436/580 abilities, 250/310 cards** — a coincidence of
two gains and two deliberate rule-9 drops, not a release that changed nothing.
Cemetery Tampering 0/2 → 2/2 and Overlord of the Balemurk 0/2 → 1/2 gained
(its Impending line stays dead on purpose); Incarnation Technique 2/2 → 0/2 and
Metalwork Colossus 1/2 → 0/2 are refusals of clauses that were being
half-served. Presets: Planar Portal 78 → **79**; Draconic Rage 96 → **95**
(Spit Flame refused, Haven of the Spirit Dragon 2/3 → **3/3** gained); Mind
Flayarrrs 91 → **90**.

---

## 2ad. 0.7.9 — "Say So" — SHIPPED 2026-08-28 (v0.7.9 public, Latest)

**Full record in `docs/milestones/say-so-079.md` (milestone prefixes W8, X).** Two rounds of
live play plus one question that turned out to be a bug report. The theme is
what the engine knew and did not say.

- **W8** six kinds of until-end-of-turn residue rode a zone change —
  `tempProtection`, `haste`, the crewed `typeLine`, `skipNextUntap`,
  `loyaltyActivatedThisTurn`, `attackingWalkerId`. The end-of-turn sweep and
  `freshOnEntry` were duplicated prose answering one question and had drifted;
  they are now one function in the leaf module `engine/temporary.js`. The
  restore-then-delete pairs are the trap: flattening them into a name list
  leaves the suite green and strands a Vehicle as a creature permanently.
- **X1** a fetched land obeys its own entry rules. Both fetch paths routed
  around `enterBattlefield`, and the skip discarded the whole CHOICE layer, not
  just tapped-ness — a fetched shock land never offered its pay-2. Also closed
  a double-landfall and a `resolveLandChoice` that charged the wrong player.
- **X2** the VISIBLE-REFUSAL primitive: an as-enters choice the engine cannot
  offer says so instead of being silent. Shipped as a refusal deliberately —
  Serra's Emissary's payoff could not have honoured the answer.
- **X3** "from A graveyard" means either graveyard. **Reanimate could never
  take the opponent's creature**, silently, since 0.3.1. Nine corpus cards.
- **X4** unearth and cycling stopped being offered on the battlefield.
- **X5** the engine stops asserting effects it did not perform — the enactor
  prompt has always forbidden it and nothing checked.
- **X6** Faithless Looting is castable from the graveyard, scoped to exactly
  one card because flashback's exile-on-resolution is a loop guard.
- Plus: the player's as-enters MODE answer was written to the wrong field and
  silently discarded, and "Smart card resolution (AI)" described the opposite
  of its behaviour.

Merged corpus 436 → **435 abilities**, 250/310 cards. One row moved and it is a
deliberate rule-9 drop: Inventors' Fair losing a `fetch-land` claim it should
never have had (its ability searches for an ARTIFACT and puts it in HAND).
Presets: Planar Portal 79 → **78**, the same card; every other preset
identical. **Deliberately not done:** impending (a milestone; every proper
subset is worse than today) and Mesmeric Orb (specced, deferred on a real
untap-step hang risk).

---

## 2ae. 0.7.19 — "What It Deals" — SHIPPED 2026-09-01 (v0.7.19)

Scoped from one live bug report carrying five distinct rules failures, then
from the preset decks' own coverage gaps. Every fix adversarially reviewed by
probe before it landed.

**The five reported bugs, and what each one really was:**

- **Gisela, Blade of Goldnight did nothing all game.** Not a card gap — a
  missing FAMILY. The CR 614 layer had no damage arm at all, and combat damage
  never reaches `applyMutations` anyway (`resolveCombatSide` is pure and
  Tabletop writes life directly). So the family lives in `replacements.js` with
  one arithmetic core (`replaceDamageAmount`), combat asks it explicitly at
  DEALING time — assignment stays on printed power per CR 510.1c, so lifelink,
  commander damage, marked damage and the combat triggers inherit the replaced
  numbers for free — and the compiled damage atoms tag their emissions
  (`isDamage`) so the applyMutations seam serves non-combat damage too. An
  untagged `CHANGE_LIFE` is life loss and stays untouchable.
- **Golbez never saw an artifact enter.** `observesEtb`'s article alternation
  matched only the "a" of "an", so the captured noun was `n artifact` and the
  word check refused every type line ever printed. One character. Two more
  causes behind it: `parseTokenSpec` strips "artifact" as subtype noise and
  nothing carried it into the type line, so Myr Battlesphere's four tokens were
  invisible to every artifact gate; and the recursion registry entries resolved
  a trigger wrapper without ever reading its intervening-if (CR 603.4).
- **Mind's Eye asked nobody.** The pay-gate rung re-matched the stacked trigger
  with the trigger's own controller as `subjectController`, so an
  "opponent draws" scope could never match — and the LLM enactor then paid the
  {1} and drew on the player's behalf. The drawer had been stamped on the item
  since E11b and one rung already read it.
- **Myr Battlesphere tapped the player's Myr for them.** Its attack trigger
  compiled to `[unparsed, ifYouDo]`, which no decision rung claimed, so the
  enactor — whose prompt tells it to decide optional payments on the
  controller's behalf — decided. Now a `tapXOfYours` atom and a rung on the
  existing cardPick channel.
- **Y'shtola Rhul blinked nothing and granted no extra step.** The blink
  registry entry claimed the wrapper and resolved it with a null target,
  because the scripted rung sits ABOVE the Tabletop ask-flow; and no
  additional-end-step machinery existed anywhere.

**The additional end step is the one piece of new turn structure.**
`ADD_END_STEP` → `extraEndSteps` on state, consumed by `progressPhase` INSTEAD
of the turn wrap (so until-end-of-turn effects, control reversion and the
window sweeps stay live through the extra step), stamping `endStepOrdinal`,
which re-keys the once-per-step trigger latch. The first instance keeps the
legacy key shape so a save latched mid-end-step cannot double-fire on resume.
Roaming Throne composes for free: two Eggman triggers per end step, four in the
turn.

### What the adversarial review found, and the lesson in it

**Thirteen confirmed findings, zero refuted** — and NINE of them were one
shape: the blink family reading WHOLE-CARD text. `blinkClauseFor` now finds the
blink sentence inside `registryTextOf` (a stamped wrapper reads its own clause,
never a sibling's) and reads types, "you control", "another" and any
intervening-if from that sentence alone, returning null — served as the old
no-op — for anything unreadable.

**The lesson, and it is the sharpest one this project has had about its own
rules: ARMING A RUNG IS A WIDENING.** Every one of those nine was a case where
the pre-fix behaviour was a silent no-op and the fix turned it into an active
wrong action — Teleportation Circle blinking the opponent's creature,
Soulherder deterministically self-blinking, Airbender Ascension walking past its
own quest-counter gate and then paying that gate with the unearned blink. The
governing principle says an unreadable qualifier must narrow; what it did not
say until now is that **giving an existing entry the ability to ACT is exactly
when its unread qualifiers start mattering.** A rung that could never resolve
was hiding every gap in the text it matched on.

Also confirmed and fixed: a damage-replacement source killed in the
first-strike step kept replacing in the normal step (records carry
`sourceInstanceId`; `replaceAmt` filters by the `dead` set the function already
maintains); Battlesphere's walker damage rerouted to the face when the attacker
left the battlefield (now reads the attack-time snapshot, CR 608.2h); the
"tap up to N" pick was all-or-nothing because `min` never reached
`CostChoiceModal`; the additional end step did not empty mana pools (CR 500.4);
and the enactor prompt never said the engine now owns replacement arithmetic,
so a model that pre-halved its own damage got replaced a SECOND time.

### Coverage: five clusters, 376 → 411 on the shipping decks

Scoped from the presets' own failure list, clustered by MECHANISM rather than
by card, and built in dependency order. **Every number below was re-measured
against a clean worktree at the parent commit rather than taken from the
implementing agent's report.**

| Cluster | Presets | What it really was |
|---|---|---|
| X-valued effects | 376 → 387 | One closed six-shape vocabulary; `toMutations` refuses the WHOLE list on an unresolvable X |
| Alt-cost keywords | 387 → 390 | Cycling/landcycling as activations from hand, multikicker, evoke, Rout's flash line |
| Impulse exile | 390 → 399 | The machinery mostly existed; the ROUTING did not. Planar Portal 43 → 51 |
| Dice routing | 399 → 404 | The 0.6.2 rung had no cards reaching it — and the blockers were never the dice |
| Count-dependent | 404 → 411 | One shared count vocabulary, which is the entry below |

Three findings from these that are about the ENGINE, not about cards:

1. **Merging two vocabularies found a bug neither showed alone.** `parseXCount`
   singularised at parse time with a naive rule — "Elves" → "elve", "Zombies" →
   "zomby" — nouns matching no type line, i.e. a silent false ZERO. It only
   became visible when the CDA parser and the X resolver were made to share
   one list. The vocabulary lives in `statics.js`, the LOWER module, because
   `abilities.js` already imports it and the other direction is a cycle.
2. **A sweep finds what tests do not.** Slayers' Stronghold was charging
   `{R}{W}` and a tap for nothing; Overprotect was missing its target spec;
   Bronze Guardian's granted ward was parsed and then dropped so `wardCost`
   charged zero. None of these were the target of any milestone — all three
   surfaced from the corpus routing sweep.
3. **Guiltfeeder had been firing whether or not it was blocked**, because no
   `attackUnblocked` event existed. CR puts that trigger at declare-blockers;
   this engine has no such emission point, so it fires at the damage step
   where `blockedBy` is settled. Stated, not hidden.

### Coverage: the X cluster

`parseXDescriptor` is one closed six-shape vocabulary (board counts,
target/subject mana value, self power, the cast's own X, a paid cost's size)
with refusal for everything else, and `resolveXAmount` is the one resolver.
`toMutations` pre-scans for an unresolvable X and refuses the WHOLE list before
anything emits — a half-resolved X is the partial-claim bug class — while a
resolved X=0 logs its deliberate nothing.

Deferred by design: Steel Hellkite's {X} sweep (needs per-source combat-damage
turn memory), Crucible of the Spirit Dragon (restricted X mana is a solver
feature), Shark Typhoon's cycling half — which turned out to be a REFUSAL
worth having: it prints `Cycling {X}{1}{U}` and nothing on the activation path
asks for X, so shipping it would have charged `{1}{U}` for an `{X}` cost.

### The top-1000 instrument, run for the first time

`coverage-report --top 2000` caps at Scryfall's 1000-card page limit, so the
play-rate corpus is the top 1000: **682/1000 cards (68.2%) at 0.7.18 →
689/1000 (68.9%), abilities 1197 → 1231/1790 (68.8%)**.

Its blocking list is the roadmap, and it paid immediately: the cluster at rank
15 — "if a source you control would deal damage" (Twinflame Tyrant, Fiery
Emancipation, City on Fire) — was three cards the brand-new damage family
already had the seam for. Two scopes, not one: Twinflame's clause is
opponent-side only, and reading it as the wider form would multiply a player's
damage to their own board.

**The next clusters it names, in its own order:** Phyrexian mana (6),
additional land drops (5), "this ability triggers only once each turn" (4),
playing lands from the graveyard (4), equipment with protection riders (4),
sorcery-speed activation riders (4), Auras (4), copy-with-new-targets (4),
enter-as-a-copy (3), and the Enduring cycle's "if it was a creature, return
it" (3). Note that "triggers only once each turn" also blocks Elvish Warmaster
and Losheel in the presets — a cross-corpus cluster, which is the cheapest
kind.

---

## 2af. 0.7.20 — "Declared" — SHIPPED 2026-09-01 (v0.7.20)

Record in `docs/milestones/declared-0720.md`, prefixes ZA–ZG. One live bug
report (three rules failures) plus four coverage clusters scoped from the
play-rate corpus's own blocking list.

**The three reports.** The crew picker summed PRINTED power while the validator
read through statics (a 0/0 with two counters could not crew) — one shared
`crewPowerOf`. Kefka's "then you draw a card for each card type among cards
discarded this way" went to the LLM whole, which could not know what the player
would pitch — the count is the APPLIER's now, parked on the open discard request
until the choice is made. And attackers were declared one click at a time, each
tapping, taxing and triggering before the next — `engine/attackers.js` is the
one declaration (CR 508.1) for the player's handlers and the AI executor, the
Swords button marks, Confirm declares, "one or more creatures attack" fires once
per declaration, and nobody has priority in the step until it is made.

**The step that had never existed.** Beginning of combat was walked over by the
combat auto-advance timer 350ms after the loop announced a stop there — every
beginCombat stop since 0.4.0. It stops now for a crewable Vehicle or a manland
(Arena's behaviour), it is in the stop settings, and the timer asks
`shouldStop` first.

**The clusters** (ZD land drops, ZE once-per-turn, ZF drain-gain + devotion, ZG
spell decisions): merged 255 → 257, presets 411 → 416, top-1000 689 → 701 cards
and 1231 → 1246 abilities, 17 rows moved and none lost. Found underneath ZF:
"loses X life" built `-('X')` = NaN and the emitter dropped it silently.

### The rules this release adds

- A turn-based action is ONE action; a UI that performs it piecemeal performs it wrong.
- A step the player is stopped in is not empty ceremony: every step-walking timer asks `shouldStop`.
- An amount that depends on a choice not yet made is the applier's, and it waits on the request.
- A "may" that is pure permission is not a decision.
- `toCount('X')` returns the STRING 'X'; arithmetic on it is NaN and NaN is silence.

---

## 2ag. 0.7.21 — "Silenced" — SHIPPED 2026-09-01 (v0.7.21)

Record in `docs/milestones/silenced-0721.md`, prefixes ZH–ZL. One live report
(two engine bugs, one UI gap, one suspicion the log settled) and two roadmap
clusters.

**ZH** — the statics layer can SUBTRACT now: a transform Aura (Imprisoned in
the Moon, Darksteel Mutation, Song of the Dryads, Kenrith's Transformation,
Witness Protection, Lignify) sets the host's type line whole, sets base P/T,
drops its printed keywords and abilities (the event bus, both activation
gates, the SBA and the mana solver all read the one record) and grants a tap.
**ZI** — attachments are drawn on the permanent they enchant on EITHER board
and fan out on click. **ZJ** — Emry's "you may cast that card this turn" is a
real permission on the graveyard card, read by every cast path. **ZK** —
Panharmonicon's family (Teysa, Wulfgar, Felix, Yarok) through the trigger-count
funnel, which now receives the event. **ZL** — Chalice's counter tap and
Chromatic Lantern's board-wide grant.

Merged 257 → 260, presets 416 → 418, top-1000 701 → 703 / 1246 → 1251
abilities; nine rows moved, all gains.

### The rules this release adds

- A layer that only adds cannot say "no longer" — read `losesAbilities` wherever an ability is looked up.
- A colon inside quotes is not a cost colon; both clause splitters mask quoted text.
- A permission granted in prose is no permission — the stamp must be on the card.
- Never `pkill -f` a pattern that appears in your own command line.

---

## 2ah. 0.7.22 — "Your Turn" — SHIPPED 2026-09-01 (v0.7.22)

Record in `docs/milestones/your-turn-0722.md`, prefixes ZM–ZN. **ZN** — with
the main-phase stops off, the loop auto-passed the player's own main phase
("no stop set for main1"); a turn-based window with something to do holds
now whatever the toggle says (`turnActionAvailable`: a land to play, a spell
payable at any speed, an ability at any speed, a creature that can attack).
**ZM** — "You may play lands from your graveyard" at every land-play surface.
The two long-term goals are written down and sized in §5a. Presets 418 → 419,
top-1000 703 → 707 / 1251 → 1256 abilities.

### The rule this release adds

- A stop setting is a preference about EMPTY windows; a window with something to do is the player's.

---

## 2at. 0.10.1 — "Table Manners" — SHIPPED 2026-09-05 (v0.10.1)

Record in `docs/milestones/pods-0100.md`, the W6 section (the series
record; 0.10.1 has no record of its own). Seat-model wave 6, the LAST tag
of the four-seat series (the plan's §13.1), two sequential steps. **6A —
one commit for a round of passes; lanes off focus render less.** A round
of no-response AI passes is ONE commit: the pure `foldPasses(state,
{ canPass })` beside `passPriority` (`engine/priority.js`) applies the
holder's pass and every following seat's the caller allows — never past a
settle, a human, a responder or a held priority; a departed seat stepped
past uncounted; at two seats exactly one `passPriority`, deep-equal and
pinned — and returns `{ state, action, folded }`; Tabletop's
`passPriorityFor` folds through `foldablePass` (an AI seat with no
turn-based window and no response, asked of the state) and writes, for
every folded seat beyond the holder, the two lines the loop would have
written (`loop for <seat>`, `<seat> auto-pass armed`) into the capture and
the trace, so `latest.json` and the trace cannot tell a folded round from
an unfolded one, and NO log line, so the seven deterministic logs diff
EMPTY (the plan's M25 said one log line per folded seat; the loop's
auto-pass never wrote one, and the DOM gate was 7/7 byte-identical at the
merge, the version unbumped). A pod lane neither focused nor under the
pointer draws each permanent as a `LiteCard` (art lazy, tapped, attacking
/ blocking, token, loyalty, counters) instead of a `CardWidget` whose
uncached ability compile ran per render; hover swaps the full widgets in
before a click can land; the `[data-cm-card]` wrapper stays the lane's;
the duel has no 'lane' layout, so its DOM is untouched.
`window.__chuckle.perf` gains `commitMs`, `passCommitMs` and `passes`
(applied / folded / chains). The player lens: the game-over card wears the
winning seat's persona in a pod (§3 item 31), "Waiting for your blocks"
while your blockers window is the open one (32), keys 1–4 ignore a
keypress under any component prompt or pop-out (26), a pod's top row takes
`minmax(300px, 1.5fr)` on a window ≤ 900 px tall (24's height half). Found
on the way: the AI library-search rung pushed a state still carrying the
whole game log, so every AI-resolved search-to-battlefield appended a
second copy of the history — pre-existing, fixed, pinned. Tests
`fold-passes.test.js` (12), `ai-search-log.test.js` (3), nine source pins;
suite 4755 → 4779 + 1, 293 files.

**The budgets, measured** (the four-AI driver, dev build, StrictMode,
1512×900): a pass-priority commit with ~100 permanents **MET** — mean
5.5–6.0 ms, max 11–14 ms over three probes (budget 16), though in ordinary
driven games `passCommitMs.max` reached 22–27 ms; a full round of four
seats under 1 s of main-thread time **MISSED** — 1.0 / 2.3 / 3.9 s min /
mean / max over eleven rounds of an instant game, script ≈ 60 %, React
commit time alone ≈ 1.15 s per round; the production bundle is unmeasured
(no `__chuckle`); a round of three AI turns not involving the human at
'brisk' **MET** — 13.8 / 19.2 / 25.2 s over six complete rounds, lengthening
~2 s per round as the boards fill. The plan's "trace lines equal the pass
count" acceptance is unsatisfiable on any tree (the auto-pass writes no
log line; the trace outnumbers `passes priority` ~14×); the invariant that
holds and that the next gate asserts: every `auto-pass armed` line is
immediately preceded by its own `loop for <seat>` line (0 unpaired of 1240
and of 884) and the capture's `priority` entries are a contiguous 1:1 tail
of the trace. Phantom folded lines (written before the rule-11 guard that
can drop the fold) are carried, cosmetic to the reader of a trace.

**6B — the live-model pod, the cost ceiling, the documents, the version.**
`scripts/drive-aivai.mjs --provider openrouter [--model <id>]` seats every
AI chair under `{provider: 'openrouter', apiKey: <OPENROUTER_API_KEY from
the environment>, baseUrl, model}`; the key is read at run time and never
printed, logged, written or captured (the driver prints provider and
model; `ai-request` entries carry provider, model and the prompt, with
seat and persona on every call but the enactor's — §3 item 35), an empty
variable is exit 2. **The drive, once** (run `2026-09-05T14-35-35Z`,
`google/gemini-3.8-flash` — the app's default; the plan named 3.7-flash —
jace / liliana / chandra with nissa in the human chair, `MAX_MS=1800000`):
GAME OVER `ai:life` after **1409 s**, AI (jace) standing at 37 life, AI2
out at turn ordinal 28, PLAYER and AI3 together at ordinal 33; 29 turns
over 8 rounds; 0 stalls, 0 `ai-error`, 0 `ai-retry`; the chat audit under
its caps (8 rounds, 1/1, 2/2). **The driver's verdict was FAIL** on one
criterion of the twelve — "no validator refusal but the known one", ten
refusal lines, all the model's — and PASS on the other eleven and the
audit. **The plan's per-turn call ceiling (≤ 1 actor + 1 enactor +
1 response + 1 chat) is NOT met:** the `session` entry counts 114 model
calls for 29 turns (actor 95, chat 16, enactor 3, response 0 —
`practice-for-responses`; 14–18 per round, 8 in the truncated last),
every complete AI turn made 3–5 actor calls (one per decision cycle plus a
re-query per executed batch), three turns 6; §8.5's "one call per
decision cycle" is what holds. Actor latency median 11.4 s, mean 15.3 s, max 44.4 s; chat median
4.4 s; enactor 15.4 s; actor prompts 15.9k–25.6k chars. The spot-read
held (three opponent sections by persona with the relabelled ids, three
one-liners, the `Suggested target` line, in every seat's first prompt).
The capture says `version: 0.10.0` — the tree was unbumped at drive time —
and the key scan on it printed 0.

**What the live drive found** (filed, not fixed — §3 items 33 onward;
trace lines and turn numbers in the record):

1. **The model proposes plays the validator refuses, and the prompt gives
   it no way to see the commonest one** (item 33): eight `DECLARE_ATTACK`s
   with a creature that entered that turn (four cast that turn, four
   tokens made that turn) — Avenger of Zendikar, Koma's
   Coil and two Plant tokens in round 6 (`ai`, capture entries 2710–2713),
   Murkfiend Liege, Koma's Coil and Scute Swarm in round 7 (`ai`,
   3447–3449), Thunderbreak Regent in round 7 (`ai3`, 3624). The actor
   prompt's battlefield lines carry `(TAPPED)` and nothing for "entered
   this turn"; the preamble states the rule, and the model's own "Rules
   Audit" wrote "free of summoning sickness" for the creatures it had just
   resolved. Plus two `TAP_CARD`s on a Forest that the same batch's
   `CAST_SPELL` `payMana` had already tapped (round 7, `ai3`, 3589–3590).
   The table carried on after each: the validator drops the action, the
   rest of the batch applies. The four-seat driver's "no validator refusal
   but the known one" was written for the practice actor and FAILS a live
   game on this alone.
2. **The per-turn ceiling is not met** (item 34): 3–5 actor calls per
   complete AI turn, 6 calls in each of the three busiest, 114 for 29 turns.
3. **The enactor's request carries no seat or persona** (item 35): all
   three enactor calls, `ai2`'s in rounds 4–6, record `null` for both.
4. The capture's 4000-entry window held rounds 2–8: the first round had
   fallen off the ring by GAME OVER; the `session` entry is the whole game,
   and the driver's own log is the other record of round 1.

### The rules this release adds

- A fold writes what the loop would have written, where the loop would have written it: the capture and the trace are an instrument and folding must be invisible to them; the deterministic log is the other instrument and folding must add nothing to it.
- A budget is a number against a measurement on a named build; a miss is written down with the numbers, never rounded to a pass.
- An API key lives in the environment of the shell that runs the drive and, for the length of the drive, in the page's localStorage inside a throwaway Chrome profile that is deleted afterwards — nowhere else: a driver prints the provider and the model, a capture carries provider, model and the prompt with the seat and persona of the asker, and the first read of any capture is the grep for the key.
- A live model's game is filed, not fixed, in the step that drives it — the drive is the measurement, and a fix on the same tree would leave the measurement describing a tree that no longer exists.

---

## 2as. 0.10.0 — "The Pod" — SHIPPED 2026-09-05 (v0.10.0)

Record in `docs/milestones/pods-0100.md` (the whole series, waves 0–5).
Seat-model wave 5 (the series plan's §13 tag after wave 5), steps 5A–5C:
**the pod is a product.** **The home screen seats 2–4** (5B): a pod-size
control, one seat card per chair in turn order — a persona picker that greys
a persona already seated, a deck slot per seat, a starting-life input,
remove and add, drag to reorder, "Roll for first" — the presets "Last
table", "Precon pod", "Shuffle the table" and "Duel" (a preset asks before
replacing a seat set up by hand — the commander pick included), the footer
naming every commander, the resume banner (`Match in progress — turn 9,
Liliana's turn, 3 seats left`); `onStart` emits the legacy fields plus the
`pod` payload at three or four seats, the same payload the DEV-only
`window.__chuckleSeatPod` builds — one builder. **The table draws every
seat** (5A): a `SeatLane` per opponent across the top in turn order after
you (a UI order, not APNAP), focus weights `1.6fr 1fr 1fr` (a pod of three
`1.4fr 1fr`), 64px rails below a 1280px board column, a 44px rail for a
seat that has left; `seatViewOf` behind every nameplate (the `hand N` chip,
the priority ring — priority was invisible in the DOM until now — the
commander-damage popover); `PodScoreboard` with the commander-damage MATRIX;
the PhaseTracker's pass-order strip (CR 117.4 on screen) and the TABLE
SPEED control (normal / brisk / instant) with HOLD — every fixed delay now
comes from `services/pacing.js` through `delayFor` with `involvesHuman`
decided per transition, so a pod's AI-to-AI transitions run 'brisk' by
default; the end-of-AI-turn digest toast; the "new since your last
priority" ring; the legal-target count per lane in crosshair mode; "target
player" prompts answered on nameplates and scoreboard rows with keys 1–4;
`TableTalkPanel` — ONE conversation with four voices, wired to
`services/tableTalk.js`: every AI line heard by every seat, at most one
responder per line, one unprompted reply per seat per round, a table cap of
two reactive lines per round, a 6 s cooldown, the witness rule for taunts,
greetings in turn order, one parting line on elimination, an address chip
defaulting to `@Table`; the settings pop-out's "The table" block
(`tableSpeed`, `endStepStopPolicy`, `opponentSpellCapPerTurn`,
`responsePolicy`); `window.__chuckle.chatAudit` (DEV) with the driver's
`--chat-audit` asserting the caps and printing the per-round table, and
`--e2e-home` clicking the real controls once. **The documents** (5C): this
file's §3 known-limits block, §4 rule 15, §6's four-seat recipe, the
milestone record, `scenarios/README.md`, the README's feature line.

**The two-player game is unchanged, and the gate says so exactly.** All
seven deterministic scenario logs are byte-identical to the wave-5 prelude's
captures; the seven DOM captures differ in exactly two hunks each, identical
across the seven — the speed control's root ADDED (`<div data-cm-speed>`
with three `data-cm-speed-option` buttons) and the footer's build-stamp
text REPLACED — no changed class, no reordered node, no wrapper.
The two-seat HOME SCREEN gains one additive root (the seats/presets strip,
`data-cm-pod-strip`) that moves the two panels down 56 px: §10.5 mandates
the control on the two-seat screen, so a literal pixel identity was not
attainable there and this is recorded as a design consequence, not a
defect. **Two two-player changes the log diff cannot see, both deliberate:**
a `pendingPlayerChoice` with two candidates at a duel (a "target player"
card) opened a `ModalChoiceModal` in 0.9.2 and now lights the nameplates
and scoreboard rows with a fixed banner and keys 1/2 — no deterministic
scenario carries such a card, so play one in a duel before calling it
settled; and `.avatar-badge.is-priority` now renders on whichever avatar
holds priority in every game (invisible at the scenarios' untap cut). In
the two-AI harness only, the opponent's avatar no longer pulses while the
chair AI thinks (`thinkingSeat === 'ai'`). Suite 4747 → **4755** + 1
expected fail, 291 files (measured on the merge and re-measured before the
tag); lint 0 errors, the 2 standing warnings (now `Tabletop.jsx:1017` and
`:1848`); coverage 0 regressions / 0 gains on all three corpora; the
seat-ternary allowlist 36 → **33** (Tabletop 23 → 20), capitalised 0. The
two-AI drive GAME OVER in 40 s (0 stalls, 0 refusals; 31 s again on the
tag's document commits — the earlier 30 s run reached GAME OVER clean but
under the pre-`6a1406f` driver, whose duel table-cap line failed it); the
four-seat drive GAME OVER **twice** (90 s and 62 s; 77 s again on the
document commits), every §11.4 criterion, the chat audit under the caps in
each (max 1 reply per seat per round, max 2 reactive per round); the
home-screen E2E to turn 2 in 9 s; the three pod fixtures driven at
'instant'.

**What the merge fixed itself, and what it accepted.** 5B's `--chat-audit`
asserted the caps over `turns[t][seat]` — the count of EVERY line kind — so
a compliant game failed on its greetings and play lines; the driver now
reads `kinds[t][seat].reply` and `reactive[t]`, and asserts the table cap
only above two seats, where `talkAllowance` enforces it (a duel's one reply
each plus its once-per-turn taunt is the 0.2.2 game). Accepted as declared:
the pass-order strip renders a departed seat as a greyed dot (§10.2 said
"one dot per live seat"); the home-screen flag is spelled `--e2e-home`
(the plan's spelling matches the anonymity tripwire); a pod's taunt names
the seat the event is about; `sandbox` rides `App` rather than `onStart`
(inherited from 3F). **Carried to wave 6:** a pod's trigger noise is still
uncapped (N7); the scoop confirm keys its wording on the LIVE count rather
than the seated table; the DEV `load()` mid-AI-turn raises one spurious
digest toast; a pre-existing `setState`-in-render warning from `ToastHost`
during driven games (on the prelude too); 6A's perf and pacing budgets
(`window.__chuckle.perf.commits` is there to measure against); and the
limits the completeness critic found written nowhere, now §3 items 23–29
(the chat caps bind per ROUND; the lane geometry floor; the "new" ring
ignores controller changes; keys 1–4 fire under any modal; the home
screen's localStorage keys; the greeting beat; a resumed pod undriven).
The critic passed the tree with no blocker; the tag commit corrected the
lines it found stale (this file's header, §3 items 16 and 21, the
milestone's checklist, NEXT_SESSION's header and §0).

### The rules this release adds

- A pod of two IS today's screen: the two-player DOM is the pixel gate for every table step, and a wave's additive attributes are enumerated by name before they land.
- The seated table, not the live count, decides what a pod is — the pacing default, the chat caps, the lane layout: a four-seat pod worn down to two live seats is still a pod.
- One conversation: every AI line is heard by every seat, at most one seat answers a line, one unprompted reply per seat per round, two reactive lines per round table-wide, and a seat that has left says one parting line and nothing more. The caps are pod rules; a duel is exempt by the table's own hand.
- The pod payload has one builder: the seat cards and the DEV entry share HomeScreen's state and its one deck-resolution path; Tabletop consumes `setupData.pod` and nothing else.
- A driven gate asserts what the table promises, over the field that carries it — a cap over replies is read from the replies, never from a total.

---

## 2ar. 0.9.2 — "Pods (practice)" — SHIPPED 2026-09-04 (v0.9.2)

Record in `docs/milestones/every-seat-0902.md`. Seat-model wave 4 (the
series plan's §13 tag after wave 4), steps
4A–4D: **a four-seat practice pod plays at the TABLE**, not only through the
engine. **Combat per defender and per step in the UI** — the attack modal
lists every seat a creature may attack and stamps the chosen defender, each
attacked seat gets its own block window in APNAP order with the human at its
own position, an illegal block is refused with the CR (509.1a "that creature
is attacking someone else", 101.4b "blocks are declared in turn") in the log
AND on screen, and combat damage applies one step at a time against the
post-SBA state, so a seat that dies in the first-strike step is gone before
the regular step is computed. **The seat that leaves** — including the
human's: the table offers "Watch the rest? / End now", defaults to
spectating, closes every open prompt through one list, and the game-over
screen shows standings. **The rungs that walk** collect in APNAP order and
settle once (CR 101.4): "each opponent sacrifices a creature of their
choice" asks every live opponent, applies nothing until all have answered,
then makes one batch with one dies sweep and one log event; the villainous
choice walks sequentially per CR 701.55d; a step-owner trigger (Archfiend of
Depravity) stays ONE audience and is not a walk. **Table talk and pacing as
pure modules** — `services/pacing.js` is the one delay table (three speeds,
the `involvesHuman` rule) and `services/tableTalk.js` resolves who is being
addressed among N voices, with the caps and the cooldown as pure functions.
**The human's stops on three opponents' turns** — `endStepStopPolicy`
('last' by default: the last opponent before your turn) and an
opponent-spell budget that only an opponent's spell on an opponent's turn
can spend.

The two-player game is unchanged where a human sits in it: six of the seven
deterministic scenario logs are byte-identical, and the seventh differs only
in the AI-vs-AI harness, where the `player` chair is played by a practice AI
and now answers a keep-sacrifice by the same policy every other AI seat uses
instead of through a modal. A real human's request for that trigger is
byte-identical to 0.9.1's — but **"Let an AI play my seat" has shipped since
0.8.0, so that mode DOES see the change** (§3). Suite 4358 → **4652** (291
files, measured at `462dad1`, the tag-readiness tree — the `v0.9.2` tag
itself sits three document commits above it, on `da699a4`); the
seat-ternary allowlist 47 → 36,
capitalised 0, and `src/engine/stops.js` reaches zero.

**What this tag does NOT give a player, said plainly.** The pod is seated
only through the DEV-only `window.__chuckleSeatPod`, so a packaged build
cannot start a four-seat game at all; and even on a dev server the table
draws only two lanes, so a human in a pod never sees `ai2` or `ai3`. This
is an under-the-hood release for anyone playing the shipped build, plus a
pod a developer can drive. §3 carries the full list, including the four
things wave 4 built but did not wire (the stop settings surface, 'brisk'
pacing, table talk for `ai2`/`ai3`, the trigger-noise cap) and the one place
the villainous walk bends CR 701.55d.

### The rules this release adds

- Each attacking creature attacks one player, chosen at declaration and stored; only the attacked player's creatures may block it, and each attacked seat declares in its own window in APNAP order.
- Combat damage is one batch per STEP: the first-strike step is applied, state-based actions run, and the regular step is computed against what is left.
- A multi-audience question is a walk that COLLECTS, not a broadcast that applies — the choices happen in APNAP order, the actions happen once, and a step-owner trigger has one audience and is never a walk.
- Nobody who has left the game chooses, is named, or is acted on — in a rung's entry, in its settle, and in the resumer that rebuilds it.
- Every fixed table delay comes from `services/pacing.js`; a sleep written inline in a component is a bug.
- A stop budget is spent only by what the budget could have taken away: an opponent's spell, on an opponent's turn, with nothing of yours beneath it.

---

## 2aq. 0.9.1 — "Every Seat" — SHIPPED 2026-09-03 (v0.9.1)

Record in `docs/milestones/every-seat-0901.md`. Seat-model wave 3 (the
series plan's §13 tag after wave 3), steps 3A–3F: **the table routes every
seat through the transposition** — one priority loop with two branches
keyed on the seat's kind, phase automation, blocks per attacked seat, the
pod mulligan, the auto-answer addressing any AI seat through a lens, a
seat-TAGGED AI queue with one resume path (a tutor or Brainstorm had resumed
an AI-played player's queue on the wrong view since 0.8.0), every fixed AI
delay from one table (`services/tableSeats.js`) with Table Speed `instant`
live, and rule 11's stale-pass guard for pods; **the executor and the
validator** see every opponent and address seats by id; **the practice
actor** picks whom to attack and **the prompts** seat every opponent, every
query taking `{seat, persona, responsePolicy}` and every `ai-request`
recording its seat; **the compiler's four audiences** (`scope` on every
`who: 'opponent'`; "each player" includes the caster — CR 102.1; the
`CHOOSE_PLAYER` carrier for a human's "target opponent"; the two gain
shapes); **resolution asks or decides per seat** ("the opponent" is a set,
a choice, or the defender off the payload; Chaos Defiler and Demonic
Junker chain their picks; a Curse hops; a departed chosen seat refuses);
and **the programmatic seat entry** (`window.__chuckleSeatPod`, DEV-only)
through which `scripts/drive-aivai.mjs --seats 4` seats a pod. The named
two-player fix: "each creature and each player" damage now hits the caster
(Plague Spitter: presets 426 → 427 cards, 764 → 766 abilities); the six
existing deterministic scenario logs are byte-identical to 0.9.0. **The
four-seat practice pod played headless to GAME OVER with every §11.4
criterion held — twice — a wave before the plan expected it.** Suite 4041 →
4358 (275 files); the seat-ternary allowlist 118 → 47, capitalised 0.

### The rules this release adds

- "The opponent" is never a value: a set of live seats, a choice, or the stored defender — and a chosen seat that has left makes the effect refuse.
- "Each player" includes the caster; "each opponent loses N and you gain N" is N losses and one gain; "life lost this way" is one gain of the sum as recorded.
- A multi-seat question for the human parks the batch's remainder and resumes it in one batch; an AI seat decides inline.
- Every AI request records its seat and persona; every fixed table delay comes from one table.
- The AI queue is tagged with the seat it plays for and resumes through one path.
- A pass is decided on the state its timer saw and dropped when the table has moved.

---

## 2ap. 0.9.0 — "Around the Table" — SHIPPED 2026-09-03 (v0.9.0)

Record in `docs/milestones/around-the-table-0900.md`. Seat-model waves 0, 1
and 2 (the series plan's §13 tag after wave 2): the seat vocabulary and the
transposition mirror, every module reading seats, and the game around the
table — **priority and the turn pass around N live seats**, the positional
turn clock, `initializeGameFromSeats`; **the event bus walking every live
seat in APNAP order**, audiences as lists, leaving the game is not dying;
**each attacker attacking one player** with per-defender tax and the combat
damage step extracted verbatim into `services/combatResolve.js`; **loss as a
state-based action** with CR 800.4a departure in order, one sweep per check,
standings. For the two-player game the build is byte-identical to 0.8.5 in
every deterministic scenario log and DOM capture; the one accepted
difference is an AI playing the human's chair taking the AI arm (windfall
discard order, paying a Rhystic Study from floating mana). The pod is not
yet reachable from the home screen — waves 3 and 4. Coverage unchanged by
design; suite 3868 → 4041.

### The rules this release adds

- A pass round settles when every live seat has passed in succession; the count survives a departure.
- The turn continues without an active player.
- Turn-scoped stamp keys are positional when the state carries its seating.
- Every attacker attacks one player; the tax is per defender.
- Leaving the game is not dying, and every loser of one check leaves in one sweep.

---

## 2ao. 0.8.5 — "Legends" — SHIPPED 2026-09-03 (v0.8.5)

Record in `docs/milestones/legends-0805.md`, prefix S19. Four reports from
two 0.8.4 games: **the legend rule** (CR 704.5j, a state-based action the
engine never had — the human chooses whenever the duplicates differ, an AI
seat keeps by policy), **mana multipliers and land echoes** (Nyxbloom
Ancient, Mana Reflection, Mirari's Wake, Zendikar Resurgent, Caged Sun),
**Oko, Thief of Crowns' +1 and −5** (a permanent vanilla-creature stamp; the
first two-spec target session; exchange of control), and **a fetched land's
triggers** surviving the library-search completion. The gate caught the
legend rule's entry ordinal splitting every stack on the table; the
identity fields are one shared list now (`src/engine/identity.js`). The tag
also carries the seat-model waves 0 and 1 (§5) — no two-player behaviour
change beyond one accepted log line. Top-1000 735 → 736 (1317 → 1319);
merged 269 → 270 (468 → 471); zero per-card losses.

### The rules this release adds

- Two legendary permanents with one name under one player are that player's choice, made as the state-based action is performed.
- Identity is the instance id and the entry ordinal; everything else is state.
- A multiplier scales what a tap produces; an echo adds to it afterwards.
- "Loses all abilities and becomes" is a stamp on the card, restored when it leaves.
- A two-target ability asks for each target in printed order and resolves whole or not at all.

---

## 2an. 0.8.4 — "Ceases to Exist" — SHIPPED 2026-09-02 (v0.8.4)

Record in `docs/milestones/ceases-to-exist-0804.md`, prefixes S16 and S18.
Four clusters, each adversarially verified and repaired before it landed:
**token copies sacrificed at the next end step** (The Fire Crystal; the
rider is a delayed trigger, never the permanent's own end-step ability;
Cursed Mirror's copy restores itself off the battlefield); **a permanent that
becomes a copy** (Thespian's Stage, The Mycosynth Gardens with X bound to
the target's mana value, Shifting Woodland through the graveyard pick with a
delirium activation condition); **copying a spell on the stack** (Dualcaster
Mage, Reflections of Littjara, Twincast, Narset's Reversal — a copy is a
stack object that ceases, a permanent copy becomes an uncreated token, a
copied Aura arrives attached, the copier may choose new targets); **winning
the game, a player's protection from everything, and phasing** (Mechanized
Production, Biovisionary, Hellkite Tyrant, Teferi's Protection, The One
Ring's line, Slip Out the Back, Talon Gates of Madara; a blocked attacker
whose blockers left stays blocked). Top-1000 729 → 735 cards (1303 → 1317
abilities); merged 267 → 269 (466 → 468); presets 424 → 426 (759 → 764);
zero per-card losses.

### The rules this release adds

- A copy is a stack object, not a card: it resolves as the original and ceases to exist; a permanent copy becomes a token, and that token was not created.
- A copied Aura resolves attached to its target, as a token.
- "The next end step" is a delayed trigger, never the permanent's own.
- Protection from everything for a player is three refusals and one prevention, until that player's next untap.
- A phased-out permanent is not on the battlefield and not gone.
- A blocked creature stays blocked when its blockers leave.

---

## 2am. 0.8.3 — "Copies" — SHIPPED 2026-09-02 (v0.8.3)

Record in `docs/milestones/copies-0803.md`, prefix S15. A reported Esix/ward
interaction that was a ruling (a choice is not a target); clones that enter
as a copy through the entry funnel (Phyrexian Metamorph, Spark Double,
Mockingbird, Sculpting Steel, Callidus Assassin); the Enduring cycle's
return as an enchantment; the beginning of combat as a phase event (Helm
of the Host, Innkeeper's Talent, Loyal Apprentice).

### The rules this release adds

- A choice is not a target; ward is owed only to a target.
- A clone decides before it arrives; the entering card waits in the request.
- A returned permanent's type line is what it returns as.

---

## 2al. 0.8.2 — "Riders" — SHIPPED 2026-09-02 (v0.8.2)

Record in `docs/milestones/riders-0802.md`, prefixes S13–S14. **S13** mana
read off the board (Nykthos, Three Tree City, Faeburrow Elder, Bloom
Tender), tap riders (City of Brass, Forbidden Orchard), the Wild Growth
bonus (Wild Growth, Utopia Sprawl, Overgrowth), granted protection (the
Swords), "untap all lands you control", and quoted-trigger Auras as derived
host-scoped abilities (Bear Umbra, Combat Research); **S14** Phyrexian mana
as the colour or 2 life, never the last of it.

### The rules this release adds

- A mana line's options carry everything the line does: the mana, the pain, the rider.
- A quoted ability belongs to the host; the compiler derives it, the report does not count it.
- Life is a mana source of last resort, and never the last of it.

---

## 2ak. 0.8.1 — "Pain" — SHIPPED 2026-09-02 (v0.8.1)

Record in `docs/milestones/pain-0801.md`, prefix S12. Three live reports from
one game: **the pain rider** ("{T}: Add {G} or {U}. This artifact deals 1
damage to you" — the Talismans and every pain land — stamped on the mana
options, carried on the tap plan, dealt at every payment and float site);
**Koma, Cosmos Serpent** (a modal ACTIVATED ability: the colon head, the
resolution rung asking the player, an `activationLocked` flag for "its
activated abilities can't be activated this turn", the name form of the
self grant); **Curse of the Swine** (an X-long target session opened once
X is paid; every target rides the stack item; each exiled creature's
controller gets its Boar). Plus **proliferate** as a compiled atom with a
player pick and an AI policy (Karn's Bastion, Cankerbloom, Thrummingbird,
Yawgmoth). Scrap Trawler, also reported, was correct.

### The rules this release adds

- A mana line's riders belong to its options, and the tap plan carries them.
- A modal ability is one ability, whoever heads it; its modes are all or nothing.
- A count the caster chooses is asked when it is known, and the whole cast waits.

---

## 2aj. 0.8.0 — "Seats" — SHIPPED 2026-09-02 (v0.8.0)

Record in `docs/milestones/seats-0800.md`, prefixes S1–S11. The first
long-term goal (§5a) and seven coverage clusters in ONE release, because
one to four cards a release was not a rate worth tagging for. **S1** seats
and the state mirror (`engine/seats.js`, `engine/mirror.js`: swap a state
to the other chair; its own inverse); **S2** the driver — an AI in the
player's seat is served by mirroring, acting as "ai", mirroring back with
the log re-labelled; combat and the seat's prompts automated; **S3**
persona character cards with SillyTavern PNG/JSON import; **S4** table talk
between two AIs, one transcript per seat; **S5** count-scaled statics on the
shared count vocabulary (Storm-Kiln Artist, Blackblade Reforged, All That
Glitters, Ancestral Mask, Conqueror's Flail); **S6** lands from the top of
the library (Oracle of Mul Daya, Courser); **S7** the Monoliths and Mana
Vault (untap-step statics, untap-self, the draw-step event, a tapped
intervening-if); **S8** cost less by a board metric (Great Henge, Ghalta,
Excalibur); **S9** the one opponent (Loran, Sheoldred) and basic landwalk
counted; **S10** The One Ring's burden counters; **S11** attacks-each-combat,
"another target", "you create".

### The rules this release adds

- A seat is a kind of agent, not a side. Ask `seatIsAi`, never `=== 'player'`.
- What decides for an AI decides as "ai"; the mirror brings the other chair to it.
- A count that parses but cannot be evaluated grants nothing; one that can be evaluated IS the grant.
- Read a tally off the live permanent; count at apply time when the same ability changed it.
- Never burst Scryfall: ten requests a second, and the ban is real.

---

## 2ai. 0.7.23 — "Fractal" — SHIPPED 2026-09-01 (v0.7.23)

Record in `docs/milestones/fractal-0723.md`, prefixes ZO–ZR. One live report
from the owner's commander: **ZO** Esix, Fractal Bloom — the first token
creation each turn may be copies of a chosen creature (a CR 614 replacement
with a choice, asked through the card-pick channel; created tokens now enter
with their printed counters); **ZP** the etb observer reads "with power 3 or
greater" (Elemental Bond drew for every Squirrel); **ZQ** catalog patterns
ignore reminder text (vanishing removed two counters per upkeep); **ZR** a
stack of identical permanents fans out on click.

### The rules this release adds

- A replacement that cannot ask hands the applier a request, never a guess.
- A qualifier nobody can check refuses; reminder text never reaches a pattern.
- A created token enters with what its text says.
- Never match your own command line with `pkill -f` / `pgrep -f`.

---

## 3. What is real now (and what still isn't)

### Fixed in 0.4.0

- **Priority is real.** Nothing resolves until both sides pass in succession
  (CR 117.4), and "in succession" is enforced: any stack push restarts the
  count, which is what makes counter wars possible.
- **Combat has five steps**, so a trick has somewhere to be cast.
- **The AI responds on your turn, unprompted.** Gated on `canRespond` so no
  model round-trip happens in a window where it holds nothing castable —
  without that gate, real priority is unaffordable.
- **The AI holds up mana.** It declines a sorcery-speed play that would tap it
  out over a held instant, above a three-source floor so it still develops.
- **Practice Mode plays the same game.** Its opponent had never once cast an
  instant on the player's turn — not even via the old button.

### Fixed in 0.3.4

- **Tutors work.** Search resolves through a request: the player picks in the
  library modal, the AI picks deterministically. Destination is parsed, never
  assumed — Demonic and Vampiric Tutor have near-identical text and put the
  card in opposite places.
- **Rituals add mana.** Every drop of mana used to come through
  `getManaProduction` and the tap flow; a spell that adds mana had no verb.
- **Pitch spells cast for free** when their condition holds. Ignoring an
  ALTERNATIVE cost is safe (paying the printed cost is always legal); ignoring
  an ADDITIONAL cost is cheating. Separate clause kinds.
- **Modal spells** group their bullets and resolve only the chosen modes,
  all-or-nothing per mode.
- **Until-end-of-turn grants and pumps** exist, and actually wear off.

### Fixed in 0.3.2

- **Owner and controller are different things.** Every card carries `owner`;
  a card leaving play goes to its owner's zone (CR 400.3) and only the
  battlefield honors a `controller` override. `ownerOf` falls back through the
  `instanceId` prefix so pre-0.3.2 undo snapshots and fixtures still resolve.
- **Control change works.** `GAIN_CONTROL` moves a permanent between the
  battlefield arrays; reversion rides on `controlUntilEndOfTurn` (end-of-turn
  cleanup) and `controlSourceId` (SBA, for an aura dying). Act of Treason and
  Mind Control both compile.
- **Compiled spell text resolves.** The rung that was missing — see §2b.
- **The AI executor is testable.** All eight AI verbs now have direct tests.

### Fixed in 0.3.0

- **Activated ability costs are parsed, not substring-matched.** Costs are read
  only from the left of the colon on a single clause, and `parseCostAtoms` is
  all-or-nothing. Before, `includes('sacrifice')` made any card whose text merely
  contained the word destroy itself on activation, `includes('tap')` fired on
  "enters the battlefield tapped", and **no mana was ever charged**.
- **The AI can use its own board.** It had no `ACTIVATE_ABILITY` verb at all —
  it never used a sac outlet, pump ability, tap-to-draw engine, or equip cost.
- **Triggered abilities compile.** `services/triggers.js`'s 12 named entries are
  now exact *overrides*; a card's own text supplies the rest.
- **Planeswalkers exist** — loyalty, loyalty abilities with the once-per-turn
  limit, death at 0, and attacking them.

### Shipped bugs found and fixed along the way

Each of these was live in 0.2.2 and none had a failing test:

| Bug | Effect |
|---|---|
| `statics.js` `LORD_RE` required the literal word "creatures" | Lords granted nothing **when the offline fallback was used**. *Corrected 0.3.1:* the 0.3.0 notes claimed this broke online play too — it did not. Scryfall serves "Other Elf **creatures** you control get +1/+1", which the old regex matched; only `cardDatabase.js`'s stale wording missed. The fix is still right, the blast radius was smaller than stated |
| Fetchlands charged life twice | Once by the old handler's `includes('pay 1 life')`, again from the fetch effect's resolution `lifeCost` |
| A permanent could pay its own `{T}` cost with its own mana | The solver picked the source as a mana source; the log showed it tapped twice |
| `DeckImporter.buildCompleteCard` dropped `loyalty` | Every imported planeswalker entered at 0 and died to the next SBA |
| `toMutations` emitted `target` for `DRAW_CARDS` | The applier reads `controller` (`mutations.js:398`) |

### Still not real

- ~~**No save/resume.**~~ Shipped in 0.4.1 — one continuous match, autosaved
  silently, resumed from the launch screen. Not a save *library*: there is a
  single current-match slot, deliberately.
- **Priority is two-player and stopless in upkeep/draw.** The machine is real
  (CR 117.3a/b/c and 117.4), but `passedInSuccession >= 2` hardcodes a
  two-player game, and the passive-phase automation still walks untap/upkeep/
  draw on its own timer — so a stop set for those steps is not honoured. The
  settings UI deliberately does not offer them. **0.4.4 A1 removed the sharp
  edge of this** (the two paths now agree about triggers and about a non-empty
  stack) without removing the duplication itself.
- ~~**`canRespond` does not know about targets.**~~ Fixed in 0.4.1 X3 for the
  shapes `getEffectTargetSpec` can read ("destroy/exile target &lt;type&gt;").
  A spell it cannot read a spec for is still counted as respondable —
  deliberately: silence is not evidence of "no target", and a false negative
  here means the AI silently declines to answer.
- ~~**The AI's ambient response window is the end step only.**~~ Closed in
  0.4.2 Y8.
- **Blocks are declared, not enforced at declaration beyond menace and
  flying.** 0.4.3 moved the menace/flying checks to declaration time and gave
  blocks visible assignment lines, but the validation is still those two
  keywords — protection, "can't be blocked", and blocking restrictions
  generally are not checked at all.
- **No layer system.** `statics.js` is an anthem/grant layer, not CR 613. It has
  **no enactor rung** — a continuous effect cannot be delegated to an LLM, so an
  unparseable static simply grants nothing.
- **No replacement effects** (no "enters with a counter" beyond `seedEnterCounters`,
  no damage prevention or redirection).
- **No cleanup STEP.** 0.4.4 A2 added the cleanup discard on the way out of the
  end step, which is faithful for a two-player game with no cleanup triggers.
  A card that triggers at cleanup would need the real step.
- **Interventions stay registry-driven.** "Unless that player pays" needs a choice
  UI, so Rhystic Study and friends remain hand-written entries.
- **A POD IS NOT A PRODUCT YET (0.9.2) — BOTH FIXED IN 0.10.0 (§2as; kept
  as the record of what 0.9.2 was). Two things, both plain.** *(a)* The
  pod is seated only through `window.__chuckleSeatPod`, which is installed
  behind `if (!import.meta.env.DEV) return undefined;`
  (`src/components/HomeScreen.jsx`). There are no home-screen pod controls
  until 0.10.0, so **in a packaged build a four-seat game cannot be started
  at all** — no error, no hint, nothing on screen that says a pod exists.
  Anyone who wants to play one runs the dev server. *(b)* Even there, **the
  table renders exactly two lanes**: `<SeatLane seatId="ai">` and
  `<SeatLane seatId="player">` are hardcoded in `Tabletop.jsx`. A human in a
  four-seat pod sees one opponent's board for the whole game — `ai2` and
  `ai3` play, block, attack and lose in the log and in the combat banner,
  with no board, no nameplate and no life total drawn for them. `AttackLines`
  silently draws nothing for a defender that has no seat anchor, so aiming an
  attacker at `ai2` gives no per-creature feedback either; the banner's
  "→ &lt;persona&gt;, you" is the only confirmation. **Nothing about 0.9.2
  should be described to a player as "you can play a four-player game now".**
  Both were wave 5's first job, and both shipped in 0.10.0: 5B's seat cards
  (pod size 2 / 3 / 4, the presets, drag to reorder, roll for first) reach
  a pod from the packaged build, and 5A draws a lane per opponent with the
  scoreboard matrix, the pass-order strip and `AttackLines` anchored on every
  seat.

- **What else wave 4 left deliberately unfinished (0.9.2, the series plan's
  §14.2). Status at 0.10.0: (a), (b) and (c) SHIPPED in 5A — the settings
  pop-out's "The table" block, every delay through `delayFor` with the shim
  removed and the speed control on screen, `tableTalk.js` wired for every
  seat with the chat audit under its caps; (d) and (e) stand.** *(a)* **One stop per opponent's turn, and no way to ask for
  more.** `opponentSpellCapPerTurn` defaults to `'auto'`, which is `Infinity`
  at two live seats and **1** above two (`capOf`, `src/engine/stops.js`), and
  `endStepStopPolicy` defaults to `'last'` — one empty-stack end-step wait
  per round, immediately before your untap. Both are honoured by the engine
  and **neither has a settings surface**: a pod player gets one response
  window per opponent's turn and cannot change it (5A). *(b)* **'brisk'
  pacing is computed but never requested.** `services/pacing.js` has the
  three-speed table and the `involvesHuman` rule, but the shim in
  `services/tableSeats.js` passes `involvesHuman: true` for every transition
  and exports only `['normal', 'instant']`, so a pod's three AI turns still
  run at the full 'normal' timings. *(c)* **Table talk is still silent for
  `ai2` and `ai3`.** `services/tableTalk.js` is a pure module with no call
  site for its resolver, its caps, its cooldown or `witnessFor`; only
  `practicePick` is wired (into `services/gemini.js`). *(d)* A pod's
  upkeep/ETB **trigger noise is uncapped** — the ability knob has no owner.
  *(e)* **The villainous walk bends CR 701.55d in one pod case.** The rule
  says each opponent's choice is carried out before the next one chooses. A
  rung returns either a resolved state or a question, never both — so when
  the walk has already applied an earlier opponent's option and then has to
  ask the human, it is re-run in `simultaneous` mode: the same answers are
  recorded, nothing is applied until the resumer settles them all in APNAP
  order, and the board ends exactly where 701.55d puts it. What is lost is
  only what a LATER chooser could see — an earlier opponent's option is not
  yet carried out when they choose. The walk is untouched when the human
  answers first (`src/engine/resolution.js`, the `VILLAINOUS_KEY` branch).

- **One two-player behaviour DID change in 0.9.2, and only with "Let an AI
  play my seat" on.** A keep-sacrifice trigger ("that player sacrifices all
  but N", Archfiend of Depravity) is now answered by the same policy every
  other AI seat uses — `if (seatIsAi(state, seat))` in the walk's `decide` —
  instead of through the auto-answered modal. That mode has shipped since
  0.8.0, so it is reachable in a two-player game; the AI keeps different
  creatures than the modal's option 0 did, and the `archfiend-keep-sacrifice`
  scenario log moves 46 lines because of it. **A human in the chair is
  unaffected**: the parked request is byte-identical to 0.9.1's, verified by
  running the same resolution with a human seat on both trees.

- **The pod's deliberate limits (0.9.1, the series plan's §14.2).**
  Table Speed `instant` is 50 ms, not 0: the loop's pass, the
  queue's resume and the auto-answer read refs synced after a commit, and
  at 0 ms three of six deterministic scenarios stalled. **The first mulligan
  is free at every table size** (`count − 1` bottomed) — the two-player game
  has bottomed `count − 1` since 0.1, so a CR-exact two-player rule must
  gate on `seatsOf(state).length === 2` at game start, like the first-turn
  draw. Under `practice-for-responses` (the default when more than two seats
  are live) a non-active AI seat's response window is answered by the
  practice actor, not the model. The auto-answer lens is REFUSED for the tax
  and the ward for any AI seat but the player's chair (their handlers solve
  on the real table before their functional update; unreachable until a
  pod — 5A). Target players are chosen at resolution, not at casting (no
  player hexproof yet); registry "target player" effects (Blood Artist)
  decide by policy for every controller.

- **THE POD'S KNOWN LIMITS, THE WHOLE LIST (0.10.0, the series plan's
  §14.2).** The two blocks above are the limits as each wave declared them;
  this is every one of them in one place, deliberate and documented, so a
  future "fix" is measured against the reason. Record:
  `docs/milestones/pods-0100.md`. Where wave 5 (5A/5B) wires something wave
  4 built, the integrator's `chore: 0.10.0` commit is the authority on
  whether it landed; the 0.9.2 "not a product yet" and "left deliberately
  unfinished" blocks above are struck by that commit, not by this one.
  1. **Target players are chosen at resolution, not at casting** (CR
     601.2c): no player hexproof (Leyline of Sanctity, Aegis of the Gods,
     True Believer, Shalai), and no response window in which the targeted
     seat knows it is the target. Acceptable for a playtester; the fix is a
     cast-time `choosePlayer` session, deferred. Demonic Junker's per-player
     targets are the same limit — chosen at resolution, not when the trigger
     goes on the stack (CR 603.3d).
  2. **Registry "target player" effects** (Blood Artist) decide by policy
     for every controller, and say so in the log only in a pod.
  3. **The CR 800.4 sub-rules are implemented as behaviour and cited by
     content, not by letter**: the turn continues without an active
     player; damage to a departed player is not dealt; a departed seat's
     "until your next turn" durations end at the positional ordinal that
     turn would have had; nothing is created or triggered for a departed
     player; a control effect that would return an object to a departed
     seat exiles it instead. Check the current rules' lettering before
     citing one by letter. **No "exile until this leaves the battlefield"
     duration shape exists yet**; when it lands, a duration returns the
     card at once for a departed seat's source, while an O-Ring-style
     trigger of the departed seat never fires.
  4. **The human is always `player` and there is at most one** — a hot-seat
     human-vs-human table is out of scope; the single request slot depends
     on it ("at most one OPEN human request" is the invariant every walk
     keeps).
  5. **The mulligan's declaration order is approximated for the human** —
     AI seats declare in turn order from the first seat (CR 103.5); the
     human declares at its own pace, so it may see a later AI's decision
     first. **The first mulligan is free at EVERY table size**
     (`mulliganBottomCount = max(0, count − 1)`): the plan's
     `count − (N > 2 ? 1 : 0)` would have changed the two-player game, which
     has bottomed `count − 1` since 0.1; a CR-exact two-player rule (CR
     103.5c is the multiplayer free mulligan — verify the letter) gates on
     `seatsOf(state).length === 2` at game start (§4 rule 15.11).
  6. **The first turn's draw at two players is a standing deviation from
     CR 103.8a** (the starting player should skip it); the pod is correct
     (103.8c — the first seat of a four-seat table draws on turn 1, pinned).
     Any fix must gate on `seatsOf(state).length === 2` at game start.
  7. **"Each player discards/sacrifices" through the emitters applies per
     seat in one batch, not as one simultaneous event for trigger
     placement** — the AI seats' choices apply as the batch runs and the
     human's parks; only the keep-sacrifice and villainous rungs
     collect-then-settle. Trigger batching may differ from CR 603.3b by one
     APNAP pass in the discard case.
  8. **Forbidden Orchard's Spirit is created when the land is tapped for
     mana, as today, not after a stack trigger** — the target opponent is
     chosen at that moment (an AI payer by policy, the human through the
     player prompt), and for a departed payer nothing is created (CR
     800.4a — a declared pod-only change of the wave-4 pass).
  9. **Blocks by several defending players run in APNAP order and each
     later defender sees the earlier declarations** (CR 509.1 per defending
     player, 101.4b) — implemented; noted so that a future "simultaneous
     reveal" is not mistaken for a fix.
  10. **The practice actor's politics are heuristics** (`engine/threat.js`);
      a persona's `grudge`/`politics` shape them but no AI seat bargains.
      And the practice actor's MODAL aims prefer the seat next in turn
      order, not the biggest board at the table: `aimSeats` returns turn
      order and `dummyAi` takes the first legal candidate, sorting by power
      WITHIN a seat — deliberate, documented in `polarity.js`'s header;
      whoever wants a threat ranking adds it in `dummyAi`, never in
      `aimSeats`.
  11. **Prompt budget** — above `PROMPT_BUDGET_CHARS` (60,000 characters,
      `services/gemini.js`) the non-focused boards are summarised; the
      model sees names and P/T, not oracle text, for those. The acting,
      active and attacked seats keep full text.
  12. **No monarch, no goad, no initiative, no poison** (the series plan's
      §0.4 R19) — and the shape each needs when it lands: **goad** = a
      per-defender REQUIREMENT ("attacks a player other than you if able")
      consulted by `canAttackSeat`, the attack modal rows, `defaultDefender`
      for compelled creatures and `chooseOpponent(purpose: 'attack')`; **the
      monarch** = a seat-valued state field (registered in `mirror.js` the
      day it is born — §4 rule 15.3) moved by combat damage to the monarch
      and, when the monarch leaves the game, to the active player or the
      next live seat during the monarch's own turn; **the initiative**
      likewise, plus the dungeon; **poison** = a per-seat counter with the
      ten-counter SBA (CR 704.5c) in `seatLoses` and a `commanderDamage`-style
      row in the HUD.
  13. **The villainous choice** is CR 701.55d as built (4B, read off the
      printed rules at writing time — the number moves between editions;
      cite by name) — sequential, each opponent's option carried out before
      the next chooses — except the one pod case above where the walk has
      already applied an earlier option and then must ask the human.
  14. **Table Speed `instant` is 50 ms, not 0** (`INSTANT_MS`,
      `services/pacing.js`): the loop's pass, the queue's resume and the
      auto-answer read refs synced by effects after a commit, and at 0 ms
      three of six deterministic scenarios stalled per run. 6A's folded
      passes are the road to 0. `scripts/drive-scenario.mjs --speed` defaults
      to `normal` because the byte-identity gate is against baselines
      captured at today's timings; the pod fixtures are driven at `instant`.
  15. **Under `practice-for-responses`** (the `responsePolicy` default when
      more than two seats are live) a non-active AI seat's response window
      is answered by the practice actor, not the model — one model call per
      decision cycle, by design (the series plan's §8.5).
  16. **The auto-answer lens is REFUSED for the tax and the ward**
      (`LENS_REFUSED_SLOTS`, `services/tableSeats.js`) for any AI seat but
      the player's chair: their handlers solve on the real table before
      their functional update. Unreachable until a pod, and still
      unreachable in one (the comment beside the refusal in `Tabletop.jsx`
      says why); 5A shipped WITHOUT making them lens-safe, so this is
      carried, not live — wave 6's or nobody's.
  17. **With the human chair AI-played**, the engine forks on the seat's
      KIND wherever it used to fork on `=== 'player'`, so that mode — shipped
      since 0.8.0 — takes the AI arm in five named places (the windfall
      discard, a Rhystic Study tax, a Burning-Rune-style search split,
      Combustible Gearhulk's punisher, a keep-sacrifice). A human in the
      chair is unaffected in every one; the list is in the record.
  18. **Nobody who has left the game chooses, and nothing is asked of them
      twice.** All three stale-answer arms (`rungChosenSeat`,
      `choosePlayerBatch`, `orchardSpirit`) obey "made again, never the
      policy for the human"; the reason line reads LIVENESS, not candidacy
      (`staleAnswerReason`: "has left the game" vs "is no longer a legal
      choice"); `chosenSeatFor` refuses for a departed CONTROLLER as it does
      for a departed stamped seat, and its third result (`refused`) is
      handled — an Aura whose cast-time `attachedToPlayer` has left is
      binned (`attachRefused: 'departed'`, and `sweepOrphanedAuras` bins any
      player-attached Aura whose player `isEliminated`), never attached to a
      corpse. A stamp naming a seat the state does not seat AT ALL (a
      seatless two-key fixture) is honoured, not refused — no shipped path
      reaches it (NEXT_SESSION N11).
  19. **The cross-seat candidate lookup in `cardPick.poolFor` is pod-only**
      (`seatsOf(state).length > 2`); at two seats the pool reads as it did.
  20. **`state.spellStopsThisTurn` is one scalar** meaning "how many times
      THIS TURN THE HUMAN stopped"; the read is seat-generic. Key it per
      seat FIRST if any wave consults stops for an AI seat. A pod's
      upkeep/ETB trigger noise is uncapped and the knob has no owner
      (NEXT_SESSION N5, N7).
  21. **The human's elimination path is undriven** — every driver seats an
      AI in the human's chair, which skips "Watch the rest / End now", the
      spectate banner and "Leave the table"; the prompt list is
      structurally complete and pinned, the behaviour is not. And the scoop
      confirm keys its pod wording on the LIVE count
      (`liveSeats(...).length > 2`) rather than the seated table, so a
      four-seat pod worn down to two live seats gets the duel's "concede to
      <persona>" text — cosmetic.
  22. **The four-seat drive shuffles real decks**, so its winner, wall time
      and departure order differ every run and it must not be parallelised
      (two pods at once fail inside `__chuckleSeatPod` on concurrent
      Scryfall resolution). Since the wave-5 prelude it passes three of
      three with zero validator refusals — a failure there is a regression,
      not noise — and the pod fixtures are not in `drive-scenario.list`
      (the deterministic gate is the seven two-player scenarios).
  23. **The chat caps bind per ROUND, not per turn.** `chatTurn` is
      `turnNumber`, which the engine advances once per round of the table
      (`engine/phases.js`), so "one unprompted reply per seat per turn" and
      "two reactive lines per turn" in the series plan's §10.4 are per ROUND
      in the code: one reply per seat and two reactive lines across three
      or four turns. The driver's `--chat-audit` header says so and its
      "1/1, 2/2" maxima are per-round. Re-key `lastTableTalkTurnRef` and
      `talkAllowance` on `turnOrdinal` if per-turn is wanted; until then
      this is the rule.
  24. **Lane geometry has a floor.** A four-seat table collapses its two
      unfocused opponents to 64 px rails when `innerWidth − 444 < 1280`
      (below a 1724 px window) and a three-seat table below 1344 px; at
      900 px tall the top row is ~230 px, so the focused lane's land row
      scrolls out of view and the unfocused lane wraps its header. A pod is
      comfortable from roughly 1750×1000; 6A owns giving the top row more
      height. **The HEIGHT half CLOSED in 0.10.1 (6A):** on a window 900 px
      tall or shorter a pod's top row takes `minmax(300px, 1.5fr)`, so the
      focused lane shows a full card row and its lands without scrolling
      (the duel keeps the even split). The WIDTH floor — two 64 px rails
      below 1724 px at four seats, 1344 px at three — stands as written.
  25. **The "new since your last priority" ring reads `enteredAt` only**
      (`SeatLane.jsx`): a permanent that CHANGED CONTROLLER since you last
      held priority does not ring, though the plan's §10.1 promised both.
      A control change stamps nothing the ring can read.
  26. **Keys 1–4 answer a "choose a player" prompt under any open modal** —
      the key effect ignores only a focused INPUT/TEXTAREA — so with the
      settings pop-out or the zone browser open a stray keypress answers
      the card. Gate it on `anyComponentPrompt` when it bites. **CLOSED in
      0.10.1 (6A):** keys 1–4 ignore a keypress while any component prompt,
      the zone browser, the token creator, the judge modal or the settings
      pop-out is open (pinned by a source test).
  27. **The 0.10.0 additions to the home screen's and the ribbon's
      localStorage keys, listed together only here** (the duel keys —
      `last_player_deck_v2`, `last_ai_deck_v2`, their `_name_v2` twins,
      `last_opponent_id`, `player_seat_ai`, `player_seat_persona`,
      `starting_life_player`, `starting_life_ai` — were never listed
      either): `pod_size` (written at every Start — 2 at a
      duel — and read at boot, so a profile that once started a pod boots
      into the pod screen), `pod_order`, `pod_roll_first`,
      `last_seat3_deck_v2` / `last_seat4_deck_v2`, `last_seat3_deck_name_v2`
      / `last_seat4_deck_name_v2`, `starting_life_seat3` /
      `starting_life_seat4`, `last_seat3_persona` / `last_seat4_persona`,
      and `table_speed`, now written by the ribbon's speed control and
      persisting across games (the driver writes it too).
  28. **Three code-only deviations from the plan's UX text, harmless:**
      greetings are spaced by the `chatReply` beat (1.5 s at normal, 0.5 s
      brisk, 0 at instant), not §10.4's 1.2 s; the pod combat banner names
      the defenders without portraits; the commander-damage matrix never
      collapses to a chip (the sidebar is fixed at 420 px).
  29. **Resuming a saved pod is code-read only.** Autosave carries
      `seats`/`turnOrder` and the resume banner reads them, but no driver
      has resumed a pod; chat history, mutes, the address chip and the
      "new" ring's baseline are component state and restart empty on
      resume. With item 21 that is two human-seat E2Es worth a wave-6 slot.
  30. **The game log names pod seats by their id, not their persona:**
      `services/gameEngine.js` writes the turn header through
      `engine/seats.js`'s `labelFor`, which upper-cases the seat id, so the
      log reads `--- Turn 1: AI2's Turn ---` while the lanes, scoreboard,
      rails, toasts, digest and chat all say the persona's name; a player
      reading the log beside the digest maps AI2 to its persona themselves.
      Code-only, found by the tag's player read-through of the release
      notes; a 6A candidate.
  31. **At a pod's end the game-over card shows the wrong portrait.**
      `GameOverScreen` is handed `opponent` — the `ai` seat's persona —
      whatever seat won (`Tabletop.jsx` passes `opponent={opponent}`), so
      "Saheeli takes the table" can sit under Jace's portrait. Player-
      visible and cosmetic; seen on the production bundle by the tag's
      player lens; 6A: pass the winning seat's persona. **CLOSED in 0.10.1
      (6A):** in a pod the game-over card wears the winning seat's persona
      (or the seat whose commander took you out); the duel keeps its one
      opponent. The pod sentence still reads `You takes the table.` when
      the human wins (`seatLabel(winner)` in the pod sentence — found by
      the 6A integrator, cosmetic, open).
  32. **The ribbon reads "AI Deciding…" while the table waits on YOUR
      blocks** if you press Pass Priority in your blockers window before
      Confirm Blocks: `PhaseTracker`'s label keys on `isAI &&
      !playerHasPriority` while `blockConfirmSeat` is what the table is
      waiting for. Confirm Blocks, then Resolve Damage & Clash, resumes it
      at once. 6A: say "Waiting for your blocks" while `blockConfirmSeat`
      is set. **CLOSED in 0.10.1 (6A):** the ribbon says "Waiting for your
      blocks" while your blockers window is the open one (`PhaseTracker`'s
      `waitingLabel`; null keeps the duel's text and DOM). The 6A verifier's
      CDP probe saw the label linger past declareBlockers when the human
      passes through its own blockers window — the step advancing past
      undeclared blocks is pre-existing; gate the label on the
      declareBlockers step when it bites.
  33. **A live model proposes plays the validator refuses, and the actor
      prompt does not mark summoning sickness.** The 0.10.1 live drive
      (§2at; one game against `google/gemini-3.8-flash`) drew ten
      `[Validator] Rejected` lines: eight `DECLARE_ATTACK`s with a creature
      that entered that same turn (Avenger of Zendikar, Koma's Coil ×2,
      Plant ×2, Murkfiend Liege, Scute Swarm, Thunderbreak Regent — rounds
      6 and 7), two `TAP_CARD`s on a Forest the same batch's `CAST_SPELL`
      `payMana` had already tapped, and no other kind. The battlefield
      lines the actor reads carry `(TAPPED)` and nothing for "entered this
      turn"; the preamble states the rule, and the model's audit asserted
      the opposite of the fact it could not see. The table carried on
      after each (the validator drops the action, the rest of the batch
      applies). The four-seat driver's "no validator refusal but the known
      one" was written for the practice actor and FAILS a live game on
      this alone — 11 of 12 and the chat audit held. Two decisions for the
      next session, neither taken here: mark summoning sickness (and the
      batch's own taps) on the prompt's battlefield lines, and say what
      the gate asserts against a model. Found by 6B; nothing fixed, by
      design.
  34. **The plan's per-turn model-call ceiling is not met.** §11.4 item 5
      asked for ≤ 1 actor + 1 enactor + 1 response + 1 chat per turn; the
      actor is asked once per decision cycle — main 1, declare attackers,
      main 2, and again after every executed batch — so a complete AI turn
      makes at least 3 actor calls (measured 3–5; 2 in the truncated last
      turn), three turns made 6 (round 6 `ai2`: 5 actor + 1 enactor; the
      AI-played human chair in rounds 7 and 8: 4 actor + 2 chat), that
      chair's turn carried 2 `chat` calls every round, and the one game
      cost 114 calls for 29 turns (actor 95, chat 16, enactor 3, response
      0 under `practice-for-responses`; 14–18 per round, 8 in the
      truncated eighth). §8.5's
      "one call per decision cycle" is what holds. Actor latency median
      11.4 s, max 44.4 s, so a round of four seats is three to five minutes
      of model time. Whether to restate the ceiling per decision cycle or
      to cut the re-query is the next session's call.
  35. **The enactor's `ai-request` carries `seat: null, persona: null`.**
      `Tabletop.jsx`'s one `queryAiEnactor` call passes no options, though
      the `noteLlmCall` beside it knows the seat; `callLlmForJson` records
      null rather than guessing (3C). Rule 8 (§4) holds for the actor, the
      response and the chat, not for the enactor — three such requests in
      the 0.10.1 live game, all `ai2`'s. The fix is one argument; not made
      in 6B, by design.
  36. **The fold invariant has no automated pin.** 6A's acceptance was
      reworded to "every `auto-pass armed` trace line is immediately
      preceded by its own `loop for` line, and the capture's `priority`
      entries are a contiguous 1:1 tail of the trace" — measured 0
      unpaired on four whole-game traces (6A's two hooked games, 1240 and
      884 armed lines; the release gate's two hooked pods, drives
      `2026-09-05T16-08-36Z` and `2026-09-05T16-09-39Z`, 1038 and 867)
      by scratch scripts; no driver or test asserts it. Teach
      `drive-aivai.mjs --capture` to assert it (a dozen lines over `latest.json`)
      so the next fold change cannot break it silently.
  37. **A model failure in a pod blames the wrong seat.** The AI-offline
      chip is pinned to seat `ai` (`Tabletop.jsx`: `offline: seatId ===
      'ai' ? aiOffline : null`) and the health line says "The opponent
      will pass every turn" (singular); a failed actor call on `ai2`/`ai3`
      falls back to PASS_PHASE (`gemini.js`), so the table does not stall,
      but Jace's plate wears the chip. Make `aiOffline` per seat and the
      sentence name the persona. Found by the 0.10.1 critic in code; the
      one live game had 0 errors, so never seen.
  38. **No in-game watchdog or cancel for a slow model.** The only bound
      is `gemini.js`'s fetch layer: a single attempt is cut off at 60 s
      (a timeout is not retried); a network error, a 429 or a 5xx is
      retried once, and an empty reply re-sends the request once more —
      so a plain hang shows "AI Deciding…" for a minute, a failing
      provider for several; HOLD and the table-speed control never touch
      an in-flight call, and 'instant' removes only the animation beats
      between calls. With three live seats (actor median 11.4 s, max
      44.4 s, 3–5 actor calls per AI turn) a human waits two to four
      minutes per round (the three opponents' turns of the one game's
      complete rounds 3–7 summed to 124–204 s of model time).
  39. **Cost in the provider's terms is unmeasured.** `ai-response`
      entries carry no token usage; the one live game sent ~14–18 requests
      per round, the actor's ~21k characters each (≈1.76 M prompt characters across
      rounds 2–8). Record `usage` from the OpenRouter response in the
      capture, then price a round. And a live drive's key persists in the
      page's localStorage under the drive's `--user-data-dir` until that
      throwaway profile is deleted (§6 says so).
  40. **Hover on an unfocused lane remounts every card**: LiteCard and
      CardWidget are different component types under the same key, so
      each hover-in runs the ability compile LiteCard avoided for the
      whole lane, and a CardWidget's local state (an open menu) drops on
      hover-out. Unmeasured; measure with `__chuckle.perf.commitMs` before
      and after a pointer sweep across the three lanes. And 6A's declared
      two-player extra — an AI-resolved library search no longer appends a
      second copy of the game log (`resolution.js`) — is reachable by no
      deterministic scenario; add one so the log baseline pins it.

---

## 4. Architecture rules that must not be relitigated

These are load-bearing. Breaking one reintroduces a class of bug that took real
time to find.

1. **Costs come only from the left of the colon on one clause, all-or-nothing.**
   Any future "let's be more lenient about costs" change reintroduces the
   substring-matcher bugs wholesale.
2. **There is exactly one state applier.** Effect atoms compile to the existing
   enactor mutation vocabulary (`aiValidation.js`), never a second path. This is
   why paying a sacrifice cost fires the `dies` event for free.
3. **`Tabletop.jsx`'s state model, ref mirrors, and automation effect are not to
   be rewritten.** They are load-bearing for async AI turns. Extract *around*
   them.
4. **The AI may only choose, never describe.** Validation re-derives every
   ability from the card's own oracle text; the model supplies an `abilityId`.
   It cannot invent a cost or an effect. Preserve this in any new AI verb.
5. **`confidence: 'partial'` abilities stay activatable** — the cost is known, so
   charge it and hand `ability.raw` to the enactor. Filtering them out throws
   away most of the parser's value.
6. **A planeswalker does not "die"** (CR 700.4). Its SBA must not emit the `dies`
   event, or Blood Artist drains when a walker is destroyed.
6a. **Mana is conserved: `solveManaPayment` owns both halves of a payment.**
   It decides what CAN pay and it reports what that COSTS, and the two must
   describe the same mana. The pre-float reservation had only the first half —
   a tapped source's floating mana counted as available and was never charged —
   and both sides got to spend it twice. Any new kind of source that is already
   partly paid for must add its charge to `poolSpend`, never leave the caller
   to work it out. **Test the pool AFTER, not just `ok`**: nine tests covered
   pre-floated sources and every one of them asked only whether the cost could
   be paid, which is why this shipped.
7. **`normalizeCounters` drops entries at ≤ 0.** Anything that needs to tell
   "zero" apart from "never had any" must read the raw `card.counters`. This is
   why `hasKnownLoyalty` exists.
8. **Owner is stamped, never inferred.** `engine/ownership.js` is the only
   place that answers "whose card is this?", and its fallback chain
   (`card.owner` → `instanceId` prefix → caller hint) is load-bearing for undo
   snapshots and every pre-0.3.2 fixture. A card leaving play goes to its
   **owner's** zone; only the battlefield honors a `controller` override.
   Re-deriving ownership from "which array is it in" anywhere reintroduces the
   stolen-card-in-the-wrong-graveyard bug.
9. **A compiled spell is all-or-nothing.** One unreadable clause and the whole
   card falls to the next rung. Half-resolving a spell is worse than
   delegating it, and unlike an ability there is no already-paid cost to
   waste. Equally: a template must not claim a clause it cannot execute — the
   `wipe` filter did, and produced a silent no-op that reported success.
10. **The priority loop must never own a window someone else drives — and it
   must own every window nobody else does.** Three sub-rules, each of which
   cost a real bug in 0.4.0. (a) The AI's action queue owns the AI's own
   turn-based windows; auto-passing them races `triggerAiDecision` and skips
   the AI's turn non-deterministically. (b) Neither side may gate the loop on
   `isAiExecuting` — the `shouldPause` race means the queue can look idle
   while a spell sits on the stack, and that is exactly the state that needs
   passing through. (c) **A turn-based window closes the instant anything is
   on the stack**, in combat exactly as in a main phase. Deferring past that
   point hands the window to a queue that is itself waiting for the stack to
   drain, and the two wait for each other forever. Corollary: never hand a
   parked queue to a waker that only fires on a resolution when the
   resolution may already have happened — re-queueing a dropped `PASS_PHASE`
   looks like the obvious fix and hangs the AI's turn a different way.
11. **Anything that reads the stack to make a control-flow decision must read
   committed state, not `gameStateRef`.** The ref lags a `setGameState` in the
   same tick. Reading `prev` inside the functional update is the fix; this is
   the same `shouldPause` race, and it shipped as "the AI's spell resolved on
   the player's next turn."
12. **Match BOTH oracle templatings, forever.** Wizards reworded "CARDNAME enters
   the battlefield tapped" to "This land enters tapped" in 2024. `cardDatabase.js`
   is the offline fallback and old saves carry old text, so a regex that reads
   card wording must accept both. `npm run verify-oracle` guards the fixtures
   against the next reword; it runs in CI weekly and on push.

---

13. **The licence is AGPL-3.0-or-later, and the scope clause goes with it.**
   Added 0.7.17. This does NOT reverse 0.6.1's F8 (line 1037), which removed
   *fake corporate furniture* from the UI — a licence is a real grant, and
   without one a published binary conveys no rights to the person who downloads
   it. AGPL over GPL for one reason only: `base: './'` plus optional-chained
   native calls mean `npm run build && serve dist` is a working hosted instance,
   so a server-side "play against our LLM" fork is reachable and §13 is the only
   clause that reaches it. The scope clause in `LICENSE`/`NOTICE` is load-bearing
   — an unscoped grant would purport to license Wizards of the Coast's text on
   the same page the README concedes is theirs. Do not invoke the Fan Content
   Policy anywhere: it is non-commercial and revocable, the AGPL forbids a
   non-commercial field-of-use restriction, and citing it would purport to pass
   through a permission the author does not hold.

14. **The two-player game is the special case N=2 of the seat model, and it
   stays byte-identical.** Since 0.9.0 every engine site reads zones through
   `zoneKey`/`allOf`/`seatsOf` and forks on `seatIsHuman`/`seatIsAi`; "the
   opponent" is `opponentsOf(state, seat)` (a set) or `chooseOpponent`; the
   seat-ternaries allowlist (`src/engine/__tests__/seat-ternaries.allowlist.json`)
   may only shrink. Every generalised expression must reduce to today's at
   N=2, and the gate is not only the suite but the deterministic two-player
   scenario log diff (`scripts/drive-scenario.mjs`), which must be EMPTY
   except for a rules fix named in the wave's record. Turn-scoped stamp keys
   (`turnKeyOf`, `endStepKeyOf`) are positional only when the state carries
   its seating (`turnOrder`); a seatless two-seat state keeps the old
   spelling, because its mirror cannot rotate a seating it does not have.

15. **The seat model's twelve rules (0.10.0, the series plan's §13.3).**
   Rule 14 is the constraint the series was built under; these are what it
   built. Each one is the shape of a bug the series either paid for or
   designed out, and the record (`docs/milestones/pods-0100.md`) says which.
   1. **A seat id is a key prefix, an id prefix and a field value at once;
      reach a zone only through `zoneKey`, and recover a seat only through
      `asSeat`/`parseZoneKey`/`ownerOf`.** A bare `'player'`/`'ai'` collapse
      is a two-seat bug waiting for a third seat; the seat-ternary allowlist
      may only shrink, and `src/` writes no capitalised life-target token
      (the validator's accepted INPUT and the prompt schema's text are the
      two annotated exceptions).
   2. **"The opponent" is never a value.** It is a set (`opponentsOf`), a
      choice (`choosePlayer`/`chooseOpponent`), or the stored defender
      (`attackingPlayer`, the payload's `defender`). Every set is LIVE seats;
      a stored seat that has left the game makes the effect refuse, never
      default.
   3. **The transposition must know every seat-bearing field the day it is
      born, and below depth 0 per-seat data is an array of `{seat, …}`.** A
      new seat-valued or seat-keyed field is registered in `mirror.js` in
      the same commit, with the round-trip test extended — the
      `blocksDeclaredBy` deadlock (0.4.0 W4, 0.7.20) is what an unregistered
      field looks like; a nested seat-keyed map is what the mirror cannot
      swap.
   4. **Turn-scoped stamps are positional.** `turnOrdinal`, `endStepKeyOf`,
      `turnKeyOf` — never `${turnNumber}:${side}`; a positional key is
      seat-invariant under the transposition and unique in a pod (the
      `own|opp` spelling collides across two opponents' end steps in one
      round). `activePlayer` keeps naming a seat that left mid-turn so the
      stamps hold; priority reads `activeSeatForPriority`. Rule 14's caveat
      stands: positional only when the state carries its seating.
   5. **A window that owes a turn-based action to a seat owes it only to a
      live seat that has something to do.** `hasTurnBasedAction`'s blocker
      branch filters by `attackersAimedAt`; an eliminated seat owes nothing;
      the third occurrence of this deadlock shape must be the last.
   6. **A seat that loses leaves per CR 800.4a in its printed order** — its
      owned objects leave from every zone and control effects in its favour
      end, its non-card stack objects cease, what it still controls is
      exiled to owners; leaving is not dying (CR 700.4); nothing is created
      or triggered for it; priority goes to the next live seat — every
      loser of one check in one sweep, and only when the game goes on; at
      two seats the watcher ends the game exactly as before.
   7. **A multi-audience question is a walk that collects, not a broadcast
      that applies.** `askEachSeat` in APNAP order from the active seat
      (sorted by the engine, never trusted from the caller), AI seats decide
      inline, the human is parked and resumed, and the answers settle in
      ONE batch (CR 101.4); only atoms whose audience is each-opponent /
      each-player walk — a step-owner trigger has one audience; a
      single-chooser effect (Chaos Defiler, Demonic Junker) chains picks for
      its controller instead. The request slot stays single because there is
      at most one human and nothing is applied mid-walk.
   8. **Every AI request records its seat and persona.** A prompt built on a
      view is legible only with that line in the capture — in ai3's view the
      real `ai` seat is `ai3`. (The enactor's request does not yet — §3
      item 35, found by the 0.10.1 live drive and filed, not fixed.)
   9. **The two-player log is the regression instrument.** A deterministic
      driven scenario diff is part of every engine step's gate; an
      unexplained line is a misroute, not noise; an explained line is
      enumerated in the step record before it lands.
   10. **The pass round is the integer against the live count.**
       `passedInSuccession >= liveSeats.length` settles; a grant or a push
       resets it; a seat leaving keeps it. No set of passed seats — the
       scenario loader mints the integer for every spec (63 specs at 0.10.0,
       two carry it literally), and it is exact (the plan's "59 specs" was
       the count at its writing).
   11. **A two-player rule gated on seat count is gated on
       `seatsOf(state).length`, never on who sits where.** The first-turn
       draw skip (CR 103.8a), if it is ever added, keys on N=2 at game start;
       the multiplayer free mulligan (103.5c) keys on N>2.
   12. **Every AI delay comes from the pacing table.** A fixed sleep in
       Tabletop is a bug; `delayFor(kind, {speed, involvesHuman, liveSeats})`
       (`services/pacing.js`) is the one source, and `'normal'` is the
       pre-series numbers.

## 5. Roadmap

**0.10.1 "Table Manners" — SHIPPED 2026-09-05. Record in
`docs/milestones/pods-0100.md` (the W6 section). THE FOUR-SEAT SERIES IS
SHIPPED — six waves, five tags, goal 1 of §5a closed.** Wave 6, sequential:
6A folded a round of no-response AI passes into one commit (`foldPasses`,
`engine/priority.js`) with the capture and the trace kept whole, drew
unfocused pod lanes as `LiteCard`s, measured the three budgets (the
pass-priority commit and the brisk round MET, the full round of four seats
under 1 s of main-thread time MISSED on the dev build — §2at) and closed §3
items 24 (height), 26, 31 and 32; 6B drove the pod against the LIVE model
for the first time (`drive-aivai.mjs --provider openrouter`, one game to
GAME OVER against the app's default model), counted the model calls per
turn against the plan's ceiling and filed what it found (§2at, §3 items
33–35 — nothing fixed in that step, by design), and brought
these documents current. **Next is not a wave.** The roadmap below resumes
where the series paused it — the coverage clusters (a) of `NEXT_SESSION.md`
§2, the `resolution.js` picker sites, `triggerScopeOf` — with the pod's own
leftovers (the two human-seat E2Es: your own elimination and a resumed pod;
the live-drive findings; the log naming pod seats by id; the phantom folded
trace lines; budget 2; N7's trigger-noise knob) as the first non-coverage
slot if the owner wants one. Nothing runs without the owner's go-ahead.

**0.10.0 "The Pod" — SHIPPED 2026-09-05. Record in
`docs/milestones/pods-0100.md`.** Seat-model wave 5, the product tag of the
series: the home screen seats 2–4 (seat cards, presets, drag to reorder,
roll for first), the table draws a lane per opponent with the scoreboard
matrix, the pass-order strip, the table-speed control and the digest,
"target player" prompts on the nameplates, and one conversation with four
voices under the chat caps — §2as has the whole list and the gate numbers.
**Goal 1 of §5a is SHIPPED.** The two-player game is unchanged: seven logs
byte-identical, seven DOM captures differing only in the speed control's
additive root and the build stamp. **Next: wave 6 → 0.10.1 "Table
Manners"** — 6A (folded no-response passes that keep the capture, lanes off
focus rendering less, the perf and pacing budgets measured under the
four-AI driver: a pass-priority commit under 16 ms with 100 permanents, a
round of three AI turns not involving the human under 30 s at 'brisk') then
6B (the live-model four-seat drive with `--capture`, the LLM-call ceiling
per turn, NEXT_SESSION and this file brought current, the version to
0.10.1). Carried into it from the wave-5 merge: the uncapped trigger noise
(N7), the scoop confirm keyed on the live count, the DEV `load()` digest
toast, the standing `ToastHost` setState-in-render warning, and §3 items
23–32 (the chat caps per ROUND, the lane floor, the "new" ring, keys 1–4
under a modal, the localStorage keys, the greeting beat, a resumed pod
undriven) and item 30 (the log names pod seats by id).

**0.9.2 "Pods (practice)" — SHIPPED 2026-09-04. Record in
`docs/milestones/every-seat-0902.md`.** Seat-model wave 4: the four-seat
practice pod plays at the TABLE rather than only through the engine —
combat per defender and per step in the UI (the attack modal lists every
legal defender, each attacked seat blocks in its own APNAP window, an
illegal block is refused with the CR in the log and on screen, damage
applies one step at a time against the post-SBA state), the seat that
leaves including the human's (spectate or end, one prompt-closing list,
standings on the game-over screen), the rungs that WALK collecting in APNAP
order and settling once, pacing and table talk as pure modules
(`services/pacing.js`, `services/tableTalk.js`), and the human's stops on
three opponents' turns. **For anyone playing the SHIPPED build this is an
under-the-hood release.** The pod is still seated only through the DEV-only
`window.__chuckleSeatPod`, so a packaged build cannot reach one at all — no
error, no hint, just no way in — and even on a dev server the table renders
only TWO lanes (`<SeatLane seatId="ai">` is hardcoded), so a human in a
four-seat pod never sees `ai2` or `ai3` on screen. Both are §3's to fix and
wave 5's to build. **Next: wave 5 → 0.10.0 "The Pod"** (the home screen
seats 2–4, three opponent lanes and the scoreboard matrix, the pass-order
strip, the pacing control and digest, the table-talk panel, an LLM in every
AI seat), then wave 6 → 0.10.1 "Table Manners". Wave 5 begins by
adversarially verifying the six commits `docs/NEXT_SESSION.md` §0 names —
four of wave 4's fix passes that merged on a reviewer's word alone, and two
whose verifier returned problems that are still open — because the
verify/fix loop always leaves its LAST fix unverified. The four-seat drive
(§6) is a gate from 0.9.2 on, alongside the two-seat one.

**The four-seat drive is a GATE and it is NON-DETERMINISTIC.** It shuffles
real preset decks, so the winner, the wall time and which seats leave differ
every run; any figure recorded for it is one run, not a pin. Run it
SERIALLY — two pods on two port pairs at once fail inside
`__chuckleSeatPod` with "Some card names could not be matched", which is
concurrent Scryfall resolution losing, not a product defect.

**The 0.9.2 failure is DIAGNOSED AND FIXED** (the 0.9.2 fix pass,
`services/dummyAi.js`). It broke on "no validator refusal but the known one",
refusing `CAST_SPELL: "Dwynen's Elite" can't be targeted by the AI's "Shiny
Impetus"` (the Aura branch of `aiValidation.js`). The two horns this section
used to offer are settled: `computeStatics` is seat-transposition-safe (it
scopes each anthem to its own seat's field and keys an attach grant on the
HOST's `instanceId`, which `swapSeats` never rewrites), so there is no
misattribution; the practice actor really was proposing an illegal host, and
that was NOT harmless. `bestAuraHost` filtered hosts by `canEnchant` — a
question about the enchant SCOPE, not about targeting — and never asked
`canTarget`, unlike the modal rung (0.7.15 ZL), the removal responder
(0.7.15 ZL) and the equip rung (0.6.3 H5). A refused cast costs the seat its
whole decision cycle, and because the Aura stays in hand it stays the
cheapest candidate and is re-proposed every main phase for the rest of the
game. It is not pod-only — it reproduces at two seats; 3C widening `theirs`
from one opponent's field to three only made a pod reach it. Do NOT widen
`KNOWN_REJECTION_RE` in `scripts/drive-aivai.mjs` **for that Aura-branch
`CAST_SPELL` refusal**: the validator was correct, and allowlisting it blinds
the gate to the real Aura-branch misattribution it exists to catch. Re-run
before calling a single failure a regression, and say which run you are
quoting.

**A SECOND failure mode of the same criterion was still open after that pass,
and is closed by the 0.9.2 second fix pass** (`engine/sequencedTargets.js`,
`services/dummyAi.js`, `components/Tabletop.jsx`,
`scripts/drive-aivai.mjs`). An adversarial verifier ran the gate five times
serially on the first pass's tree and one run failed 11/12 on the SAME
criterion, breaking on the practice actor's *known* `ACTIVATE_ABILITY`
refusal — the one the driver deliberately allowlists — because the log
labelled it with a seat other than `AI`. Three legs: `pickAbility` proposed
every single-target activated ability with NO target, which the validator
must refuse (CR 601.2c); `Tabletop.jsx` hard-coded the token `AI` into the
refusal line for every seat, and the auto-answer's lens could then rewrite
that `AI` to `PLAYER` on the way into the log; and `KNOWN_REJECTION_RE`
matched only the literal `AI`, so one benign refusal in four failed the gate.
All three are fixed: the actor aims every targeted ability or HOLDS it
(`aiSingleTargetFor` — harm at the opponents, a gift at its own board, a
printed restriction outranking both, ward withheld), the refusal line is
written through the acting seat's own transposition, and the allowlist is
seat-agnostic and now a backstop rather than a licence. Pinned at two seats
and at four in `seats-dummy-ai.test.js`, and from both ends in
`tabletop-seats-source.test.js`.

**0.9.1 "Every Seat" — SHIPPED 2026-09-03. Record in
`docs/milestones/every-seat-0901.md`.** Seat-model wave 3: every AI seat is
served by one code path, the compiler knows four audiences, the table routes
every seat, and the four-seat practice pod plays headless to a result through
the dev entry. **Next: wave 4 → 0.9.2 "Pods (practice)"** (combat per
defender and elimination in the UI, the rungs that walk in APNAP order, the
pacing table and the table-talk digest as modules), then wave 5 → 0.10.0
"The Pod" (the home screen seats 2–4, three lanes, an LLM in every AI seat,
table talk across the table), wave 6 → 0.10.1 "Table Manners". Wave 4 begins
by adversarially verifying the last fix passes of 3A and 3E (`d9f862d`,
`98a8816`), which merged on the integrator's review alone; the four-seat
drive (§6) is a GATE from wave 4.

**0.9.0 "Around the Table" — SHIPPED 2026-09-03. Record in
`docs/milestones/around-the-table-0900.md`.** Seat-model waves 0–2: the
engine plays N seats; the pod is not yet reachable from the home screen.
**Next: wave 3 → 0.9.1 "Every Seat"** (Tabletop's seat loop and the pod
setup, the rungs' opponent choices through `threat.js`, the remaining
two-seat collapses), then wave 4 → 0.9.2 "Pods (practice)", wave 5 → 0.10.0
"The Pod" (an LLM in every AI seat, table talk across the table), wave 6 →
0.10.1 "Table Manners". Wave 3 begins by adversarially verifying the last
two fix passes of wave 2 (`9fa0c1d`, `dd9078d`), which merged on the
integrator's review alone.

**0.8.5 "Legends" — SHIPPED 2026-09-03. Record in
`docs/milestones/legends-0805.md`, prefix S19.** The four reports (legend
rule, mana multipliers, Oko, the fetched-land trigger wipe) and the
seat-model waves 0 and 1. **Next: wave 2 → 0.9.0 "Around the Table"**
(priority and the turn wrap around N seats, the APNAP walks on the event
bus, the stored defending player, elimination); then waves 3–6 per the
series plan (0.9.1, 0.9.2, 0.10.0 "The Pod", 0.10.1).

**0.8.4 "Ceases to Exist" — SHIPPED 2026-09-02. Record in
`docs/milestones/ceases-to-exist-0804.md`, prefixes S16 and S18.** The four
copy-and-endings clusters. Top-1000 729 → 735 cards (1303 → 1317 abilities);
merged 267 → 269; presets 424 → 426. **Next: the seat model** — the
four-seat migration (§5a goal 1) is planned in waves; wave 0 (the seat
vocabulary, the transposition mirror, the drivers in `scripts/`) is in
flight, then the releases 0.9.0 "Around the Table" (turn order and priority
around N seats), 0.9.1 "Every Seat" (every subsystem reads seats), 0.9.2
"Pods (practice)" (a four-seat practice game), 0.10.0 "The Pod" (an LLM in
every AI seat, table talk), 0.10.1 "Table Manners". The still-dead
most-played cards after this release: Deflecting Swat, Mana Drain, Black
Market Connections, Chrome Mox, Rhythm of the Wild, Sensei's Divining Top,
Approach of the Second Sun, Thassa's Oracle, Laboratory Maniac.

**0.8.3 "Copies" — SHIPPED 2026-09-02. Record in `docs/milestones/copies-0803.md`,
prefix S15.** Clones, the Enduring cycle, the beginning of combat. Top-1000
723 → 729 cards. Next clusters: token copies of a target (The Fire Crystal,
with its delayed sacrifice), Mechanized Production's win condition,
"becomes a copy" lands (Thespian's Stage), copy-that-spell (Dualcaster
Mage, Reflections of Littjara), The One Ring's protection line, Cursed
Mirror's until-end-of-turn copy; then the seat model.

**0.8.2 "Riders" — SHIPPED 2026-09-02. Record in `docs/milestones/riders-0802.md`,
prefixes S13–S14.** Board-sized mana, tap riders, the Wild Growth bonus,
granted protection, quoted-trigger Auras, Phyrexian mana. Top-1000 717 → 723
cards; merged 265 → 267.

**Next clusters:** token copies of a target or the enchanted creature (Helm
of the Host, Mechanized Production, Fire Crystal), enter-as-a-copy (Cursed
Mirror, Mockingbird), the Enduring cycle, "becomes a copy" lands (Thespian's
Stage), copy-that-spell (Dualcaster Mage), The One Ring's protection line,
Commander's Plate's identity-relative protection; then the seat model.

**0.8.1 "Pain" — SHIPPED 2026-09-02. Record in `docs/milestones/pain-0801.md`,
prefix S12.** The three reports from the owner's first 0.8-era game (pain
mana, Koma's modal ability, Curse of the Swine's X targets) plus proliferate.
Top-1000 714 → 717 cards; merged 264 → 265. Next: unchanged — the clusters
below, then the seat model.

**0.8.0 "Seats" — SHIPPED 2026-09-02. Record in `docs/milestones/seats-0800.md`,
prefixes S1–S11.** The AI-in-the-human-seat harness (§5a goal 2) plus seven
coverage clusters. Top-1000 707 → 714 cards (1256 → 1282 abilities); merged
261 → 264 (456 → 464); presets 419 → 423 (750 → 757).

**Next clusters, from the top-1000 blocking list after this release:**
token copies, enter-as-a-copy, the Enduring cycle (the rest below is history — chosen-colour devotion mana (Nykthos, Three Tree City), "becomes tapped" / "tapped
for mana" triggers (City of Brass, Wild Growth, Utopia Sprawl, Forbidden
Orchard), Phyrexian mana as a real payment option, equipment with
protection riders (the Swords, Commander's Plate), Auras granting quoted
triggers (Bear Umbra, Combat Research, Security Bypass), token copies of a
target or the enchanted creature (Helm of the Host, Mechanized Production,
Fire Crystal), enter-as-a-copy (Cursed Mirror, Mockingbird), the Enduring
cycle, Faeburrow Elder's colour mana. Still-dead most-played: Deflecting
Swat, Teferi's Protection, Mana Drain, Black Market Connections, Chrome Mox,
Rhythm of the Wild, Sensei's Divining Top, The One Ring's protection line.
Then the seat model and four-player pods (§5a goal 1), which the harness
now exists to test.

**0.7.23 "Fractal" — SHIPPED 2026-09-01. Record in
`docs/milestones/fractal-0723.md`, prefixes ZO–ZR.** Esix, Fractal Bloom
(the deck-D commander) executes; Elemental Bond's qualifier; the vanishing
double-removal; the token-stack fan. Next: unchanged — the AI-in-the-human-seat
harness (§5a), then the open clusters.

**0.7.22 "Your Turn" — SHIPPED 2026-09-01. Record in
`docs/milestones/your-turn-0722.md`, prefixes ZM–ZN.** The stop toggles no
longer pass a turn that has a play in it; lands from the graveyard. **Next:**
the AI-in-the-human-seat harness (§5a, first of the two long-term goals),
then the coverage clusters still open: Phyrexian mana (6), equipment with
protection riders (4), Auras granting quoted TRIGGERS (Bear Umbra, Combat
Research), copy-with-new-targets (4), enter-as-a-copy (3), the Enduring
cycle (3), Wild Growth, Bloom Tender.

**0.7.21 "Silenced" — SHIPPED 2026-09-01. Record in
`docs/milestones/silenced-0721.md`, prefixes ZH–ZL.** Transform Auras (the
first subtraction in the statics layer), attachments fanned on either board,
Emry's graveyard cast window, cause-keyed trigger doublers, Chalice and
Chromatic Lantern. **Next, still from the top-1000 blocking list:** Phyrexian
mana (6), lands from the graveyard (4), equipment with protection riders (4),
Auras granting quoted TRIGGERS (Bear Umbra, Combat Research — needs a
pseudo-listener per host on the bus), copy-with-new-targets (4),
enter-as-a-copy (3), the Enduring cycle (3), Wild Growth's mana trigger (the
seam exists, the tap does not emit), Bloom Tender's colour count.

**0.7.20 "Declared" — SHIPPED 2026-09-01. Record in
`docs/milestones/declared-0720.md`, milestone prefixes ZA–ZG.** Three reported
rules failures (crew power, Kefka's deferred draw, attackers declared as one
turn-based action with the beginning-of-combat stop that had never held) and
four play-rate clusters (land drops, "triggers only once each turn", drain-gain
with devotion, the two spell decisions). Top-1000 689 → 701 cards.

**Next clusters, from the top-1000 blocking list after this release:**
Phyrexian mana (6), "may play lands from your graveyard" (4), equipment with
protection riders (4), Auras granting quoted triggers (4 — Bear Umbra, Combat
Research, Security Bypass in the playtest corpus), copy-with-new-targets (4),
enter-as-a-copy (3), the Enduring cycle (3), "this spell costs {M} less" (3),
Panharmonicon (the funnel exists; it needs the event type at
`applyTriggerTimes`). The most-played still-dead cards, in play order:
Deflecting Swat, Chromatic Lantern, The One Ring, Teferi's Protection, Mana
Drain, Black Market Connections, Chrome Mox, Wild Growth, Rhythm of the Wild,
Sensei's Divining Top.

**0.7.18 "What It Covers" — SHIPPED 2026-08-31. Record in
`docs/milestones/what-it-covers-0718.md`, milestone prefixes ZS–ZU.** No engine
changes. The things a project needs before other people can have it.

**ZS: a licence, scoped to the code and not to the cards.** There was none at
all — no LICENSE in any commit, no `license` field, `"private": true` — which
meant every published binary conveyed no rights to whoever downloaded it. Now
AGPL-3.0-or-later. AGPL over GPL for exactly one reason: `base: './'` plus
optional-chained native calls make `npm run build && serve dist` a working
hosted instance, so a server-side fork is reachable and §13 is the only clause
that reaches it. The scope clause in `LICENSE`/`NOTICE` is load-bearing, not
boilerplate — see §4 rule 13, and do not cite the Fan Content Policy.
`docs/precon-candidates/` (ten transcribed MTGJSON decklists) deleted; its
analysis kept, above in this document.

**ZT: the anonymity audit reads the tree, and the leak was in the build.** Every
`.deb` from 0.1.0 through the v0.7.17 tag carried the old host's URL as
`Homepage`, read from the untracked `.git/config` remote because `package.json`
had no `homepage`. Nothing had been published, so nothing escaped. The same
missing field would have failed `package:linux` inside fpm on any clean
checkout, because `hosted-git-info` does not recognise `gitgud.io`.

**ZU: bug reports arrive with the JSON log.** A GitLab issue template and a
README section, both leading with the log rather than mentioning it last,
because the defects here are decided by things with no visual trace. Turning
capture on mid-game backfills the whole game log from turn one — measured, and
said in the template.

**Releases are built locally and uploaded.** gitgud.io has no working shared
runners (sole instance runner `id=1`, stale, last contacted 2016-05-11), so
every queued job expires `stuck_pending_no_matching_runners`. The
`.gitlab-ci.yml` package job is correct and stays; it will work the day a runner
is registered.

**0.7.17 "Said in the Log" — SHIPPED 2026-08-31. Record in
`docs/milestones/said-in-the-log-0717.md`, milestone prefixes ZQ–ZR.** Two
reported defects of the same shape — the engine changed a life total and did
not say why — plus the move of development to an anonymous host.

**ZQ: lifelink was applied and never logged.** A sweep of every saved debug log
turned one reported gain into SIX across FIVE games, and four of the six went
to the player. The first fix pushed the gain as a separate line, which gave a
side two lines that each printed the final total while naming one component and
therefore neither closed; it is one ledger line per side now, and the formatter
moved into `combat.js` because a string built in `Tabletop.jsx` cannot be
asserted by a suite that never loads it.

**ZR: combat damage never reached `lifeLostThisTurn`**, contradicting a comment
in `mutations.js` that claimed to be the one funnel every life change goes
through. Reproduced in a driven game before fixing: Davros made no Dalek and
offered no villainous choice after a connecting attacker.

**The move.** History flattened, C2PA stripped from three generated JPEGs,
eleven tracked scratch scripts removed, the corpus deck provenance replaced by
decks A–D, 30 pre-flatten commit SHAs and the release inventory removed, and
the portrait generator deleted with its rig fingerprint. **§0 and
`docs/NEXT_SESSION.md` §0a are the standing constraint.**

**0.7.16 "Say When It Breaks" — SHIPPED 2026-08-31 (v0.7.16 public, Latest). Record in
`docs/milestones/say-when-it-breaks-0716.md`, milestone prefixes ZO–ZP.** One
report: *"my appimage tried to connect to an instance of LM-Studio that was not
running. Rather than warn me, it simply did not play the game."*

Two complaints, two halves. **ZO** makes the outage visible — toast, a persistent
chip on the opponent's own nameplate, and the game log, announced once per OUTAGE
rather than once per failure. **ZP** offers the built-in opponent so the match can
finish, session-scoped and never written through `setAiConfig`.

**The failure classes are measured in the real Chromium, not assumed.** Connection
refused, bad DNS, TLS failure and a CORS refusal are ALL `TypeError: Failed to
fetch` with no cause — indistinguishable by spec, so pages cannot port-scan. The
copy therefore says what is true and lets the CONFIG supply the likely cause.

**A review caught the fix telling the player the wrong thing**: a 502 whose BODY
read "Failed to fetch upstream" classified as UNREACHABLE, i.e. a remote party
could steer the message shown to the player. Status is read first now. It also
caught a false outage on a local model's cold start, fixed with a two-strike rule
for TIMEOUT only.

**And 0.7.16 shipped a broken `index.html` to `main` with all three gates green** —
the suite loads neither index.html nor Tabletop.jsx. Recorded as a standing trap.

**0.7.15 "Read the Log" — on `main`, not yet tagged. Record in
`docs/milestones/read-the-log-0715.md`, milestone prefixes ZG–ZN.** Scoped from
one message: six observations from two real games, one question, and "take the
AI untargeted-mode guard next", with one debug log attached.

**TWO OF THE SEVEN REPORTS WERE WRONG ABOUT THEIR OWN CAUSE, and finding that
out is most of the value of an attached log.** Ashen Rider's ETB DID fire — the
exile happened and was simply never attributed on screen to the card that caused
it. And crew is innocent: it persists exactly as printed, and what stranded the
Vehicle was an attack declared a step early, which taps the creature and is then
discarded at beginCombat without untapping. The user's OWN earlier log carries
the same misclick survived (2026-08-28T03-46-56, entry 848).

Eight changes: the death-observer gate (ZG, four wordings, 11 corpus cards),
"When you cast this spell" having no server anywhere (ZH), Threshold reading
the live graveyard (ZI), Palantír's punisher choice reaching the rung that
already asks correctly (ZJ), CR 508.1 (ZK), the mode-aim polarity guard and
`canTarget` (ZL), two defects a log sweep found unreported (ZM), and the AI's
mulligan decision becoming visible (ZN).

**The roadmap item was rescoped by its own behaviour sweep.** The polarity
guard changes the chosen mode of ZERO cards in the cache; all 22 measured
decision changes are `canTarget`, which the chooser never called while
`aiValidation` enforces it — eighteen removal spells plus two modal cards were
emitting casts the validator then rejected. `canTarget` is the fix; polarity is
the latent guard riding along, and still the precondition for ranking.

**A THIRD DOC ENTRY WAS FOUND FALSE BY MEASUREMENT:** `NEXT_SESSION.md`'s "Both
logs were clean: zero `[Not applied]`". The attached log has three, all false
accusations, from a wrapper check that knew about activated-ability wrappers and
not triggered ones.

**Five things stay open and are listed in the milestone record**, the sharpest
being that an AI backend outage is INVISIBLE — nine failed calls in one game
became "AI passes priority", and the player spent four turns against an opponent
with no brain.

**0.7.14 "Played It" — SHIPPED 2026-08-30. Record in
`docs/milestones/played-it-0714.md`, milestone prefixes ZD-ZF.** Named for how it
was found: three of its four defects came from DRIVING A REAL GAME against
`google/gemini-3.7-flash`, and the fourth from a sweep that could not by
construction have seen any of the other three.

**It closes the question §1 of the handoff had asked for two releases.** Every
fix that had never met a card now has: 0.7.12's Z2 (the draw event, including on
the DRAW STEP — the half that had never worked in any release), Z3 and Z7;
0.7.13's ZB, ZC and the AI-facing villainous scorer. Zero unapplied clauses and
zero unreadable-ability lines across both games. **One row is still open:**
Cleansing Nova's mode veto was never observably exercised.

What the games found: the AI would cast a symmetric wipe that traded two of its
own creatures for one of the player's (a regression 0.7.13 itself introduced by
making the card compile); it spent two mana a turn on a Rip Apart mode that
emits nothing; it could never cast 30 of the 65 instants in the corpus in ANY
window; and the player could play two lands in a turn through a stale-closure
read in the land gate.

**A NEGATIVE RESULT IS RECORDED IN THE MILESTONE AND SHOULD NOT BE REVISITED
without a play-strength measurement:** suppressing provider reasoning on
gemini-3.7-flash looked like a 26x cost win on a toy prompt and measurably
DEGRADES play on real ones (correct turn-1 land 7/7 vs 1/7, Fisher p=0.0003).

**`decks/` is now a committed fixture home**, not gitignored, because two
releases of fixes went unverified for want of a deck containing the cards.

**Next candidates:**
1. **Observe the Cleansing Nova veto** — a scenario forcing the board, which is
   the one validation row still open.
2. **The AI aims every targeted mode at the opponent's board** without asking
   whether the mode is removal or a gift. Latent, and it is the landmine the ZD
   veto is currently protecting. Closing it is the precondition for RANKING
   modes, which is what mass bounce (Perplexing Test) is blocked behind.
3. **The alternate-zone activation surface** (cycling from hand, flashback and
   unearth from the graveyard) — 15 compiled-but-unreachable abilities across 15
   cards, the largest dead-clause cluster in the EDHREC top 1000.
4. **Adventure**, fully scoped in `docs/milestones/stacked-0713.md`. Zero
   adventure/split/modal-DFC cards exist in any measured deck, so its value is
   cards the user would add — ask before building.

**0.7.13 "Stacked" — SHIPPED 2026-08-30. Record in
`docs/milestones/stacked-0713.md`, milestone prefixes ZA-ZC.** Three inputs: the
first live game against 0.7.12, "take modal next", and a screenshot of a board
that had run out of room.

**The live game says 0.7.12 HELD** — zero unapplied clauses, zero enactor
failures, zero illegal AI actions, exact life and card-conservation arithmetic —
**but five of its eight fixes were never exercised**, because the decks did not
contain the cards. Z2, Z3, Z6, Z7 and Z8 still rest on unit tests. The milestone
record names the six cards that would close that.

What the game DID find, ranked as the player felt it: a villainous choice that
did not say whose "you" it meant and **cost the player that game**; eight
permanents unreachable behind a flex row that could never scroll; the AI's land
lane missing its DOM anchor and blocker branch, which 0.7.12's manlands made
matter; and Blasphemous Act counting only your own creatures.

**Modal is done and the old roadmap line is retired.** It said "modalExecutes 0
in all four decks" for five releases and mis-aimed the milestone — the rung
exists and already served six abilities. Three atoms shipped; four candidates
were deliberately refused with measured reasons, the sharpest being that mass
bounce would make the AI play a five-mana blank every game until mode selection
learns to read the board.

**Identical permanents now stack, tokens and lands alike.** A stack is a VIEW,
the identity key is a denylist of one field, and splitting is emergent.

**Next candidates:**
1. ~~**The AI's untargeted-mode selection guard**~~ — DONE in 0.7.15 ZL, and
   rescoped by measurement. See §2ae: the polarity guard changes ZERO chosen
   modes in the cache today; the measurable half was `canTarget`, which the
   chooser never called while the validator enforced it (22 changed decisions
   over 3819 rows). Ranking modes is still deferred behind the veto.
2. **The alternate-zone activation surface** (cycling from hand, flashback and
   unearth from the graveyard) — 15 compiled-but-unreachable abilities across 15
   cards, and the largest dead-clause cluster in the EDHREC top 1000.
3. **Adventure** — a four-stage milestone, fully scoped in the 0.7.13 record.
   Honest caveat recorded there: zero adventure/split/modal-DFC cards exist in
   any measured deck, so its value is cards the user would add.
4. The four lane render sites (251 lines, differing by three things) want a
   shared component — on its own, never riding a behaviour change.

**0.7.12 "Read the Card" — SHIPPED 2026-08-30. Record in
`docs/milestones/read-the-card-0712.md`, milestone prefix Z.** Scoped entirely
from two games the user played on one day, with both debug logs attached: eight
reports, one question, one follow-up question. Seven of the eight were real.

**The single biggest finding is that a double-faced card's rules text was BOTH
FACES glued into one string**, and `rulesText` is what every rung reads — so the
back face was live while the front face sat on the battlefield. Three reported
symptoms came from that one line (a mana source that produces nothing, a cast
trigger firing on every spell, and — worst — the `[Front] ` marker defeating the
trigger anchor, so **the first ability of every DFC in the app was silently
dead**). Fixed at the folding site with a cache bump.

The rest: the `draw` event row and the missing turn-draw emission (roadmap #1,
and it arrived as a live bug — nine missed triggers worth nine life in one
game); `triggerReachable` tightened so the instrument stops scoring dead
triggers as served; Damn's overload, which reached 1 of Magic's 28 overload
cards; the enactor's blindness to every named counter AND to effective P/T at
all three prompt builders; the villainous choice, whose deferral outlived the
tracker it waited for by two releases; a retry on a contentless 200; a
`removedTypes` layer so Arixmethes can stop being a creature; and manlands.

**Two entries in this document were found to be FALSE by measurement**, both
recorded in the milestone: §1's health table (two releases stale, above) and the
"modal is untouched, `modalExecutes` is 0" line below — the modal rung exists
and already serves six abilities; the 0 is a per-CARD bucket artifact.

**Next candidates, measured rather than recalled:**
1. **Modal, rescoped as per-atom widening** — 17 dead abilities over 12 fully
   dead cards, the largest coverage number available. Do NOT "build modal"; the
   rung works. Widen one atom at a time, corpus routing sweep each.
2. **The alternate-zone activation surface** (cycling from hand, flashback and
   unearth from the graveyard) — 15 compiled-but-unreachable abilities across 15
   cards, and the largest dead-clause cluster in the EDHREC top 1000.
3. The cross-graveyard/post-mill pick, impending as a full mechanic, and the
   legend rule.

> **Starting a new session? Read `docs/NEXT_SESSION.md` first.** It is a dated
> handoff — what to do first, what has to be DECIDED before it, and what is
> already measured so nobody re-derives it. This section stays the standing
> roadmap; that file is the running order. It is rewritten at each release.

**0.7.10 "Asked, Not Told" — on `main`, not yet tagged. Record in
`docs/milestones/asked-not-told-0710.md`, milestone prefix Y.** Four levers on the enactor
rather than four more per-card fixes, in answer to *"is there a way we could
make the enactor strong enough… without all this coding?"*: `ANIMATE_PERMANENT`
(Y1), `GRANT_TEMP` opened to the enactor (Y2), the unapplied-clause guard
widened to cover both (Y3), and `REQUEST_CHOICE` (Y4) — the verb for handing a
decision back, which is the ceiling 0.7.9 X5 named and could not fix. Coverage
unchanged and the corpus routing sweep is byte-identical, deliberately: every
change is additive to the enactor path and no scripted rung was touched.
**Next candidates, in order:** the `draw` event-catalog row (Mind's Eye — see
below, and it is NOT an enactor problem), the missing turn-draw emission that
sits under it, Mesmeric Orb, and impending as a full mechanic.

**The enactor's remaining ceiling is what it can SEE**, and this release did not
touch it: one pre-resolution snapshot, no opponent library in it, graveyard
listings that predate any mill in the same resolution. `REQUEST_CHOICE` is
immune by construction because its liveness check runs in the applier; nothing
else is.

**0.7.9 "Say So" — SHIPPED 2026-08-28 (v0.7.9 public, Latest). Record in
`docs/milestones/say-so-079.md`, milestone prefixes W8 and X.** Snapshot in §2ad. **Next
candidates:** Mesmeric Orb (specced in the handoff, deferred on the untap-step
hang risk), the cross-graveyard/post-mill pick that Breach the Multiverse and
Extract from Darkness both want, widening flashback past one card by patching
the other disposal sites, and impending as a full mechanic.

**0.7.7 "Said and Done" — SHIPPED 2026-08-28 (v0.7.7 public, Latest).
Record in `docs/milestones/said-and-done-077.md`, milestone prefixes W, I, O, H, P.** Snapshot
in §2ac. **Next candidates:** IMPENDING as a full mechanic — the alternative
cost (the cast flow knows exactly one, overload), a type layer that can REMOVE
a type (`effectiveTypeLine` only adds, and its statics-map argument is null at
all six call sites), and end-step removal gated on actually having counters;
Palantír-class punisher shapes (`solePunisher` fits exactly one card today);
and the variable-target session V6 named.

**0.7.6 "Seen and Unseen" — SHIPPED 2026-08-28 (v0.7.6 public, Latest).
Record in `docs/milestones/seen-and-unseen-076.md`, milestone prefix V.** Snapshot in §2ab.
**Next candidates:** the variable-target session V6 named (Layer 1 alone is
wanted by seven cards), a graveyard-ARRIVAL event (Lorcan and Nihilith are
dead claims of exactly V1's shape), modal abilities, and the legend rule.

**0.7.5 "Anchored" — SHIPPED 2026-08-28 (v0.7.5 public, Latest). Record in
`docs/milestones/anchored-075.md`, milestone prefix U.** Snapshot in §2aa. **Next
candidates:** modal abilities (still 0 in the four playtest decks), the
legend rule, Laelia's exiled-from-library event, the mana-provenance
milestone U1 named (also unlocks Study Hall and the real Path of Ancestry
scry), and the standing T-class follow-ups.

**0.7.4 "Their Own Text" — SHIPPED 2026-08-27 (v0.7.4 public, Latest).
Record in `docs/milestones/their-own-text-074.md`, milestone prefix T.** Six live reports
plus one the debug log revealed, snapshot in §2z. **Next candidates, ranked
in `docs/NEXT_SESSION.md`:** modal abilities (still 0 executing in the four
playtest decks), the legend rule, Laelia's exiled-from-library event, and
the T-class follow-ups (reanimate riders, permanent-steal inverse, the
stripped-reminder keyword list).

**0.7.3 "The May-Gate" — SHIPPED 2026-08-27 (v0.7.3 public, Latest). Record
in `docs/milestones/may-gate-073.md`, milestone prefix S.** The approved may-gate milestone
plus seven live reports, snapshot in §2y. Merged corpus deliberately
unmoved; presets Planar Portal 40→41 / 74→78 and Lorehold 50→51 / 94→95.
**Next candidates, ranked in `docs/NEXT_SESSION.md`:** modal abilities (still
0 executing in all four playtest decks), the legend rule (now visibly
reachable through token copies), the S7 bounds (the spell rung's
mid-sequence optional — Ponder's auto-shuffle actively harms the card — and
the AI's beneficial-target picks), and Esix's two settled-first decisions.

**0.7.2 "Ghost Hand" — SHIPPED 2026-08-26 (v0.7.2 public, Latest). Record in
`docs/milestones/ghost-hand-072.md`, milestone prefix R.** The Arena-style ghost hand (castable
from another zone → shown in the fan in that zone's chrome), the label
de-flavouring, and scenario support for impulse stamps. Snapshot in §2x.
Coverage deliberately unchanged. **Next, ranked in `docs/NEXT_SESSION.md`:**
the may-gate decision rung (C — 14 cards, two of them rules violations:
Frilled Mystic auto-counters, Vrondiss auto-damages its own creature) is the
strongest playability target; modal abilities (A) the strongest coverage one.

**0.7.1 "Copies" — SHIPPED 2026-08-26 (v0.7.1 public, Latest). Record in
`docs/milestones/copies-071.md`, milestone prefix Q.** CR 707 token copies (Q1–Q4) plus NINE
fixes scoped from live play (Q6–Q10). Merged corpus 247 → **250/310 cards
(80.6%)** and 434 → **438/580 abilities**; deck D up 3 cards and 4
abilities before its commander does anything; **preset Mind Flayarrrs 47 → 50
cards and 86 → 90 abilities, entirely from bug reports.** Nothing anywhere fell.

**The live reports found more, and sharper, than the plan did — again.** Skulk
and the whole evasion family were unchecked at block declaration (§3 has said so
since 0.4.3); `ifYouDo` was missing from `RUNG_ONLY_EFFECT_KINDS` while its own
sibling was on it, so Wharf Infiltrator's trigger was a FREE CARD;
`combatDamageToPlayer` was still `mode: 'subject'` — the one observable event
0.6.0 E7b's `etb` fix never reached — so four observer triggers had never fired
for anybody, ever; `NUMBER_WORDS` stopped at twelve; and the reveal-land cycle
was refused by an oracle INVERSION, architecture rule 12 paid for a second time
on one file.

**Two of those broke something that only an EXISTING test caught**, which is the
transferable lesson: adding `ifYouDo` to the rung-only list broke the pay-gate
rung, because the spell escape had been *leaning* on the omission; and moving
combat damage to `observed` starved every registry entry that counts damage, so
Lathril made zero Elf Warriors. Neither would have been visible in play for
weeks.

**Q5 — Esix itself — is NOT built, and `docs/milestones/copies-071.md` says what it needs
before anyone writes a regex for it.** It is a CR 614 replacement that must ASK:
`replaceMutation` is pure and every family in it is arithmetic, while Esix needs
substitution, a once-per-turn gate, an optional "you may", and a creature chosen
before the tokens exist. The precedent is `asEnters.js` (a CR 614 replacement
that already asks through a request on game state), not the arithmetic families.
**Two things to settle first:** who writes the once-per-turn flag (the funnel,
not the pure function), and WHICH pick channel — the 0.7.0 scoping pass found
the two probes proposing incompatible ones, and Esix's oracle says *choose*, not
*target*, which points at `pendingCardPick`. **The trap to avoid is named:** the
moment `hasReplacementEffect` learns Esix's line the report files the card
`replacementExecutes` at 2/2, so the substitution must be wired BEFORE the regex
lands or the report will claim the commander works while it does nothing.

**0.7.0 "Attached" — SHIPPED 2026-08-26 (v0.7.0 public, Latest). Record in
`docs/milestones/attached-070.md`, milestone prefix P.** Snapshot in §2w. Scoped from the user's
four playtest decks; merged corpus 237 → 247/310 cards and 409 → 434/581
abilities, with Kotis (the worst-served deck, and a 28-attach-permanent voltron
list) going 67.8% → 74.3% of its abilities. **Five named follow-ups, each with a
written reason and an in-code note saying what retires it:** a consumer for
`addedTypes`; `nonbasic landwalk`'s defending-player-lands threading; a
hand-card activation surface (serves cycling, and is the precondition for
flashback/unearth/escape); the trigger funnel's ability identity (Sheoldred's
each-opponent upkeep and The Cruelty of Gix's chapters I–II still resolve as
reanimations); and P2(d)'s wipe-filter subtype rider.

**Next, and it should be scoped from a fresh sweep rather than from this list:**
CR 707 copies remain the strongest single candidate — **Esix, Fractal Bloom is
the only dead commander of the four**, and the cluster also holds Gruff
Triplets, Rite of Replication and Second Harvest. The 0.7.0 scoping pass found
it claimed twice with INCOMPATIBLE decision channels (`pendingCardPick` vs
`chooseOne`); settle the channel before scoping, and count it once. Second
candidate: modal triggered and activated abilities, where `modalExecutes` is
**0 in all four decks** while three of seven presets score 1–2 — the rung exists
and the user's decks get nothing from it.

**0.6.8 "One Question, Three Bugs" — SHIPPED 2026-08-24 (v0.6.8), record in
`docs/milestones/one-question-three-bugs-068.md`, milestone prefix N.** Snapshot in §2v. Scoped
from a player's question about whether the harness forces the AI to play its land
first. It does not — and answering properly found three stacked defects that
together made Lotus Cobra do nothing. Follow-up worth taking next: **Light Up the
Stage and Theater of Horrors**, both newly reachable now that 0.6.7's
`lifeLostThisTurn` exists.

**0.6.7 "Chapters and Bands" — SHIPPED 2026-08-24 (v0.6.7), record in
`docs/milestones/chapters-and-bands-067.md`, milestone prefix M.** Snapshot in §2u. The parser
work 0.6.5 and 0.6.6 deferred: reminder text stops being counted as an ability,
and three clause shapes chosen by REACH across the corpus rather than by the card
that prompted them. Kiora Bests the Sea God is fully served; Warlock Class and
Birth of the Imperium each gain a chapter. Follow-ups are recorded per card, and
two of them are not parser work at all — a CR 614 replacement effect (Barbarian
Class) and a new trigger event (Warlock Class).

**0.6.6 "Priority and Departure" — SHIPPED 2026-08-24 (v0.6.6), record in
`docs/milestones/sba-and-leaves-066.md`, milestone prefix L.** Snapshot in §2t. State-based
actions are now checked where a player receives priority (CR 704.3) rather than
only at the end of `applyMutations`, and a permanent's departure is announced
through one funnel that asks both `dies` and `leavesBattlefield`. Follow-up:
**L3**, `progressPhase` re-implementing the priority grant inline.

**0.6.5 "Staged Abilities" — SHIPPED 2026-08-24 (v0.6.5), record in
`docs/milestones/staged-abilities-065.md`, milestone prefix K.** Snapshot in §2s. Scoped from
0.6.4's deferred J3c and four times bigger than it: a permanent's state — a
chosen mode, a Class level, a Saga's lore count — decides which of its abilities
are live, and one answer (`abilityIsLive`) binds every consumer. Five cards
across four decks. Follow-ups: **K5** `leavesBattlefield` as a real event, and
**K6** running state-based actions at priority rather than only inside
`applyMutations`.

**0.6.4 "Any Target" — SHIPPED 2026-08-24 (v0.6.4), record in
`docs/milestones/any-target-064.md`, milestone prefix J.** Snapshot in §2r. The rung serving
`"any target"` never called `canTarget`; damage to a planeswalker outside combat
did nothing; and four cards never reached the rung at all. Four now execute.
Two follow-ups leave it deliberately — **J3c** mode-gated permanent abilities
(Outpost Siege, and the same machinery Class levels need) and **J3d** an
`attackBatch` event off the declare-attackers funnel (Alibou). Both are recorded
with the reason they were not rushed before the tag.

**0.6.3 "Granted Keywords" — SHIPPED 2026-08-24 (v0.6.3), record in
`docs/milestones/granted-keywords-063.md`, milestone prefix H.** Eleven engine commits,
plus the portrait roster below. See that document's
"Where this stands" for the release record, including the one guarantee in the
milestone that is weaker than the rest. Scoped from one player debug
log rather than from this list, and both halves were the same mistake a rung
apart: a question about a game object answered without asking which layer owns
the answer. **H1** — a keyword-only attach clause ("Equipped creature has haste
and shroud") matched nothing in `statics.js`, and `canDeclareAttacker` read
only the card, so Lightning Greaves had never granted anything to anybody since
Equipment landed in 0.2.2 Q3. **H2** — the basic-land search handed its picker
`basicOnly` and nothing else, a field the picker read only inside its
fetch-land branch, so Migration Path fell through to `return () => true` and
offered a 90-card library. **H3** — LORD_RE and GRANT_RE were global regexes
over the whole rules-text blob, so an activated or triggered mass pump read as
a permanent anthem: Elvish Warmaster and Ezuri stacked to a free +5/+5 with
deathtouch and trample in the Golgari Elves precon. Eleven over-claims measured
across the corpus, eleven closed, all seventeen legitimate statics unchanged.

H1 and H2 move no coverage number. **H3 moves five preset decks DOWN by one
card each, and that is the pass condition** — 0.3.2's rule again. The statics
rung now answers `ownsStaticGrant`, which `coverage-report` asks instead of
inferring from the compiler's ability kind, so a clause the engine stopped
granting stops being counted. Two cards it surfaced (Pontiff of Blight, Vexilus
Praetor) had never granted anything at all. **H4** — granted shroud and hexproof were inert for targeting, and the
card that HANDED OUT a keyword read as HAVING it: the Greaves could not be
Naturalized, and Dwynen read as a flier off her own Reach reminder text.
Scryfall's `keywords` array is now authoritative — it lists what a card has and
never what it grants — which fixed 114 wrong answers across the corpus with
zero regressions. `docs/milestones/granted-keywords-063.md` carries the remaining follow-ups;
granted PROTECTION and granted WARD still reach nobody, both because the
statics record has no room for the colour or the cost, and targeted ACTIVATED
abilities never enter a targeting session at all. **H5** closed what the
adversarial pass found afterwards, including a hard combat stall H1 had caused:
the AI's blocker declaration was the last caller deciding legality with raw
substrings, and once H1 gave the damage step the statics map the two disagreed
into blocks the player could not resolve and had not made. **H6** gave
targeted ACTIVATED abilities the targeting session they never had — seven in the
shipped decks silently did nothing, and Immaculate Magistrate put its "+1/+1
counter on target creature" on ITSELF and logged success. **H6b** closed what
the pass found in H6 — chiefly its own regression, where supplying a target made
Hoard-Smelter Dragon emit half of itself and log the whole thing as a success.
**H7** made the `damage` atom aim: every phrase it could not read had been
hitting a FACE, and usually the ability controller's own — Bituminous Blast and
Spit Flame dealt their 4 to the CASTER, and Blasphemous Act dealt 13 to whoever
cast the wipe. **H7a** then took the target SPEC back out — the adversarial
pass measured that adding it bought exactly one new working effect in the
corpus and that effect was a bug (Rip Apart annihilating a planeswalker), while
18 rows gained a spec the emitter could not serve. It also closed the landmine
underneath: `DAMAGE_CREATURE` had no type check and `getStats` returns toughness
0 for a card with no printed P/T, so one damage destroyed any planeswalker or
artifact outright — and it stopped `coverage-report` handing every atom a probe
target the game never supplies, which had turned the project's own honesty
instrument false. Six preset decks came down as a result: 12 cards and 16
abilities were being scored on a code path no rung runs. The verification brief
that found all of this is saved at `docs/h7-damage-brief.md`.

**0.6.2 "Precon Truth" SHIPPED 2026-08-23 — record in `docs/milestones/precon-gaps-062.md`,
milestone prefix G.** See §2p.

**What 0.6.2 says about scoping the next one.** The milestones that moved the
NUMBER (G2 +2 cards, G5 +4) were the smaller wins. The ones that moved the
TRUTH were bigger and none of them were on the plan: a commander draining its
own controller (G3), seventeen triggers that could never fire, three board
wipes that had never dealt damage, and a whole deck's Treasure engine that had
never once run. **Every one was found by measuring, and none by reading the
roadmap.** Scope the next release from a fresh sweep, not from what is left in
this plan's list.

The named candidates still standing, in the order the evidence favours:

1. **The eleven remaining orphaned triggers**, which are now eleven separate
   problems rather than a batch — "becomes the target of a spell an opponent
   controls", "a source you control deals 5 or more damage", cycling, "cards
   put into exile from your library and/or graveyard", "becomes untapped",
   "at the beginning of your first main phase", plus two attack-scoped ones
   that also need their compilers to stop dropping a clause.
2. **The mode and row effects three milestones deferred**: mass −2/−2 on a
   target player's creatures, "creature type in common" X, "each player
   sacrifices a permanent of their choice". These unblock Primaris Eliminator,
   Skemfar Shadowsage and Earth-Cult Elemental, and unlike the plumbing they
   are reusable outside their milestones.
3. **`{R}: this creature gets +1/+0 until end of turn`** — a pump this
   compiler cannot read at all, on two cards, and one of the most common
   activated abilities printed.
4. **Restricted mana that is not restricted.** Tainted Wood's "activate only
   if you control a Swamp" is unenforced: `isUsableManaSource` returns true
   either way. Same class as 0.3.1 B3's Cavern of Souls, and a rules bug
   rather than a coverage gap.

**The unshipped precon candidates, and what measuring them found.** The ten
official precons scored for 0.6.1 F9 and not selected. The decklists themselves
were deleted in 0.7.17 — they were transcribed MTGJSON data, third-party content
the project cannot license, and nothing in the app read them. The measurements
are the part worth keeping, so they live here now.

Two numbers decided the selection, and **the ranking flipped when the second was
added**: *executable %* (share of resolved cards with a rung that produces a
deterministic result, no model involved), and *does the COMMANDER execute* — the
one card guaranteed to be cast every game. A silent commander does nothing in
Practice Mode and is enactor-dependent with a model, which is a worse deck to
hand someone than a lower-scoring list whose commander works.

| Deck | Set | Commander | Executable | Silent | Commander rung |
|---|---|---|---|---|---|
| Animated Army | BLC | Bello, Bard of the Brambles | **75.0%** | 17 | **silent** |
| Food and Fellowship | LTC | Frodo + Sam (**two** commanders) | **73.6%** | 16 | **silent** |
| Blood Rites | LCC | Clavileño, First of the Blessed | **71.6%** | 15 | **silent** |
| Built From Scratch | C14 | Daretti, Scrap Savant | 68.1% | **11** | `abilityCostOnly` |
| Veloci-RAMP-tor | LCC | Pantlaza, Sun-Favored | 67.8% | 21 | **silent** |
| Elven Empire | KHC | Lathril, Blade of the Elves | 65.8% | 15 | `registry` ✅ |
| Explorers of the Deep | LCC | Hakbal of the Surging Soul | 64.6% | 17 | **silent** |
| Mutant Menace | PIP | The Wise Mothman | 59.1% | **25** | `abilityExecutes` ✅ |
| Breed Lethality | C16 | Atraxa, Praetors' Voice | 59.0% | 15 | **silent** |
| Exit from Exile | CLB | Faldorn, Dread Wolf Herald | 57.0% | 15 | `abilityExecutes` ✅ |

The five that shipped, for comparison: Lorehold Legacies 68.3%, Draconic Rage
62.7%, Forces of the Imperium 57.8%, Mind Flayarrrs 57.3%, Planar Portal 52.0% —
every one with a commander that is not silent.

**The three highest-coverage decks in the whole field were rejected for a silent
commander. That is the finding, not an oversight** — Atraxa is the most famous
precon ever printed and proliferate is the least-served mechanic in it. Food and
Fellowship additionally seats two commanders and the app seats one, so half its
identity is unreachable before coverage is considered. Elven Empire is genuinely
fine and was rejected only because Lathril already leads the house Elves deck at
**84.6%** — ship it only if that deck is retired. Built From Scratch had the
fewest silent cards of all fifteen and is the real near-miss, waiting on Daretti
reaching only `abilityCostOnly` and on being a **planeswalker commander**, a path
nothing in the suite exercises. Exit from Exile has the field's worst spell
figure (16 non-executing) and duplicates Planar Portal's impulse-exile theme;
Mutant Menace has the field's worst silent count and depends on unmodelled
Fallout rad counters.

**Animated Army, Blood Rites and Veloci-RAMP-tor become the obvious next three
the moment their commanders stop being silent** — they already have the best
decks around them. Re-measure after any milestone that moves the shapes named in
`docs/milestones/precon-gaps-062.md`; the lists come back from MTGJSON
(`https://mtgjson.com/api/v5/decks/<Deck>_<SET>.json`), which is where they came
from, and should not be typed from memory — a 100-card decklist is exactly what a
language model produces confidently and wrongly.


### 0.3.2, 0.3.3 — shipped

R6/R7 in 0.3.2 (§2b); the spell rung filled in 0.3.3 (§2c).

### ~~NEXT SESSION — the home screen, and removing dead Moxfield import~~ — DONE, 0.5.1 (§2j)

**User decision, end of 2026-08-16; shipped as 0.5.1 "Deck Box" C1–C3,
2026-08-20.** Saved decks live in `services/deckLibrary.js` (two backends,
separate from the match slot); the Moxfield URL path and its IPC proxy are
deleted.

### The benchmark changes AGAIN after the coverage map — played decks, deduped

**Decision, 2026-08-16.** Once the top-200 map is finished, the corpus becomes
**four real Commander decks** rather than a rank list, **deduplicated into one
pooled list**. That is a better question than EDHREC rank — it measures the
cards that will actually be cast at a table — and it is the natural successor
to a corpus that is nearly exhausted.

Two things it needs, neither of them large:

- **`coverage-report` scores each deck SEPARATELY today.** It dedupes within a
  deck (`uniqueResolved`) but not across them, so the pooled corpus needs a
  `--merge` flag that unions the decks first. Without it, a card in five decks
  is counted five times and the percentage is meaningless.
- **Moxfield LINK import is dead** — Cloudflare returns 403 to the app and we
  deliberately do not pretend to be a browser. These have to be **text
  exports** saved as files; the report already takes them positionally.

**Renamed 2026-08-23, and the reason matters — it is the lesson, not the
file.** It was `decks.txt`, one hyphen away from the `/deck-*.txt` ignore rule
and therefore TRACKED: private content committed straight past an ignore rule
whose own comment says "personal decklists". **An ignore rule that nearly
matches is worse than none**, because it reads as protection. It is
`deck-playtest.txt` now and the existing rule catches it — and a rule this
close to a real filename deserves a test, not a second look.

**The corpus has arrived (2026-08-21): `deck-playtest.txt` in the repo root**
(gitignored, local only) — four decklist text exports in one file, separated by
blank lines, each deck's commander on its first line. Referred to throughout
this document as decks A–D. Sequencing: finish benchmarking against the EDHREC
top-200 first, then commence full compatibility for these decks — which needs
the `--merge` flag above plus a splitter for the blank-line multi-deck format.

**Measured 2026-08-21, and the 0.6.0 plan is DRAFTED from it:
`docs/milestones/four-decks-060.md`.** Baseline per deck (unmerged): deck C 68/90 (75.6%),
deck A 69/87 (79.3%), deck D 52/74 (70.3%), deck B 78/100 (78.0%). Every
non-executable card was probed against its owning rung by a five-agent
measurement pass. Headline: three of four commanders execute by the end;
Esix (token copies, CR 707) is the declared 0.7.0 headline. Two findings
demand the truth pass FIRST: the coverage report lies about ~10 of these
cards (affinity blindness, rung classification order, statics partial-claim
over-counts, a Scryfall flavor-name loader miss), and the **reanimate
registry mis-claims ~10 deck-4 cards at CAST** — probe-pinned: casting Kroxa
and Kunoros hands the caster a free, costless graveyard reanimation with no
trigger. Missy and Davros also MIS-execute every end step via misparses.
E1/E2 fix instrument and engine before any coverage milestone aims at the
numbers.

### The benchmark changed after 0.3.3 — scope from `--top 200`

Four decks, two of them playtest lists rather than precons, was an idiosyncratic sample.
`npm run coverage-report -- --top 200` scores the most-played Commander cards
instead, ranked by EDHREC play rate straight off Scryfall (no scraping). It
runs weekly in CI beside `--presets`; the decks are now the regression floor,
this is the roadmap.

**Baseline at v0.3.4:**

| | v0.3.3 | v0.3.4 |
|---|---|---|
| **executable, non-land** | 68/111 (61.3%) | **83/111 (74.8%)** ← steer by this |
| executable, all 200 | 145/200 (72.5%) | 162/200 (81.0%) |
| rank 1–50 / 51–100 / 101–200 | 88% / 80% / 61% | **94% / 88% / 71%** |
| instants & sorceries executing | 7 | **11** |

89 of the top 200 are lands, which is why the headline flatters. The rank
gradient is the healthy shape: the most-played cards work best.

Regression floor (`--presets`): Elvish **66/78**, Simic **56/78**.
Playtest decks: A **73/87**, B **77/100**.

> **Floor correction, measured 2026-08-16 during 0.4.3 Z1.** §2f recorded
> Elvish rising to **68/78** in 0.4.2. Re-measured on v0.4.2 code it is
> **67/78** — confirmed by stashing the 0.4.3 changes and running the report
> against HEAD, which gave 67 both with and without them, and by
> `npm run verify-oracle` reporting all 56 local cards still matching
> Scryfall. The 68 was simply wrong. **The live floor is Elvish 67, Simic
> 56**, and it is written down here because a floor that is one too high is
> a floor that waves through the next real regression.

**0.4.0 held every one of these flat, on purpose** — re-measured at W5:
83/111 non-land, 162/200 all, 94/88/71% by rank band, Elvish 66, Simic 56.
It taught the engine no new cards; it made 40 it already understood reachable
by the side holding them. §1a permits this only for a structural release that
says so up front, and `docs/milestones/priority-040.md` did.

### 0.4.3 — "Choices" — SHIPPED 2026-08-16

Plan: `docs/milestones/choices-043.md`. The decision channel (`engine/decisions.js`),
opponent-directed search, the CR 510.1c damage-assignment prompt, Ponder,
Feed the Swarm, Tireless Provisioner, and Arena-style block assignment lines.
**93 → 98/111 non-land (83.8% → 88.3%).** See §2g.

### 0.4.4 — "The Table" — SHIPPED 2026-08-16

Plan: `docs/milestones/table-044.md`. Three rules the engine never had (the upkeep-trigger
race, maximum hand size, affinity) and three places the player could not take
over (manual trigger resolution + library tools, the judge pop-out, the
cursor-following card preview). Coverage held exactly flat, as declared. §2h.

### 0.5.0 — "Replacement" — SHIPPED 2026-08-16 (v0.5.0 public, Latest)

Plan: `docs/milestones/replacement-050.md`. The CR 614 layer, as-enters choices, restricted
mana, Herald's Horn and Roaming Throne. **98 → 102/111 (91.9%).** See §2i.

### Next up — 9 non-land cards left in the top 200, and NO clusters remain

Nothing left is a 3-for-1 — but 0.4.2 found that three of the 28 were blocked
by **parser defects rather than missing features**, which the list below did
not know. Measure the cluster before building for it, and probe the compiler
directly against real oracle text: `compileAbilities` /
`compiledSpellEffects` / `activatableAbilities` / `getManaProduction` will
tell you which rung (if any) claims a card, and "no rung claims it" is a
different and much cheaper problem than "no rung exists".

In rough order, with what each actually costs — scoped during 0.4.3 rather
than guessed at:

1. ~~**Replacement effects (CR 614)**~~ — **shipped in 0.5.0.**

   **Every remaining card is behind its OWN single mechanic; there is no
   cluster left larger than one.** That is the signal to change benchmark
   rather than keep grinding this one — see the user-decks section above.
2. **A trigger event for the precombat main phase** — does not exist on the
   bus at all, which is what blocks Black Market Connections (#126) more than
   its modal does. Cheap on its own; BMC also needs a modal head that tolerates
   a trigger prefix, and named-bullet stripping.
3. ~~**Multi-target selection**~~ — **the machinery shipped in 0.5.2 D1**
   (Casualties of War, from a live report): the cast flow, stack item,
   resolution and AI path all carry plural per-mode targets now. Victimize
   (#123) itself still needs GRAVEYARD-zone targeting — its targets are cards
   in a graveyard, which the click-to-target flow does not offer.
4. **Restricted mana, and one real OVER-CLAIM.** ~~Cavern of Souls, Nykthos and
   Three Tree City all score `landEntry` = executable while their actual
   abilities do nothing.~~ **Corrected while scoping 0.5.0 — both halves of
   that note were wrong.** The rung is `mana`, not `landEntry`; and Three Tree
   City and Nykthos genuinely produce their `{C}`, so they are not
   over-counted. Nykthos is not even in this cluster — its "choose a color" is
   inside an ACTIVATED ability, not an as-enters choice.
   **Cavern of Souls is the real problem, and it is an over-CLAIM:**
   `getManaProduction` offers all five colours at cost 0 while the card says
   "spend this mana only to cast a creature spell of the chosen type", and a
   grep for `spend this mana only` returns nothing anywhere in the codebase.
   It is a five-colour land that pays for anything. Delighted Halfling (#149)
   and Chrome Mox (#142) share the gap.
5. **One card each, each behind its own machine:** Chaos Warp (#24,
   reveal-and-maybe-play), Deflecting Swat (#70, rewriting a spell's targets),
   Jeska's Will (#98, dynamic mana + impulse draw), Teferi's Protection (#102,
   phasing), Mana Drain (#112, delayed triggers), Chrome Mox (#142) and
   Delighted Halfling (#150, restricted mana + imprint).

**`Tabletop.jsx` is now ~7170 lines** (0.4.0 added the priority loop and the
stop settings UI; the *rules* went into `engine/`) — the player-action handlers, the
combat resolver and the targeting flow are the next three extractions.

### 0.4.0 — "Priority" — W1–W5 done on `main`, not yet tagged

Real priority rounds per stack object, Arena-style stops and auto-pass, and an AI
that holds up mana on its own initiative. "Ask AI to Respond" is gone. See §2e.

Save/resume and the scenario sandbox editor were **cut from 0.4.0 deliberately**:
save/resume now serialises one state shape that already includes priority
instead of being written twice.

### 0.4.1 — "Save/Resume" — SHIPPED 2026-08-16

Plan: `docs/milestones/save-resume-041.md`. Continuous silent autosave of one in-progress match
(`matchPersistence.js`, Electron IPC to `userData/saves/current.json`,
localStorage in the browser), a Resume/New Game launch screen, and `canRespond`
target-awareness. Only `gameState` is serialised — transient prompt/modal state
is never mid-flight at save time, because the autosave gate refuses to fire
while any picker is open or the AI action queue is draining.

Closed the two carried 0.4.0 items: **"Pass Until Resolved"** was driven against
a real multi-object stack, and the **AI cast instant-speed removal** in a driven
game (canRespond → mana → cast → resolution, no button on screen).

**Still open from 0.4.0, and now the honest next question about combat:**
`aiHasResponseWindow` (`Tabletop.jsx`) only opens an ambient, empty-stack
response window at the player's **`end` step** — not at `declareAttackers` or
`declareBlockers`. An identical board during declare-attackers correctly
auto-passes with no model call, so the AI's removal can only interrupt an
attacker *after* combat damage, never before it. `generateDummyResponse` says
"Removing X before damage" in its own thought process, which is currently not
achievable. **A combat trick has still never been demonstrated live.** Y3
touches this code.

### 0.4.2 — "Reach" — IN PROGRESS on `main`

Plan: `docs/milestones/reach-042.md`. The scenario sandbox editor was **deferred again** (user
call, 2026-08-16) — it has now slipped from 0.3.0, 0.4.0 and 0.4.2, and its
roadmap entry was still a bare heading with no pass condition. 0.4.2 takes the
28 non-land top-200 cards instead, which are scoped and measured.

**Unlike 0.4.0 and 0.4.1 this IS a coverage release: flat would be a failure.**

| | v0.4.1 | now |
|---|---|---|
| non-land executable | 83/111 (74.8%) | **86/111 (77.5%)** |
| instants/sorceries executing | 11 | **13** |

Landed: **Y1a**, **Y1b**, **Y1c**, **Y2 Scenarios** (tooling — moves zero
cards, and said so up front), **Y3**, **Y4**. See §2f.

Remaining: **Y5** "unless that player pays" interventions generalised off the
registry (Esper Sentinel — the intervention MACHINERY already exists and is
hand-written for Rhystic Study, Mystic Remora and Smothering Tithe, so this is
only about compiling the entry from oracle text; it also needs "first each
turn" tracking and a cost of `{X}` where X is the source's power), and
**Ponder**, the last of Y6, which wants the existing `ScrySurveilModal` for a
top-3 reorder.

Deliberately still out: replacement effects (Doubling Season, Hardened Scales,
Roaming Throne) and copy effects, both CR 614/706 structural work that would
eat a release for 3 cards.

### Scenarios — how verification works from 0.4.2 on

`scenarios/*.json` describes a board by **card name**; the loader resolves each
name through the real Scryfall/`cardDatabase` path and mints its own
`instanceId`s. A scenario therefore cannot carry stale or wrong oracle text,
which is the §6 fixture trap designed out rather than warned about.

Dev-only, stripped from `dist/` (verified):

| | |
|---|---|
| `window.__chuckleBoot(spec)` | cold start straight into a board, from the landing screen |
| `window.__chuckle.do.load(spec)` | swap the board mid-game; awaits the commit |
| `window.__chuckle.do.*` | play by card NAME: `cast`, `payCost`, `attack`, `pass`, `target`… |
| `…do.until` / `waitForPriority` / `waitForStack` | wait for a window instead of sleeping |
| `…do.save()` | capture the current board as a spec |

**Every action calls the handler the UI already calls** — a remote control,
never a second implementation. A parallel path would verify code no player
runs, and Y1b found a bug living *only* in the real cast flow.

A full regression check is now five lines and zero clicks:

```js
const d = window.__chuckle.do;
await d.load(spec);
await d.waitForPriority('player');
d.pass();
await d.waitForStack(0);
```

**The tooling earned its keep within minutes** — see the log-clobber bug in
§2f below, which had been eating log lines since 0.4.0 and which no unit test
or hand-driven session had noticed.

**Two bug classes this release has already surfaced, both worth carrying:**

1. **Unblocking a parser can unblock a card it should still refuse.** Stripping
   the ability word made Scute Swarm's trigger readable — and it would have
   made a 1/1 Insect on the sixth land where the card says "a copy of this
   creature **instead**". A CR 614 replacement in a *later sentence* rewrites
   what an earlier one does, so the whole ability must refuse. `TOKEN_RIDERS`
   already did this per sentence; it now also applies at the ability level.
   Caught by an existing test that had been passing for the wrong reason.
2. **`resolvingCard` means "this spell just finished", not "this spell is
   being cast".** Passing it while paying a cast cost made `applyMutations`
   drop Village Rites in the graveyard while it was still on the stack — so it
   never resolved and never drew. No unit test covers the `Tabletop` cast
   flow; only driving a real game found it.

### Carried backlog

- **Devotion** (user note, 2026-08-16) — "your devotion to a color is the
  number of mana symbols of that color in the mana costs of permanents you
  control". Nykthos, Shrine to Nyx needs it, and so does the whole
  devotion archetype (Gray Merchant of Asphodel, the Theros gods). It is a
  *counting* rule rather than a new rung: a pure function over a battlefield,
  read by a mana ability and by X-style amounts. Not scheduled.
- **Deep Forest Hermit** — token art not fetched from Scryfall for tokens.
- **Hostage Taker / targeted exile-and-cast** — the enactor picks the target
  instead of prompting the player.
- **Cast-from-exile UI** — cards playable from exile/graveyard should appear in
  the hand strip with an origin-zone border.
- **Deck-import stale labels** — preset commander names persist on the deck-select
  screen after pasting a custom list. Cosmetic.
- **Minor:** a land can be played while the mulligan phase is still active.
- **Cosmetic:** a redundant `[Ability/Trigger] … removed from the Stack` line logs
  alongside a real resolution. Effect counts are correct; it is log noise.

### Outside the rules engine

macOS builds, auto-update, and code signing are all still absent.

---

## 5a. Long-term goals — fixed by the owner, 2026-09-01

**The stated mission: a free and open-source replacement for MTG Arena, and
the perfect way to test a new deck before bringing it to the card shop for
FNM.** Every coverage cluster serves the second half of that sentence; the two
goals below are the shape the first half takes. Both are STRUCTURAL and both
are sized here from the code, not guessed.

**1. Four-player pods — one human against three AIs.** The engine seats
exactly two players, and it says so at every level:

| assumption | files | occurrences |
|---|---|---|
| per-side state keys (`playerBattlefield`/`aiBattlefield`, hand, graveyard, exile, library, life, pool, command zone, mulligan — 16 keys) | 35 | 274 + 237 |
| `controller === 'player'` / `=== 'ai'` forks | 16 / 26 | 136 / 74 |
| "the opponent" resolved as the one other side (`opponentOf`, `'player' : 'ai'`) | 10 | 47 |

The way through is a **seat model**: `state.seats[]` with one record per seat
(zones, life, pool, command zone, controller kind), the two-player keys kept as
DERIVED views during the migration so nothing has to move at once, and "each
opponent" / "target opponent" / "defending player" becoming real questions
(APNAP order, attack declarations per defender, a villainous choice faced by
each opponent in turn). The AI executor already runs one queue per decision;
it would run one per AI seat. The UI needs three opponent lanes and a table
layout. This is the largest change since 0.4.0's priority machine and should
be planned as its own series, not a milestone.

**Status (2026-09-04): seat-model waves 0–4 shipped in 0.8.5, 0.9.0, 0.9.1
and 0.9.2. The engine and the TABLE both play N seats** — priority, the turn
pass, the APNAP walks, elimination in CR 800.4a order, combat per defender
and per step through the real attack and block UI, the human's own
elimination prompt, the rungs that collect and settle once, and the human's
stops on three opponents' turns. **What a human still cannot do is SEE the
pod, or reach one at all from a packaged build.** Two things stand between
wave 4 and the goal, and neither is subtle:

- **The table draws two lanes.** `<SeatLane seatId="ai">` and
  `<SeatLane seatId="player">` are hardcoded in `Tabletop.jsx`, so a human
  sitting in a four-seat pod sees one opponent's board all game. `ai2` and
  `ai3` take their turns, block, attack and lose in the log and in the
  banner, with no board, no nameplate and no life total on screen.
  `AttackLines` draws nothing for a defender with no anchor, so aiming an
  attacker at `ai2` gives no per-creature feedback — only the banner's
  "→ <persona>, you".
- **A pod is seated only by `window.__chuckleSeatPod`, which is DEV-only.**
  There are no home-screen pod controls, so in the packaged AppImage the
  four-seat game is unreachable and nothing on screen says why.

Both were wave 5's first job (0.10.0 "The Pod": the home screen's seat cards,
three lanes and the scoreboard matrix), together with the pacing control,
the table-talk panel and an LLM in every AI seat. Until then the honest
sentence was: **the pod is a developer's game, and the shipped product is
still one human against one AI.**

**Status (2026-09-05): GOAL 1 SHIPPED in 0.10.0 "The Pod"** (§2as; record
`docs/milestones/pods-0100.md`). The packaged build's home screen seats two,
three or four; the table draws every opponent's lane, the scoreboard
matrix and the pass-order strip; every AI seat talks, attacks, blocks and
leaves on screen; a human plays a four-seat pod against three personas.
Wave 6 (0.10.1 "Table Manners") hardens it — performance under four seats,
the pacing budget, the live-model cost ceiling — and the goal's remaining
limits are §3's pod block, every one deliberate and written down.

**Status (2026-09-05, 0.10.1): THE SERIES IS SHIPPED.** Wave 6 closed it —
a round of passes is one commit, unfocused lanes render less, the budgets
are measured (two met, one missed and written down), and the pod has been
driven against a live model once, with what the drive found filed in §3
(items 33 onward) and in the record's W6 section. Goal 1 stands as built:
one human against three AI personas, each in its own lane, from the
packaged build's home screen. Both long-term goals are done; the roadmap
returns to coverage (§5, `NEXT_SESSION.md` §2).

**2. An AI in the human seat — AI-vs-AI games. SHIPPED in 0.8.0 (S1–S4).**
The home screen's "Let an AI play my seat" starts a two-AI match; a headless
driver (`drive-aivai.mjs` in the session notes, §6) plays one to a result in
practice mode in under five minutes. Built on a state MIRROR rather than a
side parameter — see §2aj. What remains of the original sizing below is the
history of why. For the owner it is the "test a deck without playing it"
mode; for this project it is the automated playtester that finds engine
bugs no suite can. The engine already has both
halves of every decision: `resolution.js` forks 65 times on `controller ===
'player'` — request for the human, policy for the AI — and the practice
opponent (`dummyAi.js`) and the LLM actor both produce action lists from a
state. What is missing is one predicate, `seatIsAi(state, side)`, consulted
at those forks and at the ~20 Tabletop decision surfaces (discard, card pick,
choose-one, targeting, mana payment, mulligan, blocks, attackers), so that a
`player` seat flagged AI is answered by the policies instead of the modals.
This is the smaller of the two and should come FIRST: it is the harness the
four-player work will need to test itself.

**Order:** AI-in-the-human-seat, then the seat model, then pods. Coverage
work continues throughout — a pod of four decks the engine cannot read is not
a playtest.

---

## 6. Verifying changes

Unit tests are necessary but have repeatedly missed shipped bugs, because a
fixture written from memory reproduces the assumption rather than the card. **Two
habits catch what tests don't:**

1. **Build test corpora from real oracle text** in `services/cardDatabase.js` and
   the preset decks — not from paraphrase. The Elf-lord bug survived a green
   suite precisely because the test used Dwynen's wording instead of the deck's.
2. **Drive a real game.** Every milestone since R2 has surfaced at least one bug
   that no unit test caught. 0.4.0 found four this way against 860 green tests,
   three of them in W4 alone; 0.4.2 found five more against 946.

   **As of 0.4.2 this is scripted, not clicked** — load a `scenarios/*.json`
   and drive it through `window.__chuckle.do` (see §5). The old recipe (start a
   game, click through deck select, "Keep Hand" first or the mulligan phase
   looks like a hang, then hand-inject state) is superseded; the mulligan
   gotcha is designed out because a scenario never loads into that phase.

   **Test against a live model, not Practice Mode.** Practice Mode is a
   scripted opponent and no longer represents how the app is used — the
   log-clobber bug in §2f is only visible when a real model takes seconds to
   answer. `google/gemini-3.8-flash` is the default (3.7 until 0.8.5) and costs fractions of a
   cent per game. Since 0.10.1 the four-seat driver seats it at every AI
   chair with `--provider openrouter` (below) — the key from the
   `OPENROUTER_API_KEY` environment variable and nowhere else but the
   drive's throwaway Chrome profile, which you delete afterwards.

### Driving a game since 0.4.0

**Priority is invisible in the DOM.** A deliberate stop and a deadlock look
identical from outside, and that cost real time in W3/W4. Two dev-only mirrors
exist for it, stripped from production by an `import.meta.env.DEV` guard
(verified absent from `dist/`):

| | |
|---|---|
| `window.__chuckle.state` | the live game state — read `priorityPlayer`, `passedInSuccession`, `stack` |
| `window.__chuckleFlags` | the six flags the priority loop bails on |
| `window.__chuckleTrace` | the loop's last 60 decisions, e.g. `main2/player/0 player stops: your main2` |

A trace that ends in `ai auto-pass armed` followed by silence is a hang. One
that ends in `player stops: your main1` is the game working.

### The three committed drivers (0.9.0 W0 0C; the four-seat one is a GATE from 0.9.2)

All three need a dev server on `APP_URL` and headless Chrome on `CDP_PORT`
(`scripts/lib/cdp.mjs` says how to start both), and all three verify the DEV
build — the `window.__chuckle` mirror and the `__chuckleSeatPod` entry they
read are stripped from production.

```bash
# The seven deterministic two-player scenarios, logs + DOM, into one directory.
# The gate is BYTE-IDENTITY against the previous release's capture, so keep
# the baseline and diff with cmp; --speed defaults to 'normal' because that
# is what the baseline was captured at.
APP_URL="http://localhost:<P>/" CDP_PORT=<C> \
  node scripts/drive-scenario.mjs --all --dom --out <dir>

# The two-AI game to GAME OVER: "Let an AI play my seat" through the real
# home screen, one line per state change, non-zero exit on a stall.
MAX_MS=600000 node scripts/drive-aivai.mjs

# THE FOUR-SEAT POD — a gate from 0.9.2 on. Seats the pod through the
# DEV-only window.__chuckleSeatPod, polls every seat's life/board/eliminated
# flag, prints the standings and asserts the series plan's §11.4 criteria.
# 'vraska' is NOT a persona; the human chair's persona is --my-seat-persona.
MAX_MS=900000 node scripts/drive-aivai.mjs --seats 4 \
  --personas jace,liliana,chandra --my-seat-persona nissa --chat-audit

# THE LIVE-MODEL POD (0.10.1 6B; the plan's §11.4 item 5) — the same drive
# with the app's default OpenRouter model at every AI chair. The key comes
# from the environment of THIS shell and goes nowhere else: `or-key` is a
# git-ignored file at the repository root that defines OPENROUTER_API_KEY;
# never cat it, never echo the variable. An empty variable is exit 2.
set -a; . ./or-key; set +a
MAX_MS=2700000 node scripts/drive-aivai.mjs --seats 4 \
  --personas jace,liliana,chandra --my-seat-persona nissa \
  --provider openrouter [--model <id>] --capture --chat-audit
```

**`drive-scenario.mjs` does not pin the opponent PERSONA.** The seven DOM
captures are byte-stable within one dev-server session and change
wholesale — nameplate and every chat bubble — when the persona re-rolls
across sessions. **Check the nameplate before investigating any DOM diff.**

### The four-seat headless recipe (the series plan's §11.4, as the tree runs it)

The gate from 0.9.2 on, reproduced here so nobody has to open the plan —
reproduced as the tree RUNS it, not word for word: the ports are
parametrised, item 4 lists the criteria in the driver's own words and
order, and the plan's line-number and memory citations are dropped. Every
edit against §11.4's text, item by item, so a reader holding the plan can
tell the two apart:

- **Item 1** — `5173` became `-- --port <P> --strictPort`, with "pick a
  free pair from `ss -ltnp`" and the reason `pkill -f` is banned (it
  matches the shell that runs it); the ban is set in bold.
- **Item 2** — `9222` became `<C>`; `--no-first-run --disable-gpu
  about:blank` added (the line `scripts/lib/cdp.mjs` puts in its error when
  no Chrome answers on the port); Chrome's profile directory is "a fresh
  temporary directory" rather than the plan's phrase for the session's
  untracked working area — that word is one of the anonymity tripwire's
  own patterns (below) and a tracked document must never match it (the
  integrator moved this line here from Item 3, where 5C had filed it).
- **Item 3** — the `APP_URL=… CDP_PORT=<C>` prefix added (the driver reads
  both, defaulting to 5173 and 9222); the human chair's persona is `nissa`
  (the plan's `vraska` is not a persona); "the DEV-only entry of §10.5" became "the DEV-only entry
  `HomeScreen.jsx` installs"; the sentence on 5B's home-screen E2E flag is
  added (the plan's name for it would match the same tripwire); inside the
  quoted `__chuckleSeatPod` call and the poll list only whitespace and
  punctuation differ.
- **Item 4** — the criteria are the twelve the driver asserts, in its
  words and order: the plan lists eleven and has no `the table seated the
  pod`; its "within one transition" is the driver's "at every poll"; its
  "(0.8.0: an untargeted activation)" became the `KNOWN_REJECTION_RE` /
  `aiSingleTargetFor` note; its `liveSeats` is dropped (a `seats.js`
  helper, not a mirror key — the live count is the tenth criterion's).
  The plan's last criterion, the chat audit, is not a driver check and
  stands as its own sentence.
- **Item 5** — `google/gemini-3.8-flash` for the plan's
  `google/gemini-3.7-flash`, because 3.8 is `DEFAULT_OPENROUTER_MODEL` in
  `src/services/aiConfig.js` (the default since 0.8.5, as this section's
  opening says) and a recipe must name the model the tree actually drives;
  `--capture`, the driver's flag, for "Debug capture on"; the plan's
  `debugLog.js` line citation dropped (line numbers drift; the reason it
  gave stays).
- **Item 6** — the plan's pointer to a memory file and its "added in 1C"
  dropped (a tracked document cites nothing outside the tree; the
  fixture's origin is in the record's W1); the note on reading
  `getComputedStyle` / `getBoundingClientRect` through CDP instead of
  screenshots added; "5B adds one click-through of the home screen's pod
  controls" reworded to name `drive-aivai.mjs`'s mode; the plan's "aimed
  at me" is "aimed at you".

1. `npm run dev -- --port <P> --strictPort` (pick a free pair from
   `ss -ltnp`; kill by pid from `ss -ltnp` afterwards; **never `pkill -f`**
   — it matches the shell that runs it).
2. `google-chrome-stable --headless=new --remote-debugging-port=<C>
   --user-data-dir=<a fresh temporary directory> --no-first-run
   --disable-gpu about:blank`.
3. `APP_URL="http://localhost:<P>/" CDP_PORT=<C> MAX_MS=900000 node
   scripts/drive-aivai.mjs --seats 4 --personas jace,liliana,chandra
   --my-seat-persona nissa` — the driver sets `ai_config` practice,
   `player_seat_ai = "1"`, `player_seat_persona` and `table_speed =
   "instant"`, loads the home screen, and calls **`window.__chuckleSeatPod({
   seats: [{id: 'player', kind: 'ai', personaId: 'nissa', presetKey: 'elves',
   startingLife: 40}, {id: 'ai', kind: 'ai', personaId: 'jace', presetKey:
   'lands'}, {id: 'ai2', … 'prosper'}, {id: 'ai3', … 'vrondiss'}], firstSeat:
   'player'})`** (the DEV-only entry `HomeScreen.jsx` installs; never a DOM
   script — the click path is exercised once by the driver's home-screen
   E2E mode, whose flag is spelled without a hyphen after "home" because
   the tripwire below would match one),
   then polls `__chuckle.state`: `turnNumber`, `currentPhase`,
   `activePlayer`, `priorityPlayer`, `passedInSuccession`, every seat's
   life / board size / eliminated flag (keys from `turnOrder`), stack
   depth, the last two log lines, `__chuckleFlags`, the pending slots.
4. Pass criteria — the twelve the driver asserts and prints as a `POD
   SUMMARY`, one `[ok]`/`[FAIL]` line each, in its words and order:
   `GAME OVER with standings`; `zero STALL`; `the table seated the pod`
   (`turnOrder` is the config's seats — the entry minted what it was
   given); `every seat kept before turn 1` (`MulliganState === 'kept'`);
   `every seat took a turn, the first round in order` (`activePlayer`
   cycled through all four ids in `turnOrder` order; the order is not
   checked when a seat left during the first round); `an AI seat attacked
   another AI seat` (a declaration carried an `attackingPlayer` that was
   not `'player'`); `an eliminated seat's zones were empty at every poll`
   (`<seat>Battlefield`, `<seat>Hand` and `<seat>Library` empty in every
   state the driver saw the seat eliminated in — the 800.4a sweep is
   atomic); `a seat left the game before the end` (a pod of four cannot
   end on a first loss); `no loss to two commanders summed` (§0.4 R18: no
   seat eliminated by commander damage summed across two different
   commanders); `passedInSuccession never exceeded the live count`; `no
   validator refusal but the known one` (the practice actor's untargeted
   activation, `KNOWN_REJECTION_RE`, seat-agnostic since the wave-5
   prelude — and with `aiSingleTargetFor` in place it should never fire;
   do NOT widen the pattern for an Aura-branch `CAST_SPELL` refusal, the
   validator is right); `no queue-owns-it run of 40+` (the deadlock
   signature: one seat's `queue owns it` trace line more than 40 times in
   a row). The plan's last criterion — no chat line and no `AI`-labelled
   log line for `ai2`/`ai3` until 5A, then the §10.4 caps — is NOT a
   driver check: the state mirror carries no chat, so it is 5B's
   `--chat-audit`, which reads `window.__chuckle.chatAudit` at GAME OVER
   once 5A wires the table talk it audits.
5. For the live-model check (wave 6, run once by 6B for 0.10.1): the same
   drive with `--provider openrouter [--model <id>] --capture`, which seats
   `ai_config = {provider: 'openrouter', apiKey: <OPENROUTER_API_KEY from
   the environment>, baseUrl: OpenRouter's, model: <--model or
   `DEFAULT_OPENROUTER_MODEL`, `google/gemini-3.8-flash`>}`; the driver
   prints the provider and the model only, and calls
   `__chuckle.debug.snapshot()` at GAME OVER and writes
   `tmp/drives/<timestamp>/latest.json` (git-ignored; the browser capture
   would otherwise DOWNLOAD). Before reading THAT file grep it for the
   key's prefix (`sk-or` and a hyphen, two literals joined at run time as
   NEXT_SESSION §0a does) and for the key's first characters (in a shell
   variable, never printed) — a hit is a finding. Then: `ai-request` entries carry `seat` and
   `persona` (and provider, model, the prompt — never the key; the
   enactor's carry `null` for both, §3 item 35); take each
   request's turn from the last `state` entry before it (the requests carry
   no turn field) and count per turn ≤ (1 actor + 1 enactor + 1 response +
   1 chat) with `responsePolicy: 'practice-for-responses'`; read the
   `session` entry `llm calls by turn` for the whole game by kind (per
   ROUND — `noteLlmCall` keys on `turnNumber`; the capture is a 4000-entry
   window and a long game outgrows it); spot-read three prompts, one per AI
   seat, and confirm the section headers name the right personas, the
   opponent list is N−1 one-liners and the `Suggested target` line is
   present; read the chat audit; note every `ai-error`, `ai-retry`,
   validator refusal and stall. What the 0.10.1 drive found is in §2at and
   §3 items 33–35: the one game took 1409 s (hence the 45-minute
   `MAX_MS`), the driver's verdict was FAIL on the refusal criterion alone
   (ten model refusals; the criterion was written for the practice actor —
   read the list, not the exit code), and the per-turn ceiling above is
   not met (3–5 actor calls per turn, 6 calls in the busiest).
6. The DOM-driven E2E: `scenarios/pod-three-seats-combat.json` loaded in a
   human-seat game; drive one full round by clicking through `__chuckle.do`
   and the real buttons (Swords → modal row → Confirm; block an attacker
   aimed at you; refuse one aimed elsewhere); screenshot the top row —
   screenshots of the board are expensive under the glass panels' backdrop
   blur, so read `getComputedStyle`/`getBoundingClientRect` through CDP
   `Runtime.evaluate` for everything but the one picture a report asks for.
   The home screen's pod controls are clicked through ONCE by
   `drive-aivai.mjs`'s home-screen E2E mode (5B), never per drive.

The drive is a GATE and it shuffles real preset decks: winner, wall time and
departure order differ every run, and two pods driven at once fail inside
`__chuckleSeatPod` on concurrent Scryfall resolution — serialise them. Since
the wave-5 prelude it has passed every run with zero validator refusals
(84 s, 98 s, 85 s on the prelude; 90, 62 and 77 s at 0.10.0; 68, 91 and
61 s at the 6A merge; 65 and 76 s on the 0.10.1 tree by the 6B fix pass); a failure is a regression on the
tree that failed, never noise. Record which run you are quoting.

### The anonymity tripwire (the series plan's §0.4 M24)

Run before every commit and at every tag, over the ARCHIVE of `HEAD` rather
than the working tree (untracked symlinks and caches must not count). The
pattern is written as two literals joined at run time so this recipe never
matches itself; the third alternative is the word for the session's
untracked working area, which no tracked file may name.

```bash
P='/home/[a-z]|-home-[a-z]|scratch'; P="$P"'pad'
git archive HEAD | strings -n 3 | grep -icE "$P"       # must print 0
```

The `-home-[a-z]` alternative catches the flattened form of a home path
that tool-generated directory names carry (the form the pre-M24 grep in
NEXT_SESSION §0a missed); `/home/[a-z]` the path itself. The name, email
and old-account greps of NEXT_SESSION §0a run beside it.

### Debug capture — for bugs that only happen against a real model

The dev mirrors above need a console. **Debug capture** (settings toggle) is
for the case that actually matters: the player hits something in a live game
against a connected provider, which Practice Mode cannot reproduce. It records
state transitions, every priority-loop decision, and every AI request and
response (provider and model only — **never the API key**).

"Save Debug Log" writes to `~/.config/chucklemagic/debug/` in the Electron app
— a timestamped file plus a stable **`latest.json`**, so a bug report only has
to say "I saved a log". In a browser it downloads instead. The toggle survives
a reload, so a bug never has to be reproduced twice.

Read it with `latest.json`; entry kinds are `session`, `state`, `priority`,
`log`, `ai-request`, `ai-response`, `ai-error`.

**Never edit a file that adds or removes a React hook while a driven game is
running.** Vite HMR applies it, the hook count changes, `Tabletop` throws
"Rendered more hooks than during the previous render", and the ErrorBoundary
silently recreates the component tree — resetting the match to the mulligan
phase mid-run. In W4 this masqueraded as a priority deadlock for several
rounds of debugging. **A fresh tab is the only trustworthy verdict**; the
console buffer is also retained per tab across navigations, so stale errors
from a previous edit will still be sitting there.

---
# Development checkpoint — cluster 194

The [enchanted-player attack rewards milestone](milestones/edhrec-curses-194.md)
adds the five Curses, grouped attack causes and Gold payments. 12,997 tests
pass plus one expected failure, with browser, fresh four-seat Practice and
coverage regression gates passing. This is the first cluster toward 0.42.0;
continue clusters 195–198 under the standing five-cluster release direction.
Arbitrary valid Commander support remains incomplete.
