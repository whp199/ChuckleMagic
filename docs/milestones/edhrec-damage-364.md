# EDHREC cluster 364 — Damage redirected and prevented

Damage replacements that did nothing:
- Pariah and With Great Power . . .: "All damage that would be dealt to you
  is dealt to enchanted creature instead.";
- Pariah's Shield: the same for the equipped creature;
- Ancient Adamantoise: "All damage that would be dealt to you and other
  permanents you control is dealt to this creature instead." and "Damage
  isn't removed from this creature during cleanup steps.";
- Fiendish Duo: "If a source would deal damage to an opponent, it deals
  double that damage to that player instead.";
- Temple Altisaur: "If a source would deal damage to another Dinosaur you
  control, prevent all but 1 of that damage.";
- Anti-Venom, Horrifying Healer: "If damage would be dealt to Anti-Venom,
  prevent that damage and put that many +1/+1 counters on him." and "When
  Anti-Venom enters, if he was cast, …";
- Angel of Suffering: "If damage would be dealt to you, prevent that damage
  and mill twice that many cards.".

**Reads.** A redirection sends the damage to the creature instead, from the
same source, in combat and out of it. The creature is the one the Aura or
Equipment is attached to, or Ancient Adamantoise itself. Its lifelink and
deathtouch still count. The player isn't dealt the damage, so commander
damage and "deals combat damage to a player" triggers don't happen. "Damage
can't be prevented" doesn't stop a redirection. When a prevention also
applies, the damage is prevented instead. Ancient Adamantoise keeps its
marked damage through the cleanup step. Fiendish Duo doubles damage to an
opponent but not to their permanents. Temple Altisaur lets 1 damage through
to its controller's other Dinosaurs. Anti-Venom gets a +1/+1 counter for each
damage prevented, and Angel of Suffering's controller mills two cards for
each. "If he was cast" reads like "if it was cast".

**Validation.** 19 focused tests, most at three engine seats:
- the reads, and Pariah's redirection only while it's on a creature;
- Pariah taking a Lightning Bolt at its controller (the Grizzly Bears die),
  and an attacking Hill Giant's 3 damage on a Darksteel Myr, against 3
  without Pariah;
- Pariah's Shield taking a commander Vampire Nighthawk's damage: the Craw
  Wurm dies to deathtouch, the attacker's controller gains 2, and no
  commander damage is dealt;
- With Great Power . . . on its controller's Hill Giant; Ancient Adamantoise
  taking Bolts at its controller and at their Grizzly Bears but not one at
  itself redirected, keeping 6 damage through cleanup while a Craw Wurm's is
  removed;
- Fiendish Duo, Temple Altisaur, Anti-Venom and Angel of Suffering.

The browser drive `scripts/drive-keywords-364-368.mjs` (scenario
`keywords-364-368`) plays two flows:
- the human's Lightning Bolt deals the AI 6 beside Fiendish Duo;
- the human's Lightning Bolt at the AI is dealt to the AI's Grizzly Bears,
  enchanted by its Pariah, and the AI's life is unchanged.

The full suite passes 16,134 tests plus one expected failure across 921 files.
A fresh four-seat Practice game finishes in 156 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,802 to 2,803 executable
buckets and from 5,530 to 5,531 served rows (Pariah); the fixed top 1,000, the
presets and the supplied corpus are unchanged. The top 5,000 goes from 4,353
to 4,358 executable buckets and from 8,792 to 8,802 served rows.

Not yet served: Phyrexian Vindicator's reflexive damage to any other target
(a prevention payoff has no target choice yet) and Khârn the Betrayer's
control change.

This is the first cluster toward 0.77.0. Arbitrary valid Commander deck
support remains in progress.
