# EDHREC cluster 54 — fight, bite and damage-received effects

Brash Taunter, Bridgeworks Battle and Chandra's Ignition now resolve through
one shared fight module. A fight deals each creature's power to the other at
the same time, as noncombat damage dealt BY that creature: its lifelink,
deathtouch, infect and wither apply, a 2/2 and a 2/2 kill each other, and a
creature that is no longer on the battlefield or no longer a creature deals
and receives nothing (CR 701.12b). Rules reference: [official Comprehensive
Rules](https://magic.wizards.com/en/rules).

Brash Taunter's "{2}{R}, {T}: This creature fights another target creature"
announces its target at activation; the source is never offered or accepted
as its own target, for the human picker and the AI validator alike. Its
"Whenever this creature is dealt damage, it deals that much damage to target
opponent" carries the event's amount, exactly as the life "that much" atoms
do: simultaneous combat damage from several blockers is one trigger with the
total, an infect fighter's counters still count as damage dealt, and the
trigger fires from last known information when the Taunter has died. The
opponent is chosen at resolution through the existing choose-a-player channel
(Sanguine Bond's precedent): a human controller is asked among the live
opponents, an AI controller takes its threat pick, and two seats ask nothing.

Bridgeworks Battle's "Target creature you control gets +2/+2 until end of
turn. It fights up to one target creature you don't control" (and Prey Upon's
bare fight) is a spell with two announced targets of different specs. The
table gathers them one click at a time; Finish Targets casts with the pump
alone when the up-to-one fight target is declined; the practice seat casts
only when its creature kills the other and survives with the pump. Each
target follows the object it named. CR 608.2b: an illegal first target gets
neither the pump nor the fight, an illegal second target leaves the pump, and
every target gone fizzles the spell.

Chandra's Ignition reads the target's live power — counters, pumps and
anthems included — and deals it BY that creature to every other creature on
every live battlefield and to each of the caster's opponents in one
simultaneous batch, so the target's deathtouch and lifelink apply to every
hit and an opposing Brash Taunter reflects what it took. The practice seat
casts only when the sweep kills more opposing creature value than its own.

Twenty-two focused tests cover compilation and the shared shape answers, real
paid activations for all four seats, the human choose-a-player prompt, infect
and deathtouch/lifelink fighters, a departed or replaced source and target,
"another" refused as a self-target, the aggregated combat trigger, both cast
paths of the fight spell with the optional target declined or refused, the
CR 608.2b arms, the sweep's live power and zero power, capture/Resume with
announced targets pending, the two-seat table, and the practice policies for
the activation, the fight spell and the sweep. Four browser cases verify the
paid activation with capture/Resume on the stack and the human's opponent
choice, the two-click fight spell, Finish Targets with the pump alone, and
the sweep with an AI Taunter reflecting.

The full suite passes 10,531 tests plus one expected failure across 558
files. Lint/build pass with the standing warnings. All five precons retain
zero classified gaps across 353 unique cards. The fixed top-1,000 audit
advances from 904 to 907 executable buckets and from 1,654 to 1,658/1,836
served rows; 141 cards retain gaps, down from 144. Presets and the merged
corpus are unchanged, with no regressions anywhere.

A fresh four-seat Practice pod finishes in 97 seconds with zero stalls or validator refusals. All game/chat criteria pass; its full 1,591-line log contains no unresolved-effect fallbacks.

Fight abilities on other printings (a loyalty "fights", "target creature you
control fights target creature" inside modal spells such as Archdruid's
Charm's bite mode) are outside this cluster: the modal spell's other modes
still refuse. Ward is withheld rather than charged by the practice policies,
as every other aimed policy does.

Harnesses: `src/engine/__tests__/edhrec-fight.test.js`, `src/engine/fight.js`
and `scripts/drive-fight.mjs` with `scenarios/fight.json`.
