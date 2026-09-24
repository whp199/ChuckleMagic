# EDHREC cluster 144 — intervening conditions

"At the beginning of each end step, if you gained 3 or more life this turn,
draw a card." A trigger with an intervening "if" triggers only when its
condition holds, and does nothing if the condition no longer holds as it
resolves (CR 603.4). The Gaffer, Resplendent Angel, Valkyrie Harbinger,
Y'shtola, Night's Blessed, Bennie Bracks, Felidar Sovereign, Triskaidekaphile,
Simic Ascendancy, Queen Marchesa, Keeper of the Accord, Ghirapur Orrery,
Oversold Cemetery, Agent of Treachery, Pyrohemia, Kederekt Parasite,
Runaway Steam-Kin, Angel of Destiny, Cosmos Elixir and Roiling Vortex.

## The conditions

One reader (`engine/boardTriggerConditions.js`) splits the condition off its
effect, with its number, and asks it of the state the trackers keep — the
same trackers the rest of the engine reads:

- this turn: you gained life (or N or more), a player or an opponent lost N
  or more, you created a token, you attacked;
- your numbers: N or more life, at least N life more than your starting life
  total (each seat's opening life, now recorded at game start), exactly N
  cards in hand, N or more creature cards in your graveyard, N or more
  permanents you control but don't own, a permanent of a colour;
- the table: an opponent is the monarch, an opponent controls N or more
  creatures, no creature is on the battlefield, "that player" (the player
  whose step or draw it is) controls more creatures than you or has no cards
  in hand;
- the source: N or more (or fewer than N) counters of a kind on it.

A condition with a number the reader cannot read is not taken.

## When it is asked

The condition is asked when the event happens and again as the trigger
resolves. A trigger whose condition is false does not trigger at all: no
effect, and no item handed to the enactor. The phase triggers already worked
this way; the other events do now too (Runaway Steam-Kin at three counters
had stacked a trigger that then did nothing).

## Also

- "Each player this creature attacked this turn loses the game" (Angel of
  Destiny): the players it attacked, a planeswalker's controller not among
  them (a new per-creature record, `attackedPlayersThisTurn`).
- "If no mana was spent to cast that spell" (Roiling Vortex), the same
  condition as Boromir's "to cast it".
- "That player draws N cards": the player whose event it is (Ghirapur
  Orrery; also Horn of Greed's land player and Forced Fruition's caster).
- "Draw a card if your life total is greater than your starting life total.
  Otherwise, you gain 2 life." (Cosmos Elixir): one condition, two branches.

## The three seats

- The human is asked a "may" with "that player" read as the event's player
  (Kederekt Parasite hits the opponent who drew), and a "may … deal N damage
  to any target" offers "Deal no damage".
- The practice seat takes those mays, and declines an any-target "may" whose
  only targets are its own.
- A model reads the conditions from the rules text; the engine asks them.

## Not done

- Ocelot Pride's city's-blessing copies, Witch of the Moors' two-part effect,
  Alesha's return (mana value up to its power), Defense of the Heart's search
  and Proft's Eidetic Memory's "minus one": the condition is read, the effect
  is not, and the audit does not credit them.
- Jadar (decayed is not enforced) and The Chain Veil (no per-seat record of
  loyalty activations).
- Valakut's "at least five other Mountains": lands a search puts onto the
  battlefield enter one at a time, so Mountains entering together would be
  undercounted — simultaneous entry for searches first.
- The Courts' "If you're the monarch, … instead".

## The review

Two reviewers (the engine and the audit; the seats and the live paths)
found:

- a read condition beside an unread effect resolving as a silent no-op
  instead of reaching the enactor (Witch of the Moors, Ocelot Pride), and the
  audit crediting such triggers;
- the damage template reading "If the player is your opponent and has four
  or more cards in hand, … deals 2 damage" as unconditional (Fevered Visions)
  — the same fault had given Roiling Vortex 5 damage on every spell, Grab
  the Prize its damage whatever was discarded and Reckless Handling its
  damage whatever the random discard was;
- Valakut undercounting Mountains that enter together (withdrawn above);
- Angel of Destiny taking a planeswalker's controller for a player it
  attacked;
- the practice seat aiming an optional any-target at its own creature, the
  may's "that player" read on events whose player is not the one meant (the
  human's question now names the player), and a saved scenario losing the
  starting life totals and the turn's life gained, tokens created and
  attackers — the very tallies these conditions read.

All are fixed with tests. Valakut turned out not to trigger at all, before
this change as after it: the entry observer's text match drops any clause
naming a land; it waits on simultaneous entry and that observer.

## Validation

The live top 3,000 reads 2,418/3,000 and 4,780/5,935: twelve cards and
twenty rows gained, three rows (two cards) honestly demoted — Claim Jumper's
"repeat this process once" was credited only because its condition made the
trigger use the stack, and Grab the Prize's and Reckless Handling's damage
ignored their conditions. The
fixed top 1,000 (977/1,000, 1,783/1,825), the supplied corpus and the presets
are unchanged. Three scenes were driven through the table
(`scripts/drive-conditions-144.mjs`): Queen Marchesa's Assassin while the AI
was the monarch, Kederekt Parasite pinging the AI as it drew, and Felidar
Sovereign winning at the human's upkeep. An earlier Valakut scene found the
human's may losing "that player" and no way out of an optional any-target
damage. 12,362 passing tests plus one expected failure across 669 files.
Four-seat Practice pods passed in 111 s, 134 s and 99 s, and once more after
the review fixes, with no stalls, refusals or fallbacks.
