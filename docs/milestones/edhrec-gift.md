# EDHREC cluster 57 — gift

Dawn's Truce and Into the Flood Maw now play their printed gift (CR 702.174)
through one shared module, `src/engine/gift.js`. "You may promise an opponent
a gift as you cast this spell" is a cast-time decision: the human is asked
before targeting (a prompt naming each live opponent, or no gift), the
practice seat answers by policy, and the answer rides the card onto the stack
as `giftPromised` — a seat, or `false` — the way `evoked` and `isKicked` do.
The compiled spell reads that stamp: `compiledSpellEffects` resolves every
"If the gift was promised, …" gate from it, so a spell whose promised form
aims elsewhere (Into the Flood Maw's "instead return target nonland
permanent an opponent controls") shows the wider target at cast, in the AI
validator and at resolution alike, and Dawn's Truce's promised
indestructible joins its hexproof only when a promise was made. The gift
itself is delivered by the spell rung before the spell's other mutations —
the promised opponent draws a card, or creates a tapped 1/1 blue Fish — if
they are still at the table; a promise to a seat that has since left gives
nothing, and the gate still applies. Rules reference: [official
Comprehensive Rules](https://magic.wizards.com/en/rules).

Dawn's Truce also needed the player half of "You and permanents you control
gain hexproof until end of turn": a player's hexproof is a new stamp on the
protection row (`src/engine/playerProtection.js`), read by the player-target
builders through `legalPlayerTargets(state, controller)` — an opponent's
spell or ability cannot aim at the hexproof player, their own can — and
cleared by the end-of-turn sweep with every other until-end-of-turn grant.
Callers that know who is asking pass it; a caller that does not keeps the
old, permissive answer.

The practice seat's promise: a promise that widens the target is made only
when it unlocks a target the printed form cannot reach, and goes to an
opponent who does not control that target when there is one; a promise
that adds an effect is always made. The recipient is the opponent with the
least life. The validator holds the AI to a gift spell and a live opponent
(or no gift), and stamps the promise before the target spec is read. The
promise transposes through the seat mirror and survives a capture with the
spell on the stack.

Twenty-three focused tests cover the compile and the gate resolution, the
promised and unpromised bounce from all four seats (the enchantment refused
without a promise, the tapped Fish before the bounce), the validator's
refusals, Dawn's Truce from all four seats (the promised opponent draws
first; hexproof for the caster and its permanents, indestructible only when
promised, both lapsing at the cleanup sweep; an opponent's Bolt refused,
the caster's own allowed), the promise to a departed opponent, the practice
policy, the mirror round trip and the capture. Five browser cases play both
spells through the live table for the human — the prompt before targeting,
the wider target, the Fish before the bounce, the capture mid-stack, the
refused target without a promise, hexproof lapsing with the turn, the
promised draw and indestructible — and the practice seat's own promised cast
on its turn.

The full suite passes 10,608 tests plus one expected failure across 562
files. Lint/build pass with the
standing warnings. All five precons retain zero classified gaps across 353
unique cards. The fixed top-1,000 audit advances from 909 to 911 executable
buckets and from 1,666/1,838 to 1,670/1,838 served rows (both spells' gift
line and effect text); 135 cards retain gaps, down from 137. Deck D's merged
corpus stays at 512/586 served rows. Presets are unchanged, with no
regressions anywhere.

A fresh four-seat Practice pod (`--capture --chat-audit --max-rejections 0`)
reached GAME OVER on turn 12 after 94 seconds (the fourth seat won on life)
with zero stalls, zero validator refusals and all eighteen criteria held; the
live log read from the page has 1,518 lines with zero fallback lines, and the
chat audit stayed within its caps across 12 turns (chain 190, 157 refused).

A gift printed on a permanent (its promise read by an enters trigger), a
copy of a gift spell, and the gift of an extra turn are outside this
cluster.

Harnesses: `src/engine/__tests__/edhrec-gift.test.js`, `src/engine/gift.js`
and `scripts/drive-gift.mjs` with `scenarios/gift.json`.
