# EDHREC cluster 111 — vows and ripples

The two counter cards cluster 110 left on the list: a sacrifice walk whose
survivor is marked, and a proliferate with a second choice riding on it.

**Promise of Loyalty** (rank 924): "Each player puts a vow counter on a
creature they control and sacrifices the rest. Each of those creatures can't
attack you or planeswalkers you control for as long as it has a vow counter
on it." The keep-sacrifice walk every edict already takes, with keep one and
two riders on the printed shape: the creature that stays gets the counter,
and a lock on attacking the caster that is keyed to that counter. The human
picks in the keep-sacrifice modal, worded for the vow ("choose 1 to put a
vow counter on; the rest are sacrificed"); an engine seat keeps its
strongest; a seat with one creature vows it and sacrifices nothing; a seat
with none is named as such; an answer that keeps nothing while the seat has
creatures is read by the policy, as the modal's Cancel is, because "puts a
vow counter on a creature" is an instruction. The lock rides
`counterAttackLocks` on the creature, read by the one attack-legality
reader (`canAttackSeat`, which the AI's options and the human's declaration
both consult) only while the creature still carries a counter of that kind
— remove the vow counter and the creature is free again — and it leaves with
the counters on a zone change, never touched by the end-of-turn sweep; the
scenario harness saves and loads it.

**Ripples of Potential** (rank 928): "Proliferate, then choose any number of
permanents you control that had a counter put on them this way. Those
permanents phase out." Read whole: the proliferate atom carries the flag,
and once the proliferate's picks have landed the same continuation parks a
second choice over exactly the chooser's own permanents that grew — not the
ones that stood still, not an opponent's — which phase out through the
phasing module and return at their controller's next untap step. Nothing of
the chooser's grew, no choice. An engine seat hides all of its grown
permanents when it proliferated in response to something another seat holds
on the stack, which is what the card is cast for, and otherwise leaves them
where they are. The second choice is a capture-eligible park like the
first.

Eight tests: Promise's compile (the walk keeping one, the counter and the
lock on the shape), a four-seat walk with the human answering through it
and every seat's counter, casualties and log, the lock refusing the caster
and their planeswalkers while allowing every other seat, lifting with the
counter and surviving a scenario round trip, and a human answer that keeps
nothing read by the policy; Ripples' compile and mutation, the human's two
choices with the phased-out permanent keeping its grown counter and the
spell filed, a choice of none and a proliferate that grew nothing of the
chooser's own, and the engine seat's in-response policy against its
own-turn restraint.

Driven in the browser through the real controls
(`scripts/drive-vows-and-ripples.mjs`, `scenarios/vows-and-ripples.json`):
the human casts Promise of Loyalty and vows its Angel in the modal while
every seat keeps one creature and sacrifices the rest; from the other side,
a vowed Angel is refused against the seat that cast the Promise (the table
drops the illegal attacker and commits) and attacks another seat from a
fresh declaration; the human casts Ripples of Potential, proliferates its
Bears and an opponent's Jace, is offered exactly the Bears, phases them out
with the grown counter, and gets them back at the next untap step.

A side fix from the pod: the practice actor's per-window ask counter (the
fourth ask of one response window is a pass) keyed the window by the round
number, the step and the stack, so a seat attacked in three other seats'
combats of one round was asked in three declare-blockers windows that
shared a key and passed its fourth, legitimate, ask with a "refused 3
times" line that no refusal had earned — a line the pod gate reads as a
validator refusal. The key now carries the active seat.

The fixed audit after cluster 111: 969 executable buckets, 1,766/1,829
served rows, 46 gap cards (967 / 1,764 / 48 after cluster 110); the seven
presets and the supplied corpus (519/586) are unchanged, with no
regressions.

Harness: `src/engine/__tests__/edhrec-vows-and-ripples.test.js`.
