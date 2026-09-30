# EDHREC cluster 227 — bargain

Bargain (20 Commander-legal cards) was unread. "Bargain" means "you may
sacrifice an artifact, enchantment, or token as you cast this spell" (CR
702.166). It now compiles to an additional-cost choice: bargain, which
sacrifices one such permanent, or don't. The human answers in the
additional-cost panel and then picks the permanent. A model seat names the
choice with `additionalCostChoices`, and a seat that names none does not
bargain. The practice AI bargains only a permanent it values at nothing, such
as a Treasure.

A cast that bargained stamps `bargained` on the spell, and each rider reads
it:
- "If this spell was bargained, … instead" takes the other effect. Candy
  Grapple gives -5/-5, Kellan's Lightblades destroys, and Stonesplitter Bolt
  deals twice X to its target. The "instead"-first form is read too, as in
  Torch the Tower's 3 damage and scry 1.
- "If this spell was bargained, that creature also gains flying and
  lifelink" (Archon's Glory) is added to the printed effect.
- A bargained Farsight Ritual looks at eight cards instead of four.
- "This spell costs {N} less to cast if it's bargained" is a discount on the
  bargain branch (Ice Out, Johann's Stopgap, Hamlet Glutton). The panel
  shows it, and every seat pays it before the other reducers.
- A bargained permanent spell keeps the stamp as it enters, and "When this
  creature enters, if it was bargained, …" is an intervening if. This serves
  High Fae Negotiator, Troublemaker Ouphe, Realm-Scorcher Hellkite, Tenacious
  Tomeseeker and Agatha's Champion.

The stamp belongs to the cast. It is stripped when the card leaves the stack
for any zone but the battlefield, and it does not follow a later entry.

The target of a spell whose printed effect sits in a cast-origin branch
("If this spell was bargained / foretold / cast from exile, … instead") is
now read from that printed effect. Before, Kellan's Lightblades and Candy
Grapple had no cast-time target.

**Validation.** 15 focused tests cover all four seats:
- the compiled choice, its labels and candidates, and the discount;
- Candy Grapple bargained away a Treasure by each seat, and the stamp gone
  in the graveyard;
- a seat that names no choice keeping its Treasure;
- Johann's Stopgap castable for {1}{U} only when bargained;
- Stonesplitter Bolt's twice X and Archon's Glory's keywords;
- High Fae Negotiator's drain, only when bargained, at each seat;
- Troublemaker Ouphe's exile;
- Farsight Ritual's eight;
- the practice AI's bargain.

The browser drive aims Candy Grapple at a 4/4, chooses bargain in the panel,
picks a Sol Ring and kills the 4/4. The full suite passes 13,396 tests plus
one expected failure across 754 files. A fresh four-seat Practice game
finishes in 152 seconds with zero stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000's counted rows fall from
1,823 to 1,822 and the top 3,000's from 5,912 to 5,911: Beseech the Mirror's
bargain line is now a served cost, which the report does not count. Its
spell is still refused.

Not yet served: Beseech the Mirror's search and free cast, Back for Seconds,
Thunderous Debut, Rowan's Grim Search, Brave the Wilds and Diminisher
Witch's Role token. Torch the Tower's "if a permanent dealt damage by it
would die this turn, exile it instead" is served by cluster 228.

This is the fourth cluster toward 0.48.0. Arbitrary valid Commander deck
support remains in progress.
