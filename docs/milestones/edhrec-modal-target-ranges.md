# EDHREC cluster 99 — modal target ranges and retargeting

Untimely Malfunction now announces any of its three modes. Its blocking mode
accepts one or two distinct legal creatures, charges the spell cost once and
applies the restriction through cleanup. The first modal target group can use
the same range picker as later groups. Panic Attack also uses the shared
finite-range blocking effect. Targets retain their announced object identity.

The retargeting mode announces a spell or ability with one target, then
chooses its new legal target during resolution. Practice uses this mode as a
protective response. Human new-target choices for this mode and ordinary
redirect spells now survive exact capture/restore; fresh request validation
rejects forged modes, options and stack references. Multi-mode sequences with
multiple pending decisions still refuse honestly.

Sixteen focused tests cover all four seats, payment, target limits and
legality, artifact destruction, blink identity, partial and complete fizzle,
cleanup, real Bolt redirection, Practice responses and pending-choice capture.
Two browser scenarios cover the one/two-target picker and a human responding
to their own Bolt, including stack capture and restoration of the new-target
choice before redirecting Bolt to an opposing creature.

Full suite: 11,274 passing tests plus one expected failure across 613 files.
Forty-eight browser scenarios pass across this development session. Lint/build
pass with standing warnings. Fixed audit: 957 executable buckets,
1,740/1,830 served rows, 69 gap cards; no measured regressions. The latest
broader corpora and fresh Practice pod are the passing cluster-97 checks.

Harnesses: `scripts/drive-modal-target-ranges.mjs` and
`src/engine/__tests__/edhrec-modal-target-ranges.test.js`.
