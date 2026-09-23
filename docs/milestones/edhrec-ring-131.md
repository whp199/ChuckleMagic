# EDHREC cluster 131 — the Ring tempts you

"The Ring tempts you" (CR 701.54), printed across the Lord of the Rings cards
in the top 3,000: Boromir, Warden of the Tower (#850), Fiery Inscription, Call
of the Ring, There and Back Again, Ringsight, Witch-king of Angmar and Nazgûl.
The engine had no Ring at all; every tempt line was dead.

## The Ring

`engine/theRing.js` is a leaf. The Ring is an emblem on its seat
(`{kind:'theRing', controller, tempted}` in `state.emblems`), and its level is
the number of times the seat has been tempted, up to four. Each time the Ring
tempts a seat, the seat chooses a creature it controls as its Ring-bearer; the
stamp (`card.ringBearer`) moves from the previous bearer, and a creature that
changes control stops being anyone's bearer. With no creature the Ring still
tempts and still counts.

- **The human** with two or more creatures is asked (the ordinary card-choice
  modal, "The Ring tempts you. Choose a creature you control as your
  Ring-bearer."); a stale answer re-asks. With one creature there is no
  question.
- **An engine or model seat** takes the policy's pick
  (`engine/ringPolicy.js`): never a creature the legend rule would then take,
  a creature whose own text names it as the Ring-bearer, one able to attack,
  evasion, then power and toughness.

The scoreboard shows "The Ring L/4" on the seat, the bearer wears a RING badge,
the card preview explains it, and a model's prompt lists the seat's Ring level
and the abilities it grants.

## The four abilities

1. **Legendary, and can't be blocked by creatures with greater power.** The
   bearer becomes legendary (the legend rule sees it), and a blocker with
   greater power is refused as blocks are declared (not re-checked at damage).
2. **Whenever the bearer attacks, draw a card, then discard a card.**
3. **Whenever the bearer becomes blocked by a creature, that creature's
   controller sacrifices it at end of combat.** The record waits for a new
   end-of-combat step event; the creature's current controller sacrifices it.
4. **Whenever the bearer deals combat damage to a player, each opponent loses
   3 life.**

## The texts

- The tempt atom in spells, entries, upkeeps and activations (Birthday Escape,
  Claim the Precious, Fiery Inscription, Call of the Ring, Nazgûl, Uruk-hai
  Berserker, Bilbo, Samwise, Boromir's "Sacrifice Boromir").
- **"Whenever the Ring tempts you"** (Nazgûl, Ringwraiths' return) and
  **"Whenever you choose a creature as your Ring-bearer"** (Call of the Ring),
  both the listener's own seat; **"if you chose a creature other than X as your
  Ring-bearer"** (Gandalf, Galadriel, Faramir).
- **"You may pay 2 life. If you do, draw a card."** — a life pay-gate, payable
  only while the life total covers it; the human is asked, an engine seat pays
  while it keeps 10 life (Call of the Ring).
- **"A deck can have up to nine cards named Nazgûl."** is a deckbuilding rule,
  not an ability; the decklist importer already repeats a card by its quantity.
- Correctness fixes the atom exposed: Boromir's "Sacrifice Boromir" is itself
  (the short name); Frodo's "or another legendary creature", the Saurons'
  Army and commander subjects; Ringsight's colour-restricted search is refused
  rather than searching for any card.

## Found in checking

Auditing the served rows found three more: Call of the Ring's second line
needed the life pay-gate; a legendary card's text names it by its first name
("Galadriel" for Galadriel of Lothlórien, "Samwise" for Samwise the
Stouthearted), which Galadriel's "other than Galadriel" condition did not
read; and the engine seat made Faramir its bearer, forfeiting Faramir's own
"other than Faramir" token. The policy now keeps such creatures off the Ring.

An adversarial review then found eight defects (six distinct), all fixed with
tests: a tempt with no creature to choose took the stamp off a phased-out
bearer (it now stays, CR 701.54a); a saved or captured game dropped the
end-of-combat record's turn, so the blocker was never sacrificed after a
reload; the stamp survived a control effect ending and a move off the
battlefield, so an opponent's creature or a card in a graveyard showed the RING
badge (the stamp comes off, and the badge and preview check the card's own
seat); Frodo Baggins' own entry never tempted ("Frodo Baggins or another" read
as excluding Frodo); and a Ringwraiths on the battlefield put a do-nothing
trigger on the stack at every tempt (its return functions only from the
graveyard).

## Validation

Twenty-two tests (`src/engine/__tests__/edhrec-ring-131.test.js`, fixture
`edhrec-ring-131.json`, real Scryfall text). The phase-trigger pin gains the
end-of-combat step.

Driven in the browser (`scripts/drive-ring-131.mjs`, `scenarios/ring-131.json`),
six scenes, three runs: Birthday Escape asks the human for a bearer through the
modal (level 1, the badge and the scoreboard chip); an engine seat's level-3
bearer attacks, Hill Giant (greater power) is refused as its blocker, Nazgûl
blocks and is sacrificed at end of combat; the human's level-4 bearer attacks
through Confirm Attackers, loots, connects and each opponent loses 3; Nazgûl
cast beside another Nazgûl (the human orders the two triggers, every Wraith
gets two counters); Boromir sacrificed with one creature asks nothing; Call of
the Ring's 2 life paid through the pay-gate modal. A fresh four-seat Practice
pod passed in 88 s with no stalls or refusals.

The fixed top 1,000 reads 975/1,000 and 1,781/1,825 (Boromir's sacrifice
line); the live top 3,000 2,284/3,000 and 4,522/5,938 (Call of the Ring and
Nazgûl fully served, seven rows gained, Nazgûl's deck rule leaves the
denominator); the supplied corpus 292/310 and 527/586; the presets unchanged.

Deferred: Ringsight's "a card that shares a color with a legendary creature
you control", Witch-king of Angmar (the creatures that dealt combat damage to
you), Frodo Baggins' "must be blocked if able" while it is the bearer, There and
Back Again's Smaug token, and Gix's "its controller may pay 1 life".
