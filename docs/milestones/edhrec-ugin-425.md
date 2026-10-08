# EDHREC cluster 425 — Ugin, the Ineffable

Ugin, the Ineffable's +1: "Exile the top card of your library face down and
look at it. Create a 2/2 colorless Spirit creature token. When that token
leaves the battlefield, put the exiled card into your hand.".

**Reads.** The top card is exiled face down (EXILE_TOP, its owner may look
at it), and the Spirit carries the card it returns, with the printed
reminder "When this token leaves the battlefield, put the card exiled with
it into its owner's hand." on the token. When the Spirit leaves the
battlefield, by any route, that trigger goes on the stack and returns the
card if it is still in exile. A token's own "When this token leaves the
battlefield" trigger now fires like a creature's or a permanent's.

**Validation.** 6 focused tests at three engine seats:
- the +1 exiling Hill Giant face down, making a 2/2 Spirit that carries it,
  and Ugin going to 5 loyalty;
- the Spirit dying and Hill Giant going from exile to its owner's hand,
  and nothing coming back once the card has left exile.

The browser drive `scripts/drive-keywords-419-428.mjs` (scenario
`keywords-419-428`) adds one flow: the human's +1 exiles Hill Giant face
down and makes a Spirit; their Lightning Bolt kills the Spirit, and Hill
Giant goes to their hand.

The full suite passes 17,122 tests plus one expected failure across 982 files.
A fresh four-seat Practice game finishes in 175 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,607 to 5,608 served
rows (Ugin, the Ineffable); the fixed top 1,000, the presets and the supplied
corpus are unchanged. The top 5,000 goes from 9,119 to 9,120 served rows; its
4,513 executable buckets are unchanged.

Not yet exact: the return is a trigger of the token, so a Spirit that has
lost its abilities would not return the card, where the printed delayed
trigger belongs to Ugin's controller.

This is the seventh of ten clusters toward 0.83.0. Arbitrary valid
Commander deck support remains in progress.
