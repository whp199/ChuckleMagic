# EDHREC cluster 386 — Keyword actions by the count

Keyword actions sized by a count, and the triggers and conditions around
them:
- Spymaster's Vault: "{B}, {T}: Target creature you control connives X, where
  X is the number of creatures that died this turn.";
- Raffine, Scheming Seer: "Whenever you attack, target attacking creature
  connives X, where X is the number of attacking creatures.";
- Norman Osborn: "Whenever Norman Osborn deals combat damage to a player, he
  connives.";
- Maester Seymour: "{3}{G}{G}: Monstrosity X, where X is the number of
  counters among creatures you control.";
- Avenger of the Fallen: "Mobilize X, where X is the number of creature cards
  in your graveyard.";
- Tromell, Seymour's Butler: "Each other nontoken creature you control enters
  with an additional +1/+1 counter on it." and "{1}, {T}: Proliferate X
  times, where X is the number of nontoken creatures you control that entered
  this turn.";
- Warden of the Grove: "Whenever another nontoken creature you control
  enters, it endures X, where X is the number of counters on this
  creature.";
- Serum Snare: "Return target nonland permanent to its owner's hand. If that
  permanent had mana value 3 or less, proliferate.";
- Contaminant Grafter: "Whenever one or more creatures you control deal
  combat damage to one or more players, proliferate." and "Corrupted — At the
  beginning of your end step, if an opponent has three or more poison
  counters, draw a card, then you may put a land card from your hand onto the
  battlefield.".

**Connive N.** A target can connive, and connive N draws N cards, discards
N and puts a +1/+1 counter on the conniving creature for each nonland card
discarded (CR 701.50e). N is read as the ability resolves, and connive 0
does nothing. A trigger's target with none announced is picked as it
resolves: an engine seat takes its own creature, and a human is asked.

**Endure N.** Endure is new (CR 701.63): its controller puts N +1/+1
counters on the permanent or creates an N/N white Spirit creature token. The
choice is asked of a human and an engine seat takes the counters. A permanent
already gone makes the Spirit, and endure 0 does nothing.

**Reads.** Monstrosity X, mobilize X and proliferate X times take an X
sized by a count, read as they resolve. New counts are every counter among a
seat's creatures, the seat's creatures that entered this turn, and every
counter on the source. "Each other nontoken creature you control enters with
an additional +1/+1 counter" skips tokens. A proliferate can wait on the
returned permanent's mana value. "Deal combat damage to one or more players"
triggers once for the attacking seat's combat damage, however many players
were hit. Corrupted reads on a trigger as it does on an activation.

**Validation.** 27 focused tests at three engine seats:
- Spymaster's Vault conniving 2 with two deaths, a counter for each Hill
  Giant discarded, and nothing with no deaths;
- Raffine's attacking creature conniving 2 with two attackers;
- Maester Seymour monstrous with three counters among its creatures;
- Avenger of the Fallen mobilizing two Warriors for two creature cards;
- Tromell's extra counter on a Grizzly Bears and none on a token, and its
  proliferate once for the one nontoken creature that entered;
- Warden of the Grove's endure 3 as counters, as a 3/3 Spirit once the
  creature is gone, and nothing at 0;
- Serum Snare proliferating after a Sol Ring and not after a Hill Giant;
- Contaminant Grafter proliferating once for a combat that hits two players,
  and its corrupted end step only at three poison counters.

The browser drive `scripts/drive-keywords-379-388.mjs` adds two flows:
- the human's Grizzly Bears enduring 2 beside Warden of the Grove, the human
  choosing the counters;
- the human's Maester Seymour becoming monstrous with three counters.

The full suite passes 16,599 tests plus one expected failure across 943 files.
A fresh four-seat Practice game finishes in 243 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,547 to 5,549 served
rows (Spymaster's Vault, Warden of the Grove); the fixed top 1,000, the
presets and the supplied corpus are unchanged. The top 5,000 goes from 4,429
to 4,434 executable buckets and from 8,956 to 8,967 served rows.

Not yet served: Lethal Scheme's "Each creature that convoked this spell
connives." — several connives in a row.

This is the eighth of ten clusters toward 0.79.0. Arbitrary valid Commander
deck support remains in progress.
