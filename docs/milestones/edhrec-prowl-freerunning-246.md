# EDHREC cluster 246 — prowl and freerunning

Twenty-two Commander-legal cards print one of two alternative costs that
open after combat damage:
- prowl (10 cards), "You may cast this for its prowl cost if you dealt
  combat damage to a player this turn with a Rogue";
- freerunning (12 cards), "… with an Assassin or commander".

A prowl card's own creature types name the dealer it needs (Enigma Thief:
a Sphinx or Rogue). Neither line was read, and on 16 of the cards the
unread line kept everything else from compiling. Notorious Throng, Eagle
Vision, Chain Assassination, Distract the Guards and the rest did nothing
in Practice Mode.

- **The ledger.** The turn's record of combat damage to players now says,
  for each hit, who controlled the source and what it was as it dealt the
  damage: its creature types (a changeling is every type) and whether it
  was a commander. Scenarios seed the same facts.
- **The choice.** While the condition holds, the cast asks "Prowl
  {2}{U}" (or "Freerunning {1}{U}") against the full cost, as warp and
  dash do. Model seats name `prowled: true` or `freerunning: true`, and the
  validator refuses either when the turn's damage does not allow it. The
  practice AI takes the cheaper cost when it can.
- **The riders.** The cast is stamped, and the permanent it becomes keeps
  the stamp for its entry:
  - Latchkey Faerie's "if its prowl cost was paid, draw a card";
  - Morsel Theft's card;
  - Notorious Throng's extra turn, after the tokens it makes.

  A condition read off the cast's own stamp is now decided as the spell
  resolves, even after a token is made (it used to be re-read live, after
  the spell had left the stack).

The cards' own sentences now run:
- Notorious Throng makes a Faerie Rogue for each point of damage dealt to
  its controller's opponents this turn;
- Chain Assassination draws when another creature already died this turn;
- Overpowering Attack untaps the creatures that attacked and, in a main
  phase, adds a combat and a main phase;
- Viewpoint Synchronization puts two basic lands onto the battlefield
  tapped and the third into the hand (the split search gained the
  battlefield);
- Auntie's Snitch returns from the graveyard when a Goblin or Rogue its
  owner controls deals combat damage to a player. "A Goblin or Rogue" now
  watches either type; it used to require both.

**Validation.** 12 focused tests:
- the reads, and the ledger written by real combat damage (a Rogue, and
  Ezio as an Assassin commander);
- a changeling and a non-commander Assassin;
- Latchkey Faerie at three engine seats, prowled and not;
- the validator's refusal and the stamps leaving with the spell;
- Notorious Throng's tokens and extra turn;
- Chain Assassination, Overpowering Attack and Viewpoint Synchronization;
- Auntie's Snitch from the graveyard;
- the practice AI's freerunning.

The browser drive loads a Faerie Miscreant that hit AI2 this turn and casts
Latchkey Faerie in the second main phase. It chooses "Prowl {2}{U}" in the
cast dialog, pays with three lands, and the Faerie draws a card as it
enters. The full suite passes 14,102 tests plus one expected failure across
803 files. A fresh four-seat Practice game finishes in 185 seconds with
zero stalls or validator refusals.

Three reading fixes came out of the coverage check. A triggered ability
whose rider pays for other spells "rather than pay its mana cost" (Gwenom,
Remorseless) was filed as a way to cast the card; it is read as the trigger
it is, and not yet served. The coverage report counts a card whose only
other line is a way to cast it as executing (Brotherhood Ambushers, a
vanilla 6/3 with freerunning). A trigger that returns its card from the
graveyard is now measured from the graveyard, where it listens.

Coverage has no regressions: the top 3,000 goes from 2,666 to 2,667
executable buckets (Overpowering Attack) and from 5,264 to 5,265 of 5,911
served rows. Measured on the 22 cards, 16 execute (4 before); with the
keyword lines read as casting costs, the served rows went from 13 of 48 to
20 of 26.

Not yet served:
- Enigma Thief's bounce of one permanent per opponent;
- Earwig Squad's and Knowledge Exploitation's searches of an opponent's
  library;
- Noggin Whack's reveal-three, Petty Larceny's face-down theft and
  Monastery Raid's {X} freerunning;
- Escape Detection's freerunning, which returns a blue creature instead of
  mana (the card is cast for its mana cost).

This is the third cluster toward 0.53.0. Arbitrary valid Commander deck
support remains in progress.
