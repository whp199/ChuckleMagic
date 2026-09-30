# EDHREC cluster 228 — exile it instead if it would die this turn

About 60 Commander-legal cards print a turn-long replacement on the creature
they hit: "If that creature would die this turn, exile it instead." None of
them read it, so every one of these spells was refused whole. The sentence
now compiles in four forms:
- "If that creature [or planeswalker] would die this turn, …" marks the
  ability's target before its damage or -X/-X lands (Lava Coil, Scorching
  Dragonfire, Bleed Dry, Ob Nixilis's Cruelty, Nine-Ringed Bo).
- "If a creature [or permanent] dealt damage this way would die this turn,
  …" marks each permanent the ability deals damage to (Anger of the Gods,
  Demonfire, Red Sun's Zenith, Incendiary Flow). Torch the Tower prints it as
  its own paragraph ("dealt damage by Torch the Tower"); the spell rung reads
  that paragraph onto the spell's damage.
- "If a creature would die this turn, …" applies to every creature for the
  rest of the turn (Malicious Malfunction, Flaying Tendrils).
- "If a creature an opponent controls would die this turn, …" applies only
  to the caster's opponents' creatures (Malicious Eclipse).

The mark lasts until cleanup and ends with any zone change. Every death site
reads it through the death-replacement check, so the creature is exiled
whether damage, -X/-X, destruction or a sacrifice kills it that turn. A
creature that survives the hit stays marked, so a later Lightning Bolt the
same turn exiles it. A planeswalker marked by "a permanent dealt damage this
way" is exiled when its loyalty runs out.

The damage of an instant or sorcery with {X} in its cost now reads the
spell's X when the damage names a bare X, as its draws and life amounts
already did (Red Sun's Zenith, Demonfire).

Modal modes read the rider too (Agate Assault, Suplex, Gnashing of Teeth).
The three new mutations are named as withheld from the model's enactor.

**Validation.** 15 focused tests cover all four seats:
- the four scopes, and the spells now compiled;
- Lava Coil's exile at each seat;
- a marked survivor exiled by a later Lightning Bolt, and the mark gone
  after cleanup;
- Anger of the Gods at each seat, exiling both sides' dead and marking the
  survivor;
- Bleed Dry's -13/-13;
- Malicious Malfunction's and Malicious Eclipse's scopes;
- Torch the Tower's own paragraph, on a creature and, bargained, on a
  planeswalker;
- Red Sun's Zenith's X;
- Agate Assault's damage mode.

The browser drive casts Lava Coil at an opponent's Grizzly Bears, which are
exiled. The full suite passes 13,411 tests plus one expected failure across
755 files. A fresh four-seat Practice game finishes in 122 seconds with zero
stalls or validator refusals.

Coverage has no regressions. In the top 3,000, Spikefield Hazard now
executes (2,661 → 2,662 executable buckets; 5,252 → 5,253 of 5,911 served
rows). The other cards of the family rank below the audited top 3,000.

Not yet served:
- a planeswalker's "−X:" ability (Chandra, Awakened Inferno), not read as a
  loyalty ability at all;
- fights with the rider (Mawloc, Unnatural Aggression; Faunsbane Troll's
  sacrifice cost);
- "it can't be regenerated this turn" riders (Disintegrate, Carbonize,
  Scorching Lava);
- riders beside another unread sentence (Smite the Deathless, Burn from
  Within, Fiery Annihilation, Cry of the Carnarium, Draconic Intervention,
  Necrotic Wound, Blitz of the Thunder-Raptor, The War Doctor).

This is the fifth cluster toward 0.48.0. Arbitrary valid Commander deck
support remains in progress.
