# EDHREC cluster 270 — "When you next cast", named saga chapters, and Delay

Four top-3,000 cards whose rows did not parse:
- Sword of Wealth and Power: "Whenever equipped creature deals combat
  damage to a player, create a Treasure token. When you next cast an instant
  or sorcery spell this turn, copy that spell. You may choose new targets
  for the copy.";
- Thunderclap Drake: "{2}{U}, Sacrifice this creature: When you next cast
  an instant or sorcery spell this turn, copy it for each time you've cast
  your commander from the command zone this game. You may choose new
  targets for the copies.";
- Summon: Fenrir, a Saga whose chapters have names: "II — Heavenward Howl —
  When you next cast a creature spell this turn, that creature enters with
  an additional +1/+1 counter on it." and "III — Ecliptic Growl — Draw a
  card if you control the creature with the greatest power or tied for the
  greatest power.";
- Delay: "Counter target spell. If the spell is countered this way, exile
  it with three time counters on it instead of putting it into its owner's
  graveyard. If it doesn't have suspend, it gains suspend."

**When you next cast** (`engine/nextCast.js`). The ability leaves a
one-shot record for its controller and the current turn. The next matching
spell that player casts uses it up as it goes on the stack; a record from an
earlier turn is dropped unused. A copy record puts a copy trigger above the
spell, resolved like replicate's: the human picks each copy's targets, and
an engine seat aims each copy itself, at an object no other spell is aimed
at first. Thunderclap Drake's count is the number of times its controller
has cast a commander from the command zone this game, read off the
commander tax; with none, there is no copy. Fenrir's counter record marks
the creature spell, which enters with the extra +1/+1 counter.

**Named saga chapters.** A chapter's name between dashes ("II — Heavenward
Howl — …") is dropped before the chapter is read, so all three of Fenrir's
chapters parse. "If you control the creature with the greatest power or
tied for the greatest power" is a condition now.

**Delay** exiles the spell it counters with three time counters, and the
card gains suspend if it lacks it, so it ticks down at its owner's upkeeps
like any suspended card.

**Validation.** 14 focused tests:
- the reads;
- Sword of Wealth and Power at three engine seats (the Treasure, the next
  Lightning Bolt copied, the second not), and a record from an earlier turn
  copying nothing;
- Thunderclap Drake at three engine seats: two commander casts make two
  copies, and with none there is no copy;
- Summon: Fenrir at three engine seats: the extra counter, and chapter
  III's draw only with the greatest power;
- Delay at three engine seats, then the owner's upkeep removing a time
  counter.

The browser drive `scripts/drive-keywords-269-273.mjs` adds two flows:
- Sword of Wealth and Power's Treasure, then the copied Lightning Bolt with
  the human aiming the copy at the opponent's Llanowar Elves;
- Delay countering the opponent's Divination into exile with three time
  counters and suspend.

The full suite passes 14,391 tests plus one expected failure across 827
files. A fresh four-seat Practice game finishes in 86 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,696 to 2,697
executable buckets (Delay) and from 5,303 to 5,309 served rows: Summon:
Fenrir's two named chapters, Thunderclap Drake, Delay, Sword of Wealth and
Power's trigger, and Summon: Primal Odin's chapter III, whose name hid a line
that already parsed. The fixed top 1,000, the presets and the supplied
corpus are unchanged.

Not yet served: Sword of Wealth and Power's protection from instants and
from sorceries (protection from a card type), and the instants Galvanic
Iteration and Twinferno, whose "When you next cast …" is still read as a
trigger of the spell itself rather than as its effect.

This is the second cluster toward 0.58.0. Arbitrary valid Commander deck
support remains in progress.
