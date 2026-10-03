# EDHREC cluster 301 — Untaps and additional combats

Additional combat phases were served (cluster 61); these were dead:
- Full Throttle: "After this main phase, there are two additional combat
  phases." and "At the beginning of each combat this turn, untap all
  creatures that attacked this turn.";
- All-Out Assault: "When this enchantment enters, if it's your main phase,
  there is an additional combat phase after this phase followed by an
  additional main phase. When you next attack this turn, untap each creature
  you control.";
- Fear of Missing Out: "Delirium — Whenever this creature attacks for the
  first time each turn, if there are four or more card types among cards in
  your graveyard, untap target creature. After this phase, there is an
  additional combat phase.";
- Tifa, Martial Artist: "Whenever one or more creatures you control with
  power 7 or greater deal combat damage to a player, untap all creatures you
  control. If it's the first combat phase of your turn, there is an
  additional combat phase after this phase.";
- Akki Battle Squad: "Whenever one or more modified creatures you control
  attack, untap all modified creatures you control. After this phase, there
  is an additional combat phase. This ability triggers only once each
  turn.";
- Grim Reaper's Sprint: "When this Aura enters, untap each creature you
  control. If it's your main phase, there is an additional combat phase
  after this phase.";
- Vitalize and Village Bell-Ringer: "Untap all creatures you control."

**Reads.** Two additional combat phases follow the main phase back to back.
A spell's "At the beginning of each combat this turn" untaps the turn's
attackers as each combat begins; "When you next attack this turn" untaps
each creature its controller controls as they declare attackers. Both last
for the turn. "If it's your main phase" and "If it's the first combat phase
of your turn" are asked as the ability resolves. Delirium is an intervening
if. "Modified" (CR 700.9) is a creature with a counter on it, an equipped
one, or one enchanted by an Aura its controller controls. A batch of combat
damage "with power 7 or greater" reads each creature's power as it dealt
the damage.

**Engine seats.** An engine seat aims "untap target creature" at a tapped
creature of its own.

The coverage probe now hands an untap of the controller's creatures a
tapped creature that attacked. Vitalize and Village Bell-Ringer had always
untapped, but measured dead on a board with nothing to untap.

**Validation.** 19 focused tests:
- the reads;
- at three engine seats: Full Throttle's three combats in a row with the
  attackers untapping; Vitalize and Village Bell-Ringer;
- at three engine seats: Fear of Missing Out with delirium and without it;
  All-Out Assault's combat and its untap at the next attack, and nothing
  outside a main phase;
- at three engine seats: Tifa's untap and combat for a 7-power hit in the
  first combat, nothing for a 6, and no combat in the second;
- at three engine seats: Akki Battle Squad's modified creatures, once each
  turn; Grim Reaper's Sprint.

The browser drive `scripts/drive-keywords-299-303.mjs` adds two flows:
- the human casts Full Throttle and attacks the AI with the Grizzly Bears
  in each of the three combats that follow: 6 damage;
- the human casts All-Out Assault; the Grizzly Bears and the Hill Giant
  untap as they attack in the additional combat and attack again in the
  regular one: 14 damage.

The full suite passes 14,892 tests plus one expected failure across 858 files.
A fresh four-seat Practice game finishes in 127 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,742 to 2,743 executable
buckets and from 5,404 to 5,407 served rows (Full Throttle, Fear of Missing
Out); the fixed top 1,000, the presets and the supplied corpus are unchanged.
The top 5,000 goes from 4,116 to 4,120 executable buckets and from 8,318 to
8,327 served rows.

Not yet served: Great Train Heist's spree modes, Take the Bait's
prevention and goad, Bumi, Unleashed's land-creature-only combat,
Illusionist's Gambit, and Grim Reaper's Sprint's morbid cost.

This is the third cluster toward 0.64.0. Arbitrary valid Commander deck
support remains in progress.
