# 0.27.0 — Turns and Toxins

Three more rules families for arbitrary Commander decks, the three asked for
next: extra turns, toxic and the poison family, and ninjutsu. Running copies of
0.26.0 are offered this release by the in-app updater.

## Extra turns ([cluster 122](edhrec-extra-turns.md))

- **Take an extra turn**: Time Warp (you pick the player — yourself, usually),
  Nexus of Fate, Temporal Mastery (its miracle too), Time Sieve, Rise of the
  Eldrazi, Teferi, Master of Time's −10 (two extra turns). The extra turn comes
  right after the current one, the newest first when several are waiting, and
  the turn order then carries on where it left off. The turn tracker reads
  "Extra turn" and the log announces it.
- **Final Fortune**: at the beginning of that turn's end step, you lose the
  game — a trigger on the stack. **Savor the Moment**: the extra turn has no
  untap step.
- **Perch Protection**: promise an opponent an extra turn, and your permanents
  phase out and you are protected until your next turn.
- **Trouble in Pairs**: opponents' extra turns are skipped, and you draw when an
  opponent attacks you with two or more creatures, draws their second card or
  casts their second spell in a turn.
- **Teferi, Master of Time** activates his loyalty abilities at instant speed,
  once in each player's turn.
- Everything that happens "each turn" treats an extra turn as a new turn: its
  upkeep triggers fire, its once-per-turn abilities are ready again.

## Toxic and poison ([cluster 123](edhrec-toxic.md))

- **Toxic**: a creature with toxic gives poison counters beside its combat
  damage to a player (Blightbelly Rat, Myr Convert, Bloated Contaminator,
  Venerated Rotpriest, Skrelv, Defector Mite), and the Phyrexian Mite tokens of
  Skrelv's Hive and Mirrex have it.
- Poison counters given outright: Infectious Inquiry, Prologue to Phyresis,
  Venerated Rotpriest's trigger, Fynn, the Fangbearer, Vraska, Betrayal's
  Sting's −9, and Vraska's Fall (each opponent sacrifices a creature or
  planeswalker and gets a poison counter — the same edict now also serves The
  Eldest Reborn, Sheoldred and Demon's Disciple).
- **Corrupted**: Glistening Sphere's three mana once an opponent has three
  poison counters; Skrelv's Hive's lifelink for your toxic creatures.
- **Infect until end of turn**: Tainted Strike, Triumph of the Hordes and
  Inkmoth Nexus.

## Ninjutsu ([cluster 124](edhrec-ninjutsu.md))

- Once blockers are declared, activate a ninja's ninjutsu from your hand (the
  hand card's menu), return one of your unblocked attackers in the cost picker,
  and the ninja enters tapped and attacking the same player — Ninja of the Deep
  Hours, Nashi, Fallen Shinobi, Prosperous Thief, Thousand-Faced Shadow,
  Silent-Blade Oni, Silver-Fur Master (whose discount works), Ink-Eyes.
- **Yuriko, the Tiger's Shadow**: commander ninjutsu from the command zone
  button, with no commander tax.
- The practice opponent swaps its weakest unblocked attacker for a better
  ninja, and AI seats are told how.

## Validation

11,713 passing tests plus one expected failure across 645 files; lint and the
vite build pass with the standing warnings. The fixed top-1,000 audit gains
Trouble in Pairs (974 executable buckets, 1,776/1,825 served rows) with no
regressions; the seven presets and the supplied corpus (289/310, 521/586) are
unchanged. The live top 3,000 reads 2,252/3,000 cards and 4,451/5,961 rows, up
from 2,235 and 4,409. Every new choice was driven in the dev browser through
the real controls; fresh four-seat Practice pods passed with zero stalls or
validator refusals.
