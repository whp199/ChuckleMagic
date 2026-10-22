# EDHREC cluster 523 — What it leaves behind

Grafted Exoskeleton: "Whenever this Equipment becomes unattached from a
permanent, sacrifice that permanent."

**Reads.** A new trigger event, the Equipment's own unattaching: an equip
or attach moving it to another creature, an unattach effect, the
state-based check unattaching it (the creature stopped being a creature or
gained protection), and the Equipment leaving the battlefield attached,
which looks back (CR 603.10a). The trigger sacrifices the permanent it
left while that is the same object on the battlefield and its controller
controls it (CR 701.21a); a creature that died first, a new object or
another player's leaves nothing to sacrifice, and the trigger resolves
doing nothing. Engine seats never move an attached Equipment, so they
never sacrifice their own creature this way.

**Validation.** 13 focused tests at every seat:
- the sacrifice read on its own unattach event, which the bus reaches;
- an engine seat re-equips it from Grizzly Bears to Hill Giant and the
  Bears are sacrificed;
- destroyed, it still sacrifices the Bears it was on;
- the human is offered their creatures for Equip, and moving it to the
  Hill Giant sacrifices the Bears;
- the Bears dying first leave its trigger nothing to sacrifice;
- an animated Mutavault it equips stops being a creature at cleanup and
  is sacrificed;
- a flickered or stolen creature is not sacrificed, and equipping it again
  to the same creature does nothing.

The browser drive `scripts/drive-keywords-519-528.mjs` (scenario
`keywords-519-528`) adds one flow: the human equips it from their Grizzly
Bears to their Hill Giant for {2}; its trigger goes on the stack and the
Bears are sacrificed.

The full suite passes 17,795 tests plus one expected failure across 1,080
files. A fresh four-seat Practice game finishes in 149 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,649 to 5,650 served
rows (Grafted Exoskeleton); the fixed top 1,000, the presets and the supplied
corpus are unchanged. The top 5,000 goes from 9,244 to 9,245 served rows; its
4,571 executable buckets are unchanged.

This is the fifth of ten clusters toward 0.93.0. Arbitrary valid Commander
deck support remains in progress.
