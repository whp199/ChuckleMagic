# EDHREC cluster 383 — Pumps until end of turn

Pumps until end of turn, sized or gated by the board:
- Charix, the Raging Isle: "{3}: Charix gets +X/-X until end of turn, where
  X is the number of Islands you control.";
- Jazal Goldmane: "{3}{W}{W}: Attacking creatures you control get +X/+X until
  end of turn, where X is the number of attacking creatures.";
- Bladewing the Risen: "{B}{R}: Dragon creatures get +1/+1 until end of
  turn.";
- Devilish Valet: "Alliance — Whenever another creature you control enters,
  double this creature's power until end of turn.";
- Might of the Meek: "Target creature gains trample until end of turn. It
  also gets +1/+0 until end of turn if you control a Mouse.";
- Hidden Hideout: "{2}, {T}: Target creature you control with a counter on it
  gains lifelink until end of turn.";
- Secluded Starforge: "{2}, {T}, Tap X untapped artifacts you control: Target
  creature gets +X/+0 until end of turn. Activate only as a sorcery.".

**Reads.** A signed pump on the source by its name ("Charix gets +X/-X")
reads its X as it resolves. A pump of the attacking creatures counts the
attackers, and "Dragon creatures get" reaches every Dragon on the battlefield,
an opponent's too. "Double this creature's power" adds its current power. A
rider that waits on a Mouse is checked as the spell resolves. "With a counter
on it" narrows a target. The X a cost tapped sizes the pump, and the
ability keeps its sorcery timing.

**Valiant.** Heartfire Hero's valiant now fires only for a spell or ability
its controller aims at the Hero itself, once each turn: it had fired for any
creature targeted and put the counter on that creature.

**Validation.** 24 focused tests at three engine seats:
- Charix at 3/14 with three Islands;
- Jazal pumping two attackers by two and not the creature at home;
- Bladewing pumping itself and an opponent's Shivan Dragon, never a Giant;
- Devilish Valet doubling its power as each creature enters;
- Might of the Meek's trample, and its +1/+0 only beside a Mouse;
- Heartfire Hero's valiant, only for its controller's spells aimed at it,
  and only the first each turn;
- Hidden Hideout's lifelink for a creature with a counter, refused for one
  without;
- Secluded Starforge pumping by the artifacts its cost tapped, at sorcery
  timing.

The browser drive `scripts/drive-keywords-379-388.mjs` adds two flows:
- the human's Bladewing the Risen pumping every Dragon, the AI's Shivan
  Dragon too, and not their Hill Giant;
- the human's Might of the Meek giving their Grizzly Bears trample and +1/+0
  beside Heartfire Hero, whose valiant stays quiet.

The full suite passes 16,515 tests plus one expected failure across 940 files.
A fresh four-seat Practice game finishes in 126 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,414 to 4,418
executable buckets and from 8,932 to 8,939 served rows.

Not yet served: Charix's "Spells your opponents cast that target Charix cost
{2} more to cast." — the practice AI's cost estimates do not yet know a
spell's target.

This is the fifth of ten clusters toward 0.79.0. Arbitrary valid Commander
deck support remains in progress.
