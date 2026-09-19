# EDHREC cluster 96 — riot

Printed riot and Rhythm of the Wild’s nontoken-creature grant now ask the
human controller to choose counters or haste before the creature enters.
Multiple riot instances offer each combination, including redundant haste.
Practice chooses counters. Tokens keep printed riot but do not receive
Rhythm’s nontoken grant; simultaneous entrants see only the prior battlefield.

Riot counters pass through counter replacements and are present for entry
observers. Haste persists across cleanup and control changes, is suppressed
by later ability loss, and ends when the object leaves the battlefield.
Independent creature-type and riot answers coexist in entry transactions.
The [Ravnica Allegiance release notes](https://magic.wizards.com/en/news/feature/ravnica-allegiance-release-notes-2019-01-16)
document the separate instances and counter/haste options.

Thirteen focused tests cover payment, all four seats, counter replacements,
entry-trigger size, tokens, timing, control, ability loss and persistence.
Two browser scenarios pay for Zhur-Taa Goblin under Rhythm, capture/restore
before entry, and use the visible modal to choose two counters or one counter
and haste. The creature remains outside the battlefield until the choice.

Full suite: 11,228 passing tests plus one expected failure, 610 files.
Forty-two browser scenarios pass across this development session. Lint/build
pass with standing warnings. Fixed audit: 955 executable buckets,
1,736/1,830 served rows and 73 gap cards, with no measured regressions.
The latest fresh Practice pod remains the passing cluster-93 run.

Harnesses: `scripts/drive-riot.mjs` and
`src/engine/__tests__/edhrec-riot.test.js`.
