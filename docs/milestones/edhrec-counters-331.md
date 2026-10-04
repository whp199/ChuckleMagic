# EDHREC cluster 331 — Counter payoffs

Counter payoffs that did nothing:
- Nadir Kraken: "Whenever you draw a card, you may pay {1}. If you do, put
  a +1/+1 counter on this creature and create a 1/1 blue Tentacle creature
  token.";
- Oakhollow Village: "{G}, {T}: Put a +1/+1 counter on each Frog, Rabbit,
  Raccoon, or Squirrel you control that entered the battlefield this
  turn.";
- Forge of Heroes: "{T}: Choose target commander that entered this turn.
  Put a +1/+1 counter on it if it's a creature and a loyalty counter on it
  if it's a planeswalker.";
- Emiel the Blessed: "you may pay {G/W}. If you do, put a +1/+1 counter on
  it. If it's a Unicorn, put two +1/+1 counters on it instead.";
- Deepglow Skate: "double the number of each kind of counter on any number
  of target permanents."

**Reads.** A pay gate's payoff on "this creature" or "it" aims at nothing,
so it no longer refuses the gate. A counter sweep may list creature types
and may say "that entered the battlefield this turn" after "you control".
A commander that entered this turn is checked as the ability is
activated, by the validator too, and again as it resolves. "If it's a
Unicorn, … instead" is the counter's amount, read whole.

**Validation.** 17 focused tests, most at three engine seats:
- the reads;
- Nadir Kraken's counter and Tentacle for {1}, and nothing without it;
- Oakhollow Village's Squirrel that entered this turn, not the older Frog
  or the Bears;
- Forge of Heroes' +1/+1 counter on a creature commander and loyalty on a
  planeswalker commander, refusing an older commander and a non-commander;
- Emiel's one counter on Grizzly Bears and two on a Unicorn;
- Deepglow Skate doubling a Hill Giant's counters and Jace's loyalty;
- a human asked to pay for Emiel's counter.

The browser drive `scripts/drive-keywords-329-333.mjs` adds two flows:
- the human pays {G/W} with a Plains as their Grizzly Bears enter under
  Emiel the Blessed, and the Bears get a counter;
- the human's Deepglow Skate doubles their Hill Giant's two counters to
  four.

The full suite passes 15,489 tests plus one expected failure across 888 files.
A fresh four-seat Practice game finishes in 105 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,775 to 2,777 executable
buckets and from 5,472 to 5,477 served rows; the fixed top 1,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,245 to 4,247
executable buckets and from 8,567 to 8,572 served rows.

Not yet served: Camellia, the Seedmiser's forage cost, Agitator Ant's
counters every player may take, Staff of the Storyteller's "one or more
creature tokens" batch, and Ichormoon Gauntlet's chosen counter kind.

This is the third cluster toward 0.70.0. Arbitrary valid Commander deck
support remains in progress.
