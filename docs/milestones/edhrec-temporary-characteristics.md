# EDHREC cluster 90 — temporary characteristics

Mirror Entity pays and records its chosen X, then changes the base power and
toughness and creature types of creatures controlled at resolution. This is
a type change, not a grant of changeling. Counters and anthems apply above
the new base; characteristic-defined bases apply below it. X=0 is legal and
can cause creatures to die. Practice only chooses a beneficial paid X.

Liquimetal Torque announces a nonland permanent target, pays its tap cost,
and adds artifact until end of turn. It rechecks legality and object identity
at resolution, so a target that blinked is not followed into its new visit.
Both effects remain after their source leaves and after affected creatures
change controller. Copies use the original copiable characteristics.

Timestamped characteristic records preserve the ordering of subsequent
animations, type-setting Auras and permanent vanilla changes. A subtype-only
change such as Lignify preserves an earlier artifact addition. Removing an
Aura exposes prior temporary effects again. Cleanup and zone changes remove
the temporary records.

Fourteen focused cases cover four-seat payment, targets, zero X, counters,
tribal anthems, characteristic-defined bases, phasing, source departure,
control, copies, persistence and effect ordering. The browser pays X=3 with
three real Forests, restores the announced ability, resolves it, then uses
Torque's target/tap flow and restores the combined effects.

The full suite passes 11,150 tests plus one expected failure in 604 files.
Thirty browser scenarios pass. Lint/build pass with existing warnings. The
fixed audit is 953 executable buckets, 1,729/1,830 served rows and 80 gap
cards, with no measured regressions. Supplied decks remain 287/310 buckets
and 516/586 rows; all seven presets are unchanged and the five included
precons retain zero classified gaps.

A fresh four-seat Practice pod passes in 76 seconds with zero stalls and
zero validator refusals. Capture:
`tmp/drives/2026-09-19T19-09-03Z/latest.json`.

Harnesses: `scripts/drive-temporary-characteristics.mjs` and
`src/engine/__tests__/edhrec-temporary-characteristics.test.js`.
