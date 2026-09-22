# EDHREC cluster 125 — the bite and the fight gaps

Fight was served in [cluster 54](edhrec-fight.md): Brash Taunter's activated
fight, the fight spells (Prey Upon, Bridgeworks Battle) and Chandra's Ignition.
Left over: the one-sided "bite", fights on triggers and on abilities with two
targets, and damage sized by a creature's power aimed at players. In the live
top 3,000: Ram Through, Stump Stomp, Bite Down, Infectious Bite, Kogla, the
Titan Ape, Apex Altisaur, Domri, Anarch of Bolas, Ulvenwald Tracker, Giggling
Skitterspike, Gleeful Arsonist and Ezuri's Predation.

**The bite** (`engine/fight.js`). "Target creature you control deals damage
equal to its power to target creature [or planeswalker] you don't control" is
the fight spell's shape with `oneSided`: two announced targets, only the first
deals damage, a planeswalker loses loyalty. Ram Through's "If the creature you
control has trample, excess damage is dealt to that creature's controller
instead" deals lethal damage to the creature (deathtouch counted) and the rest
to its controller; Infectious Bite's "Each opponent gets a poison counter" rides
the shape and happens whatever became of the second target.

**The fight trigger**: "it fights up to one target creature you don't control"
(Kogla's entry, Apex Altisaur's entry and enrage). The engine seat takes the
most valuable creature its creature kills and survives — damage already marked
counts, so Apex Altisaur's chain of enrage fights stops before a fight would
kill it — and declines when there is none; the human is asked by the table's
click-to-target flow (Esc declines).

**The two-target fight on an ability**: Domri, Anarch of Bolas's −2 ("Target
creature you control fights target creature you don't control") and Ulvenwald
Tracker's "Target creature you control fights another target creature" resolve
through the fight spell's resolver with the ability's own target specs; the
engine seat aims them with the fight pair policy, never the exchange policy
sequenced targets used to fall back on.

**Damage equal to its power, to players**: Gleeful Arsonist's "this creature
deals damage equal to its power to that player" (the caster of the noncreature
spell) and Giggling Skitterspike's "… to each opponent", its trigger a compound
of its attack, its block and any spell targeting it. Blocks now emit a `block`
event per blocker as they are finished, matched on the blocker's own abilities.

**Ezuri's Predation**: one 4/4 Beast per creature the opponents control, then
each Beast fights a different one of those creatures, every fight at once.

Not read: Soul's Fire's "any target" as the bite's second target, Archdruid's
Charm (its search mode puts a land onto the battlefield and anything else into
the hand, and its bite mode has two targets inside one mode), Inscription of
Abundance's kicked modes, The Last Agni Kai's excess-damage mana, Pain for
All's aura entry, and Legolas's Quick Reflexes' granted trigger.

Seventeen tests (`src/engine/__tests__/edhrec-bite-fight.test.js`, fixture
`edhrec-bite-fight.json`): every shape's compile, the bite at a creature and a
planeswalker, Ram Through with and without trample, Infectious Bite's poison,
the engine seat's bite choice, Kogla's fight for the engine seat, its decline
and the human's ask, the marked-damage estimate, Domri's −2 pair and fight,
Ulvenwald Tracker at its controller's own creature, Gleeful Arsonist,
Giggling Skitterspike's three events, Ezuri's Predation, the practice seat's
Rabid Bite and the block event. Driven in the browser through the real controls
(`scripts/drive-bite-fight.mjs`, `scenarios/bite-fight.json`), three scenes:
the human's Rabid Bite clicked creature by creature; Kogla's entry fight asking
the human for its target; an engine seat's Ram Through trampling over.
