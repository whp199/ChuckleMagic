# EDHREC cluster 340 — Amount gates

Gates paid in an amount, then that many cards drawn, that did nothing:
- Mask of Griselbrand: "Whenever equipped creature dies, you may pay X
  life, where X is its power. If you do, draw X cards.";
- Tymna the Weaver: "At the beginning of each of your postcombat main
  phases, you may pay X life, where X is the number of opponents that were
  dealt combat damage this turn. If you do, draw X cards.";
- Necrodominance: "At the beginning of your end step, you may pay any
  amount of life. If you do, draw that many cards.";
- Well of Lost Dreams: "Whenever you gain life, you may pay {X}, where X is
  less than or equal to the amount of life you gained. If you do, draw X
  cards."

**Reads.** The game sets two of the amounts: the dying creature's power as
it last existed, and the opponents the turn's combat damage ledger shows
were hit. The payer names the others, up to their life total or up to the
life gained and the mana they can make. No player pays more life than they
have. A human chooses the amount or declines; once it is paid, they draw
that many.

**Engine seats.** A set amount of life is paid only while ten life
remains. Necrodominance takes life down to fifteen, at most five cards.
The Well takes as much mana as the life gained allows. A seat never draws
past its library.

**Validation.** 15 focused tests, most at three engine seats:
- the reads;
- Mask of Griselbrand's Hill Giant at 40 life and at 12;
- Tymna the Weaver after two opponents were hit, and after none;
- Necrodominance at 40 life and at 17;
- the Well after 4 life with two lands, and after 1 life with five;
- a human choosing Necrodominance's amount or declining, and offered Mask
  of Griselbrand's one payment.

The browser drive `scripts/drive-keywords-339-343.mjs` adds two flows:
- the human's Lightning Bolt kills their own Hill Giant, equipped with Mask
  of Griselbrand, and they pay 3 life to draw three cards;
- the human's Revitalize gains 3 life, and their Well of Lost Dreams takes
  {2} from two Swamps for two cards.

The full suite passes 15,680 tests plus one expected failure across 897 files.
A fresh four-seat Practice game finishes in 100 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,780 to 2,781 executable
buckets and from 5,493 to 5,494 served rows (Well of Lost Dreams); the fixed
top 1,000, the presets and the supplied corpus are unchanged. The top 5,000
goes from 4,269 to 4,272 executable buckets and from 8,625 to 8,629 served
rows.

Not yet served: "any number" of cards or permanents, then that many cards
(Sephiroth, One-Winged Angel, God-Eternal Bontu, Brass's Tunnel-Grinder,
Neheb, Dreadhorde Champion), and the join-forces payments of Minds Aglow
and Collective Voyage.

This is the second cluster toward 0.72.0. Arbitrary valid Commander deck
support remains in progress.
