# EDHREC cluster 287 — coin flips

Nothing in the engine could flip a coin, so every card that does was dead:
- The Gold Saucer: "{2}, {T}: Flip a coin. If you win the flip, create a
  Treasure token.";
- Tavern Scoundrel: "Whenever you win a coin flip, create two Treasure
  tokens." and "{1}, {T}, Sacrifice another permanent: Flip a coin.";
- Krark, the Thumbless: "Whenever you cast an instant or sorcery spell, flip
  a coin. If you lose the flip, return that spell to its owner's hand. If you
  win the flip, copy that spell, and you may choose new targets for the
  copy.";
- Mirror March: "Whenever a nontoken creature you control enters, flip a
  coin until you lose a flip. For each flip you won, create a token that's a
  copy of that creature. Those tokens gain haste. Exile them at the beginning
  of the next end step.";
- the commanders Okaun, Eye of Chaos and Zndrsplt, Eye of Wisdom: "At the
  beginning of combat on your turn, flip a coin until you lose a flip." with
  "Whenever a player wins a coin flip, double Okaun's power and toughness
  until end of turn." and "… draw a card.";
- Krark's Thumb: "If you would flip a coin, instead flip two coins and ignore
  one.";
- Chance Encounter, Sorcerer's Strongbox, Stitch in Time, Bottle of
  Suleiman, Crazed Firecat, Mana Crypt, Frenetic Efreet, Molten Birth, Mijae
  Djinn, Scoria Wurm, Planar Chaos ("Whenever a player casts a spell, that
  player flips a coin. If they lose the flip, counter that spell.") and Ral
  Zarek's "−7: Flip five coins. Take an extra turn after this one for each
  coin that comes up heads."

**The flip** (`engine/coins.js`). One place flips, in front of the engine's
one source of randomness, as `engine/dice.js` does for dice. The flipper
wins or loses each flip (the call is not asked); each Krark's Thumb doubles
the coins of a flip, and the flipper keeps a won one. The result is logged
before anything resolves off it, is kept as the state's last flip — which
"If you win the flip, …", "If you lose the flip, …" and "for each flip you
won" read — and each won flip is an event: "Whenever you win a coin flip"
and "Whenever a player wins a coin flip" trigger on it. Coins that only come
up heads (Ral Zarek) are counted the same way and win nothing. A coin flip
is made as its ability resolves from the stack.

**The payoffs.** "Return that spell to its owner's hand" takes the cast
spell off the stack; "double Okaun's power and toughness"; "this creature
phases out"; "remove this creature from combat and tap it"; "Those tokens
gain haste"; and two instructions in one sentence ("…, then flip a coin";
"sacrifice this artifact and draw three cards").

**Validation.** 31 focused tests:
- the reads;
- at three engine seats, each with the coin decided: The Gold Saucer won
  and lost, with Tavern Scoundrel's two Treasures and Chance Encounter's
  luck counter on the win; Krark's Thumb keeping a won coin of two; Okaun
  doubling to 12/12 on two wins, Zndrsplt drawing three on three, Crazed
  Firecat's two counters; an opponent's Okaun doubling on this seat's win;
- at three engine seats: Krark returning a lost Bolt to its owner's hand
  and copying a won one (6 damage); Mirror March's two hasty copies, exiled
  at the end step;
- at three engine seats: Stitch in Time, Sorcerer's Strongbox, Bottle of
  Suleiman both ways and Molten Birth; Mana Crypt, Scoria Wurm and Planar
  Chaos at upkeep, and Planar Chaos countering a caster who loses;
- at three engine seats: Frenetic Efreet phasing out or sacrificed, Mijae
  Djinn removed from combat and tapped, and Ral Zarek's three extra turns
  from three heads, which an opponent's Okaun ignores.

The browser drive `scripts/drive-keywords-284-288.mjs` adds two flows, with
the page's coin pinned:
- the human's The Gold Saucer wins: three Treasures and a luck counter;
- the human's Lightning Bolt with Krark returns to hand on a lost flip; on a
  won flip it is copied and the two Bolts kill the AI's Craw Wurm.

The full suite passes 14,661 tests plus one expected failure across
844 files. A fresh four-seat Practice game finishes in 133
seconds with zero stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,378 to 5,379 served
rows (Siege-Gang Lieutenant's "Those tokens gain haste"); its executable
buckets, the fixed top 1,000, the presets and the supplied corpus are
unchanged. The coin cards rank past 3,000: the top 5,000 goes from 4,068 to
4,071 executable buckets and from 8,214 to 8,220 served rows (The Gold
Saucer, Tavern Scoundrel, Krark, the Thumbless, Mirror March and Siege-Gang
Lieutenant); Okaun, Zndrsplt and the other coin cards above rank past 5,000.

Not yet served: Goblin Bomb's "you may flip a coin" (a choice ahead of the
flip, not asked yet), Goblin Archaeologist's targeted win, Ral, Monsoon
Mage's return transformed, Invert Polarity's control of a spell, Yusri's
chosen number of flips, Fiery Gambit's "choose to stop flipping", and the
heads-and-tails pairs (Two-Headed Giant). Krark's copy keeps the original's
targets: the choice of new ones is not offered yet.

This is the fourth cluster toward 0.61.0. Arbitrary valid Commander deck
support remains in progress.
