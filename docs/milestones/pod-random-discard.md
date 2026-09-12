# Practice-pod follow-up — Nath's random discard

The full log from the 94-second Practice pod contained two unresolved Nath of
the Gilt-Leaf upkeep triggers. Its random-discard sentence was unsupported,
although the existing discard observer could create an Elf after other effects.

The upkeep ability now announces a legal opponent before priority. On resolution,
Nath's controller may accept or decline; accepting randomly selects cards from
the target's current hand without offering that player a discard picker. The
normal discard path moves the card and emits its event, so Nath's separate
optional Elf trigger follows on the stack. Protected or departed targets are
illegal, empty hands resolve normally, and removing Nath does not stop the
already-stacked discard.

Eighteen focused regressions verify all four seats, every random selection slot,
human controller/target behavior, empty hands, protection, countering, source
removal, multiple distinct random discards, and capture/mirroring of both choices.
Three browser cases exercise a real upkeep, target announcement, saved optional
decision, the Elf trigger, declining and an empty target hand. Their logs have
no unresolved-effect fallbacks. The full suite passes 10,100 tests plus one
expected failure across 538 files. Lint/build pass with standing warnings.
The subsequent Practice pod completed in 84 seconds. Its full 1,380-line log
contained Wulfgar melee and Banner cast fallbacks, handled in the attack/cast
follow-up. Nath was not drawn in that game; its validation is the focused and
browser coverage above.

Harnesses: `src/engine/__tests__/pod-random-discard.test.js` and
`scripts/drive-random-discard.mjs`.
