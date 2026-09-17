# EDHREC cluster 61 — the additional combat phase

Aggravated Assault, Aurelia the Warleader, Moraug and Combat Celebrant play
whole, and with them the family that prints the same sentences: Relentless
Assault, Seize the Day, World at War, Port Razer, Godo, Scourge of the
Throne, Hellkite Charger, Karlach and Najeela. "After this main phase, there
is an additional combat phase followed by an additional main phase", "After
this phase, there is an additional combat phase", "there's an additional
combat phase after this phase" and "After the second main phase this turn,
there's an additional combat phase followed by an additional main phase"
compile to one `extraCombat` atom that says WHEN (`src/engine/abilities.js`);
"At the beginning of that combat, untap all creatures you control / that
attacked this turn" rides it. The `ADD_COMBAT_PHASE` applier
(`src/engine/mutations.js`) resolves the sentence against the phase it is
granted in — the first main phase, the combat phase, or the second main phase
— and records a grant keyed to that phase group; granted anywhere else there
is no "this phase" the sentence can mean, and it is refused with a line. A
turn holds at most eight combats, so a trigger that grants one every combat
ends.

`progressPhase` (`src/services/gameEngine.js`) consumes a grant as its
group ends: the rest of the turn is laid out as a QUEUE of steps — the five
combat steps, the additional main phase when the grant carries one, then
whatever the turn still owed — and the function takes the queue's head until
it drains. So Aggravated Assault in the first main phase gives combat, main,
combat, main, end (CR 500.8); in the second main phase, combat, main, end;
Aurelia's grant inside a combat gives a second combat straight after the
first. Each combat of the turn has an ordinal (Karlach's "first combat phase
of the turn"), the once-per-step trigger latch is re-keyed by it so
beginning-of-combat triggers fire again, and the rider's untap lands as the
additional combat begins. The turn wrap clears the queue, the grants, the
ordinal and every per-object stamp. The records survive a save, a capture
and the seat transposition.

The untap vocabulary the family prints joins `untapAll`: "untap each creature
you control", "untap all attacking creatures", "untap all creatures that
attacked this turn" (the declaration's refs, this object's entry), "untap all
other creatures you control", "untap it and all Samurai you control"; "They
gain trample, lifelink, and haste until end of turn" after an attacking
untap is the attacking-creature grant. The declaration (`src/engine/attackers.js`)
stamps each attacker's `attacksThisTurn` and `attackedSeatsThisTurn` and
says on each attack event whether it is the creature's first attack of the
turn: "attacks for the first time each turn" (Aurelia, Godo, Scourge) reads
that stamp, Moraug's "Each creature you control gets +1/+0 for each time it
has attacked this turn" is an anthem the statics scan sizes per creature,
and Port Razer's "can't attack a player it has already attacked this turn" is
read where attack legality is decided. "Whenever you attack" (Karlach,
Hollowmurk Siege's Abzan mode) is a new `attackDeclared` event, once per
declaration. Three intervening-ifs join the matcher: "if it's your main
phase" (Moraug's landfall), "if it's the first combat phase of the turn"
(Karlach) and "if it's attacking the player with the most life or tied for
most life" (Scourge, and dethrone as a keyword trigger). "Activate only
during combat" (Najeela) is enforced where every activation is validated.

Combat Celebrant's exert — "If this creature hasn't been exerted this turn,
you may exert it as it attacks. When you do, …" — is an optional attack
trigger whose cost is the exert: it reaches the stack, the resolution rung
asks the human as a may whose first atom is the exert (the object skips its
controller's next untap step and is spent for the turn), the practice seat
exerts when another creature of its is attacking, and an exerted object does
not trigger again that turn. Hellkite Charger's "you may pay {5}{R}{R}. If
you do, untap all attacking creatures and after this phase, there is an
additional combat phase" is the pay-gate shape with a two-atom payoff. The
practice seat (`src/services/dummyAi.js`) values an additional-combat
activation in its own second main phase with a creature that attacked this
turn still standing, and a combat-time grant with two or more attackers; a
DECLARE_ATTACK from a second main phase with a grant pending walks to that
combat, and the actor prompt says so. Rules reference: [official
Comprehensive Rules](https://magic.wizards.com/en/rules).

Twenty-four focused tests cover the compile of every card in the family, the
turn sequences for a grant in each phase group and nested inside an
additional combat, the ordinal and the latch, the second-main-phase form
with its rider, the refusal outside a main or combat phase and the eight-
combat cap, the capture and the transposition, Aurelia's first and second
attack, Godo's Samurai, Scourge's most-life gate and dethrone, Karlach's
once-per-declaration stack item and its silence in a second combat, Port
Razer's untap, grant and attack restriction, Hellkite Charger's payment,
Moraug's landfall in and out of a main phase and its anthem, the exert from
the practice seat and as the human's may, Relentless Assault, Najeela's
combat-only activation, the practice policy, and the main-2 attack walk. A
browser drive (`scripts/drive-extra-combat.mjs`, `scenarios/extra-combat.json`)
plays a four-seat Practice pod through the whole turn: the seat attacks,
activates Aggravated Assault in its second main phase, attacks again in the
additional combat, and the turn passes with no refusal.
