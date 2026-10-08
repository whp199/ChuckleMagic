# EDHREC cluster 369 — Counter payoffs

Counter payoffs that did nothing:
- Shalai and Hallar: "Whenever one or more +1/+1 counters are put on a
  creature you control, Shalai and Hallar deals that much damage to target
  opponent.";
- Wildwood Scourge: "Whenever one or more +1/+1 counters are put on another
  non-Hydra creature you control, put a +1/+1 counter on this creature.";
- Nest of Scarabs, Hapatra, Vizier of Poisons and Obelisk Spider: "Whenever
  you put one or more -1/-1 counters on a creature, …";
- Flourishing Defenses: "Whenever a -1/-1 counter is put on a creature, you
  may create a 1/1 green Elf Warrior creature token.";
- Rikku, Resourceful Guardian: "Whenever you put one or more counters on a
  creature, until end of turn, that creature can't be blocked by creatures
  your opponents control." and its Steal, "{1}, {T}: Move a counter from
  target creature an opponent controls onto target creature you control.".

**Reads.** Counters a player puts on a creature now reach the payoffs that
watch for them: any creature for "you put" (the counters the payoff's
controller put, of the named kind or any kind), another creature its
controller controls for Wildwood Scourge, leaving out other Hydras, a
changeling among them. "Whenever a -1/-1 counter is put on a creature"
triggers once for each counter. "Shalai and Hallar deals that much damage" is
read as the card dealing the damage, though its name holds an "and". "That
creature can't be blocked by creatures your opponents control" is the
unblockable grant, since only an opponent's creatures block. Rikku's Steal
moves a counter its controller chooses between the two targets, and the
counter it puts on its controller's creature makes that creature
unblockable.

**Validation.** 21 focused tests at three engine seats:
- Shalai and Hallar dealing 3 to an opponent for three counters on its
  controller's Grizzly Bears, and nothing for counters on an opponent's
  creature;
- Wildwood Scourge growing for counters on Grizzly Bears, and not for
  counters on another Wildwood Scourge, itself or an opponent's creature;
- Nest of Scarabs making two Insects for two -1/-1 counters on an opponent's
  Hill Giant, and none for an opponent's -1/-1 counters or for +1/+1
  counters;
- Hapatra making one deathtouch Snake for two counters;
- Obelisk Spider draining each opponent 1;
- Flourishing Defenses making two Elf Warriors for an opponent's two -1/-1
  counters;
- Rikku's unblockable Grizzly Bears, nothing for an opponent's counters, and
  Steal moving a +1/+1 counter from an opponent's Hill Giant onto the Bears.

The browser drive `scripts/drive-keywords-369-378.mjs` (scenario
`keywords-369-378`) starts with two flows:
- the human's Battlegrowth on their Grizzly Bears and Shalai and Hallar
  dealing the AI 1;
- the human's Battlegrowth making their Grizzly Bears unblockable through
  Rikku.

The full suite passes 16,229 tests plus one expected failure across 926 files.
A fresh four-seat Practice game finishes in 114 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,372 to 4,377
executable buckets and from 8,829 to 8,837 served rows.

Not yet served: All Will Be One (counters on players raise no event), Danny
Pink's granted trigger, and -1/-1 counters from wither and infect damage,
which reach none of these payoffs yet.

This is the first of ten clusters toward 0.78.0. Arbitrary valid Commander
deck support remains in progress.
