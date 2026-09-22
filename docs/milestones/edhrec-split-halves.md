# EDHREC cluster 114 — the half choice

The split-card step cluster 113 left: which half of a split card without
aftermath is cast.

A split card without aftermath may be cast as EITHER half from wherever it
is cast (CR 709.3). Until now such a card was cast as its front face for the
joined cost of both halves. Now (`engine/splitFaces.js`) the castable halves
of a card are known per zone — an aftermath card's front from anywhere but a
graveyard and its aftermath half from one, either half of any other split
card — and a cast that still needs its half named asks for it:

- **The human** is asked in a split-face prompt at the one entry every cast
  takes: one button per half with that half's cost and text, and Cancel,
  which casts nothing. The answer rides the card back through the same entry,
  and everything after it — timing, cost, targets, the stack item — reads the
  chosen face. Tear costs {W} and asks for an enchantment; the artifact it
  would not target is refused.
- **An engine seat** names the half on its action (`castFace`, 0 or 1). The
  validator refuses a half the card cannot be cast as from there and reads
  the named half's targets and cost; the executor swaps the face in; naming
  nothing casts the front. The model's prompt lists every split card in its
  hand with both halves' costs and texts and the field to name one.
- **The practice seat** weighs each castable half as a candidate of its own,
  for that half's cost, and names it on the action it emits.

"Fuse" compiles as a casting property, as aftermath does, so a fused card's
halves compile on their own; fuse itself — both halves at once for both
costs — is not offered, and such a card is cast as one half. The audit's
face rows learn the access path: either half of a split card without
aftermath is reached from the hand by choice.

Six tests: the castable halves per zone (either half of Wear // Tear and
Assault // Battery, the aftermath rule's halves of Dusk // Dawn, none for a
plain card) and which casts need the question; the chosen half as the face
(no choice or an impossible one is the front, a face stays what it is, an
aftermath card ignores a half its zone forbids, the whole card restored);
each half compiling on its own (Fuse a property, Wear and Tear single-target
destroys with different targets, Assault at any target, Battery's Elephant);
Tear resolving against an enchantment with the whole card filed; Battery's
Elephant; and the validator reading the named half's targets, refusing a
half the card cannot be cast as, and casting the front when none is named.

Driven in the browser through the real controls
(`scripts/drive-split-halves.mjs`, `scenarios/split-halves.json`): the human
casts Wear // Tear and is asked which half; Cancel keeps the card in hand;
Tear is chosen, the artifact is refused as its target, the enchantment
taken, one land paid, the whole card filed; Assault // Battery as Battery for
four mana makes the Elephant; an engine seat casts Wear // Tear as Tear by
naming the half on its action.

The fixed audit is unchanged by this cluster: Dusk // Dawn is the only split
card in the top 1,000 and the presets and the supplied corpus hold none
(971 executable buckets, 1,770/1,828 served rows, 43 gap cards; no
regressions). The gain is for arbitrary decklists — Fire // Ice, Wear //
Tear, Boom // Bust and their kind now cost what their chosen half costs and
do what it says.

Harness: `src/engine/__tests__/edhrec-split-halves.test.js`.
