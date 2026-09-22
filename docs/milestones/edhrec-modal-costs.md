# EDHREC cluster 115 — the modal costs

Two spells whose modes carry costs of their own: escalate as mana and spree.

**Collective Resistance** (rank 861): "Escalate {G}. Choose one or more —
Destroy target artifact. / Destroy target enchantment. / Target creature
gains hexproof and indestructible until end of turn." The modal chooser and
its three modes were already readable; the "Escalate {G}" line was not, and
it refused the whole card. It is now an additional cost in mana — the tap
form (Collective Effort) had one shape, the mana form has the other — and
the cast pays that much more for each mode chosen beyond the first, through
the same additional-cost pipeline kicker and the tap escalate use: the human
sees what escalate costs in the mode chooser and pays it with the spell, an
engine seat names its modes on the action and the executor charges the
extra, the practice seat casts one mode. A cast that names its modes badly
is refused by the same rule as the tap escalate.

**Return the Favor** (rank 897): "Spree. + {1} — Copy target instant spell,
sorcery spell, activated ability, or triggered ability. You may choose new
targets for the copy. + {1} — Change the target of target spell or ability
with a single target." Spree's "+ {cost} — effect" lines are grouped into a
"choose one or more" modal whose modes carry their own costs; the keyword
compiles as a casting property. Each chosen mode adds its printed cost to
the cast. The copy mode's four-way target — a spell or an ability — is the
targeted stack copy the engine already serves (with new targets for the
copy, chosen by the human or by policy), reached from a modal spell whose
one chosen mode it is; the change-target mode is the change-target rung the
engine already serves for a single-mode modal. Both modes are decisions the
rungs serve one at a time, so this card is cast with ONE mode: the chooser
allows one, the validator holds an engine seat to one, the prompt says so.
Casting both at once — a copy and a change of target from one spell — is
the limitation this leaves.

Six tests: Collective Resistance's compile (the escalate as a mana cost, the
choose-one-or-more modal with three readable modes), the extra mana per mode
and the mode rules, and an engine seat's two-mode cast validated and resolved
against two targets; Return the Favor's compile (the property, the costed
modes, the four-way copy that may retarget, the change target, one mode per
cast), the per-mode cost and the stack targets (a spell or an ability for
the copy, never a creature spell), and an engine seat copying the targeted
spell through the copy rung while a human is asked where the copy aims.

Driven in the browser through the real controls
(`scripts/drive-modal-costs.mjs`, `scenarios/modal-costs.json`): the human
casts Collective Resistance choosing two modes — the chooser says what
escalate costs, three lands pay {1}{G} and the escalate {G}, the artifact
dies and the creature gains hexproof; the human casts Lightning Bolt, keeps
priority and casts Return the Favor's copy mode at their own Bolt for {R}{R}
and the mode's {1}, aims the copy at another creature, and both die; an
engine seat casts Collective Resistance with two modes named on its action,
the escalate paid from its pool.

The fixed audit after cluster 115: 973 executable buckets, 1,772/1,825
served rows, 41 gap cards (971 / 1,770 of 1,828 / 43 after cluster 114 —
the escalate and spree lines are casting properties, and spree's two costed
lines are one modal row); the seven presets and the supplied corpus are
unchanged, with no regressions.

Harness: `src/engine/__tests__/edhrec-modal-costs.test.js`.
