# 0.7.20 — "Declared"

**Tagged 2026-09-01.** Scoped from one live bug report carrying three rules
failures, then from the play-rate corpus's own blocking list. Milestone
prefixes ZA–ZG.

---

## Part 1 — the three reported bugs

### ZA · Scrapyard Recombiner could not crew Demonic Junker

The Recombiner is a printed 0/0 that enters with two +1/+1 counters (modular
2). `validateCosts` counted it correctly, through `effectiveStats`; the
CostChoiceModal summed the PRINTED `power` field, showed "0/2 power chosen"
with the creature ticked, and Confirm never enabled. Two answers to one
question, and the player saw the wrong one.

`crewPowerOf` (engine/abilityCosts.js) is the validator's own read, exported;
the modal takes it as a prop. Driven: the picker reads "2/2 power chosen" and
Confirm enables.

### ZB · Kefka discarded and never drew

"Whenever Kefka enters or attacks, each player discards a card. Then you draw a
card for each card type among cards discarded this way." The compiler refused
the second sentence, so the whole trigger went to the LLM — which emitted the
discards, watched the player's half open the picker, and could not know what
would be pitched. Three resolutions in the reported game: two drew nothing, the
third worked only because the player held exactly one card.

New atom `drawPerDiscardedType` → `DRAW_PER_DISCARDED_TYPES`. **Its count is
the applier's**: it reads the cards the same mutation batch discarded (the AI's
heuristic picks, the whole-hand fast path) and, when the player's discard is an
open `pendingDiscardRequest`, parks itself on that request with the type lines
discarded so far. `handleCompleteDiscard` adds the player's picks and re-applies
it through the one applier, with its own controller — an AI-controlled Kefka
waiting on the player still draws for the AI. `distinctCardTypes` counts CR
205.2a types only (Kindred and Tribal are one type). Withheld from the enactor,
with the reason written where the other withheld verbs are.

### ZC · Attackers were declared one click at a time

The Swords button tapped, taxed and triggered each creature the moment it was
clicked. The log for one combat read: Kefka declared → Kefka's trigger on the
stack → Thopter declared → "PLAYER must discard". A trigger resolved, and a
discard was demanded, between two attackers of the same declaration.

**engine/attackers.js is the one declaration now**, for the player's handlers
AND the AI executor (which carried its own copy of the attack-tax solve):
legality, the tax per attacker from non-attacking sources, tapping, one log
line, the attack events in order, `attackersDeclared` stamped on the state.
The Swords button MARKS (`proposedAttack`, a hollow badge); Confirm Attackers,
Attack with Everything, or Next Step declare. "Whenever one or more creatures
attack" fires once per declaration (events carry `batchIndex`). The AI queue
folds consecutive DECLARE_ATTACKs into one DECLARE_ATTACKERS batch.

**CR 508.1: nobody has priority in the declare attackers step until the
declaration is made.** Casts and non-mana activations are refused with the rule
until then; the priority loop keeps the window turn-based — the PLAYER's side
only. The AI's queue owns its whole step (architecture rule 10a), so
`hasTurnBasedAction` keeps the old answer for the AI, deliberately.

**So the beginning of combat step matters now**, and it had never been
reachable: `isAutoAdvanceStep` ticked past it 350ms after the loop announced a
stop there — measured in the drive, «player stops: "Demonic Junker" can be
crewed» followed by «entering DECLAREATTACKERS». Three changes: `stops.js`
pauses at your own beginning of combat when a Vehicle can be crewed or a land
animated (`combatPrepOptions`, Arena's behaviour); the step is in the stop
settings; and the combat auto-advance effect asks `shouldStop` before moving.

Driven end to end on the dev server through Chrome DevTools Protocol: stop at
beginning of combat, crew through the picker, instant refused before the
declaration, three attackers marked untapped and declared together, Kefka's
discard demanded only after, the two-type draw, blocks, damage; and the AI's
turn declaring two attackers as one line.

**Answering the report's question:** yes — a Vehicle must be crewed before the
declare attackers step begins, i.e. in a main phase or the beginning of combat
step. The game now stops there for you when you control one.

---

## Part 2 — coverage: four clusters from the play-rate roadmap

Scoped from `coverage-report --top 2000`'s blocking list, in play order, and
**re-measured per card against a clean worktree at the parent commit**: 17
rows moved across the three corpora, every one a gain, no routing change.

| Cluster | What it really was |
|---|---|
| ZD additional land drops | Both printings. The per-turn static is read off the text by `extraLandsPerTurnOf` (services/triggers.js, the import leaf), which `getExtraLandAllowance` already fed to both gates — Aesi never counted twice. The one-shot is `EXTRA_LAND_DROP`, cleared with the turn. A land permission is not a "may" decision. |
| ZE "triggers only once each turn" | A rider hoisted onto the ability; `matchTriggeredAbilities` filters an ability stamped for this turn (number AND active player); events.js stamps the permanent BEFORE applying, so a death the mutations cause cannot re-fire it; `freshOnEntry` scrubs the stamp (CR 400.7). The plural "one or more creatures die" joined the dies vocabulary. |
| ZF drain-and-gain, devotion | "You gain life equal to the life lost this way" reads the loss its own emitted list carries. Devotion (CR 700.5) is a count metric summed over printed mana costs — every symbol containing the colour, once. **Found underneath:** "loses X life" built `-('X')` = NaN and the emitter dropped it in silence. X-sized life loss is the spell's X now, refused by the pre-scan without one. |
| ZG spell decisions | Flat damage to "any target" (Lightning Bolt, rank 154 — parsed and did nothing) and "target player draws N and loses N" (Sign in Blood, refused over "two"): the same chooseOne request the activated and trigger rungs raise, from a spell block in resolution.js. Taught to the report at card AND ability level. |

| | before | after |
|---|---|---|
| merged playtest (cards · abilities) | 255/310 · 448/579 | **257/310 · 450/579** |
| presets, seven decks (cards) | 411/553 | **416/553** (Golgari 71, Simic 69, Draconic 51) |
| top 1000 (cards · abilities) | 689/1000 · 1231/1790 | **701/1000 · 1246/1790** |

The rows: Oracle of Mul Daya, Exploration, Azusa, Dryad of the Ilysian Grove,
Icetill Explorer, The Gitrog Monster, Loot (ZD statics); Explore, Urban
Evolution (ZD one-shot); Morbid Opportunist, Caretaker's Talent (ZE); Gray
Merchant of Asphodel, Exsanguinate (ZF); Lightning Bolt, Sign in Blood (ZG).

---

## The rules this release adds

1. **A turn-based action is ONE action.** Declaring attackers is a set, then
   triggers, then priority. A UI that performs it piecemeal performs it wrong,
   and the wrongness shows up as triggers resolving in the middle of it.
2. **A step the player is stopped in is not empty ceremony.** Any timer that
   walks a step must ask the same `shouldStop` the loop asked, or the stop is
   announced and ignored.
3. **An amount that depends on a choice not yet made is the APPLIER's, and it
   waits.** Kefka's draw parks itself on the open request; it is never a number
   the emitter guesses.
4. **A "may" that is pure permission is not a decision.** Asking "do you want to
   be allowed to play a land?" has one answer.
5. **`toCount('X')` returns the STRING 'X'.** Any template that does arithmetic
   on it produces NaN, and the emitter's finite-number guard turns that into
   silence — the half-resolution nobody sees. Carry 'X' and let the pre-scan
   refuse.

## Deferred, with reasons

- Panharmonicon: `extraTriggerTimes` has the funnel; it needs the event type at
  `applyTriggerTimes`, which the funnel does not receive today.
- The Aura cluster ("Enchanted creature has 'Whenever…'" — Bear Umbra, Combat
  Research, Security Bypass): granted quoted triggers need the bus to treat the
  host as carrying the attachment's trigger. `observesAttack` has the shape for
  one wording.
- Scan-mode stacked triggers (upkeep/end-step) are not once-per-turn stamped;
  no printed card pairs the rider with those events.
