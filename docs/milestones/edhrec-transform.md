# EDHREC cluster 44 — transformation

Growing Rites of Itlimoc checks four current creatures at the beginning of its
controller's end step and again when the trigger resolves, then becomes Itlimoc.
Both mana abilities use the shared mana engine. Etali's sorcery-speed activation
pays nine mana plus green or two life, uses the stack, and becomes its 11/11 back
face. Countering either transformation leaves the front face and retains costs.
Etali's entry effect and poison trigger remain separate gaps at this checkpoint.

Transformation preserves the permanent's identity, counters, damage, attachments,
and tapped state. It does not cause entry triggers. A copied transform ability
cannot flip a source twice; a departed, returned, or phased source is not changed.
Zone changes restore the front face. Existing animations and copy effects continue
to apply, with cleanup restoring the appropriate face. A single-faced clone cannot
transform. New token copies of transforming permanents have both faces, including
nonlegendary and keyword copy exceptions. A transformed card retains its front
mana value; a single-faced copy of a back face has mana value zero. The runtime
loader and coverage fixtures now share per-face keyword filtering.

These behaviors follow the [Innistrad Remastered release notes](https://magic.wizards.com/en/news/feature/innistrad-remastered-release-notes)
and [March of the Machine release notes](https://magic.wizards.com/en/news/feature/march-of-the-machine-release-notes).

Twenty-eight focused regressions cover all four seats, condition rechecks, mana,
source identity, control changes, counters and damage, copied triggers, countering,
zone changes, capture, animation, copies, face keywords, Phyrexian payment, timing,
and Practice planning. Five browser cases verify actual end-step triggers,
Itlimoc mana, capture/ordinary Resume, three-creature refusal, canceling Etali's
payment, paying life, and real Stifle responses. Browser logs are clean.

The fixed audit records 902 executable card buckets and 1,644/1,836 served
ability/access rows; 150 cards retain listed gaps. The suite passes 10,309 tests
plus one expected failure across 546 files. Lint has no errors and the two standing
hook warnings; build passes. The latest complete Practice pod remains cluster 43's
136-second game with a clean 1,607-line log. Version remains 0.14.0.

Harnesses: `src/engine/__tests__/edhrec-transform.test.js` and
`scripts/drive-transform.mjs`. Audit: `tmp/edhrec-transform.json` and `.md`.
