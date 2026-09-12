# Practice follow-up — empty counter sweeps and cycling targets

A fresh four-seat game cast Decree of Savagery after its controller’s last
creatures had died. The counter sweep produced no mutations, which made a
valid empty effect fall through to the model enactor. Known empty counter
sweeps now resolve normally and dispose of their spell through the common path.

The sweep uses current permanent types, excludes phased-out permanents,
recognizes changeling, and applies counter replacements to each recipient.
Unknown qualifiers remain unsupported. This exposed earlier false coverage
for Oran-Rief’s entry restriction and Rishkar’s multiple targets; both are
recorded as gaps for the next cluster.

Decree’s cycling trigger now chooses its required target before priority.
The optional counter-placement decision occurs on resolution and can be saved
and resumed. A disappeared or illegal target fizzles only the trigger; the
separate cycling ability still draws. Practice chooses its own creature for
the beneficial trigger and can decline rather than buff an opponent.

Validation: 20 focused regressions plus the existing sweep/cycling suites;
three browser cases cover paid empty resolution, transformation plus Hardened
Scales, and cycling with a saved optional decision. Full suite: 10,064 passing
tests plus one expected failure across 536 files; lint/build pass with standing
warnings. Focused browser logs are clean. A new full Practice pod is pending.

After removing the two false claims, the fixed audit is 891 executable card
buckets and 1,628/1,836 served ability/access rows, with 158 cards retaining
gaps. This is a more accurate count, not completed support. Version remains
0.14.0 until the remaining corpus is complete.

Harnesses: `src/engine/__tests__/pod-counter-sweeps.test.js` and
`scripts/drive-counter-sweeps.mjs`. Audit: `tmp/edhrec-counter-sweeps.json` and
`.md`.

The subsequent four-seat Practice pod finished in 94 seconds with no stalls or
validator refusals. Its full 1,622-line log contained two Nath upkeep fallbacks,
which require a separate random-discard fix. Decree produced no fallback.
