# Scute Swarm — landfall copy responses

The release Practice game exposed Scute Swarm's landfall trigger falling through
when it used the stack. Its two-sentence replacement now compiles as one effect:
create the printed token below the land threshold, or copy the source at the
threshold. Each source gets its own counterable trigger instead of the legacy
registry's combined inline effect.

The land count is read when the trigger resolves, across the controller's current
unphased lands. The token uses current copiable values, or last-known values if
the source left; counters and temporary pumps do not carry over. Copies retain
their landfall ability and mana value. Trigger doubling and token multiplication
remain separate operations. Unknown replacement riders are still refused whole.

Ten focused tests plus the updated Roaming Throne regressions cover four seats,
threshold changes, phased lands, copies, departure, capture, and trigger timing.
Three browser cases verify real land plays, a saved sixth-land trigger followed
by removal, and ordering two landfall triggers before countering one with Stifle.
The 66-test focused run and all three browser cases pass.

These behaviors follow the [Zendikar Rising release notes](https://magic.wizards.com/en/news/feature/zendikar-rising-release-notes-2020-09-10).
Harnesses: `src/engine/__tests__/pod-scute-swarm.test.js` and
`scripts/drive-scute-swarm.mjs`. Final validation is recorded in the
[release milestone](planeswalkers-at-the-table-0150.md).
