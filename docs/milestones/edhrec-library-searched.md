# EDHREC cluster 95 — searched-library events

Archivist of Oghma now observes each opponent’s actual library search and
puts its life-gain/draw ability on the stack. The searcher is distinct from
the resolving spell’s controller, as Path to Exile requires. One search may
find multiple cards and still produces one event. Failed finds count;
declined optional searches, shuffles alone and top-card looks do not.

The engine emits the event from compiled tutors, transmute, fetches, legacy
ramp/tribal tutors, split searches and both human library-completion paths.
The notification is withheld from model-generated mutations. Deferred entry
choices preserve their original spell and library until completion.

Eleven focused checks cover all four seats, response windows, source loss,
ability loss, phasing, search ownership, failed/declined searches and exact
restore. Two browser scenarios complete a human Demonic Tutor and a validated
AI Cultivate, checking payment, selection, stacked triggers and the resulting
life/card changes. The human-search trigger also survives exact capture.

Full suite: 11,215 passed plus one expected failure, 609 files. Forty browser
scenarios pass across this development session. Lint/build pass with standing
warnings. Fixed audit: 955 executable buckets, 1,735/1,830 served rows,
74 gap cards; no measured regressions. The latest fresh Practice pod remains
the passing cluster-93 run. No new LMStudio pod has been run.

Harnesses: `scripts/drive-library-searched.mjs` and
`src/engine/__tests__/edhrec-library-searched.test.js`.
