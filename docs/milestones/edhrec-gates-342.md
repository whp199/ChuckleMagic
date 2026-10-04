# EDHREC cluster 342 — Gates that pick and aim

Gates that did nothing:
- Temur Sabertooth: "{1}{G}: You may return another creature you control
  to its owner's hand. If you do, this creature gains indestructible until
  end of turn.";
- Masked Vandal: "When this creature enters, you may exile a creature card
  from your graveyard. If you do, exile target artifact or enchantment an
  opponent controls.";
- Conspiracy Theorist: "Whenever this creature attacks, you may pay {1} and
  discard a card. If you do, draw a card.";
- Animation Module: "Whenever one or more +1/+1 counters are put on a
  permanent you control, you may pay {1}. If you do, create a 1/1 colorless
  Servo artifact creature token."

**Reads.** A gate may pick a creature to return to its owner's hand or a
card to exile from its controller's graveyard, as it already picked a
permanent to sacrifice. A gate's payoff may name one target. The target is
chosen as the trigger goes on the stack, before the gate is asked, and the
payoff aims there once the cost is paid. A cost may pay mana and discard
together. Counters put on any permanent its controller controls wake
Animation Module, not only counters on a creature.

**Engine seats.** Temur Sabertooth returns only a nontoken creature whose
entry does something again, the cheapest such, and never the commander.
Masked Vandal exiles the cheapest creature card in its graveyard, and aims
at an opponent's artifact or enchantment as its trigger goes on the stack.

**Validation.** 15 focused tests, most at three engine seats:
- the reads;
- Temur Sabertooth with Elvish Visionary and with a vanilla Bear;
- Masked Vandal with a creature card in its graveyard and with none;
- Conspiracy Theorist's {1} and discard as it attacks;
- Animation Module's Servo for counters on a Mind Stone;
- a human choosing Temur Sabertooth's creature, or none, and Masked
  Vandal's graveyard card with its announced target.

The browser drive `scripts/drive-keywords-339-343.mjs` adds two flows:
- the human's Temur Sabertooth returns their Elvish Visionary and gains
  indestructible;
- the human's Masked Vandal exiles Grizzly Bears from their graveyard to
  exile the AI's Sol Ring.

The full suite passes 15,710 tests plus one expected failure across 899 files.
A fresh four-seat Practice game finishes in 118 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,782 to 2,784 executable
buckets and from 5,495 to 5,497 served rows (Temur Sabertooth and Masked
Vandal); the fixed top 1,000, the presets and the supplied corpus are
unchanged. The top 5,000 goes from 4,278 to 4,282 executable buckets and from
8,635 to 8,639 served rows.

Not yet served: Neyith of the Dire Hunt's "That creature must be blocked
this combat if able" after its gate, Hashaton's and Nim Deathmantle's
payoffs, Conspiracy Theorist's exiled-card window, and Animation Module's
counter of a chosen kind.

This is the fourth cluster toward 0.72.0. Arbitrary valid Commander deck
support remains in progress.
