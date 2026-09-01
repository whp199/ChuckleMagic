# 0.7.19 — "What It Deals"

Scoped from one live bug report carrying **five distinct rules failures**, then
from the shipping decks' own coverage gaps. Every fix was adversarially
reviewed by probe before it landed, and the review is the more interesting half
of this record.

---

## Part 1 — the five reported bugs

The report is worth reading as a unit, because four of the five turned out to
be a MISSING RUNG rather than a missing card, and the fifth was one character.

### G1 · Gisela, Blade of Goldnight had no effect on damage, all game

Not a card gap — a missing **family**. Two structural facts drove the shape:

1. The CR 614 layer had no damage arm at all (`replaceMutation` handled
   `CREATE_TOKEN` and `ADD_COUNTER`, and none of the four regexes matched
   damage text).
2. **Combat damage never reaches `applyMutations`.** `resolveCombatSide` is a
   pure function that returns totals, and `Tabletop.jsx` writes life directly.
   So a damage family sitting in front of the applier's switch — the obvious
   place, and where every other replacement lives — would have missed every
   event in the report.

`replaceDamageAmount` is the one arithmetic core. Combat asks it at **dealing**
time with the sides passed in explicitly; assignment stays on printed power per
CR 510.1c, which means lifelink, commander damage, marked damage and the
combat-damage triggers all inherit the replaced numbers for free. The compiled
damage atoms tag their face emissions `isDamage`, so the applier seam serves
non-combat damage too — and an **untagged `CHANGE_LIFE` is life loss and stays
untouchable**, which is the narrowing direction the whole engine is built on.

CR 616.1 ordering: prevention before multiplication, the order that favours the
affected player, the same precedent the counter family set with
additive-before-multiplicative.

### G2 · Golbez, Crystal Collector never saw an artifact enter

Three causes stacked behind one symptom.

- `observesEtb`'s article alternation was `(?:a|an|one or more)?`, which
  matches only the **"a" of "an"**. The captured noun for "Whenever an artifact
  you control enters" was `n artifact`, and the word-wise type check then tested
  `\bns?\b` against the subject's type line. One character.
- `parseTokenSpec` strips "artifact" from the SUBTYPE as noise and nothing
  carried it into the type line, so Myr Battlesphere's four tokens were minted
  as plain `Token Creature — Myr` — invisible to every artifact gate, including
  Golbez's own four-and-eight-artifact counts.
- The recursion registry entries resolved a trigger wrapper **without ever
  reading its intervening-if** (CR 603.4). They now recompile the clause they
  serve: a readable condition is evaluated live and logs its deliberate
  nothing; an unreadable same-sentence "if" declines the card whole.

The 8-artifact life-loss rider stays a declared limit — it needs an afterPick
rider on the graveyardPick request.

### G3 · Mind's Eye decided for the player

The trigger compiled perfectly into the pay-gate ask-shape. The rung re-matched
it with the **trigger's own controller** as `subjectController`, and an
"opponent draws" scope can never match itself — so `gateAbility` was null, the
item fell off the decision rung, and the LLM enactor (whose prompt tells it to
decide optional payments on the controller's behalf) paid the {1} and drew.

The drawer had been stamped on the item since E11b and one rung in the same
file already read it. Two one-line fixes: the pay-gate rung and its may-gate
sibling.

### G4 · Myr Battlesphere tapped the player's Myr for them

`[unparsed "you may tap X untapped Myr you control", ifYouDo[damage X]]` — no
decision rung claimed the shape, so the enactor decided. New rung-only atom
`tapXOfYours`, `soleTapXPump` authenticated against the printed pump-and-burn
raw, and a rung on the existing cardPick channel: the player picks 0..N, the AI
taps everything. The damage is emitted in the compiled emitter's own vocabulary
so the new CR 614.6 layer applies to it.

### G5 · Y'shtola Rhul blinked nothing, and there was no extra end step

The blink registry entry claimed the wrapper and resolved it with a null
target, because the scripted rung sits **above** the Tabletop ask-flow. And no
additional-end-step machinery existed anywhere in the engine.

---

## The additional end step

The one piece of new turn structure this release adds.

`ADD_END_STEP` → `extraEndSteps` on state, consumed by `progressPhase`
**instead of** the turn wrap — so until-end-of-turn effects, control reversion
and the exile-window sweeps stay live through the extra step and run when the
turn really ends. It stamps `endStepOrdinal`, which:

- re-keys the once-per-step trigger latch, so beginning-of-end-step triggers
  fire again (the **first** instance keeps the legacy key shape on purpose: a
  save latched mid-end-step cannot double-fire on resume);
- answers "is it the first end step of the turn" for the printed condition;
- gates the CR 514.1 cleanup discard to the LAST end step.

Roaming Throne composes for free: two Dr. Eggman triggers per end step, four in
the turn — which is exactly what the report asked for.

---

## Part 2 — the review, and the rule it earned

**Thirteen confirmed findings, zero refuted.** Nine of them were ONE shape: the
blink family reading whole-card text. `blinkClauseFor` now finds the blink
sentence inside `registryTextOf` — a stamped wrapper reads its own clause,
never a sibling's — and reads types, "you control", "another" and any
intervening-if from that sentence alone, returning null (served as the old
no-op) for anything unreadable.

> ### ARMING A RUNG IS A WIDENING.
>
> Every one of those nine was a case where the pre-fix behaviour was a silent
> no-op and the fix turned it into an **active wrong action**: Teleportation
> Circle blinking the opponent's creature, Soulherder deterministically
> self-blinking, Airbender Ascension walking past its own quest-counter gate —
> and then paying that gate with the unearned blink's own enters-trigger.
>
> The governing principle has always said an unreadable qualifier must narrow.
> What it did not say until now is that **giving an existing entry the ability
> to ACT is exactly when its unread qualifiers start mattering.** A rung that
> could never resolve was hiding every gap in the text it matched on. Any
> future change that arms a dormant rung needs the same audit.

Also confirmed and fixed:

| Finding | What it was |
|---|---|
| First-strike deaths | A damage-replacement source killed in the first-strike step kept replacing in the normal step. Records carry `sourceInstanceId`; `replaceAmt` filters by the `dead` set `resolveCombatSide` already maintains |
| Battlesphere LKI | Walker damage rerouted to the FACE when the attacker left the battlefield before resolution. Now reads the attack-time snapshot (CR 608.2h) |
| "Tap up to N" | `min` never reached `CostChoiceModal`, so the only reachable answers were 0 or all-N — the intermediate X the rules give the controller was unreachable |
| Extra step mana | The new branch skipped the pool-emptying every other transition performs (CR 500.4) |
| Enactor double-apply | The prompt never said the engine now owns replacement arithmetic, so a model that pre-halved its own damage got replaced a SECOND time. The prompt now says so, and documents `isDamage` |
| Stolen creatures | A blinked stolen creature returned to the THIEF — `ownerOf` was imported and unused |

---

## Part 3 — coverage

### The X cluster

`parseXDescriptor` is one closed six-shape vocabulary (board counts,
target/subject mana value, self power, the cast's own X, a paid cost's size)
with refusal for everything else; `resolveXAmount` is the one resolver both the
CDA-style reads and the emitters share. `toMutations` **pre-scans** for an
unresolvable X and refuses the WHOLE list before anything emits — a
half-resolved X is the partial-claim bug class — while a resolved X=0 logs its
deliberate nothing.

Won: Deploy to the Front, Martial Coup (registry, because the wipe must precede
the tokens and the compiled path cannot order that), Entrapment Maneuver, Shark
Typhoon, Chasm Skulker, Hoard-Smelter Dragon, Hellkite Igniter, Steel Hellkite's
pump, Chameleon Colossus, Blue Sun's Zenith, Grim Hireling, Belisarius Cawl,
Alibou, Prime Speaker Zegana.

Deferred by design: Steel Hellkite's {X} sweep (needs per-source combat-damage
turn memory), Crucible of the Spirit Dragon (restricted X mana is a solver
feature), Shark Typhoon's cycling half.

**Presets 376 → 387 cards**, +18 abilities, no deck moved down — verified
against a clean worktree at the parent commit rather than self-reported.

### The top-1000 instrument, run for the first time

`coverage-report --top 2000` **caps at 1000** (Scryfall's page limit), so the
play-rate corpus scores **682/1000 cards (68.2%) · 1197/1792 abilities (66.8%)**
at 0.7.18. Its blocking list is the roadmap, and it paid immediately: rank 15 —
"if a source you control would deal damage" (Twinflame Tyrant, Fiery
Emancipation, City on Fire) — was three cards the brand-new damage family
already had the seam for. **Two scopes, not one:** Twinflame's clause is
opponent-side only, and reading it as the wider "permanent or player" form
would multiply a player's damage to their own board.

The next clusters that list names, in its own order: Phyrexian mana, additional
land drops, "triggers only once each turn", playing lands from the graveyard,
equipment with protection riders, sorcery-speed activation riders, Auras,
copy-with-new-targets, and enter-as-a-copy.
