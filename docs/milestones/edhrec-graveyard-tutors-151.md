# EDHREC cluster 151 — graveyard tutors

The tutors that fill a graveyard, or split what they find between the hand
and the graveyard.

**The nonlegendary filter.** `parseSearchFilter` reads "nonlegendary" (a
negated supertype, read before "legendary" because it contains it) and both
matchers honour it — `matchesSearchFilter` for the engine seats and
librarySearchFilter.js for the human's picker. Unmarked Grave.

**The split searches.** `engine/splitSearch.js` (atom `splitSearch`,
`soleSplitSearch`), asked through the resolution-choice channel so any seat
can answer:
- the SEARCHER (the controller) picks from their library — "two cards" must
  find two if it can, "up to" and a typed search may find fewer (CR
  701.19b), "with different names" is enforced;
- the CHOOSER — the controller, or the targeted opponent — picks which found
  cards go to the printed zone, the rest to the other;
- the moves, the rider, the shuffle and the search record together.
Engine policy: the searcher takes its costliest legal cards; the chooser
sends the cheapest to the hand and the costliest to the graveyard (the
controller's reanimation-minded split and an opponent's denial read alike).
"Target opponent chooses" is the spell's player target, opponent-only at
cast (`compiledSpellTargetSpec`); a target that has left makes the spell
find nothing. Final Parting, Jarad's Orders, Intuition, Gifts Ungiven, and
Oriq Loremage (count one, all to the graveyard, and a +1/+1 counter when the
card was an instant or sorcery).

**The typed discard cost.** "Discard a creature card" (`{ kind: 'discard',
filter }`): the cost's candidates are the cards of that type and the check
counts them. Fauna Shaman — and Survival of the Fittest with it.

**Old Stickfingers.** "reveal cards from the top of your library until you
reveal X creature cards. Put all creature cards revealed this way into your
graveyard, then put the rest on the bottom of your library in a random
order" (`REVEAL_UNTIL_COUNT`): the creature cards move as cards do (a
library-to-graveyard watcher sees them), the other revealed cards go under
the ones never seen.

**Drive.** `scripts/drive-graveyard-tutors-151.mjs`: the human's Jarad's
Orders (two creature cards, the Bears to hand, the Dreadmaw to the
graveyard); Fauna Shaman's cost offering only the creature card; an engine
seat's Intuition aimed at the human, who picks the card that reaches that
seat's hand.

**Not done.** Lively Dirge's search mode (a spree mode), Underrealm Lich's
draw replacement, Hedge Shredder and Colossal Grave-Reaver's watchers.
