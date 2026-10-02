# EDHREC cluster 251 — the Aura locks

Over a hundred Commander-legal Auras lock the creature or permanent they
enchant:
- "Enchanted creature can't attack or block." (Pacifism, and 36 more);
- "Enchanted permanent can't attack or block, and its activated abilities
  can't be activated." (Faith's Fetters, and 7 more);
- "Enchanted creature can't block." and "Enchanted creature can't attack."
  (19 between them);
- "Enchanted creature doesn't untap during its controller's untap step."
  (Claustrophobia, and 53 more), most with "When this Aura enters, tap
  enchanted creature."

Before this cluster the engine enforced none of these sentences. A
Pacifism was an Aura that did nothing, and the practice AI even put one on
its own creature when no opponent had a creature to enchant.

**The locks.** Each sentence now puts its restriction on the Aura's host in
the statics scan:
- **Attacking and blocking.** Combat refuses the declaration and names the
  Aura ("Serra Angel" can't attack ("Pacifism")).
- **Activated abilities.** Every activation is refused: the table, the
  validator, the practice AI and the mana solver. Arrest stops a Llanowar
  Elves' mana too. Faith's Fetters and Realmbreaker's Grasp spare mana
  abilities ("unless they're mana abilities"), and Serra Bestiary stops
  only the abilities with {T} in their costs. A planeswalker under Faith's
  Fetters cannot activate its loyalty abilities.
- **The untap step.** The host stays tapped through its controller's untap
  step. The counter conditions are read too: Venarian Gold's "if it has a
  sleep counter on it" and Merseine's "if this Aura has a net counter on
  it". So are Fall from Favor's "unless that player is the monarch" and
  Cocoon's "during your untap step".

The lock works on any permanent the Aura enchants, so Faith's Fetters on an
artifact stops its abilities.

Also read for these Auras:
- "Exile enchanted creature" (Cooped Up, Dreadful Apathy). After a
  "Sacrifice this Aura" cost, the host is the creature the Aura was on
  (Choking Restraints, Path to Redemption).
- "Return this Aura to its owner's hand" (Cage of Hands, Forced Worship).
- "Sacrifice this Aura" (Sleeping Potion).
- The upkeep "sacrifice this Aura unless you pay {U}" (Thirst, Serra
  Bestiary).

**The practice AI.** A lock Aura goes on an opponent's best creature and is
held when there is none. A detrimental Aura that also pumps keeps the old
order. "Exile enchanted creature" is worth activating when the host is an
opponent's.

**Validation.** 10 focused tests:
- every printed lock and the Aura sentences;
- Pacifism at three engine seats: aimed at the opposing Serra Angel, no
  attack or block, and held with nothing to enchant;
- Arrest, Faith's Fetters (an artifact and a planeswalker) and Serra
  Bestiary;
- Claustrophobia at three engine seats, through the untap step;
- the counter and monarch conditions;
- Cooped Up, Choking Restraints and Cage of Hands.

One existing test expected the old fallback onto the AI's own creature. It
now checks that the AI holds the Aura, and that the validator still accepts
the cast.

The browser drive casts Pacifism on the AI's Serra Angel, then attacks with
Grizzly Bears: the Angel cannot block, and the Bears deal 2.

The full suite passes 14,158 tests plus one expected failure across 808
files. A fresh four-seat Practice game finishes in 120 seconds with zero
stalls or validator refusals.

Coverage has no regressions. No lock Aura is in the top 3,000, which stays
at 2,677 executable buckets; the supplied corpus goes from 547 to 548 of
584 served rows (Wingspan Stride's "Return this Aura to its owner's hand").
Measured on their own:
- "can't attack or block": 32 of 37 cards execute (8 before), with 88 of
  102 rows served (46 before);
- "Enchanted permanent can't attack or block": 8 of 8 (2 before), with 18
  of 19 rows (10);
- "can't block": 9 of 10 (3), with 21 of 31 rows (13);
- "can't attack": 9 of 9 (2), with 20 of 28 rows (10);
- "doesn't untap": 49 of 54 (28), with 144 of 176 rows (91).

Not yet served:
- the paid forms, "can't attack or block unless its controller pays {3}"
  (Oppressive Rays, Cowed by Wisdom);
- Hold for Ransom's and Heliod's Punishment's granted abilities, and the
  granted untap abilities (Immobilizing Ink, Sinking Feeling);
- Lost in Thought's and Volrath's Curse's ways out: the lock applies, but
  its controller is not offered the exile or the sacrifice that ignores it;
- Spectral Grasp's "can't attack you", Ironclaw Curse's and Hobble's
  conditional blocks, and Kirtar's Desire's threshold;
- Demonic Torment's damage prevention;
- the "becomes the target" sacrifice triggers (Sleeping Potion, Ice Cage),
  Prison Term's re-attach, and Cocoon's and Venarian Gold's counter
  upkeeps;
- Paralyze's and Apathy's upkeep untaps, and Tangle Kelp's and Winter's
  Rest's conditions.

This is the third cluster toward 0.54.0. Arbitrary valid Commander deck
support remains in progress.
