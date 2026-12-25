# Road to 1.0

Written 2026-12-22 against 0.100.2 (`f12e8f8`). It replaces the
cluster-by-cluster coverage plan as the route to 1.0. Changed on 2026-12-23,
when the Forge trial failed and the 1.0 promise became smaller, and for 0.102,
when nearly every supported card was compared with Forge.

## What 1.0 means

1.0 is the version after which a card either plays correctly or is named
before the match as one this app cannot play. Every line below must be
measured, not judged.

The first plan promised more: that a new Magic set would need no new rules
code here. That depended on the Forge trial (step 2), which failed.

| Promise | Test before 1.0 ships |
|---|---|
| Support marks are honest | At least 95 of 100 random cards marked as supported play correctly in played scenarios |
| New sets do no harm | Of 100 random cards from the newest set, at most 5 play wrongly without being named before the match |
| Games finish | 1,000 automated four-seat Commander games with no crash or stall |
| Nothing is lost | 200 forced kills during saving leave no damaged deck library or match |
| Players decide | Every choice the rules give a player goes to that seat, human or model |
| Bluffing survives | No prompt or log line shows a seat something it could not know |
| The AI claim is real | A published win rate for model seats against a non-model AI, with the method |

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

**Decision: keep this engine.** The plan was to run
[Forge](https://github.com/Card-Forge/forge) underneath if it passed the trial
in step 2. It did not, by marks set before the trial began.

What the trial showed in Forge's favour, and what we give up:

- 136 of 137 hard interactions correct, against 102 here.
- 96 of 100 random cards that this engine does not handle.
- Card files for almost every card, and 184 merged changes in December 2026
  by the 22nd.

What it showed against:

- 5 of 300 saved matches could not be resumed to their end.
- Late matches took 17 to 59 seconds to resume on a fast desktop.
- On boards of over 500 permanents, a failed play or a small Undo left the
  table silent for 28 to 45 seconds.
- App and engine together peaked at 1,442 MB of the 1,536 MB allowed, with
  graphics acceleration off. On a laptop with integrated graphics, several
  hundred MB of graphics memory come on top.
- Moving the table to it, which is most of the work, would still lie ahead.

What keeping this engine means:

- 13,033 cards are not fully handled, and about 2,500 new Commander cards came
  out in 2026. This project cannot catch up card by card, so it has to say
  plainly which cards it cannot play.
- The structural fix is still needed: triggers, continuous effects,
  replacement effects and costs have to become data.
- **Forge becomes the answer key.** Playing the same scenario in both engines
  shows where this one is wrong. The trial's test bench already does Forge's
  half. It stays a developer tool and does not ship with the app.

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

Finished on 2026-12-23. **Result: failed.** It was built apart from the app.
The last build was checked with 300 new games and the same marks as before.

| Gate | Pass | Result |
|---|---|---|
| Our seats can play | 100 four-seat Commander games from our deck lists, every decision answered by our code, at most 1 stall | **Failed.** Three games ran past 60 turns in the first set of 100, none in the second and one in the third. No crash, and no 60 seconds without progress |
| Rules are better | At least 130 of the 137 hard interactions correct (102 today) | Passed: 136 |
| Cards really work | At least 95 of 100 random cards that this engine does not handle | Passed: 96 |
| Models fit | Every decision reaches the seat as a list of legal options, with only what that seat may see | Passed. No leak found. Two plays that could not be paid for were offered, marked as unsure |
| It ships | Starts within 15 seconds and uses under 1.5 GB of memory on a normal laptop | Not shown. It starts in about 2 seconds. Memory stays under the mark only with two app changes that are not released, and it was measured on a desktop with graphics acceleration off |
| Undo and Resume | A working method shown for each | **Failed.** 5 of 300 saves could not be resumed. In one of those games, a far Undo ended the match |

The cause of the Resume fault is known: a shortcut added in the last build.
Without it all five saves resumed, but that build was never tested as a whole.
The long games were slow and not stuck. At the measured rate of 1.3 per 100, a
set of 100 passes or fails partly by luck. The marks were fixed beforehand, so
neither point changes the result.

### 3. One way to ask a player

- [ ] The engine lists the legal options. A person, a model or the practice
      AI answers with an option number.
- [ ] Small adapters per provider use its own structured output, so a new
      model needs settings and no code.
- [ ] Put the unchanging part of the prompt first so providers can cache it,
      and give each seat a short memory of the game.
- [ ] Keep the poker-face rules as tests that block a release.
- [ ] Build the seat benchmark, and publish results by model.

### 4. Make the engine honest

In this order:

- [x] Compare with Forge: play the same scenarios in both engines, and treat
      every difference as a suspect. Done for 0.102, see below.
- [x] Refuse any trigger that is not fully understood, and name the card. The
      home screen lists the card, and the table offers its trigger by hand.
- [ ] Put every trigger on the stack, so that players can respond.
- [ ] Load cards from checked data files instead of reading their text.
- [ ] Rebuild continuous and replacement effects as data.
- [ ] The table draws what the engine reports and sends back choices. It no
      longer changes game state itself.

**What the comparison showed.** Both engines played about 165,500 short
situations, built from the printed text of 19,402 cards. 0.101.0 called all but
80 of them fully supported. Another 207 have no situation both engines can play.
Where the results differed, the card text decided. Forge is wrong now and then
too.

| | 0.101.0 | 0.102 |
|---|---|---|
| Cards that played differently than printed | 2,658 | 31 |
| … and that the home screen calls fully supported | 2,650 | 0 |
| Cards fully supported, of 32,642 | 19,524 | 19,831 |

608 cards became fully supported and 301 no longer are. Most of those 301
played wrongly before without a word.

The table shows the computer's seat. From a person's seat, 62 cards differed.
The home screen lists 29 of them. The other 33 were checked one by one, and
they play as printed: a computer opponent had made its own choice, a window
allowed picking nothing, or Forge left the printed text.

What it does not show: each card was played nearly alone, with mana for
everything. Prices were compared separately. Combinations of cards and whole
games were played too, but only in samples. In a check with known faults, about
one subtle fault in six went unnoticed.

### 5. Ready for daily players

- [x] Lower the app's memory. Two changes in 0.102 cut the peak of a four-seat
      match by 246 to 537 MB.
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

1. For each set, measure which cards play correctly, name the ones that do
   not, and release.
2. Refresh the model list, which should be downloaded and not built in.
3. Apply Electron and dependency security updates.

## Stop doing

- Coverage clusters and one-card text rules. They stay paused.
- Quoting "100% of the top 1,000". The check behind it cannot see a wrong
  result.
