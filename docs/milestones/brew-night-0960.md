# 0.96.0 — Brew Night

A different kind of release from the rules clusters: a new mode. The app has
always played decks; it could not help you *make* one. Brew Night is a room
where you sit down with one to three of the planeswalkers, turn over some
packs for the fun of it, and build a Commander deck together under whatever
rules you fancy — a budget, a tribe, a twist — and then play it against the
people who helped.

It opens from a new **Brew Night** button at the top of the home screen. The
home screen, and everything about a match, is as it was.

## The one idea

**The deck is built from any card in the game.** The guests are dealt real
candidates from the whole Commander pool, you can search for anything
yourself, and you can bring a list you already have. **The packs are the fun
on the side** — the thrill of the pull with no money in it. Nothing is ever
limited to what you opened unless you set that rule by hand.

## Who's coming

Pick one, two or three guests from the roster — the seven built-in
planeswalkers or a persona of your own. Then choose how the night starts:

- **Deal us a brief** — three cards set the night's rules: a *boundary*
  (Pocket Change: nothing over a dollar; a fifty-dollar deck; one colour), a
  *theme* (fourteen tribes, twenty-odd strategies) and a *twist* (commons and
  uncommons, nothing from the thousand most-played cards, only cards the
  rules engine runs by itself, odd mana values only, every spell starts with
  S). Keep the parts you like and deal the rest again. The room checks that
  the brief can actually be built — how many commanders and cards fit — and
  deals a tight one again by itself. Shake on it, or skip it.
- **I already have an idea** — no rules to start with. Say what you want and
  add a rule whenever you fancy one.
- **Bring a list** — paste a decklist or take one off your Deck Box shelf.
  What fits is seated; what the format or the brief refuses waits on the
  Maybe board with the reason.

Up to three nights are kept (one in the browser), and the lobby offers to
pick each up where you left it.

## The rules of the night

A brief is a row of chips in the header, each with its live state — "$100
deck · about $43", "Zombies 9 / 25", "Commons and uncommons · 2 break it".
Click one to change its number or remove it; **+ rule** adds any of fourteen
kinds: a deck budget, a price per card, colours, banned names, particular
sets, a rarity cap, deep cuts only, engine-run cards only, a mana-value cap,
odd or even, a starting letter, a tribe, a theme, and "only what we opened".

Two kinds of rule are kept apart on purpose:

- **Commander's own rules** — legality, colour identity, one copy, a hundred
  cards — bind everybody and cannot be waived.
- **The brief's rules** bind your guests, and the filler, absolutely. They
  bind *you* only as far as you let them: a card that breaks one is shown
  struck through with the reason and an **Add anyway** button, and the room
  counts it as an exception from then on.

A guest never puts a card in your deck. They hold cards up; you take them or
pass.

## Packs, for the fun of it

A pack is a sealed pouch: tear it, the backs fan out, turn the cards one at a
time (click, or Space), and the room holds its breath before the last one.
When it is all face up the room says what it came to — "This pack: about
$39.87 · best pull: Maralen of the Mornsong, $30.93" — keeps a tally for the
night, and a card worth ten dollars or more gets a moment and a look from
everyone on the couch.

- **Legends pack** — five legends that fit the brief, to choose a commander from.
- **Brew pack** — fifteen cards for *this* deck: four on its theme, ramp,
  card draw, removal, a board wipe, a land, a way to win, a deep cut and a
  card that points somewhere.
- **A guest's pack** — the cards that guest would bring.
- **A set pack** — any booster set, as fourteen cards drawn from it.
- **Shelf pack** — from cards the app already has on this machine; it works
  with no network.

Packs are simulated: a random selection from card searches, with odds of the
app's own choosing. They are never rationed, and nothing is bought or won by
opening one — the prices are what the real cards sell for as singles, for
interest. With reduced motion a pack simply opens.

## Any card

The table has four tabs — **Packs**, **On the table** (the cards a guest was
just dealt to choose from), **Opened**, and **Any card**: your own search of
the whole pool, by a name or by words on the card, with quick chips for the
jobs a deck needs (ramp, card draw, removal, board wipes, lands, ways to
win), card types, and "can lead a deck". It looks inside the brief by
default; switch that off and it shows everything the format allows, with
the reason and **Add anyway** on whatever breaks a rule.

Every tile says what the room knows about the card around its picture —
never on it: rarity, an approximate price, how widely it is played, and a
mark only when the rules engine does not run the card by itself.

## The couch

Each guest has tastes — Liliana wants things that die usefully, Nissa wants
lands and big creatures, Chandra wants it to be on fire — and they are
*present* before they speak: every card turned, added or cut gets a look
from each of them at once, a nod or a wince and a mood, at no cost and with
no model involved. Then one of them answers in turn, with at most a muttered
aside from another, and holds cards up with the other guests' ticks and
crosses on them.

Say anything in the box at the bottom (`@Liliana` to ask one of them), or use
**What's missing?**, **Weirder**, **Cheaper** and **Surprise me**. A rule you
state in a sentence ("zombies, but cheap") comes back as a chip for you to
agree to; the room never sets one behind your back.

## The deck

The bench on the right is the deck as it grows: the commander (and a
Background beside one that takes it), the count, an approximate price
against the budget, how far off the beaten path it is, how much of it the
engine runs, and four lights — size, singleton, colours, legal — each of
which opens to plain sentences about what is wrong. Under them: the curve,
and a row for each job the deck has ("Ramp 4 / 10") that is also a button to
ask the table for exactly that.

**Fill basics** hands out the right basic lands. **Finish it for me** fills
the gaps from what is already on the table, by the script, inside the brief.
**Undo** steps back one card at a time.

## Last call

**Finish…** is the end of the night: each guest gives a verdict, they argue
over what to call it, and the room says plainly whether it is a legal
Commander deck and which of the night's rules were kept. **Save to Deck Box**
puts it on your shelf under its name, with a line about how it was built.
**Play it now — against us** saves it and sets the table: your deck in your
seat, tonight's guests in the other chairs.

## What it needs, and what it is honest about

- **No model is needed.** In Practice Mode the guests answer from a script —
  about a hundred lines each, in their own voices — and pick cards by the
  same tastes. It is the whole mode, not a demo.
- **With a model connected**, the guest who answers is asked once per thing
  you do (twice if they go looking for cards), never on a timer and never
  two at once. A table has sixty calls and a button for thirty more; a local
  model is never capped. The app deals the cards first and the guest
  chooses among them, so a card name a model invents has nowhere to land.
  A failure is said once, in the app's own words, and the scripted partner
  carries on.
- **Prices are approximate** — Scryfall's daily figures, shown with "about".
  A card with no price on record is "$?" and is left out of a total, not
  counted as nothing.
- **Unknown is not a pass.** A legality nobody could check is "unverified".
- **Card pictures are never touched** — no dimming, cropping or tinting.
  Everything the room says about a card is said beside it.
- Card searches go to Scryfall at its published pace, and wait when it asks
  them to. Once a commander is chosen the room may ask EDHREC what is
  commonly played beside it; the night carries on without an answer.

## Credit

The deck-building helpers follow the set of tools offered by the
[mtg-mcp](https://github.com/nathanmartins/mtg-mcp) project (MIT). None of
its code is included; the idea is theirs. See `NOTICE`.

## Not in this release

- Partner, Friends forever, Doctor's companion and companions. A commander
  with "Choose a Background" is supported.
- The guests' turns have been exercised with the scripted partner and with
  stand-in models, not yet against a live provider. If a model you connect
  behaves oddly at the table, the scripted partner takes over and the room
  says so; a debug log with the report helps.

## How it was checked

The full suite passes 21,548 tests plus one expected failure across 1,140
files. Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

- About two thousand of those tests are the mode's own: the gate and the
  reducer against a pool of 421 real cards, a whole night played headless
  from the brief to "Play it now", and the screen drawn to markup at three
  points of a night.
- `scripts/drive-hangout.mjs` plays a whole night through the real app, in
  Practice Mode, against the live Scryfall: every step a click or a key on
  the page, in all three themes, in a short window and a wide one, and with
  reduced motion — and fails on any console error.
- An adversarial review by four independent readers (the deck's truth, the
  screen as a program, trust, the model's turn) raised twenty findings; each
  was fixed with a test that fails without the fix.
- The packaged desktop build opens the room, opens a Legends pack against
  the live Scryfall, crowns a commander, and saves and resumes the night
  through its own file.
- Nothing in the rules engine changed: the coverage reports are the 0.95.0
  ones, card for card.

Also in this release: Scryfall retires the `normal` image name at the end of
the year, and the app now reads its replacement beside it, so cards fetched
after that keep their pictures.

## For developers

| Area | Where |
|---|---|
| The room and the one way it changes | `src/services/hangoutRoom.js`, `hangoutTypes.js` |
| The night itself: everything the screen calls | `src/services/hangoutController.js` |
| The gate (who may add what) and the brief's rules | `src/services/hangoutConstraints.js` |
| Deck arithmetic, legality lights, hand-off | `src/services/deckRules.js` |
| A guest's turn: prompt, reply, gate | `src/services/hangoutAi.js`, `hangoutTools.js` |
| Who speaks, and every guest's look | `src/services/hangoutDirector.js` |
| The scripted partner, the voices, the tastes | `hangoutPractice.js`, `hangoutLines.js`, `hangoutTaste.js` |
| Card search, roles and themes | `src/services/cardCatalogue.js`, `cardQuery.js` |
| Packs | `src/services/packCollation.js` |
| EDHREC, the engine-support index | `src/services/edhrec.js`, `engineSupport.js`, `scripts/build-engine-support.mjs` |
| Saved rooms | `src/services/hangoutStore.js`, `electron/main.cjs` |
| The screen | `src/components/hangout/` |
| A whole night, headless / in the browser | `src/services/__tests__/hangout-night.test.js`, `scripts/drive-hangout.mjs` |

The engine-support index (`src/data/engine-support.json`) is generated from a
coverage report and the card list it was made from, and must be rebuilt for a
release: `node scripts/build-engine-support.mjs <report.json> --cards <pool.json> --pool-date YYYY-MM-DD`.
