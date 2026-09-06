# Commander mechanics: coverage and playtest evidence

Unreleased work after 0.10.1, checked 2026-09-06. Four-player infrastructure
is shipped; Commander card coverage is still incomplete. This document is
the mechanics backlog and the record of the Mana Drain playtest fix.

## What the reported game showed

The supplied capture retains 4,000 events, starting partway through the game.
At entries 1505–1554, Liliana (`ai3`) casts Terror of the Peaks and Jace
(`ai2`) responds with Mana Drain. Both spells remain on the stack. The
enactor request at entry 1535 incorrectly describes Drain's target as absent:
the target is a **stack object ID**, but the prompt only searches card IDs.
The model follows that false premise, declares a fizzle, and Terror resolves.

Two fixes address this:

- Mana Drain now resolves deterministically from its complete Oracle text.
  Countering captures the targeted spell's mana value and schedules its
  controller's next main-phase trigger. The trigger goes on the stack and
  adds the captured colorless mana when it resolves. The game log names the
  target, recipient, amount and timing.
- The enactor prompt accepts both stack and card IDs, names the target's
  actual controller, and shows the live stack. It no longer tells the model
  a legal stack target has disappeared merely because the IDs differ.

Regression coverage includes all four seat views, legacy two-player games,
main 2 in the same turn, waiting through opponents' main phases, X in costs,
alternative/additional costs, zero mana value, multiple delayed triggers,
uncounterable spells, missing targets, abilities being illegal spell targets,
countering Drain or its delayed trigger, elimination and save/restore.

The browser drive of `scenarios/mana-drain-pod.json` confirmed Terror in
Liliana's graveyard, no Terror on her battlefield, and five colorless mana
added for Jace at his next main phase. No AI judge call or validator refusal.

Captures now retain both stack IDs, multi-target IDs, pending delayed mana,
and the enactor's seat/persona. This closes a visibility gap in the supplied
capture, whose enactor entries all had null seat/persona.

## Measured coverage

These are **the repository's cached Scryfall/EDHREC corpus and rankings**,
not a freshly fetched popularity ranking. Counts come from
`scripts/coverage-report.mjs`; per-card diffs were checked with
`scripts/coverage-diff.mjs`.

| Corpus | Before: executable cards | After: executable cards | Before → after: served abilities |
| --- | ---: | ---: | ---: |
| Cached top 1,000 | 736 / 1,000 | 737 / 1,000 | 1,319 → 1,320 / 1,781 |
| Seven shipped decks, summed unique cards per deck | 427 / 553 | 427 / 553 | 766 → 766 / 1,015 |
| Four private playtest decks, merged unique cards | 270 / 310 | 271 / 310 | 471 → 472 / 577 |

No card or ability regressions in any comparison. Mana Drain is the one
new executable card and ability. The top-1,000 per-ability report has 624
cards with every reported ability served and 185 with some abilities served.
The card-level executable bucket uses its own criteria: **737 is not a claim
that 737 cards implement every printed clause or interaction**. A parser
report also cannot prove a correct four-seat game; behavior tests and driven
games are separate gates.

The private `deck-playtest.txt` comparison was completed after the owner
approved fetching uncached front-face card names from Scryfall. Its baseline
was regenerated from the unchanged HEAD in a temporary checkout; only Mana
Drain changed at both the card and ability levels.

## Priorities for the next mechanics passes

First add whole effects and four-seat behavior tests for popular families.
Avoid increasing coverage by dropping the unsupported half of a card.

| Priority | Family | Evidence / representative gaps |
| --- | --- | --- |
| 1 | Retargeting and counterspell riders | Deflecting Swat (#70) is refused. Mana Drain (#112) is fixed here. Force of Negation (#260) is refused; its exile rider needs correct stack disposal. Check targeted copies independently of originals. |
| 2 | Resource engines and choices | Black Market Connections (#126), Chrome Mox (#143), Sensei's Divining Top (#222), Sylvan Library (#254), Bloom Tender (#255), Mana Geyser (#290). These need actual choices, costs, timing and multiplayer counts, not name-specific free resources. |
| 3 | Token, ETB and death engines | Mirkwood Bats (#223), Orcish Bowmasters (#252), Academy Manufactor (#257), Panharmonicon (#258). Verify token creation versus token sacrifice, trigger doubling, draw exceptions and replacement ordering. |
| 4 | Turn and response restrictions | Rhythm of the Wild (#211), Grand Abolisher (#245), Seedborn Muse (#280). Verify restrictions on each opponent and correct untap timing, plus interaction with response windows. |
| 5 | Multiplayer rules beyond seating | Monarch, goad, initiative/dungeons and poison/infect remain open in PROJECT_STATE. Each needs per-seat state, appropriate decisions, elimination cleanup and visible UI. Partner/two-commander decks also require more than today's single commander slot. |
| 6 | Remaining cast/copy/zone families | Cascade, demonstrate, replicate, adventure and transform remain explicit backlog items. The supplied game sent Brass's Tunnel-Grinder's end-step trigger to the judge five times; transform is still unsupported. |

Existing coverage is useful: Rhystic Study and Smothering Tithe have registry
servers; Cyclonic Rift, Swan Song and An Offer You Can't Refuse have compiled
spell servers; Teferi's Protection and The One Ring have **all reported
abilities served** in this snapshot. Some older handoff paragraphs still list
their protection lines as dead; use the current report and tests before
starting another implementation. This does not certify every interaction.

## Reviewing the next playtest

```bash
npm run debug-report -- /path/to/debug.json --md /path/to/playtest.md
node scripts/coverage-report.mjs --top 1000 --json /tmp/top-before.json
node scripts/coverage-report.mjs --presets --json /tmp/presets-before.json
```

The playtest report lists cards sent to the AI judge, engine log events,
missing-target claims, refusals and errors with indexes into the capture.
It works on existing captures. Log counts include scheduling and disposal;
they are evidence to inspect, not a success score. Missing events cannot
prove an ability worked, and a legal fizzle or validator refusal is not a bug.

For each mechanics change: pin the actual Oracle text, reproduce the failure
through the shared resolution path, exercise every affected seat and relevant
negative cases, diff both card and ability coverage, then drive the scenario
in the app. Keep the observed behavior and remaining limitations with the
test, so a future playtest does not have to rediscover them.

Validation of this pass: **4,806 tests passed + 1 expected failure, 295 files**;
lint has no errors and the two existing Tabletop hook warnings; production
build succeeds. The new debug-report tests distinguish cast/judge narration
from engine log events and flag the missing-target prompt from the incident.
