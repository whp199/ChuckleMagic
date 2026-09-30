# EDHREC cluster 220 — modular

Modular (about 24 Commander-legal cards) entered with its counters, but its
death trigger was never read: "When it dies, you may put its +1/+1 counters on
target artifact creature." The keyword line now compiles as that trigger. The
count is the dead creature's +1/+1 counters as it last existed, so Arcbound
Ravager's sacrificed artifacts and a Worker grown by other effects pass on
everything they had. The trigger is optional. The human chooses an artifact
creature on the board or declines, and an engine seat gives the counters only
to its own artifact creature. A creature with no counters to move puts no
trigger on the stack. The entry counters still come from the reminder text,
as before.

The trigger reading also learned the keyword's own wording: modular's
reminder says "When it dies", which the death listener did not recognise,
and firebending joins the attack keywords the attack listener reads without
its reminder.

Not served: Modular—Sunburst (Arcbound Wanderer), Zabaz's replacement and
Arcbound Overseer's "each creature you control with modular".

**Validation.** 7 focused tests cover all four seats: the compiled trigger and
the entry counters, the counters moved to the seat's own artifact creature
and never to an opponent's, Arcbound Ravager's sacrifice cost growing it and
passing the dead Worker's counters, the no-counters case, and a human seat
choosing or declining. The browser drive Shocks the player's own Arcbound
Worker with two counters and puts them on the Ornithopter chosen on the
board. The full suite passes 13,336 tests plus one expected failure across
747 files. A fresh four-seat Practice game finishes in 98 seconds with zero
stalls or validator refusals.

Coverage has no regressions and no counted change: the one modular card in the
audited top 3,000 (Power Depot) was already counted by its keyword.

This is the second cluster toward 0.47.0. Arbitrary valid Commander deck
support remains in progress.
