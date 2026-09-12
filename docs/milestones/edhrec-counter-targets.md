# EDHREC cluster 38 — counter targets and entry history

Rishkar, Peema Renegade now announces zero, one or two distinct creature targets
before priority. Each surviving legal target receives its counter; leaving and
returning makes a new object. Its existing mana grant is verified by actually
tapping a counter recipient for green. The trigger survives removal of Rishkar,
while the static mana grant ends when Rishkar leaves.

Oran-Rief, the Vastwood checks each creature's current color and entry turn when
its ability resolves. That includes opposing creatures and tokens, and creatures
entering in response. Changing control preserves entry history; returning to the
battlefield replaces it. The entry record survives capture and clears when the
turn passes, allowing otherwise identical permanents to group again.

Validation: 18 focused regressions cover every seat, target identity, saved
choices, mana production, current colors, tokens and turn history. Four real
browser cases exercise paid Rishkar casts with zero, one and two targets,
recipient mana, and a saved Oran-Rief activation after casting a green creature.
The existing permanent-grouping regression now verifies that differing entry
eligibility remains visible until the next turn. Full-suite validation is recorded
in the project state.

The fixed audit returns to 892 executable card buckets, 1,630/1,836 served
ability/access rows and 156 cards with listed gaps. These two cards were previously
overstated by a broad counter-sweep parser; they now have actual behavior behind
the credit. Release remains 0.14.0 while remaining corpus support is completed.

Harnesses: `src/engine/__tests__/edhrec-counter-targets.test.js` and
`scripts/drive-counter-targets.mjs`. Audit: `tmp/edhrec-counter-targets.json`
and `.md`.
