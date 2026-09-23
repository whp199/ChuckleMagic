# EDHREC cluster 134 — library digs

Look at or reveal the top cards of your library, take some for your hand or
the battlefield, and put the rest on the bottom, on top, into your hand or
into the graveyard. Grisly Salvage, Satyr Wayfinder, Malevolent Rumble,
Professor Onyx, Wrenn and Seven, Experimental Augury, Sleight of Hand, Planar
Genesis, Turntimber Symbiosis, Genesis Wave, Gishath, Ojer Kaslem, The Regalia,
Hermit Druid, Esika's Prismatic Bridge and more.

## One atom, folded from the sentences

`engine/libraryDigShape.js` folds a dig's printed sentences into one
`libraryDig` atom after the sentence split:

- **the head:** "look at the top N cards of your library" (with an X from the
  cost or a "where X is …" count), "reveal the top N", "reveal that many
  cards from the top", or "reveal cards from the top of your library until you
  reveal a … card";
- **the picks** (the slots): one card ("you may put a land card from among
  them into your hand", "put one of them into your hand"), all of them ("put
  all land cards revealed this way into your hand"), any number, with a mana
  value cap ("any number of permanent cards with mana value X or less"), two
  slots ("a creature card and/or a land card"), "if you don't, put a card from
  among them into your hand", entry counters by mana value (Turntimber), and
  the one-card forms ("if it's a land card, you may put it onto the battlefield
  tapped");
- **the rest:** the bottom at random or in any order, the graveyard, the top,
  or the hand ("if you don't put the card onto the battlefield, put it into
  your hand"; "otherwise, put it into your hand").

Because the dig is one atom, it composes with the sentences around it
(Professor Onyx's life loss, Augury's proliferate, Rumble's Spawn), which the
whole-text shapes could not do. The fold declines (the sentences stay as they
were) on any sentence inside the dig it does not know, on a filter the tutor
vocabulary cannot read, and on a dig of more than one card with no rest
clause. Forbidden Alchemy, Impulse and Dig Through Time keep their whole-text
shapes.

The old look-pick trio (Harald, Elvish Rejuvenator, Belisarius Cawl, Kinnan,
Ureni, Weatherlight, Monumental Henge, Narset) folds too. `soleLookPick` reads
its one-slot, bottom-at-random form back as the same object, so those cards
keep their look-pick rungs and their picker. Cawl's X is the creatures its cost
tapped (`costPaid.tapped`).

The shared search vocabulary learns "Dragon creature", "non-Human creature",
"historic", "permanent" and "nonland permanent". A value cap beside a historic
filter refuses rather than being dropped.

## At resolution

`LIBRARY_DIG` carries a concrete spec: X, the combat damage for "that many",
the source's chosen creature type (Icon of Ancestry) and "mana value X or
less" are numbers and names by then. The looked-at cards stay in the library
until the finish, and the finish does nothing if they are no longer its top.

- **A human** answers each slot that needs a choice (a modal with the cards the
  slot cannot take dimmed), then the bottom order when the card says "in any
  order". The dig parks the way scry does, so the rest of the spell (Augury's
  proliferate) and the spell's own filing wait for it.
- **An engine seat** picks by one plain rule: every legal card for "all" or
  "any number"; otherwise a land while it has fewer than four (a name it does
  not have first), else the highest mana value. A "may" is always taken.
- **The finish** (`FINISH_DIG`) moves every battlefield pick in one entry
  batch, so the entries are simultaneous. An Aura picked for the battlefield
  waits for its host, and a Clone waits for its copy choice, before anything
  moves; the finish then replays whole. Cards bound for the graveyard move one
  by one through the ordinary move, so Rest in Peace exiles them. Putting cards
  there this way is not milling.
- A model seat is told that the engine makes its dig picks.

A save made while a dig is open is checked slot by slot: the looked-at cards
must still be the library's top, and each earlier pick must be one its slot
allows. An entry choice inside a dig's finish is not capture-eligible, as with
the other reveal flows.

## Also in this cluster

- Wrenn and Realmbreaker's −2 ("from among the milled cards") is a served
  decision; Forbidden Alchemy's open choice can be saved.
- "Whenever this creature or another Elemental you control enters" works for
  any creature type, not only Dragons (Risen Reef). Scourge of Valkas's damage
  route is kept to its X form.
- The audit no longer calls an entry trigger reachable when its "with …"
  qualifier is one the matcher cannot check (Fecund Greenshell), and a
  trigger's search capped at "mana value X or less" stays unread, because a
  trigger has no X (Invasion of Ikoria).
- The practice seat leaves Belisarius Cawl's tap-X dig and Hermit Druid alone.

## Found in review

An adversarial review confirmed three defects, all fixed with tests:

- **Counts in a single pick.** "Put up to two land cards from among them onto
  the battlefield tapped" (Cartographer's Survey) was read as exactly one
  land, because the filter parser drops a leading count. The pick now reads
  "a", "up to N", "N" and "any number of", and refuses a plural with no count.
  Domri, Chaos Bringer's −2 reads "up to two" too.
- **Changeling.** A creature subtype in a search filter ("non-Human
  creature", "Dragon creature", Harald's Elves) now also reads the creature
  type catalog, which counts a Changeling as every creature type (CR
  702.73a). This applies to the engine's matcher and to the human picker. Kinnan
  no longer puts a Changeling onto the battlefield as "non-Human", and Gishath
  takes a Changeling as a Dinosaur.
- **The practice seat and Fomori Vault.** It no longer discards a card to
  look at zero cards: a dig whose X is a board count is worth nothing at X = 0,
  and nothing at X = 1 when it costs a discard or a sacrifice.

Two crashes the table cannot reach (a seat leaving with a dig or a scry open;
a library changed between two dig answers) are guarded all the same. A dig
or a scry left open by a seat that leaves is finished by the engine's policy,
and a dig whose cards are no longer on top goes straight to the finish. The
review's Evolutionary Leap point (the practice seat sacrifices a creature to
dig for another) is its standing valuation of sacrifice costs and is
unchanged.

A corpus routing sweep against 0.29.0 named every changed compile row. Past
the plan it found Sea Gate Oracle, Satoru Umezawa's dig, Kiora's −2, Ajani
Unyielding's +2, Evolutionary Leap, and Sarkhan Unbroken's and Sarkhan,
Dragonsoul's Dragon searches (they now resolve through the any-number search).
It also found the two audit over-claims fixed above (Fecund Greenshell,
Invasion of Ikoria) and the Risen Reef trigger that never fired.

## Validation

Forty-nine tests (`edhrec-digs-134.test.js`, fixture `edhrec-digs-134.json`,
real Scryfall text). The Risen Reef pin in `e9b-reveal-route.test.js` now
pins the dig. 11,996 passing tests plus one expected failure across 659
files; lint and the vite build pass.

Driven in the browser (`scripts/drive-digs-134.mjs`, `scenarios/digs-134.json`),
seven scenes, three runs, all through the real controls:

- Grisly Salvage, with only the creature and the land selectable, and the open
  choice captured.
- Experimental Augury's pick, bottom order and proliferate.
- Planar Genesis: its second slot after an empty first, and a land entering
  tapped.
- Professor Onyx's +1.
- Heroes' Podium with X = 3.
- Genesis Wave with X = 4, Pacifism waiting for its host.
- Gishath's seven combat damage taking both Dinosaurs.

Fresh four-seat Practice pods passed in 111 s and 120 s with no stalls or
refusals.

The fixed top 1,000 is unchanged at 975/1,000 and 1,781/1,825; the dig family
ranks between 1,000 and 3,000. The supplied corpus gains Risen Reef and
Weatherlight (293/310, 529/586). The live top 3,000 reads 2,320/3,000 and
4,591/5,938, up from 2,303 and 4,562, with no regressions.

Seventeen cards gained: Experimental Augury, Kinnan, Grisly Salvage, Genesis
Wave, Planar Genesis, Satyr Wayfinder, Silverback Elder, Risen Reef, Hermit
Druid, Turntimber Symbiosis, Icon of Ancestry, Gishath, Ureni, Heroes' Podium,
Clifftop Lookout, Sleight of Hand and Malevolent Rumble.

Rows also gained on cards with other lines still unread: Monumental Henge,
Fomori Vault, Silundi Vision, Ojer Kaslem, Explorer's Scope, Professor Onyx,
Wrenn and Seven, Weatherlight, The Regalia, Esika's Prismatic Bridge, Wrenn
and Realmbreaker and Animist's Awakening.

Not claimed: the per-row measure scores a spell's row by what it emits even
when another line makes the card refuse. Animist's Awakening's dig row and
Once Upon a Time's now read as served while both cards still refuse (their
other lines are unread).

Deferred: Explore the Vastlands (every player digs), Animist's Awakening's
spell mastery, Armored Skyhunter's attach, Genesis Hydra (a cast trigger's X,
"shuffle the rest"), Open the Way (X lands, capped by players), Smuggler's
Surprise, Zoological Study, the cascade-walk stop rule (Jodah, Tasha's Hideous
Laughter), Shigeki's return-to-hand cost, Thrasios's scry-then-reveal, and
Fecund Greenshell's qualifier. Phase 2 moves Impulse, Dig Through Time,
Forbidden Alchemy and the mill-picks onto the atom and retires the old
look-pick picker.
