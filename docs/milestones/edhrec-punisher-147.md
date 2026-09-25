# EDHREC cluster 147 — the punishers and the Courts' monarch branch

"Each opponent loses 3 life unless that player sacrifices a nonland
permanent of their choice or discards a card." A player facing a punisher
chooses what it costs them: Torment of Hailfire, Painful Quandary,
Tergrid's Lantern, Rottenmouth Viper, Court of Ambition and Mogis, God of
Slaughter. And "If you're the monarch, … instead": Court of Grace and Court
of Ambition.

## The punishers

The reader (`engine/punisherParse.js`) takes who faces it — each opponent,
a target player (Tergrid's Lantern), or the event's player ("that player":
the caster for Painful Quandary, the upkeep's player for Mogis) — the life
lost or the damage dealt, and the options: sacrifice a nonland permanent (or
a creature), discard one or two cards. "Repeat the following process X
times" (Torment of Hailfire) and "Then for each blight counter on it"
(Rottenmouth Viper, after its counter) make it several rounds.

The walk (`engine/punisher.js`) asks each player facing it in APNAP order,
each seeing the earlier choices; one round's choices are carried out
together (CR 101.4), then the next round begins. An option the player
cannot carry out is not offered: no nonland permanent, no sacrifice; fewer
cards than it asks for, no discard. What the rounds cause waits for the
whole resolution: their triggers (a Pitiless Plunderer's Treasure is not
there to sacrifice in the next round) and the state-based actions (a player
at 0 life still faces the later rounds, CR 603.3, 704.3). The spell goes to
the graveyard — or exile, by its permission — and a trigger leaves the
stack, when the last round is done. Rottenmouth Viper's blight counter goes
on the Viper that triggered, not on one that left and came back, and its
rounds read that one.

## The monarch branch

"… . If you're the monarch, create a 4/4 white Angel creature token with
flying instead." (Court of Grace) and "If you're the monarch, instead each
opponent loses 6 life unless they discard two cards." (Court of Ambition)
are read beside the ability (`engine/conditionBranches.js`) and asked as it
resolves; the ability then resolves as it is this time through the rungs,
as the Nth-time branches do. An opening condition (", if you're the
monarch, draw a card") is still the trigger's intervening "if".

## The three seats

- The human facing a punisher is asked the option ("Discard a card",
  "Sacrifice a nonland permanent", "Lose 3 life") and then which card; with
  one card to give, the second question is not asked, and with only the life
  to lose, none is. Each round's question opens fresh.
- The practice seat answers by policy: a token first, a spare card next,
  life while it has plenty, and never its last life while anything else is
  left.
- A model seat's punishers are answered the same way. The practice seat aims
  Tergrid's Lantern at the opponent with the least life.

## Also

- Torment of Scarabs' "enchanted player's upkeep" — the curse scan's item —
  and Court of Embereth's and Court of Bounty's monarch branches read too.

## The review

Two reviewers (the engine and the audit; the seats and the live paths)
found:

- an ai2 or ai3 punisher resolved on its own seat view losing the list of
  players it asks when the answer came back — the caster punished itself
  and `ai` was skipped;
- a round's triggers resolving before the next round, and the state-based
  actions checked between rounds;
- the modal keeping the previous round's choice, a conceding player charged
  the loss, a lone "Lose 3 life" still asked, a paused flashback spell filed
  in the graveyard;
- Rottenmouth Viper's counter landing on a new object, Mogis's damage from a
  snapshot, Torment of Scarabs credited but never served, the Lantern's
  target picked by library size, the monarch branch reaching past an "If
  you're not the monarch" sentence, and a spell's "that player" credited.

All are fixed, each with a test except Mogis's live damage source, which only
matters when an effect changes Mogis before the damage.

## Not done

- Court of Garenbrig: its distributed counters on a trigger ("among up to
  two target creatures") are not read, so its monarch doubling waits too.
- Court of Cunning: "any number of target players" is not read.
- Regal Behemoth's monarch-gated extra mana.

## Validation

The live top 3,000 reads 2,438/3,000 and 4,805/5,933 (+4 cards, +7 rows:
the six punishers' rows and Court of Grace's); the fixed top 1,000 gains
Torment of Hailfire (979/1,000, 1,785/1,825); the supplied corpus and the
presets are unchanged. Five scenes were driven through the table
(`scripts/drive-punisher-147.mjs`): the human facing Painful Quandary on the
table's modals, the human taking Mogis's damage rather than sacrificing,
the human's Court of Grace making an Angel as the monarch, the human's
Court of Ambition answered by each AI seat, and ai3's Court of Ambition
resolved on ai3's own seat view with the human asked. 12,432 passing tests
plus one expected failure across 672 files. Four-seat Practice pods passed
in 157 s, 120 s and 110 s before the review fixes and in 146 s, 93 s and
176 s after them, with no stalls, refusals or fallbacks.
