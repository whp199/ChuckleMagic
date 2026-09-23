# EDHREC cluster 133 — flashback grants, and flashback on every path

Snapcaster Mage, Flashback, Past in Flames, Lier, Disciple of the Drowned,
Deep Analysis, Dread Return and Torrential Gearhulk, and the rule under them:
a card cast by flashback is exiled however it leaves the stack (CR 702.34a).

## Exile on every disposal path

The stack item has carried `exileOnResolve` since flashback arrived, but only
one disposal path read it, so printed flashback was offered only on a spell
the compiler owned — a loop guard, because a flashback spell that went back to
the graveyard could be cast again forever. Every path reads it now: the
resolved-spell filing on the table's request handlers (a search, Brainstorm,
a graveyard pick, a choice), the applier, the practice fallback, the model's
enactor (a new engine helper, `applyEnactorResolution`), a countered or
fizzled spell, and a spell's return to hand when it is copied. The guard is
retired: printed flashback is offered on every instant and sorcery with a
readable flashback line (Unburial Rites, Momentary Blink, Galvanic Iteration,
Bulk Up, Army of the Damned, Echo of Eons), and the audit credits a flashback
row only when that route exists.

A card that leaves the graveyard is a new object (CR 400.7):
`engine/graveyardObject.js` takes off its graveyard identity, a granted
flashback and a graveyard cast window at every departure (a move, a mass
return, a shuffle, a tuck), and a cast spends them.

## Flashback with other costs

"Flashback—{1}{U}, Pay 3 life." (Deep Analysis) and "Flashback—Sacrifice three
creatures." (Dread Return) compile: the mana is the cost and the rest is paid
as additional costs through the ordinary cost pickers, for the human, the
engine seat and a model.

## Granted flashback

- **Snapcaster Mage** and the **Flashback** instant: target instant or
  sorcery card in your graveyard gains flashback until end of turn, for its
  mana cost. The stamp names the card's graveyard object, so it ends with the
  turn or when the card leaves.
- **Past in Flames**: every instant and sorcery card in your graveyard as it
  resolves (not itself, on the stack at the time).
- **Lier, Disciple of the Drowned**: a standing grant on its controller's
  instants and sorceries, and "Spells can't be countered." for every player.

A granted card shows in the hand fan as a graveyard ghost; a card with both a
printed and a granted route (Think Twice) offers both. A split card has no
single mana cost to cast it for and gets no granted route.

## Torrential Gearhulk

"You may cast target instant card from your graveyard without paying its mana
cost. If that spell would be put into your graveyard, exile it instead." — a
free cast from the resolution-cast offer, exiled only in place of the
graveyard (bounced, it goes to hand).

## Found in review

An adversarial review found eighteen defects, all fixed with tests. The
largest: more table handlers and engine finishers still filed a flashback
spell into the graveyard (Ponder, Forbidden Alchemy, Gitaxian Probe, a parked
Blasphemous Edict, a counterspell's pay-gate, a library search). Rather than
pass a flag at each, the exile now rides the card while it is on the stack
(`castExile`, stamped as it is pushed: 'any' for flashback, 'graveyard' for
Gearhulk and Dire Fleet Daredevil), and every filing handed the resolving
card honours it; `restoreCastFace` strips it as the card leaves the stack.
Also: Torrential Gearhulk's free cast was charged the card's flashback cost
(a resolution cast now ignores graveyard routes); flashback costs with an X or
no count ("Exile X blue cards") compiled as payable and stay unparsed;
Daredevil's exile now replaces only the graveyard; a named save keeps a
granted flashback; a creature sacrificed to cast Dread Return can no longer be
its return; the route picker names life, sacrifice and discard costs; and the
practice seat keeps a granted Counterspell for a response, casts Dread Return
only for a creature worth more than it sacrifices, keeps 10 life after a life
cost, and aims Snapcaster Mage at a card it can pay for.

## Validation

Twenty-one tests (`edhrec-flashback-grants-133.test.js`, fixture
`edhrec-flashback-133.json`, real Scryfall text); the old loop-guard pins in
`x6-flashback.test.js` now pin the offer.

Driven in the browser (`scripts/drive-flashback-133.mjs`,
`scenarios/flashback-133.json`), six scenes, three runs: Snapcaster Mage
targeting Lightning Bolt (not the Bears), Bolt cast from the hand fan's
graveyard ghost and exiled; Think Twice's printed and granted routes, the
granted one cast; Deep Analysis paying 3 life; Dread Return sacrificing three
creatures through the cost picker and returning Serra Angel; Bolt under Lier
not countered by an engine seat's Counterspell; Torrential Gearhulk's free
cast. A fresh four-seat Practice pod passed in 81 s with no stalls or refusals.

The fixed top 1,000 is unchanged at 975/1,000 and 1,781/1,825 (Dread Return's
flashback row now credited by its real route); the live top 3,000 reads
2,303/3,000 and 4,562/5,938 (Past in Flames, Snapcaster Mage, Deep Analysis
and Torrential Gearhulk fully served, twelve rows gained).

Deferred: the graveyard permissions (Yawgmoth's Will, Lurrus, Muldrotha,
Chainer), mayhem, Will of the Jeskai, granted flashback on split and modal
cards, and the spell effects of Bulk Up, Army of the Damned and Echo of Eons.
