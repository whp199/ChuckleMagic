# EDHREC cluster 219 — reconfigure

Reconfigure (about 21 Commander-legal cards, three of them in the audited top
3,000) was read as a keyword and did nothing. "Reconfigure {cost}" now
compiles as the two abilities it stands for (CR 702.151). The first, "[Cost]:
Attach this permanent to another target creature you control", is
sorcery-speed. The second, "[Cost]: Unattach this permanent", is also
sorcery-speed and can be activated only while it is attached. Attached, the
Equipment is not a creature: its type line drops Creature, so it cannot
attack, block or be dealt damage as a creature, and its "equipped creature"
statics apply to the host. Unattached, whether by its own ability, the host
leaving or any other detach, it is a creature again. The change is recorded
on the object and restored by every zone change, so an Equipment that leaves
while attached is its printed creature card. The capture keeps the
attachment and the change.

The Reality Chip's "As long as The Reality Chip is attached to a creature,
you may play lands and cast spells from the top of your library" now grants
both only while it is attached; before, its land play had been allowed
unconditionally.

The practice AI reconfigures an unattached Equipment onto its best creature
before combat and never unattaches it. Seats aiming an ability at "another"
target never name its source.

**Attached permanents are interactive.** A permanent attached to one of your
creatures used to render under its host without a card menu, so the human
could not activate an attached Equipment's abilities at all — reconfigure's
unattach, Lion Sash, and Umezawa's Jitte among them. Fanned out under its
host, your own attachment now has its card menu.

Not served: Komainu Battle Armor's goad of each creature, and Equipment that
grant reconfigure.

**Validation.** 9 focused tests cover all four seats: both abilities'
compilation, attaching Lizard Blades (not a creature, the host with double
strike), unattaching it, the host leaving, validator refusals for a self
target and an unattached unattach, the zone change back to a creature card,
Rabbit Battery's haste for a summoning-sick host, capture, the practice AI's
timing, and The Reality Chip's conditional permission. The browser drive
reconfigures Lizard Blades from the card menu with the target chosen on the
board, restores a capture, fans the attachment out and unattaches it from its
own menu. The full suite passes 13,329 tests plus one expected failure across
746 files. A fresh four-seat Practice game finishes in 91 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The Reality Chip, Lizard Blades and Lion Sash gain
their reconfigure rows. The unattach ability adds one served row per
reconfigure card, so the top 3,000 moves to 5,244/5,910.

This is the first cluster toward 0.47.0. Arbitrary valid Commander deck
support remains in progress.
