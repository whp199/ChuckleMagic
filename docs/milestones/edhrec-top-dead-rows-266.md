# EDHREC cluster 266 — X burn, Electrodominance and four top-3,000 rows

Five top-3,000 cards whose main line did nothing, and one gap they shared:
- Electrodominance: "Electrodominance deals X damage to any target. You
  may cast a spell with mana value X or less from your hand without paying
  its mana cost.";
- Brainsurge: "Draw four cards, then put two cards from your hand on top of
  your library in any order.";
- Giver of Runes: "{T}: Another target creature you control gains
  protection from colorless or from the color of your choice until end of
  turn.";
- Mishra's Bauble: "{T}, Sacrifice this artifact: Look at the top card of
  target player's library. Draw a card at the beginning of the next turn's
  upkeep.";
- Thassa, Deep-Dwelling: "At the beginning of your end step, exile up to
  one other target creature you control, then return that card to the
  battlefield under your control."

**X damage to any target.** A spell dealing its own X to any target
(Blaze) could hit creatures but fizzled when aimed at a player. Its X is
now read off the cast, and the target is announced in the damage zone, so
faces and planeswalkers are reachable too.

**Electrodominance** deals that damage and then opens the hand's free-cast
window, capped at X. Its target is checked again as it resolves.

**Brainsurge** is Brainstorm's put-back with four cards drawn, served by
the same registry entry and the same human dialog.

**Giver of Runes**' "colorless or the color of your choice" offers
colorless as a sixth answer. Protection from colorless now keeps colorless
sources from targeting, blocking or damaging the creature. An engine seat picks
colorless when colorless sources are aimed at the creature or fill the
opponents' boards. "Another target creature you control gains …" is no
longer claimed (and refused) by the template for "creatures you control
gain …".

**Mishra's Bauble** shows its activator the top card in a view-only card
choice, never in the log, then schedules the upkeep draw
(`engine/peekTop.js`).

**Thassa, Deep-Dwelling** blinks another creature its controller controls
at the end step; it returns under that player's control. An engine seat
blinks its most valuable creature with an entry ability, or none
(`engine/blinkChoice.js`, shared with Sword of Hearth and Home). An
"up to one" trigger with no target chosen now resolves instead of falling
to the enactor.

**Validation.** 23 focused tests:
- the reads;
- Blaze at a player, and Electrodominance at a player at three engine
  seats, at a creature, and with a human offered only the spells that fit;
- Brainsurge at three engine seats, and a human's four-card put-back;
- Giver of Runes at three engine seats against an artifact board, its
  refusal of itself, and a human's six answers;
- Mishra's Bauble at three engine seats, and a human's private look;
- Thassa at three engine seats, blinking the Mulldrifter and not the Grizzly
  Bears.

The browser drive adds four flows:
- Electrodominance for 2 at the opponent casts the Grizzly Bears free;
- Giver of Runes gives the Bears protection from colorless;
- Mishra's Bauble shows the opponent's top card privately;
- Thassa blinks the Mulldrifter at the end step.

The full suite passes 14,333 tests plus one expected failure across 823
files. A fresh four-seat Practice game finishes in 207 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,687 to 2,691
executable buckets and from 5,287 to 5,292 served rows: Mishra's Bauble,
Thassa, Brainsurge, Giver of Runes and Electrodominance. The fixed top 1,000
is unchanged at 993/1,000 and 1,817/1,822.

Not yet served: Archdruid's Charm, Springheart Nantuko's landfall copy,
Opposition Agent's search lines, The Soul Stone's harness, Skyclave
Apparition, Time Wipe and Shark Typhoon's cycling.

This is the third cluster toward 0.57.0. Arbitrary valid Commander deck
support remains in progress.
