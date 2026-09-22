# 0.24.0 — Halves and Offers

This release adds seven Commander rules clusters (109–115): the graveyard
family, the counters leftovers, vows and ripples, Breach and Tempt, Dusk //
Dawn's aftermath half, the half choice, and the modal costs — fifteen of the
most-played cards, and the first split cards this engine casts as a face.

## The graveyard family ([cluster 109](edhrec-graveyard-family.md))

- **Life from the Loam.** Up to three land cards from the graveyard, each a
  distinct pick; and dredge — when a draw would happen, the card offers to
  mill instead, a choice parked for the human and answered by policy for an
  engine seat.
- **Agadeem's Awakening.** X is paid first, then creature cards of distinct
  mana values up to X are chosen from the graveyard.
- **Conduit of Worlds.** The once-per-turn window to cast a permanent spell
  from the graveyard, only if no spell was cast this turn, and the lock on
  the seat's casts afterwards.

## The counters leftovers ([cluster 110](edhrec-counters-leftovers.md))

- **Forgotten Ancient.** At upkeep, any number of its +1/+1 counters move
  onto other creatures: the human picks the creatures and how many each gets,
  an engine seat moves everything onto its most valuable other creature.
- **Elspeth, Storm Slayer.** "Those creatures gain flying until your next
  turn" is the first grant that outlives the turn, ending when its
  controller's next turn begins.

## Vows and ripples ([cluster 111](edhrec-vows-and-ripples.md))

- **Promise of Loyalty.** Every player keeps one creature with a vow counter
  and sacrifices the rest; the vowed creatures can't attack the caster or
  their planeswalkers for as long as the counter stays.
- **Ripples of Potential.** Proliferate, then choose which of your own grown
  permanents phase out; an engine seat hides them when it cast the spell in
  response to another seat.

## Breach and Tempt ([cluster 112](edhrec-breach-and-tempt.md))

- **Breach the Multiverse.** Every player mills ten; the caster takes one
  creature or planeswalker card from every graveyard, asked one graveyard at
  a time, and every creature the caster controls becomes a Phyrexian for good.
- **Tempt with Discovery.** The tempting offer: engine opponents answer by
  policy and search, a human opponent may search, and the caster gets one
  more land for each opponent who accepted.

## Dusk // Dawn's aftermath half ([cluster 113](edhrec-dusk-dawn.md))

- A split card is cast as one face. Dusk is cast from hand for its own cost
  — four mana, where the joined cost of both halves used to be paid — and
  Dawn is cast from the graveyard for its own cost and exiled afterwards. The
  whole card is restored whenever a face leaves the stack.

## The half choice ([cluster 114](edhrec-split-halves.md))

- Any split card without aftermath is cast as either half: the human is asked
  which, an engine seat names it on its action, the practice seat weighs each
  half; each half costs and does what it says. Fuse is not offered.

## The modal costs ([cluster 115](edhrec-modal-costs.md))

- **Collective Resistance.** Escalate as mana: {G} more for each mode beyond
  the first, announced in the mode chooser and charged on both cast paths.
- **Return the Favor.** Spree as a modal whose modes carry their own costs;
  its copy mode (any spell or ability) and its change-target mode are served
  one per cast.

Two table fixes came out of the pods and drives: the practice actor's
per-window ask counter is keyed by the active seat (its round-keyed window
could log a false refusal), and the card-choice modal is keyed per question
(two questions of one kind in a row shared one mounted modal).

## Validation

11,512 passing tests plus one expected failure across 633 files; lint and the
vite build pass with the standing warnings. The fixed top-1,000 audit moves
from 965 to 973 executable buckets, 1,759 of 1,830 to 1,772 of 1,825 served
rows (the dredge, aftermath, escalate and spree lines are casting properties,
and spree's costed lines are one modal row) and 53 to 41 gap cards, with no
regressions; the seven presets are unchanged and the supplied corpus gains
Forgotten Ancient and Breach the Multiverse (289/310 cards, 520/586 rows).
Every new choice was driven in the dev browser through the real controls, and
a fresh four-seat Practice pod passed after each cluster with zero stalls or
validator refusals.
