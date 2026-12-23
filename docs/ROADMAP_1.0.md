# Road to 1.0

Written 2026-12-22 against 0.100.2 (`f12e8f8`). It replaces the
cluster-by-cluster coverage plan as the route to 1.0.

## What 1.0 means

1.0 is the version after which a new Magic set needs no new rules code from
this project. Every line below must be measured, not judged.

| Promise | Test before 1.0 ships |
|---|---|
| New sets work | At least 95 of 100 random cards from the newest set play correctly in played scenarios, with no rules code written here |
| Games finish | 1,000 automated four-seat Commander games with no crash or stall |
| Nothing is lost | 200 forced kills during saving leave no damaged deck library or match |
| Players decide | Every choice the rules give a player goes to that seat, human or model |
| Bluffing survives | No prompt or log line shows a seat something it could not know |
| The AI claim is real | A published win rate for model seats against a non-model AI, with the method |
| Support marks are honest | A card shown as supported has passed a played scenario, not a text check |

## Where 0.100.2 stands

The audit produced 77 findings. A second pass confirmed 63, narrowed 13 and
could not settle one. No live model was called, so how well real models play
is still unmeasured.

**Strong:** combat damage, copying, priority and turn structure passed every
hard test tried. The home screen reaches a first game in five clicks. All
22,553 tests pass.

**Weak:**

- **New cards.** 48% of Star Trek cards are fully handled, and 60% of the
  whole card pool.
- **Correctness.** 102 of 137 deliberately hard interactions came out right.
  At least 7 of 90 randomly chosen "fully handled" cards play wrongly, and
  5 of 26 from Star Trek. Eight or more of the top 1,000 cards are wrong.
- **Silent mistakes.** An unknown condition inside a trigger is usually
  ignored, so the card does too much and still counts as handled.
- **Triggers.** 146 of 416 "when this enters" triggers and 32 of 55 "when
  this dies" triggers resolve without using the stack. Nobody can respond.
- **AI seats.** Models never choose blocks, mulligans or most choices that
  come up while something resolves.
- **Safety.** A failed read or a badly timed crash can erase saved decks.

## The main decision: whose rules engine

**Recommendation: run [Forge](https://github.com/Card-Forge/forge) underneath
as the rules engine, if it passes the trial in step 2.**

Why the current engine cannot carry the 1.0 promise:

- The last 13 clusters added about 36 fully handled cards each. 13,033 cards
  remain, which is about 360 clusters at that pace.
- About 2,500 new Commander cards came out in 2026. With roughly half handled
  on arrival, standing still takes about 35 clusters a year.
- The structural fix is large: triggers, continuous effects, replacement
  effects and costs all have to become data. Forge already works that way.

What Forge offers:

- Card files for all 294 Star Trek cards and for 12,991 of the 13,033 cards
  this engine does not fully handle. A file existing does not prove the card
  works.
- 112 separate player decisions behind one interface, including blocks,
  mulligans and searches.
- Active upkeep: 184 merged changes so far in December 2026.
- A browser client, merged on 2026-12-22, that exchanges messages with the
  engine over a WebSocket. That is a possible connection point, but brand new.
- A licence (GPL-3.0) that appears compatible with this project's
  AGPL-3.0-or-later. This is not legal advice.

What it costs:

- `Tabletop.jsx` has 148 engine imports and 177 lines that write game state
  directly. Moving the table over is most of the work.
- **Undo, Resume and Sandbox mode need new answers.** Forge's state dump is a
  developer tool, not a saved game. Step 2 tests Undo and Resume.
- A bundled Java runtime, a bigger download and more memory.
- About 115,000 lines of engine code would retire. Its tests and the
  137-interaction suite stay useful for checking the replacement.
- Other apps use Forge too, so rules stop being a selling point. The AI
  opponents, the table and Brew Night have to be.

## Steps

### 1. Safety release (0.101)

Needed whichever engine wins. Everything below is in 0.101.0. The AI
connections were tested only against stand-in servers.

- [x] Save to a temporary file, then swap it in, and keep a backup. Never
      treat a failed read as an empty library.
- [x] Give saves a version that is checked on load. Ask before replacing a
      match in progress.
- [x] Recover from an engine error by returning to the last good state,
      without running the code that failed.
- [x] In Practice Mode, say so when a card cannot be read, and do not take
      the mana.
- [x] Warn before a match which cards in each deck are not supported.
- [x] Stop sending every hand and library to the model that resolves unread
      cards, and stop copying its text into the public log.
- [x] Fix direct Anthropic connections, which send settings current models
      reject. Test OpenAI the same way. Make the connection test use the real
      game settings, and replace the two dead model ids.
- [x] Tell model seats who is attacking them, and never take lethal damage
      with useful blockers untapped.
- [x] Fix the 65 "enters tapped unless" lands, Fellwar Stone and Exotic
      Orchard.
- [x] In two-player games, choose the first player at random and skip that
      player's first draw.
- [x] Update Electron past 43.8.1 and turn on dependency alerts.

### 2. Forge trial

Built apart from the app, and stopped at the first gate that cannot be met.
Under way, with no result yet.

| Gate | Pass |
|---|---|
| Our seats can play | 100 four-seat Commander games from our deck lists, every decision answered by our code, at most 1 stall |
| Rules are better | At least 130 of the 137 hard interactions correct (102 today) |
| Cards really work | At least 95 of 100 random cards that this engine does not handle |
| Models fit | Every decision reaches the seat as a list of legal options, with only what that seat may see |
| It ships | Starts within 15 seconds and uses under 1.5 GB of memory on a normal laptop |
| Undo and Resume | A working method shown for each |

**If it fails,** keep this engine and accept a smaller promise: 1.0 names the
cards it cannot play before the match starts. The work is then, in order:
refuse any trigger that is not fully understood, put every trigger on the
stack, load cards from checked data files, and rebuild continuous and
replacement effects as data. Forge's card files become an answer key.

### 3. One way to ask a player

- [ ] The engine lists the legal options. A person, a model or the practice
      AI answers with an option number.
- [ ] Small adapters per provider use its own structured output, so a new
      model needs settings and no code.
- [ ] Put the unchanging part of the prompt first so providers can cache it,
      and give each seat a short memory of the game.
- [ ] Keep the poker-face rules as tests that block a release.
- [ ] Build the seat benchmark, and publish results by model.

### 4. Move the table

- [ ] The table draws what the engine reports and sends back choices. It no
      longer changes game state itself.
- [ ] Bring over matches, then Undo and Resume, then Brew Night's playtest,
      then Rule 0 and the custom commanders.
- [ ] Keep both engines selectable until the new one passes every test above,
      then remove the old one.

### 5. Ready for daily players

- [ ] Signed Windows installer and a macOS build.
- [ ] One-click OpenRouter sign-in, so nobody has to paste a key.
- [ ] Store keys in the system keychain.
- [ ] A report after each game: what the deck did, and what to change.
- [ ] Keyboard play and screen-reader labels at the table.
- [ ] Automated checks that open the packaged app and finish a game.
- [ ] A contributor guide, and short current docs in place of the session logs.

### 6. Prove it on a real set

- **Nauctis, 5 February 2027:** rehearsal. Measure it and publish the result.
- **Marvel: Darkhold Destiny, 9 April 2027:** first attempt at the 1.0 test.
  If it fails, the next set (Kamigawa: Titanbreach, 4 June) is the retry.
  The test does not get easier to meet a date.

## After 1.0

Three routine jobs remain, each as automatic as possible:

1. Take Forge's update for each set, run the full test suite, and release.
2. Refresh the model list, which should be downloaded and not built in.
3. Apply Electron and dependency security updates.

## Stop doing

- Coverage clusters and one-card text rules. They stay paused.
- Quoting "100% of the top 1,000". The check behind it cannot see a wrong
  result.
