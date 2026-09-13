# EDHREC cluster 55 — imprint from hand

Chrome Mox and Isochron Scepter now resolve their imprint through one shared
module. "Imprint — When this artifact enters, you may exile a <filter> card
from your hand" is the controller's choice: a human is asked among exactly the
eligible hand cards and may decline; the practice seat answers by policy — the
cheapest card in its most-wanted colour for the Mox (a colourless-only hand is
declined, since it would add nothing), the most expensive eligible instant for
the Scepter. The exiled card stays linked to that battlefield object: leaving
exile clears the link, and an artifact that leaves and returns is a new object
with nothing imprinted (CR 400.7). Rules reference: [official Comprehensive
Rules](https://magic.wizards.com/en/rules).

Chrome Mox's "{T}: Add one mana of any of the exiled card's colors" reads the
imprinted card's colours, stamped on the Mox as the card was exiled, through
the same mana reader every solver uses: the Mox pays for real spells in those
colours and for nothing with no imprint or a colourless one. The stamp goes
with the imprint when it leaves exile and never survives the Mox re-entering.

Isochron Scepter's "{2}, {T}: You may copy the exiled card. If you do, you may
cast the copy without paying its mana cost" mints a copy of the linked card
and offers it through the resolution-cast window the copy-cast spells use: a
human casts it at a chosen target or declines, the practice seat casts it by
its normal policy, and the copy ceases to exist whether or not it was cast
while the original stays imprinted. With nothing imprinted the paid
activation resolves doing nothing.

Nineteen focused tests cover compilation and the shared shape answers, real
free casts of the Mox for all four seats with the policy imprint and a
solver-paid Lightning Bolt, the human's card choice with capture and a
decline, an ineligible hand, the imprint leaving exile and a re-entering Mox,
capture of the link and the colour stamp, paid Scepter activations for all
four seats casting the free copy at an opponent, the human's copy window with
capture and a decline, an empty Scepter, the Scepter's instant filter and
policy, the Mox policy, and the two-seat table. Two browser cases verify the
Mox's imprint prompt with capture/Resume and its mana paying for a Bolt, and
the Scepter's imprint, paid activation, copy window with capture/Resume and
the free copy resolving at a chosen target.

The full suite passes 10,551 tests plus one expected failure across 559
files. Lint/build pass with the standing warnings. All five precons retain
zero classified gaps across 353 unique cards. The fixed top-1,000 audit
advances from 907 to 909 executable buckets and from 1,658 to 1,662/1,836
served rows; 139 cards retain gaps, down from 141. Presets and the merged
corpus are unchanged, with no regressions anywhere.

A fresh four-seat Practice pod finishes in 118 seconds with zero stalls or validator refusals. All game/chat criteria pass; its full 1,831-line log contains no unresolved-effect fallbacks.

Other imprint printings (a battlefield imprint that reads characteristics is
Duplicant's existing module; imprint riders on later abilities such as
Semblance Anvil's cost reduction) and Mizzix's Mastery's copy-cast of a
graveyard card are outside this cluster.

Harnesses: `src/engine/__tests__/edhrec-imprint.test.js`, `src/engine/imprintHand.js`
and `scripts/drive-imprint.mjs` with `scenarios/imprint.json`.
