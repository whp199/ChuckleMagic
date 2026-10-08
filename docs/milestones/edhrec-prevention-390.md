# EDHREC cluster 390 — Prevention shields

Damage prevented by scope, source and colour:
- Kor Haven: "{1}{W}, {T}: Prevent all combat damage that would be dealt by
  target attacking creature this turn.";
- The Wanderer: "Prevent all noncombat damage that would be dealt to you and
  other permanents you control.";
- Take the Bait: "Prevent all combat damage that would be dealt to you and
  planeswalkers you control this turn. Untap all attacking creatures and goad
  them. After this phase, there is an additional combat phase.";
- Moonmist: "Transform all Humans. Prevent all combat damage that would be
  dealt this turn by creatures other than Werewolves and Wolves.";
- Surge of Salvation: "You and permanents you control gain hexproof until end
  of turn. Prevent all damage that black and/or red sources would deal to
  creatures you control this turn.".

**Reads.** A shield can name only the damage a target creature deals, the
damage to a player and their planeswalkers, or the damage from sources of
the named colours to a player's creatures. A static can prevent noncombat
damage to its controller and their other permanents. "Creatures other than
Werewolves and Wolves" excludes either type. Every transforming permanent of
a creature type transforms at once, and every attacking creature can be
untapped and goaded together.

**Validation.** 15 focused tests at three engine seats:
- Kor Haven sparing its controller a Hill Giant's 3 while a Grizzly Bears
  still connects;
- The Wanderer preventing a Lightning Bolt at its controller and at their
  Grizzly Bears, while combat damage lands;
- Take the Bait untapping and goading two attackers, adding a combat, and
  sparing its caster;
- Moonmist turning Gatstaf Shepherd into Gatstaf Howler, preventing a Hill
  Giant's damage, and letting the Howler's and Timber Wolves' through;
- Surge of Salvation's hexproof refusing an opponent's Lightning Bolt, its
  blocker taking nothing from a black Walking Corpse, and an unblocked green
  attacker connecting.

The browser drive `scripts/drive-keywords-389-398.mjs` adds two flows:
- the human's Surge of Salvation giving them and their Grizzly Bears
  hexproof;
- the human's Moonmist transforming their Gatstaf Shepherd.

The full suite passes 16,681 tests plus one expected failure across 947 files.
A fresh four-seat Practice game finishes in 90 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,446 to 4,449
executable buckets and from 8,993 to 8,998 served rows.

Not yet served: Eiganjo Castle's "prevent the next 2 damage" (a shield with
an amount), and Phyrexian Vindicator's prevented damage dealt to any other
target.

This is the second of ten clusters toward 0.80.0. Arbitrary valid Commander
deck support remains in progress.
