# EDHREC cluster 60 — the typed graveyard exile with riders

Deathrite Shaman plays all three of its abilities and Scavenging Ooze its one.
"Exile target land card from a graveyard" compiles with its type words and
the pile's audience ("a", "your", "an opponent's"), and the graveyard target
spec (`src/engine/zoneTargets.js` `graveyardExileRiderShape`) offers only the
cards of that type in those piles — the human's picker, the validator and the
practice seat's aim all read the same spec, so a Shaman activation aimed at a
creature card with the instant ability is refused before anything is paid
(CR 601.2c). The plain "exile target card from a graveyard" (Soul-Guide
Lantern's entry trigger) is not this shape and keeps its inline emitter.

The rung (`src/engine/resolution.js`) re-checks the announced target at
resolution (CR 608.2b; a card that left its graveyard fizzles the ability
with nothing else happening), exiles it, and settles the riders on this
resolution: a life change ("Each opponent loses 2 life", "You gain 2 life"),
a fixed mana add, and "Add one mana of any color" — the colour is the
controller's question, asked of the human on the chooseOne channel with the
exile already applied and answered for the practice seat with the colour its
own cards want most. Scavenging Ooze's "If it was a creature card, put a
+1/+1 counter on this creature and you gain 1 life" is a conditional on the
exiled card's type that only this rung can answer: the life comes whenever
the card was a creature card, the counter only while the Ooze is still the
same object. The inline table refuses the whole shape, so no half of it can
ever be emitted without its exile. The practice seat aims at the card the
conditional wants first, an opponent's card before its own, the costliest of
those; it activates the life abilities whenever a legal card sits in any
graveyard and leaves the mana ability to the human (floating mana its plan
does not spend). Rules reference: [official Comprehensive Rules](https://magic.wizards.com/en/rules).

Twenty-six focused tests cover the compile (the three typed atoms with their
riders, the Ooze's conditional, the Lantern's plain form excluded), the typed
candidate lists, each Shaman ability from every seat (the refusals, the tap
and the mana, the exile, the life change, the colour by policy), the human's
colour question with the exile in its pre-mutations, the fizzle, the practice
seat's aim and activation policy, capture round trips with the graveyard
target on the stack, and the Ooze's counter and life with and without a
creature card and after the Ooze became a new object. Four browser cases play
the human's drain from the typed picker, the land ability's colour question
after the exile, the Ooze on a creature card and on a land, and the practice
seat's own Shaman turn.

The full suite passes 10,699 tests plus one expected failure across 568
files (55 new across clusters 59 and 60). Lint/build pass with the standing
warnings. All five precons retain zero classified gaps across 353 unique
cards. The fixed top-1,000 audit advances from 912 to 914 executable buckets
and from 1,671/1,837 to 1,674/1,836 served rows (Deathrite Shaman's three rows
and Desperate Ritual's spell; the Ritual's splice line is a property and no
longer a row); 132 cards retain gaps, down from 134. Deck D's merged corpus
stays at 512/586 served rows; the Golgari Elves preset moves from 75/78 cards
and 109/116 rows to 76/78 and 112/116; no regressions anywhere.

A fresh four-seat Practice pod (`--capture --chat-audit --max-rejections 0`)
reached GAME OVER on turn 11 after 99 seconds (the fourth seat won on life)
with zero stalls, zero validator refusals and all eighteen criteria held; the
live log read from the page has 1,541 lines with zero fallback lines, and
the chat audit stayed within its caps across 11 turns (chain 178, 143
refused). Deathrite Shaman's activation, the only fallback the last pod
logged, now resolves at the rung.

Relic of Progenitus' "target player exiles a card from their graveyard", the
Lantern's "exile each opponent's graveyard", and a cast window on the exiled
card (Dire Fleet Daredevil) are outside this cluster.

Harnesses: `src/engine/__tests__/edhrec-graveyard-exile.test.js` and
`scripts/drive-graveyard-exile.mjs` with `scenarios/graveyard-exile.json`.
