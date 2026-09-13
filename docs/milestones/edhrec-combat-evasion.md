# EDHREC cluster 51 — landwalk and blocking restrictions

Trailblazer's Boots now grants nonbasic landwalk to its equipped creature.
Block legality reads the actual defending player's current lands: a phased-out
land is absent, a basic land remains basic even with extra land types, and a
nonbasic land with a basic land type remains nonbasic. A nonland transformed
into a Forest counts as a nonbasic land. The same check now reads basic-landwalk
abilities through printed, static and temporary grants and respects ability loss.

Changeling Outcast's complete “can't block and can't be blocked” sentence now
serves both directions. Printed unblockability, including Blighted Agent, ends
when the creature loses its abilities. Later grants still work. Phased-out
attachments no longer supply static grants. Conditional and qualified sentences
remain separate shapes. These rules follow CR 702.14 and 205.4c on the
[official rules page](https://magic.wizards.com/en/rules).

Sixteen focused tests cover all seats, paid casting/equip, different defending
boards, current characteristics, phasing, attachment loss, ability loss, AI and
human block legality, capture and seat views. The existing seventeen evasion
regressions pass. Four browser cases exercise paid Boots, capture and ordinary
Resume, a real block/trade against basic lands, Outcast's unblocked attack, and
a refused human Outcast block with an accepted ordinary Bear as the control.

The full suite passes 10,464 tests plus one expected failure across 555 files.
Lint/build pass with standing warnings. All five precons retain zero classified
gaps across 353 unique cards. The fixed top-1,000 audit gains two served rows:
903 executable card buckets and 1,653/1,836 served rows; 145 cards retain gaps.
The merged supplied-deck corpus gains Boots' grant, reaching 508/584 rows.
Top-1,000, preset and corpus comparisons have no regressions.

A fresh four-seat Practice pod finishes in 120 seconds with zero stalls or
validator refusals. All game/chat criteria pass; its full 1,740-line log
contains no unresolved-effect fallbacks.

Harnesses: `src/engine/__tests__/edhrec-combat-evasion.test.js` and
`scripts/drive-combat-evasion.mjs`.
