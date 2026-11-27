# 0.97.0 — Rule Zero

Brew Night could build any legal Commander deck. It could not build the deck
a table has agreed to bend the rules for — and that is a deck people really
build: a banned card everyone has said yes to, a planeswalker in the command
zone, a card that only exists in Arena, proxied. One such deck was the reason
for this release: a deck led by **Tasha, Unholy Archmage**, who is Arena-only,
not legal in Commander, and a planeswalker with no "can be your commander"
line. The room refused her three ways — it could not find her, would not add
her and would not crown her — and had it not, the home screen would have
seated the first legend in her ninety-nine in her place.

So Brew Night has **Rule 0**. Nothing about a match changed, and nothing in
the rules engine.

## The switch

Rule 0 is one switch, and it is yours: **+ rule → The table → Rule 0**. No
guest can throw it, no dealt brief includes it, and nothing you type or paste
turns it on by itself. The brief bar shows a **Rule 0** tag for as long as it
is on, with a count of the cards that are in by it.

With it on, two of Commander's own rules stop refusing and start *marking*:

- **The legal list.** A banned card, an Arena-only or digital-only card, a
  card from an Un-set, a card that is not legal yet — each can be added. The
  room says which it is, in words: "Rule 0 — an Arena-only card, not legal in
  Commander".
- **Who may lead.** Any card but a land can be crowned: a planeswalker with
  no commander line, a legendary artifact, a plain creature. (A land is
  played, not cast, and nothing plays one from the command zone.)

Everything the table was *not* asked about still holds for everybody: colour
identity, one copy of a card, a hundred cards, and a Background's own place
beside a commander that chooses one. The brief's rules still hold too — a
Rule 0 card over your budget still needs **Add anyway**.

Switch it off and the deck is held to the format again: a commander only
Rule 0 allowed steps down and the cards the format keeps out leave the
ninety-nine, each to the Maybe board with its reason. The switch says how
many cards that will be before you press it, the screen says so afterwards,
and one **Undo** brings the deck and the switch back together.

## Finding the cards

- With Rule 0 on, **Any card** searches every card in the game, not only the
  legal list. A new chip, **Outside the format**, shows only what Commander
  keeps out — about fourteen hundred cards, in your commander's colours once
  you have one. With **Can lead a deck** as well, it shows the leaders only
  Rule 0 allows: commanders the list keeps out, and planeswalkers with no
  commander line.
- With Rule 0 off, a search that comes back empty — or a barred card on a
  tile — says there is a way: **Switch on Rule 0**. That is how the player
  who types a card's name and finds nothing discovers the switch.
- While nobody leads, every card the room would crown has **Lead** on its
  tile, beside **Add** for a card the rules would not have let lead.

## Your guests

Guests are told when the table plays Rule 0, and what still holds. They may
*hold up* a card from outside the format — it is marked for them as it is for
you — and it is yours to take or pass, like any offer. They do not slip such
cards in among the staples: an ordinary deal stays on the legal list, and they
look outside it when you ask ("show me the banned ones", "any Arena-only
cards?") or when they ask the table for it themselves. **Finish it for me**
and **Fill basics** never add a card from outside the format.

With Rule 0 off, a guest's turn is what it was, to the byte. In Practice
Mode, talk to a guest about Rule 0 and it tells you whose switch it is and
where.

## An honest verdict

A deck with a banned card in it is not legal and not broken: it is legal once
your table agrees. The deck bench's **Legal** light has a third answer for
that — "2 by Rule 0" — and the finish dialog says what the deck is: *a Rule 0
deck, legal once your table agrees to these cards*, with each card and why.
**Copy the ask** hands you that as text to send the people you play with:

```
Rule 0 ask — Secret Santa
Commander: Tasha, Unholy Archmage — an Arena-only card, not legal in Commander; not a card the rules let lead.
Black Lotus — banned in Commander.
Everything else is a legal 100-card Commander deck.
```

A Rule 0 deck can be saved and played. The Deck Box line counts its Rule 0
cards.

## A list can say who leads it

Until now the app only ever guessed a deck's commander: the first card in the
list that the rules let lead. For a Rule 0 deck that guess is wrong, so a
list may now name its commander, in the three ways deck tools already write
it:

- a `*CMDR*` tag on the card's line;
- a bracketed category that is exactly `Commander` (as in
  `[Commander{top}]` — not `[Commander Staples]`);
- one or two cards under a `Commander` heading.

Brew Night writes the tag on a commander the rules would not have picked, and
no other deck's saved text changes by a character. The home screen, the Deck
Box and **Bring a list** all read it, so the deck seats the same commander
however it comes back — handed over by **Play it now**, picked off the shelf
next week, or pasted to a friend. In the commander picker such a card reads
"Tasha, Unholy Archmage — Rule 0". **Bring a list** has a toggle, *This list
needs Rule 0*, to open the room with the switch already on.

This reaches every list the app loads, not only Rule 0 ones: a list that
names its commander now gets that commander, where before it got the first
legend in list order. A land is never seated as a commander, whatever a list
says, and a Background named beside a commander stands beside it.

## What it is honest about

- **The rules engine does not run every card.** Tasha can be cast from the
  command zone, enters with her loyalty, and returns to the command zone like
  any commander — but her three loyalty abilities are not ones the engine
  resolves by itself yet. Cards from outside the format are mostly not in the
  engine's measured pool, and say "not measured".
- **An Arena card has no price.** It shows "$?", is left out of the deck's
  total, and cannot be checked against a price rule: you may add it, a guest
  may not offer it under one.
- **Sentences got more exact with Rule 0 off as well.** A card the format
  refuses now says why where Scryfall knows — "an Arena-only card", "an
  Un-set or novelty card" — instead of only "not legal in Commander".
- **Going back a version.** A Rule 0 deck's saved text carries `*CMDR*`,
  which 0.96.0 and earlier do not read: they would ask you to fix that name.
  Ordinary decks are unaffected.
- **Partners** are still not supported — a commander and a Background are.

## How it was checked

The full suite passes 21,771 tests plus one expected failure across 1,143
files. Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

- Every part of the change was read against a map of all the places the room
  enforced Commander's rules (about two hundred), built before a line was
  written; and reviewed afterwards by five reviewers with different lenses,
  each finding checked by a sceptic. Twenty-five were confirmed (a few of
  them one fault seen through two lenses) and fixed, nearly all with a test
  of their own — among them a category like "Commander Staples" being read
  as naming the commander, Undo switching Rule 0 on by itself, and "no
  banned cards please" being heard as a request for banned cards. Two were
  choices rather than faults, and are said above: the more exact sentences,
  and going back a version.
- `scripts/drive-rule0.mjs` plays the night this was built for through the
  real app, in Practice Mode against the live Scryfall: Tasha is not found;
  the search offers the switch; she is found, marked and crowned; a card from
  outside the format is added; the deck is finished to a hundred with the
  filler staying on the legal list; the finish dialog gives its verdict and
  the ask; **Play it now** seats her on the home screen ahead of the other
  legends in her deck; a match starts with her in the command zone. Then a
  list that names her is brought in, Rule 0 is switched off and back by Undo.
  The page's console stays free of errors.
- `scripts/drive-hangout.mjs`, the whole-night drive from 0.96.0, still
  passes unchanged: with Rule 0 off the night is the night it was.
- The packaged build opens Brew Night, switches Rule 0 on and shows its tag,
  and saves and resumes the night through its own file.
- Nothing in the rules engine changed: the coverage reports are the 0.95.0
  ones, card for card.

## For developers

| Area | Where |
|---|---|
| The switch, and what it waives in the gate (`ruleZeroOn`, `outsideFormat`, `outsideNotes`, `ruleZeroCards`, `admitCard`'s `rule0` and `waivable`) | `src/services/hangoutConstraints.js` |
| The third verdict, the ask, the commander tag in saved text | `src/services/deckRules.js` |
| The `ruleZero` action, switching off, Undo | `src/services/hangoutRoom.js` |
| `setRuleZero`, the wider search, a list that names its commander | `src/services/hangoutController.js` |
| Where a search looks: the `pool` option, chosen by the caller and never by an ask | `src/services/cardQuery.js` |
| What a guest is told and dealt | `src/services/hangoutAi.js`, `hangoutTools.js`, `hangoutDirector.js`, `hangoutPractice.js` |
| A list that names its commander | `src/services/decklist.js`, `deckImport.js`, `deckLibrary.js` |
| The screens | `src/components/hangout/` (`cardActions.js`, `BriefBar.jsx`, `SearchView.jsx`, `DeckBench.jsx`, `FinishDialog.jsx`, `Lobby.jsx`) |
| The home screen's commander picker | `src/components/HomeScreen.jsx`, `SeatCard.jsx` |
| The night it was built for, in the browser | `scripts/drive-rule0.mjs` |

Which cards are in by Rule 0 is never stored: it is read off the deck, so a
save, a sweep and an undo cannot disagree with it.
