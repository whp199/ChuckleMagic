# Practice-pod follow-up — melee and chosen-type casts

The 84-second Practice pod finished without stalls or validator refusals, but
its full 1,380-line log contained two Wulfgar melee fallbacks and one phantom
Vanquisher's Banner trigger for Eternal Witness.

Melee now creates a real attack trigger and counts distinct opponents in the
attack declaration. Attacking a planeswalker triggers melee without adding its
controller to that count. Later removal of attackers or opponents does not erase
the declaration, and creatures entering attacking do not add to it. Wulfgar's
existing trigger multiplier applies to melee, so attacking three opponents gives
it two +3/+3 bonuses. This follows the [official release notes](https://media.wizards.com/2023/downloads/ONE_Release_Notes/EN_MTGDMR_ReleaseNotes_20221129.pdf).

Chosen-type cast observers now use the compiled trigger predicate, including
changeling and exact type names. A creature outside the chosen type creates no
trigger. Banner's valid draw goes on the stack before the creature resolves and
survives its source leaving; it is no longer applied during casting.

Sixteen focused regressions cover all seats, distinct defenders, planeswalkers,
source identity, countering, control changes, capture and chosen-type filtering.
Four browser cases verify actual split attacks, doubled melee, paid matching and
nonmatching creature casts, saved triggers and clean logs. The full suite passes
10,116 tests plus one expected failure across 539 files. Lint/build pass with
standing warnings. The next fresh pod must still have its full log audited.

Harnesses: `src/engine/__tests__/pod-attack-cast-triggers.test.js` and
`scripts/drive-attack-cast-triggers.mjs`.
