# EDHREC cluster 50 — split second

Krosan Grip, Sudden Shock, Wipe Away and Sudden Death now compile split second
as a casting restriction and retain their independent resolving effects.
While a split-second spell is anywhere on the stack, every seat is barred from
casting new spells or activating nonmana abilities. The shared guards cover
free and alternate-zone casting, initial UI offers and final cost payment.
Mana abilities remain usable, and existing abilities continue to resolve.

Triggered abilities still trigger and use the stack above the spell, including
Guttersnipe's cast trigger. Countering or resolving the last split-second spell
ends the restriction; split second does not make a spell uncounterable. Ability
wrappers and split-second cards outside the stack do not impose the restriction.
The rule follows Comprehensive Rules 702.61, linked from the
[official rules page](https://magic.wizards.com/en/rules).

Sixteen focused tests cover all four seats, real paid casting, rejected payments,
mana abilities, cast triggers, legal targets, countered copies, capture and seat
views. Three browser cases cover paid Krosan Grip, capture and ordinary Resume,
blocked spell and nonmana activation attempts, a real mana ability, casting after
resolution, an earlier Longbow activation surviving the Equipment's destruction,
and Guttersnipe resolving above the spell.

The full suite passes 10,447 tests plus one expected failure across 554 files.
Lint/build pass with standing warnings. All five precons retain zero classified
gaps across 353 unique cards. The fixed top-1,000 audit gains Krosan Grip:
903 executable card buckets and 1,651/1,836 served rows; 147 cards retain gaps.
Top-1,000, preset and merged supplied-deck comparisons have no regressions.

A fresh four-seat Practice pod finishes in 76 seconds with zero stalls or
validator refusals. All game/chat criteria pass; its full 1,117-line log
contains no unresolved-effect fallbacks.

Harnesses: `src/engine/__tests__/edhrec-split-second.test.js` and
`scripts/drive-split-second.mjs`.
