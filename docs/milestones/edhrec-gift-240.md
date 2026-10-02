# EDHREC cluster 240 — gift, the remaining forms

Twenty-five Commander-legal cards print a gift. Cluster 57 served the
instants and sorceries whose promised text adds to or replaces an effect
(Dawn's Truce, Into the Flood Maw). Ten cards were left: the "If the gift
wasn't promised" sentences, the permanents, and a few promised forms the
compiler could not read.

- **"If the gift wasn't promised, …"** applies only to an unpromised cast:
  - Nocturnal Hunger's caster loses 2 life;
  - Parting Gust's exiled creature returns at the next end step with a
    +1/+1 counter;
  - Kitnap stuns the creature it steals with three stun counters.
- **Permanents with a gift** (Scrapshooter, Kitnap, Starforged Sword,
  Octomancer). The promise is asked as the spell is cast, as for a spell,
  and rides the permanent spell onto the battlefield. Its gift arrives as an
  "enters" trigger, to the promised opponent, if that opponent is still at
  the table. The permanent's own "When this … enters, if the gift was
  promised, …" triggers only then:
  - Scrapshooter destroys an opponent's artifact or enchantment;
  - Starforged Sword attaches itself to a creature you control.

  "Gift an Octopus" (Octomancer's 8/8 Octopus) is now a known gift. The
  promise belongs to that cast: a permanent that leaves and returns, or a
  spell cast again, does not keep it.
- **Bilbo's Gambit's** promised "players can't cast spells this turn" locks
  every player, its caster too.
- **Wildfire Howl's** promised form is 1 damage to any target plus 2 damage
  to each creature. It used to read as one damage aimed at the words "any
  target and 2 damage to each creature".
- **The practice AI** promises a permanent's gift when the promise buys an
  entry effect with something to aim at (Scrapshooter with an opposing
  artifact) or spares a drawback (Kitnap). It never hands an opponent the
  Octopus.

Fixed on the way, for every card:
- **Lost triggers.** When one permanent had two triggers on the same event
  and one of them needed the stack (a target, a choice, a "may"), the other
  resolved on the spot and the first was dropped. Scrapshooter's gift and
  destroy were the case found, and any such pair was exposed. Both now go
  on the stack.
- **Equipment.** An Equipment's own "When this Equipment enters" trigger
  now fires (Starforged Sword).
- **"Enchanted creature"** on an Aura's own entry trigger is the creature
  it enchants, not the Aura (Kitnap's stun counters).

**Validation.** 10 focused tests:
- the compiled forms;
- Nocturnal Hunger and Parting Gust both ways, Parting Gust's end-step
  return with its counter included;
- Bilbo's Gambit's lock;
- Wildfire Howl both ways;
- Scrapshooter at two seats, both ways;
- Kitnap both ways;
- Starforged Sword's attachment and Octomancer's Octopus;
- the practice AI's promises, and the promise leaving with the spell.

The browser drive casts Scrapshooter from the hand and promises the AI a
gift from the cast prompt. As it enters, the AI draws and the player aims
the promised destroy at the AI's Sol Ring. The full suite passes
14,044 tests plus one expected failure across 797 files. A fresh four-seat
Practice game finishes in 158 seconds with zero stalls or validator
refusals.

Coverage has no regressions. Parting Gust is now fully served and
executable, which raises the top 3,000 to 2,664/3,000 executable buckets
and 5,262/5,911 served rows. Measured on the 25 gift cards, 20 execute (15
before) and 49 of their 56 ability rows are served (42 before).

Not yet served:
- the promised second or extra targets (Wear Down's two targets, Mind
  Spiral's creature, Dewdrop Cure's third card);
- Cruelclaw's Heist's hand exile;
- Longstalk Brawl's chosen pair;
- Octomancer's end-step token copy;
- Kitnap's "You control enchanted creature" (the next cluster).

This is the second cluster toward 0.52.0. Arbitrary valid Commander deck
support remains in progress.
