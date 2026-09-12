# Cleanup trigger priority

A fresh Practice pod stalled after an AI discarded down to its maximum hand
size. Nath of the Gilt-Leaf triggered, but the turn advanced beneath the
trigger into an untap step with no priority holder.

Cleanup now retains its own step when a choice, state-based action or trigger
interrupts it. The active player discards first. Damage and expiring effects
then end, state-based actions run, and waiting triggers receive a response
window in the same turn. Once that window closes, another cleanup checks the
hand and temporary effects again. End-step triggers do not fire again.
This follows [Comprehensive Rules 514.1–514.3a](https://media.wizards.com/2023/downloads/MagicCompRules%2020230414.pdf).

Human discards use a persistent mandatory choice, including capture/restore
and every seat perspective. The phase ribbon identifies Cleanup. A normal
cleanup completes without an extra player action.

Validation: 12 behavioral tests cover all four seats, saved choices, invalid
answers, a draw requiring another discard, expiring pumps, damage removal and
state-based deaths. Three browser scenarios verify the real discard picker,
saved state, Nath's token and a paid Lightning Bolt response during cleanup.
The full suite passes 9,719 tests plus one expected failure across 519 files;
lint/build pass with standing warnings. The fixed top-1000 audit remains
1,553/1,764 served effect rows, with 171 cards retaining gaps. Version remains
0.14.0.

A fresh four-seat Practice pod completed in 69 seconds with zero stalls or
validator refusals. Game/chat audits passed and the full 1,179-line log had
no unresolved-effect fallback.
