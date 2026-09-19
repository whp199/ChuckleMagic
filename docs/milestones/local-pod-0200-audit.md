# 0.20.0 local four-player game audit

Reviewed the rolling 4,000-event capture saved on 2026-09-19. It contains
2,313 game-log events, 1,087 priority events, 554 state snapshots, 22 AI
requests, 11 responses and 11 errors. The capture ends with the human winning
on turn 10 at 7 life. The saved outcome is evidence of reaching game over,
not evidence that every preceding effect resolved correctly.

## Confirmed issues and fixes

| Finding | Evidence in the supplied capture | Change |
|---|---|---|
| Local inference frequently hit the request deadline | Ten of 21 actor calls and the one enactor call failed at roughly 60 seconds. Successful replies took about 8–56 seconds; main-phase planning was the difficult case. | Custom/OpenAI-compatible backends receive 180 seconds by default. The selected budget is logged. The deadline and abandoned-match cancellation remain active until the response body is read. Hosted-provider defaults stay at 60 seconds. |
| Cyberdrive Awakener entered without its artifact animation | Its turn-10 ETB reached the enactor, timed out at entry 3932, fell back at 3933, and was removed at 3934. | The compiler emits the noncreature-artifact animation directly. All live controlled noncreature artifacts become 4/4 artifact creatures until cleanup; counters, summoning sickness and the separate flying grant still apply. |
| The Valeyard did not repeat villainous choices | End steps after its arrival still recorded one Eggman choice per opponent. | Each affected opponent completes every repeated choice before the next opponent begins. Eggman's initial draw occurs once. Human option/discard/put decisions survive capture and Resume. The separate voting ability remains unserved. |
| Golbez silently dropped its life-loss rider and chose its target too late | The turn-9 end step returned Thought Monitor with well over eight artifacts, without the corresponding 2-life loss. Earlier empty-graveyard triggers reached resolution despite having no legal required target. | The graveyard target is announced before priority. The four-artifact condition is checked at trigger and resolution; the eight-artifact rider reads the returned card's power and drains each live opponent. A removed/replaced target cannot be repicked. |
| Old game history crowded the rolling capture | A table remount re-recorded earlier game lines around entry 2369 onward. | The recorder retains its history cursor across remounts, appends only new lines, and explicitly marks rewinds. Legitimate repeated identical actions remain separate entries. |

The validator's dropped futile mana tap was correct enforcement, not another
card-resolution failure. Replayed history was not counted as additional game
actions or extra model requests.

The Valeyard sequencing follows the [official Doctor Who release notes](https://magic.wizards.com/en/news/feature/magic-the-gathering-doctor-who-release-notes)
and the villainous-choice rules in the [Comprehensive Rules](https://magic.wizards.com/en/rules).
Actual card text was checked against Scryfall. The raw capture and deck lists
remain outside tracked documentation.

## Verification and limits

Regression tests cover four-seat execution, optional human choices, source and
target changes, saved choices and cleanup. Ten real-browser scenarios cover
Consultation, Pact, Resonator, Cyberdrive, improvise, Eggman with The Valeyard,
Oracle, Vesuva, Mockingbird and Golbez. All ten pass. The local timeout tests
include an 80-second reply, a 180-second timeout, early response headers, and
cancellation after abandoning a match.

These tests do not rerun the original LM Studio game or prove that a particular
local model finishes every prompt within 180 seconds. No claim of complete
Commander support follows from the game reaching its recorded outcome.

A fresh four-seat Practice pod reached game over on turn 12 in 94 seconds,
with zero stalls and zero validator refusals. The browser run used the final
source for this checkpoint, without a hot reload during the match.
