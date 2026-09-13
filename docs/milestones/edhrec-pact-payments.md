# EDHREC cluster 52 — Pact upkeep payments

The Pact family's complete next-upkeep payment clause now schedules an
independent delayed trigger when its spell resolves. Only the controller's next
upkeep triggers it, including an extra upkeep in the same turn. The obligation
survives the original card leaving its graveyard, is consumed when it triggers,
and disappears when its controller leaves the game. Multiple copies create
separate payments. A countered or wholly fizzled Pact creates no obligation.

Pact of Negation, Slaughter Pact and Pact of the Titan retain their counter,
removal and token effects. Summoner's Pact completes its search and shuffle
before scheduling the payment. A human with enough mana chooses whether to pay;
the same solver revalidates and spends the controller's actual mana. An AI pays
when possible. Nonpayment uses ordinary game-loss processing. Stifle can counter
the delayed trigger without payment or a recurring obligation.

Twenty-two focused tests cover all seats, spell and trigger counters, extra
upkeeps, separate copies, mana conservation, controller departure, stale payment
and malformed capture requests. Four browser cases cover real Pact casting,
pending-debt and pending-choice capture/ordinary Resume, paying, declining,
Stifle, and Summoner's Pact's human search followed by payment.

The full suite passes 10,487 tests plus one expected failure across 556 files.
Lint/build pass with standing warnings. All five precons retain zero classified
gaps across 353 unique cards. The fixed top-1,000 audit gains Pact of Negation:
904 executable card buckets and 1,654/1,836 served rows; 144 cards retain gaps.
Top-1,000, preset and merged supplied-deck comparisons have no regressions.

A fresh four-seat Practice pod finishes in 84 seconds with zero stalls or
validator refusals. All game/chat criteria pass; its full 1,327-line log
contains no unresolved-effect fallbacks.

Intervention Pact's prevention effect remains unsupported; this cluster serves
its payment clause only. The tests also exposed missing continuous win/loss
prevention (Platinum Angel), which is the next cluster.

Harnesses: `src/engine/__tests__/edhrec-pact-payments.test.js` and
`scripts/drive-pact-payments.mjs`.
