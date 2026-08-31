# 0.7.12 — "Read the Card"

**Milestone prefix `Z`. Built 2026-08-30, against `v0.7.11`.**

Scoped entirely from two games the user played on one day, with both debug logs
attached. Eight reports, one question, and one follow-up question. Seven of the
eight were real; the eighth was the engine refusing honestly and is left alone.

The title is the maxim, and it is what every defect here has in common: the
engine was reading something other than what the card says. The back face. A
clause it had deleted before testing it. A counter it could not see. A type it
had no way to remove. A stat line contradicting the counters printed beside it.
None of these were reasoning failures — the model was frequently right and
overruled by the engine.

---

## The one root cause behind three reports

> *"I played a Talisman of Conviction and somehow the game tapped Tunnel
> Grinder (not a mana source unless transformed) to pay for it."*
>
> *"my Brass's Tunnel Grinder had to ETB"*

`services/scryfall.js` stored a double-faced card as ONE object whose
`rulesText` was both faces glued together:

```js
rulesText = `[Front] ${front.oracle_text}\n\n[Back] ${back.oracle_text}`;
```

`rulesText` is what every rung in the engine reads. **Exactly one module knew
that format existed** — `statics.js`, which documents it and strips the markers
— and even there only half of it did: `staticClauses` gated on `[Back]`, its
sibling `attachClauses` did not, so a double-faced Equipment handed its host
both faces' grants.

Everywhere else the BACK face was live while the FRONT face sat on the
battlefield. Three symptoms, one cause:

| Symptom | Mechanism |
|---|---|
| The Grinder tapped for mana four times | `getManaProduction` read the back face's `{T}: Add {R}.` and `solveManaPayment` put a Legendary Artifact with no mana ability into the tap plan |
| A cast trigger fired on every spell | The back face's *"Whenever you cast a permanent spell…"* compiled and the event bus admitted it |
| **The ETB never fired at all** | The literal `[Front] ` prefix sat in front of the front face's FIRST sentence and defeated the trigger-word anchor, so *"When Brass's Tunnel-Grinder enters, discard any number of cards…"* compiled as unreadable spell text |

That third one is the Thranduil failure `statics.js:470` records, one rung over,
and it means **the first ability of every double-faced card in the app was
silently dead.**

Fixed at the folding site rather than at the ~40 readers, with a cache-version
bump. A reader-side fix has to be repeated in every future reader, and the four
sites the first sweep missed are the argument: `attachClauses`, `combat.js`'s
can't-block and unblockable checks, `seedEnterCounters`, and `sagas.js`'s
`finalChapter`.

**And one found while proving it.** Scryfall's `keywords` array is card-level
and has no per-face form, so for a DFC it is the UNION of both faces. Delver of
Secrets — a 1/1 Human Wizard — reported `["Flying","Transform"]`, so
`hasKeyword(delver,'flying')` was true and a ground creature could not block it.
Narrowed on POSITIVE evidence only: a keyword is dropped solely when it appears
in the back face's text and not the front's. 0.6.3 H4's authority survives
everywhere it can still be trusted.

**Note for the report's truth, because it cuts the other way:**
`scripts/lib/deck-source.mjs` has always read `c.oracle_text ?? face?.oracle_text`
— front face only. So the coverage instrument has never seen this bug, and has
been measuring something the app did not do for every DFC in the corpus. The
app now matches the instrument.

---

## Z2 — the `draw` event, which was also the top roadmap item

> *"the AI played Scrawling Crawler and I did not lose life when drawing"*

Scrawling Crawler reads:

```
At the beginning of your upkeep, each player draws a card.
Whenever an opponent draws a card, that player loses 1 life.
```

The upkeep half worked. The second ability never fired once. **The player drew
nine times while the Crawler was on the AI's battlefield and should have been on
31 life, not 40.**

Two independent gates, either fatal alone:

1. `EVENT_CATALOG.draw` was `mode: 'scan'` with the pattern
   `/whenever you draw a card/i`. The wording never matched, and a `scan` row
   consults only the DRAWER's own battlefield — where an opponent's permanent by
   definition is not. The row's own comment said *"no printed card watches an
   opponent draw in this corpus"*. That was a population claim, and the
   population moved: the user's deck had one, and Mind's Eye had been in the
   project's own test corpus since 0.6.x.
2. **The turn's own draw emitted no event at all.** `mutations.js` DRAW_CARDS
   was the only `draw` emission in the tree, and its comment asserted *"the
   turn's own draw is emitted at its step"*. It was not — `progressPhase` called
   `drawCards` and returned. So even *"whenever YOU draw a card"* missed the one
   draw that happens every single turn.

`gameEngine.js` cannot import `events.js` (that is a cycle, the same one L3
records for `sba.js`), so it stamps `pendingTurnDrawEvent` and `advanceStepFrom`
consumes it — with a latch key of its own, because sharing
`phaseTriggersFiredFor` with the Saga sweep would let whichever ran first
suppress the other.

**And the instrument could not see either gate.** `triggerReachable` returned
true the moment the catalog NAMED an event, without asking whether that row's
own selector would pick this card — so Mind's Eye scored as served for two
releases while it was unreachable. That is the report-truth failure
`scripts/coverage-report.mjs` warns about in its own header. Scan rows are now
asked their pattern.

---

## Z3 — Damn's overload

> *"I went to board wipe with Damn and was not offered to overload it."*

The UI gate was behaving as designed: it raises the prompt only when BOTH
`overloadCost` and `overloadEffects` are truthy, which is 0.4.2 Y7's rule that an
overload resolving as a single target is the confident wrong answer. `overloadCost`
read `{2}{W}{W}` correctly. `overloadEffects` returned null, for two independent
reasons:

1. Damn's printed rider is *"**A creature destroyed this way** can't be
   regenerated."* The no-op template matched only *"It can't be regenerated."*,
   so the sentence compiled `unparsed`, which made the whole card unparsed, which
   made `compiledSpellEffects` empty, which made `overloadEffects` refuse on its
   first line.
2. `bounce` was the ONLY atom with a mass form. `destroy` had none — so a Damn
   printed without the rider would still have refused. **Overload reached exactly
   1 of the 28 overload cards in Magic.**

The conversion routes through `parseWipeFilter`, which is what keeps it honest:
Vandalblast's *"artifact you don't control"* and Break the Ice's *"land that is
snow"* come back null and the overload is still refused, rather than becoming a
wipe over the wrong set. That is the 0.3.2 Ruinous Ultimatum lesson.

Two board wipes came along for free, found by the routing sweep rather than
aimed at: **Rout** and **Damnation** both print *"They can't be regenerated"* and
both now compile whole. Neither moves a coverage number — Damnation was already
claimed by the registry rung and Rout is still `spellRefused` on its flash cost
— which is the honest outcome and worth recording.

---

## Z4 — what the three LLM rungs can SEE

> The bore counters never accumulated past one.

They were never lost. `ADD_COUNTER` accumulates correctly on the object map, and
the state handed to the enactor is live. **The enactor could not see them**, so it
re-derived `0 + 1 = 1` on every end step. Its own reasoning, from the log:

> *"Brass's Tunnel-Grinder currently has 0 bore counters, so with 1 bore counter
> added, it now has 1 bore counter."*

One line, duplicated at all three prompt builders:

```js
if (c.counters && c.counters > 0) desc += ` (${c.counters} +1/+1 counters)`;
```

`counters` became an object map when `normalizeCounters` landed. `{bore:2} > 0`
is `NaN > 0`. Dead for every named counter since, surviving only on a legacy
numeric shape nothing writes any more. **0.7.7 P1 fixed the WRITE side for named
counters after Palantír of Orthanc was reported and nobody fixed the READ side**
— which is why Palantír also repeated *"now 1"* twice in this same game.

The stat line beside it was the other half: all three builders printed PRINTED
power and toughness while the engine and the UI both read `getStats`. The AI was
choosing blocks against a Walking Ballista's 0/0. Printed first with the
effective value in parentheses, rather than substituted — a `*` power has no
honest number without a statics record.

---

## Z5 — the villainous choice asks the human

> *"End step opponent created a Dalek token off Davros, but I did not face the
> villainous choice. On a later turn, the Davros end step villainous choice DID
> trigger but chose to force me to discard."*

CR 701.51: the choice belongs to the OPPONENT facing it. **The rung that asks
already existed, worked, and had asked the player for Dr. Eggman seventeen log
lines earlier in that same game.** Davros never reached it because of a deferral
that had gone stale:

> 0.6.0 E10a: *"the lost-life qualifier (Davros) refuses until a
> life-lost-this-turn tracker exists (declared)"*

**That tracker shipped two milestones later, at 0.6.7 M3.** Nobody came back for
the refusal. So the trigger fell to the enactor, which has no verb for handing a
decision back — `REQUEST_CHOICE` is a card-PICK verb whose actions are all zone
movements, and *"you draw a card"* is not one. Given an unanswerable clause the
model did what a model does: it varied. Three resolutions of the identical
trigger gave three different outcomes, including one that created the token,
skipped the choice, and logged that the player had faced it.

Two sentences had to become readable, and they are separate defects: the token
sentence's condition is a TRAILING intervening-if (`parseSentence` read only a
leading one), and the choice sentence carried the qualifier the template refused
on.

**The follow-up question — *"if I have a villainous choice it should ask the AI
too right?"* — found a second defect.** It always did ask the AI, but the AI
"chose" by taking whichever option was printed FIRST, described in the code as
*"the option that costs it the least agency"*. That is a fact about Dr. Eggman's
printed order, not about the options. Davros prints them the other way round, so
the AI facing a player's Davros handed its opponent a card every time rather
than discarding — the worst move available to it. It now scores what each option
does, in cards, breaking the Davros tie toward the discard because the facing
player chooses which of its own cards to pitch.

---

## Z6 — one retry on a contentless 200

Found in the log rather than reported. `llmFetch` retries network/abort, 429 and
5xx — all decided from the response. A **200 whose content is empty** never
reaches any of them and threw on the first attempt. That is the shape a thinking
model returns when a completion comes back reasoning-only.

Of eighteen enactor calls in that game, one came back empty, and it landed on
the single Tecutlan cast-trigger firing whose condition was actually met. Not a
size problem: the failing prompt was the second SMALLEST of the eighteen and
returned in half the median time. The fallback is correct by construction —
nothing has touched game state at that point, so the retry is side-effect free
and the no-op cannot double-apply. The defect is that it was reached at all.

Both provider branches, including the one the setup wizard recommends.

---

## Z7 — a permanent can stop BEING a creature

> *"Arixmethes came in as a creature and was allowed to block."*

Three stacked failures:

1. `seedEnterCounters` required `with` to follow `enters` immediately, so
   *"enters **tapped** with five slumber counters"* matched nothing — it had no
   counters at all.
2. Every enters-tapped path sat behind a `typeLine.includes('land')` gate, so a
   creature that says it enters tapped came down UNTAPPED — which is what made it
   available to block on the turn it landed.
3. **Nothing in the engine could remove a type.** `effectiveTypeLine` only ever
   added, its statics argument was dead at all six call sites, and the anthem
   scan refuses any sentence containing *"as long as"* — so every rung correctly
   stayed silent, and statics has no enactor rung beneath it.

### The governing principle inverts here, and the record should say so

*"Silence is the safe answer"* is a claim about **additive** effects: an anthem
the compiler cannot read grants nothing, and nothing is the under-claim. A type
**removal** is subtractive, so silence IS the confident wrong answer — it leaves a
12/12 on the battlefield that the card says is not a creature, blocking,
attacking, and trading in combat.

So this was built rather than deferred, as the narrowest thing that can express
it: a `removedTypes` slot beside `addedTypes` in the same record, read through
the same derived function, filled by a **self-referential only** scan, and
threaded into the three gates that decide creature-ness. A clause naming another
object needs CR 613 layer dependencies, which `statics.js`'s own header is
explicit about not being.

**The engine and the model disagreed about the same object in that game.** At
index 604 the actor declined to attack, reasoning *"Arixmethes has slumber
counters (making it a land, not a creature)"*. It had none, and the engine
thought it was a 12/12. The model was right by luck.

---

## Z8 — manlands

> *"Are we handling manlands / earthbending at all yet?"*

Partly, and the gap was the worst possible shape: the ability COMPILED
(`partial`), the Activate button rendered, `beginAbilityActivation` validated and
CHARGED the cost — and then the compiled rung emitted nothing. In Practice Mode,
which has no enactor at all, that is mana spent and a land unchanged behind a log
line that reads like success.

`ANIMATE_PERMANENT` has existed since 0.7.10 Y1 and its teardown since 0.7.9 W8.
**Only the ENACTOR could reach the verb** — no compiled template emitted one.
Everything else was already right and is untouched: summoning sickness (CR 302.6,
for free, off the normal entry path), tapping for mana while animated, and the
mutual exclusion between tapping for mana and attacking.

What the template REFUSES, on purpose, so those keep falling to the enactor
rather than becoming a half-right animation: *"all creature types"* (Mutavault,
Faceless Haven), a quoted granted ability (Den of the Bugbear), `ward {3}` (Hall
of Storm Giants — 0.6.3 H4), infect (Inkmoth Nexus), `X/X` (Lair of the Hydra).
It also drops the COLOUR on purpose: the verb has no colour field, and losing it
makes more blocks legal rather than fewer, which is the narrowing direction.

**Creeping Tar Pit's third sentence** is handled, because it is the reason the
one manland in the measured corpus would otherwise still refuse. `combat.js` has
read a granted `unblockable` flag since 0.6.0 E6 and `stripUntilEndOfTurn` has
removed whatever `tempGrants` records since 0.3.4 V4 — the whole path existed and
nothing printed reached it. Deliberately NOT added to `GRANTABLE_KEYWORDS`, which
is the ENACTOR's vocabulary and wants its own routing sweep.

### The honesty guard was blinded in BOTH directions, on one line

`unappliedClauseNotes` read `card.originalCard.rulesText` in preference to the
wrapper's own, then ran the whole card through `unconditionalClauseText`. For an
ACTIVATED-ability wrapper the wrapper's `rulesText` IS the one clause the enactor
was handed, so:

- **False negative.** The clause under test is itself an activation line, so the
  strip DELETED it. An enactor that resolved a manland's animation with nothing
  but a `LOG_MESSAGE` earned no `[Not applied]` line at all. That is the exact
  Cyberdrive failure Y3 was written to end, surviving inside Y3.
- **False positive, and the more damaging half because it needs no LLM
  misbehaviour at all.** The checks not tagged `outsideActivations` read the whole
  card and accused over clauses the enactor was never given. Den of the Bugbear,
  animated PERFECTLY, still earned *"no token was created"* off its unrelated
  attack trigger.

The comment justifying the tag was false on both halves — it claimed the ability
rung served manland animations (nothing compiled emitted one until this release)
and that the enactor never saw them (every manland activation reached the enactor
precisely because the compiled rung emitted nothing). Corrected in place.

**And the half that has nothing to do with the LLM:** an activated ability no
rung could read now SAYS its cost was paid and nothing happened. Same rule the
`conditional` atom already follows — a deliberate nothing must not look like an
unread sentence, and an unread sentence must not look like a deliberate nothing.

**"Earthbending":** no such card has ever been in front of this engine. Nothing
is handled and nothing is broken.

---

## Not a defect: Serra's Emissary

> *"Serra's Emissary entered and did not give me a choice of what to have
> protection from either."*

This is 0.7.9 X2 working, and the in-code comment at `mutations.js:318` names
this exact report verbatim. `asEntersChoice` serves three domains — creature
type, colour, and a named mode — and *"choose a card type"* matches none, so the
engine says so out loud and claims nothing.

**Offering the choice would be worse.** Protection is implemented for COLOURS
only: `protectionFrom` returns `[]` even with the type stamped, and `statics.js`
has no channel for granting protection to *"creatures you control"* at all. A
modal that changes nothing is the rule-9 half-resolve this project fears most —
and the coverage report scores an as-enters clause served on nothing more than
`asEntersChoice() != null`, so shipping the prompt alone would BUY a coverage
point for a field no code reads and hide the card from the roadmap.

Left alone deliberately. The milestone it wants is two halves with very
different prices: the chosen-value as-enters channel is cheap; granted protection
is not.

---

## Where this stands

| Gate | Result |
|---|---|
| `npm test` | **2511 passed** + 1 expected fail, 184 files (from 2416 + 1, 176) |
| `npm run lint` | 0 errors, 2 warnings (the standing `exhaustive-deps` pair) |
| `npm run build` | clean |
| Merged corpus | 250 → **251**/310 cards · 435 → **436**/580 abilities |
| Presets | Simic +1 ability, Lorehold +1, Mind Flayarrrs +1; the rest unmoved |

**The coverage numbers barely move and that is the expected shape.** Almost
everything here is a correctness fix to machinery the report already counted as
working — which is precisely the class of defect a coverage instrument cannot
see, and the reason live logs keep out-finding the roadmap.

### The routing sweep

Run against all 706 cached corpus cards, HEAD vs a `v0.7.11` worktree, per the
0.7.7 trap. **11 changed, every one intended:**

- 4 are the new empty `removedTypes: []` field appearing in a statics record —
  cosmetic, no behaviour change.
- Davros, Damn, Celestial Colonnade, Creeping Tar Pit — the four this release
  aimed at, all `unparsed`/`partial` → `parsed`.
- Mutavault — still `partial` (correctly refuses), one clause now `noop`.
- Rout, Damnation — the two unaimed-at wipes, both now compiling whole.

Zero cards moved in the wrong direction.

### Follow-ups, each with its reason

- **`GRANTABLE_KEYWORDS` does not include `unblockable`**, though the compiled
  rung now grants it. That set is the enactor's vocabulary and widening it is a
  corpus-wide routing change; it wants its own sweep.
- **The animated type line reads `Land Creature Elemental`**, with no em-dash
  separating card types from subtypes. Every consumer does a substring test, so
  this is cosmetic — but a future consumer that parses positionally would be
  wrong.
- **Colour is dropped from animation** (above). The only consumers are
  protection-from-colour and printed colour block restrictions.
- **`effectiveTypeLine`'s `staticsMap` is still null at most call sites.** Z7
  threaded the three that decide creature-ness for attacking and blocking; the
  SBA, the damage step and the combat helpers still read raw `typeLine`. Nothing
  in the corpus needs them yet, and the next counter-gated type change will.
- **The as-enters chosen-value channel** (Serra's Emissary, Phyrexian Revoker,
  Sewer Nemesis) — cheap half; granted protection is the expensive half.
