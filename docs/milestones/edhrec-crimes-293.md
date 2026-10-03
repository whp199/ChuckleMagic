# EDHREC cluster 293 — crimes

Nothing in the engine knew when a player committed a crime (CR 700.13), so
every "Whenever you commit a crime" was dead:
- Magda, the Hoardmaster: "Whenever you commit a crime, create a tapped
  Treasure token. This ability triggers only once each turn.";
- Gisa, the Hellraiser: "Whenever you commit a crime, create two tapped 2/2
  blue and black Zombie Rogue creature tokens. This ability triggers only
  once each turn.";
- Patrolling Peacemaker: "Whenever an opponent commits a crime,
  proliferate.";
- Vadmir, New Blood: "Whenever you commit a crime, put a +1/+1 counter on
  Vadmir. This ability triggers only once each turn.";
- Forsaken Miner: "Whenever you commit a crime, you may pay {B}. If you do,
  return this card from your graveyard to the battlefield."

**A crime.** A player commits a crime as they cast a spell, activate an
ability, or put a triggered ability on the stack that targets an opponent, a
permanent or spell an opponent controls, or a card in an opponent's
graveyard. The engine sees it where it already observes each stack object's
announced targets, once per object: a Lightning Bolt at an opponent or at
their creature is a crime; a Giant Growth on one's own creature, or a spell
with no target, is not; a copy is not cast and commits none. Each crime is
an event: "Whenever you commit a crime" is its controller's, "Whenever an
opponent commits a crime" anyone else's, and "only once each turn" holds.

**Validation.** 13 focused tests:
- the reads;
- at three engine seats: a Bolt at an opponent's creature making Magda's
  tapped Treasure, Gisa's two Zombie Rogues and Vadmir's counter, and a
  second crime that turn making none of them again;
- at three engine seats: Giant Growth on one's own creature and a Divination
  committing no crime, then a Bolt at an opponent's face committing one;
- at three engine seats: Forsaken Miner paying {B} to return from its
  graveyard on its controller's crime;
- at three engine seats: Patrolling Peacemaker proliferating on an
  opponent's crime and not on its controller's.

The browser drive `scripts/drive-keywords-289-293.mjs` adds one flow: the
human's Bolt at the AI's Hill Giant makes Magda's tapped Treasure, and a
second Bolt that turn makes none.

A copy-spell pin gained the crime stamp on the original spell it compares
(the AI's spell aimed at the player's creature is one).

The full suite passes 14,732 tests plus one expected failure across
850 files. A fresh four-seat Practice game finishes in 139
seconds with zero stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,733 to 2,735
executable buckets and from 5,386 to 5,389 served rows (Magda, the
Hoardmaster; Patrolling Peacemaker; Forsaken Miner); the fixed top 1,000,
the presets and the supplied corpus are unchanged. The top 5,000 goes from
4,086 to 4,088 executable buckets and from 8,257 to 8,261 served rows, Gisa,
the Hellraiser the fourth.

Not yet served: Marchesa's "Put one of them into your hand and the other
into your graveyard", and the "if you've committed a crime this turn"
conditions.

This is the fifth cluster toward 0.62.0. Arbitrary valid Commander deck
support remains in progress.
