# 0.7.15 "Read the Log" — one live game, seven reports, and what the log said back

**Milestone prefixes `ZG`–`ZN`. Built 2026-08-30, against `v0.7.14`.**

Scoped entirely from one message: six observations from two real games, one
question, and "take the AI untargeted-mode guard next". One debug log was
attached — `debug-2026-08-31T03-05-02-158Z.json`, 1819 entries.

---

## 1. The numbers, measured at the tag and not recalled

| Gate | Before (v0.7.14) | After |
|---|---|---|
| `npm test` | 2589 + 1 expected fail, 189 files | **2694 + 1 expected fail, 194 files** |
| `npm run lint` | 0 errors, 2 standing warnings | unchanged |
| `npm run build` | clean | clean |
| Coverage, merged playtest decks | 252/310 cards (81.3%) · 439/580 abilities (75.7%) | **253/310 (81.6%) · 440/580 (75.9%)** |

Coverage moves by exactly one card, and that is the honest number: six of the
eight milestones are correctness, not reach.

---

## 2. What the log said that the reports did not

**Two of the seven reports were wrong about their own cause, and finding that
out is most of the value of an attached log.**

- **"Ashen Rider seemed to have no ETB trigger."** It fired. Entries 1626-1636
  show it stacking, resolving and exiling the player's Sulfur Falls. It read as
  missing because eight log lines share one timestamp inside a Kroxa
  reanimation burst, the AI auto-picked the target with no UI, and the
  resolution line prints the ability text verbatim — "exile target permanent" —
  without ever naming the victim. **The exile happened and was never attributed
  on screen to the card that caused it.** That is a real UX defect and it is
  not fixed here.

- **"I crewed The Indomitable, then in attack phase I was asked to crew
  again."** Crew is innocent and persists exactly as printed. What stranded the
  Vehicle was an attack declared a step early: the Swords button works in EVERY
  step, declaring taps the creature, and beginCombat throws the declaration away
  without untapping. The user's own EARLIER log has the same misclick survived
  — 2026-08-28T03-46-56 entry 848, «PLAYER declares attacking "Belisarius
  Cawl"» with the phase reading main1. They cancelled that time, and cancelling
  untaps.

**And one entry in the standing docs was found false by measurement**, which is
now the fourth time. `NEXT_SESSION.md` says of the 0.7.14 games "Both logs were
clean: zero `[Not applied]`". This log has three, all of them false accusations
(ZM).

---

## 3. The eight

| | What |
|---|---|
| **ZG** | **A compound self-trigger is not an observer of everybody else's death.** Ashen Rider exiled the player's Island when the PLAYER's Elephant token died. `observesDies`' self-exclusion anchored the self noun directly to the verb, and FOUR different wordings walked past it. Corpus sweep: **11 cards stop observing, 0 start.** |
| **ZH** | **"When you cast this spell" had no server anywhere.** The `cast` event was the only `observed` row with `checkSubject: false`. Cityscape Leveler's compound turned out to have BOTH halves dead. |
| **ZI** | **Threshold picks its mode from the live graveyard.** Stitch Together with 12 cards in the yard returned to HAND. A documented deferral that was wrong on both halves. |
| **ZJ** | **Palantír's punisher choice belongs to the opponent.** Four parser blockers between the card and a rung that already asks correctly. The one card that moves coverage. |
| **ZK** | **Attackers are declared in the declare attackers step (CR 508.1).** The rule did not exist anywhere in the app. |
| **ZL** | **The AI aims a mode by what it DOES, and only where it may lawfully aim.** The roadmap item. |
| **ZM** | **Two defects a log sweep found that nobody reported** — the unapplied-clause instrument accusing over the wrong text, and the AI floating one mana from a Sol Ring. |
| **ZN** | **The AI's mulligan decision is visible.** Answering a question, not a report. |

---

## 4. The rules this release adds

**A GUARD THAT RE-DERIVES AN ANSWER SOMEBODY ELSE ALREADY COMPUTES WILL BE
PATCHED ONCE PER WORDING, FOREVER.** `observesDies` asks "is this a self
trigger?" from raw oracle text, with `^`-anchored regexes, while
`triggerScopeOf` answers the same question from the COMPILED trigger and gets
it right. Five patches over five wordings: 0.6.0 E11b, 0.7.4 T4, 0.7.6 V2, and
TWICE in this release. Making `triggerScopeOf` the single source is the change
that ends it, and it is recorded in the test file as the next move. It cannot be
the whole fix — the reminder-text cards compile no dies-ability at all — but the
treadmill is the point.

**THE TAG BUILD IS PART OF THE SUITE.** ZG's fixture guard read
`.scryfall-cache` at run time. That directory is GITIGNORED, so the check was
green on every local run and took the v0.7.15 tag build down with ENOENT —
which is, word for word, the failure that created `real-cards.js` in 0.7.9 and
is written in that file's own header. The fifteen cards now live there and the
test keys into them, so there is one copy of each string and the whole file runs
in CI; the cache check survives as a validation OF `real-cards.js`.

Two sub-lessons, both paid for: **a skip guard whose own setup throws is not a
guard** — `describe.skipIf` executes the describe callback to collect tests and
only marks the RESULTS skipped — and **skipping was the wrong fix anyway**,
because `real-cards.js` already states that the text moves there rather than the
rule being relaxed.

**A TEST FIXTURE THAT IS NOT VERBATIM IS A TEST THAT PROVES NOTHING.** ZG's
first commit shipped a fix, a green test, and five cards still broken — one of
which its OWN test scored green, because the fixture dropped the "Battle Cannon
—" ability word that was the entire reason the card was still broken. THREE more
fixtures in this repo asserted wrapper shapes the app does not build
(`'trigger of Breach'`, `'trigger of Cyberdrive Awakener'`). `zg-compound-self-dies`
now ends with a describe that asserts every fixture string equals
`.scryfall-cache`'s, skipping where the cache is absent. **The guard rejected a
card on its first run** (Blood Artist, uncached), which is how you know it works.

**REFUSING WHOLE IS THE FALLBACK, NOT THE GOAL.** The 0.6.2 G8 rule is "do not
run half of it", and it is satisfied better by READING the other half. Palantír
moved out of G8's refuse-whole table because the counter template now stops at
the boundary G8 detects. Out of the Tombs stays in it, and is the discriminator:
its second clause is a count this engine cannot read, so taking the counter
alone would be the E1 failure.

**A PREFERENCE MUST NOT BE PUSHED INTO A LEGALITY ANSWER.** `aimOrder` orders
both battlefields and never removes one. The tempting "cleanest form" — putting
it inside `legalTargetsForSpec` — breaks the HUMAN's click-to-target UI, where
making your opponent's creature unblockable is a legal (if odd) play the suite
already pins. Only PRINTED restrictions narrow.

**A CLASSIFIER BUILT FROM A GUESSED VOCABULARY IS A PROSE LIST WEARING A
TABLE.** Every atom carrying a target across all 760 cached cards was enumerated
BEFORE the polarity table was written, and the measurement contradicted the
design twice: `tapTarget` carries an `untap` boolean (so Thousand-Year Elixir's
"Untap target creature" classifies as removal if you read the kind alone), and
`pump` carries the sign (Chittering Witch −2/−2 shares a kind with Pia Nalaar
+1/+0). Two counter types in the proposed gift set do not occur on any card.

---

## 5. What the sweeps found, per change

The routing sweep guards regex changes; the BEHAVIOUR sweep guards choices. Both
were run, because 0.7.14 recorded that a compile sweep cannot see a choice.

| Change | Sweep | Result |
|---|---|---|
| ZG | dies-observer verdict, 760 cards × 4 victims | 11 stop, **0 start**, 0 victim-set changes |
| ZH | self-cast + cast-observer, 760 cards | 1 gains a trigger, 6 observers **byte-identical** |
| ZI | `matchEffect`, 2245 card+wrapper rows | **0 diffs** |
| ZJ | compiled atoms + routing + decision-served, 1520 rows | **2 diffs**, both intended |
| ZL | real chooser, 5 fixture boards, **3819 decision rows** | **22 diffs**, all one class |

**ZL's sweep is the one that changed the shape of the milestone.** The polarity
guard — the roadmap item — changes the chosen mode of ZERO cards in the cache
today. Every one of the 22 measured changes is `canTarget`: the AI stops aiming
at a hexproof permanent and aims at a legal one sitting next to it. Eighteen
instant-speed removal spells plus Casualties of War and Rip Apart, each of which
previously emitted a cast the validator then rejected, wasting the turn with a
legal target in plain sight.

So the honest framing is the reverse of the roadmap's: **`canTarget` is the fix,
polarity is the latent guard riding along.** Polarity is still worth having and
still the stated precondition for ranking modes — arming the landmine and then
ranking is how 0.7.13 shipped a self-harming wipe — but it is not what this
release measurably changed.

---

## 6. Deliberately not done, with the reason

- **The three `resolution.js` sites that hand-roll their own opponent-side
  picker.** The Thirteenth Doctor is a LIVE gift to the player there
  (a +1/+1 counter on "target creature", aimed at the opponent). Separate
  because the safe default DIFFERS: those sites have no veto behind them, so
  UNKNOWN must stay opponent-ONLY or Sludge Monster slimes its own creature.
- **Ranking modes.** Still behind the veto, per 0.7.14's rule.
- **A non-card-pick choice verb for the enactor.** This is the hole 0.7.12 Z5
  named: `REQUEST_CHOICE`'s four actions are all zone movements, and "have you
  draw a card" is not one. It would serve the rest of the measured
  opponent-decides family — Archfiend of Depravity, Neyam Shai Murad, Demanding
  Dragon — with zero parser work. It is deferred because it lets the model write
  the LABELS, and 0.7.13 ZA (a villainous label whose "you" meant the AI, which
  cost the player that game) is one release old. A model-written label has no
  `who` to prefix.
- **`crewedThisTurn` is written in two places and read NOWHERE**, so nothing in
  the UI distinguishes a crewed Vehicle from an uncrewed one. That is why the
  crew bolt looked like the fix when the attack was refused.

---

## 7. Still open from the log sweep, reported not fixed

Ranked as the log shows them.

1. **An AI backend outage is invisible.** In game 1 of the attached capture, all
   nine actor calls and the one chat call failed with "Failed to fetch". Every
   failure becomes PASS_PHASE plus an in-character line that is muted with taunts
   and de-duped against the previous one — so nine outages produced at most ONE
   chat bubble indistinguishable from flavour text, and the game log said only
   "AI passes priority." **The player played four turns against an opponent with
   no brain and nothing told them.**
2. **Lifelink life gain is applied and never logged.** The AI went 34 → 40 on
   turn 6 (Kroxa and Kunoros, 6 power, lifelink) between entries 1724 and 1765
   with no line at all — the only unexplained number in the whole capture.
3. **AI attackers are declared one at a time, with triggers resolving in
   between** (CR 508.1). Response 1684 returned both attackers; the first
   resolved a full reanimation chain before the second was declared. Any
   "whenever one or more creatures attack" trigger would fire twice.
4. **"Sacrifice" is resolved as "destroy".** The enactor's choice vocabulary has
   no sacrifice verb, so Archon of Cruelty's "sacrifices a creature of their
   choice" was emitted as `destroy`. An indestructible creature dodges it.
5. **A resolved trigger never names its victim**, which is what made the Ashen
   Rider ETB look missing (§2).
