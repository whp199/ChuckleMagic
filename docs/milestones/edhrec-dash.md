# EDHREC cluster 58 — dash and the damaged-player impulse

Ragavan, Nimble Pilferer now plays both of its printed abilities. Dash (CR
702.109) is an alternative cost the cast asks: the human sees it in the
evoke-style prompt ("Dash {1}{R}" against the printed cost, or cast
normally), the practice seat casts a dash card for its dash cost on its own
precombat main — haste is the point of the keyword and the return is its
price — and the answer rides the card onto the stack as `dashed`, the way
`evoked` does. The ENTRY path owns the riders (`src/engine/mutations.js`):
the permanent is stamped `dashHaste` (read by `hasKeyword`, so it attacks the
turn it arrives) and `dashId`, and a delayed-departure record names it for a
return to its owner's hand at the beginning of the next end step through the
same records unearth and Necromancy use. The record names THIS object: a
Ragavan that left and came back before the end step is a new object and stays
(CR 400.7), and a Ragavan cast normally afterwards has neither stamp. Rules
reference: [official Comprehensive Rules](https://magic.wizards.com/en/rules).

"Whenever Ragavan deals combat damage to a player, create a Treasure token and
exile the top card of that player's library. Until end of turn, you may cast
that card." compiles as the token, a damaged-player exile and the cast window,
and resolves at its own rung: the Treasure is minted for the controller, and
the DAMAGED player's top card — read off the trigger payload, which no inline
emitter can see — is exiled with a cast window for the trigger's controller
(the impulse stamp `castableFromExile` reads in an opponent's exile pile),
closing with the turn. A damaged player who has since left the game gives up
nothing; the Treasure still lands.

Sixteen focused tests cover the dash cost and the trigger shape (rung-only,
no inline mutations), the dash from all four seats (the cost paid, haste, the
record, the end-step return, a normal recast with neither stamp), the
new-object case, the validator's refusals (no dash on a card without it, a
dash the seat cannot pay), capture with the stamp and the record and with the
dashed spell on the stack, the trigger from all four seats (the Treasure, the
exiled card with the controller's window and nobody else's, the cast from
the opponent's exile, the window closing with the turn) and the departed
damaged player. Four browser cases play the human's dash from the prompt, the
hasty attack, the Treasure and the exiled Bolt cast from Jace's exile at Jace,
the end-step return, and the practice seat's own dash, attack, trigger and
return on its turn.

The full suite passes 10,625 tests plus one expected failure across 563
files. Lint/build pass with the standing warnings. All five precons retain
zero classified gaps across 353 unique cards. The fixed top-1,000 audit
advances from 911 to 912 executable buckets and from 1,670/1,838 to
1,671/1,837 served rows (Ragavan's trigger is served; its dash line is an
alternative cost and no longer counts as a row); 134 cards retain gaps, down
from 135. Deck D's merged corpus stays at 512/586 served rows. Presets are
unchanged, with no regressions anywhere.

A fresh four-seat Practice pod (`--capture --chat-audit --max-rejections 0`)
reached GAME OVER on turn 13 after 120 seconds (the fourth seat won on life)
with zero stalls, zero validator refusals and all eighteen criteria held; the
live log read from the page has 1,825 lines, and the chat audit stayed within
its caps across 13 turns (chain 205, 165 refused). Its four fallback lines are
all one known gap outside this cluster: Deathrite Shaman's graveyard-exile
activation (0/3 in the gap table), whose cost the practice seat paid before
the effect went to the enactor, as the ability-cost-only bucket documents.

Dash on a card cast from anywhere but a hand, and Sneak Attack's
hand-to-battlefield put (the same haste-and-departure riders behind a hand
pick), are outside this cluster.

Harnesses: `src/engine/__tests__/edhrec-dash.test.js`,
`src/engine/delayedDepartures.js` and `scripts/drive-dash.mjs` with
`scenarios/dash.json`.
