# 0.7.0 — "Attached"

**Milestone prefix `P`. Scoped 2026-08-26 against v0.6.8 + P0.**

The corpus is the four playtest decks (`deck-playtest.txt`, gitignored —
recovered this session from an earlier commit, where it was tracked as `decks.txt`
before the 0.6.3 rename). The question this release is scoped from is the
user's own: *make these decks playable*, with weight on the ones that are not
part of the shipping set.

---

## Baseline, measured on HEAD

| | cards | abilities | half-working cards | dead abilities | `staticPartial` |
|---|---|---|---|---|---|
| **merged 4 decks** | **237/310 (76.5%)** | **409/581 (70.4%)** | 79 | 111 | 12 |
| deck A | 78/90 | 126/162 (77.8%) | 17 | 24 | 1 |
| **Kotis, the Fangkeeper** | **64/88 (72.7%)** | **116/171 (67.8%)** | **29** | **40** | **10** |
| deck C | 58/74 | 88/125 (70.4%) | 17 | 22 | 0 |
| deck D | 79/100 | 131/177 (74.0%) | 17 | 26 | 1 |

Preset regression floor, re-measured on HEAD (these correct several numbers
carried in older notes):

| preset | cards | abilities |
|---|---|---|
| Golgari Elves | 66/78 | 93/117 |
| Simic Ramp | 63/78 | 98/133 |
| Planar Portal | 39/75 | 75/147 |
| Draconic Rage | 41/75 | 93/156 |
| Lorehold Legacies | 51/82 | 93/153 |
| Mind Flayarrrs | 46/82 | 79/158 |
| Forces of the Imperium | 50/83 | 100/161 |

---

## The recommendation, and why it is one deck

**Spend 0.7.0 on the attached permanent, and on the truth about it.**

Kotis is the worst-served deck, and not for the reason the merged number
suggests. It has only 8 silent cards — the second fewest. Its deficit is that
**a third of its executable cards are half-dead**, and that **10 of the merged
corpus's 12 `staticPartial` cards live in it**. `staticPartial` is 0.6.0 E1's
honesty bucket: a rung claims the card while silently dropping a sibling
restriction. Kotis is a 28-attach-permanent voltron deck, and every one of
those ten is an Aura or an Equipment.

An independent census over the corpus and the presets says the same thing from
the other direction:

```
 18 deck / 24 all   Aura
 16 deck / 22 all   Equipment      <- 34 of the playtest-deck cards, one family
  9 deck / 15 all   alt-cost keyword (Flashback/Unearth/Evoke/Impending…)
  8 deck / 22 all   copy / myriad
  5 mox /  7 all   Vehicle / Crew
  4 mox /  5 all   Planeswalker
```

This is the highest-density unlock target anywhere in the corpus, and it is
concentrated in one scan in one file. Everything else — CR 613 layers, CR 707
copies, the CR 614 damage family, cast-from-graveyard, planeswalker coverage —
is deferred below with a written reason.

**Projected at release: cards 237 → 250/310 (80.6%), abilities 409 → 434/581
(74.7%)**, with Kotis going **64/88 → 76/88 (86.4%)** and **116/171 → 133/171
(77.8%)** — from worst-served deck to best-served by percentage.

The denominator stays 581. The evoke/impending/kicker reclassifications are
deliberately not taken this release, so every percentage here is comparable to
the baseline above.

---

## Four of the seven milestones are declared flat-to-negative, up front

§1a permits a milestone that does not move the number **only** when it is
structural and says so before it is built. P1, P2, P3 and P5 each say so, and
each cites 0.3.2's precedent: *"0.3.2 made these slightly WORSE on purpose, and
that is the pass condition."*

That is unusual for four of seven, and it is what the measurement says. Three
of those four are not coverage work at all — they are places the engine
deterministically does the wrong thing in decks the user plays. A confident
wrong answer is worse than a missing one, and this release has four of them.

---

## P1 — "One Verdict Per Clause" · the instrument · FLAT-TO-NEGATIVE, DECLARED

**Cost: medium. No dependency. Do not cut this one.**

Every "report lies" finding in the scoping pass lands in one three-armed
expression — `scripts/coverage-report.mjs` `wholeCardRung` — whose every arm is
**card-level** and therefore marks *every* ability of the card served:

```js
const rows = abilities.map(a => {
  if (wholeCardRung) return { text, served: true, by: wholeCardRung };
```

A land with a registry ETB scores its `Cycling {3}` served. A card with one
replacement effect scores its ward line served.

1. Narrow `wholeCardRung`'s **`landEntry`** and **`replacement`** arms from
   card-level to per-ability. (The `registry` arm goes in P2 — it needs the
   wrapper question that P2 builds, and narrowing it alone costs Dr. Eggman a
   card.)
2. Add a per-clause shared answer `staticClauseServed(card, sentence)`, exported
   from `statics.js`, consulted by both the row chain and the bucket check.
   This is the structural piece the rest of the release rests on: without it,
   P6 credits Combat Research's *quoted granted trigger* row — the ability
   nothing executes — instead of the conditional clause being built.
3. Route a clause the statics rung genuinely owns to the statics row
   **regardless of the compiler's `kind`**. Aqueous Form is the case: the
   engine grants `unblockable` for the bare "Enchanted creature can't be
   blocked" form, while the clause compiles `kind=spell/unparsed`, so the row
   chain never asks and scores it dead.
4. Drop the `abilities.length === 0` gate on the cost-modifier extras row.
   Affinity works (0.4.4 shipped it) but is scored dead on Demonic Junker,
   Emry and Thought Monitor, all of which have three compiled abilities.
5. Teach the chain about `seedEnterCounters` by asking the rung, the way it
   already asks `handSize` and `equipment`. One row serves both Deep Forest
   Hermit's `Vanishing 3` and Threefold Thunderhulk's enters-with-counters.

**Both directions, enumerated before the commit lands.** Roughly six phantom
SERVED abilities come off; roughly six phantom DEAD ones come back. Nobody in
the scoping pass netted the two directions — every cluster hunted over-counts
only.

**Pass condition:** merged abilities end within ±2 of 409; merged cards do not
move; every individual movement is enumerated card-by-card in this file before
the commit. Preset **cards** must not move; preset **abilities** will fall
(Mind Flayarrrs at minimum) and that is correct.

**Files:** `scripts/coverage-report.mjs`, `src/engine/statics.js` (new export
only, no behaviour change).

### P1 RESULT — LANDED. Merged **409 → 413/581**; cards held at 237/310.

The ±2 estimate was wrong in the honest direction: **+9 restored, −5 removed,
net +4.** Every movement, both directions:

| card | before → after | why |
|---|---|---|
| Demonic Junker | 1/3 → 2/3 | `Affinity for artifacts` — executed since 0.4.4 A3, asked only as an extras row gated on the card having NO abilities |
| Emry, Lurker of the Loch | 1/3 → 2/3 | same |
| Thought Monitor | 2/3 → 3/3 | same |
| Aqueous Form | 2/3 → 3/3 | statics grants `unblockable` (0.6.0 E6) while the sentence compiles `spell/unparsed`, so the row chain never asked |
| Hollowmurk Siege | 0/3 → 1/3 | an as-enters choice; `asEnters.js` was never a rung the report asked about |
| Deep Forest Hermit | 2/3 → 3/3 | `Vanishing 3` — the machine has run both halves since 0.2.2 Q1 |
| Delighted Halfling | 1/2 → 2/2 | its `or`-form mana line; the restriction **is** enforced (0.5.1), verified |
| **Imprisoned in the Moon** | 1/2 → 2/2 | **a TRUE report of a FALSE engine behaviour** — see below |
| Threefold Thunderhulk | 1/3 → 2/3 | enters-with-counters, run by `seedEnterCounters` on the entry path |
| Xander's Lounge | 3/3 → 2/3 | its `Cycling {3}` was never served; `landEntry` was answering for it |
| Zagoth Triome | 3/3 → 2/3 | same |
| Savai Triome | 3/3 → 2/3 | same |
| Bojuka Bog | 3/3 → 2/3 | "exile target player's graveyard" is unserved; `landEntry` was answering for it |
| Tomb Fortress | 3/3 → 2/3 | its `{2}{B}{B}{B}, {T}, Exile this land:` activation is unserved |

**Imprisoned in the Moon is worth stating plainly.** Its mana row now scores
served because `getManaProduction` really does hand the *Aura* a `{T}: Add {C}`
read out of the quoted ability inside its own text — the P2(b) cheat. P1's job
is to make the report agree with the engine; P2's is to fix the engine, after
which this row goes back to dead and the card drops a bucket. Suppressing it
here would have hidden a live bug inside an honesty milestone.

**Two questions were added that the plan did not have**, both found by
enumerating rather than trusting the net: the as-enters rung and
`effectiveTypeLine` (Roaming Throne's 4/4 was entirely carried by the
card-level `replacement` arm — narrowing it alone would have taken two abilities
off a card that genuinely serves all four).

**One over-claim was introduced and caught before commit.** The first draft of
the mana question asked `getManaProduction` with the card's own type line.
`getManaProduction` derives mana from BASIC LAND TYPES as well as from text, so
a Triome — `Land — Island Swamp Mountain` — answered "yes, mana" to every clause
printed on it, and `Cycling {3}` scored as a working mana ability. It is asked
with a neutral type line now, which is the only question a row is entitled to:
does THIS TEXT produce mana?

**Presets: cards unchanged in all seven** (66/63/39/41/51/46/50). Abilities
Elves 93→96, Simic 98→97, Planar Portal 75→72, Draconic Rage 93→94, Lorehold
93→93, Mind Flayarrrs 79→84, Imperium 100→101.

`--json` gained `perCard`, without which the pass condition could not be
checked — the only visible number was the net, which is exactly how a milestone
hides an over-count under a restoration.

---

## P2 — "Confidently Wrong" · three shipped cheats · NEAR-FLAT, DECLARED

**Cost: medium. Depends on P1.**

Three places the engine deterministically does the wrong thing. None of these
is coverage; all three are worth more than the coverage attached to them.

**(a) A registry entry claims every ability of the card it is on.**
`resolveScriptedItem` consults `matchEffect` *above* the compiled rung, and
both the `reanimate` and `recursion-to-hand` entries read
`(card.originalCard || card).rulesText` — the whole card, never the resolving
clause. `reanimate` got the 0.6.0 E2 `isWrapper` guard; `recursion-to-hand`
never did. Live consequences:

- **Casting Tezzeret, Master of the Bridge** (Eggman) returns a free artifact
  from the graveyard to hand and **the planeswalker never enters the
  battlefield**.
- **All three of Sheoldred, Whispering One's abilities** (Kroxa) — including
  the bare `Swampwalk` line — match `reanimate`.
- **All three of Liliana, Death's Majesty's loyalty abilities** (Kroxa) match
  `reanimate`. The `+1` mints no Zombie and mills nothing, the `−7` destroys
  nothing, and the `−3` — the one that is actually correct — is the one the
  report scores dead.

Fix: one exported `registryTextOf(card)` helper, routed through by `reanimate`,
`recursion-to-hand`, `land-ramp-search` and `etb-tutor-to-hand`, so the two
cannot drift again. **The fallback to whole-card text is load-bearing** — a
trigger wrapper does not reliably carry `ability`, and four decks' worth of
recursion depends on it. In the same commit: narrow `wholeCardRung`'s
`registry` arm and add the wrapper-level `matchEffect` question to both the
bucket check and the row chain.

**(b) An Aura taps for free colourless mana.** `getManaProduction` reads the
quoted ability inside Imprisoned in the Moon's own text and concludes the
*Aura* produces `{C}`. Refuse a mana line whose activation half contains a
quotation mark. **Demotes Imprisoned in the Moon from `mana` to `silent`: −1
card in Esix, declared.**

**(c) Cultivator Colossus dies the instant it resolves.** `getStats` returns
`{power:0,toughness:0}` for a `*` P/T, and the toughness SBA fires. Take the
containment, not the CDA parser: treat an uncomputed star P/T as *unknown*, not
zero. That is a narrowing — fewer deaths — at about three lines. The full
CR 604.3 rung is 0.7.1; it also saves four preset bodies that die on entry.

**(d) Rider, because P2 already touches Liliana:** admit a creature **subtype**
into `parseWipeFilter`'s exclusion gate as `notSubtypes`. Mandatory in the same
change: replace the `tl.includes(...)` substring test in the `DESTROY_ALL`
applier with a word-boundary test — proven unsound, `notTypes:['ox']` spares
Fox and `['rat']` spares Pirate. Gate the subtype on a closed vocabulary or
this re-opens the 0.3.2 wipe-filter over-claim.

**Pass condition:** merged abilities within ±2; merged cards −1 (Imprisoned in
the Moon) and **no other card loss** — specifically Dr. Eggman stays at 78.
Plus a real drive: cast Tezzeret and confirm he enters; activate all three
Liliana abilities and confirm each does what it prints. Unit tests will not
catch this — the existing reanimate test builds its wrapper with the whole
card's text and passes under the bug.

**Blast radius, the one genuinely unmeasured risk in this plan:**
`registryTextOf` changes what claims a clause for Sheoldred, Golbez, The
Cruelty of Gix, Priest of Fell Rites, Out of the Tombs, Metalwork Colossus,
Sanctum Gargoyle, Angel of the Ruins, Solemn Simulacrum and Space Marine Scout.
Each needs a drive before P2 is called safe.

---

## P3 — "The AI Can Wear Its Auras" · FLAT, DECLARED

**Cost: small. No dependency.**

Not in any probe dossier, and the largest pure-playability defect found:
**the Practice-Mode AI cannot attach an Aura at all.**

- `dummyAi` pushes `CAST_SPELL` with **no `targetCardId`** for every non-modal
  spell; only the modal branch computes targets.
- `attachAuraOnResolve` needs `item.targetCardId` and falls through to
  `return card; // no/vanished target: enters unattached`.
- `sweepOrphanedAuras` filters on `isAura(c) && c.attachedTo && …` — an Aura
  that was **never** attached has no `attachedTo`, **so it is never swept**. It
  sits on the AI's battlefield permanently, granting nothing, unremovable.
- `aiValidation` has no branch for a plain Aura cast, so nothing refuses it.

The player path is correct, and the AI *equips* correctly. Auras have no second
chance.

**What it does:** `dummyAi` picks a legal host via `canEnchant` (already
exported, already used by the player path); an Aura with no legal host is
**held, not cast**; `aiValidation` refuses an untargeted Aura cast so the LLM
path is covered too.

**Ability delta: zero. Declared flat.** Its value is that P6's fourteen
abilities are player-side-only until it lands.

**Pass condition:** report unchanged in every deck and every preset. Verified by
a drive, not the report.

---

## P4 — "Two Entries and a Pronoun" · the first positive milestone

**Cost: small. No dependency.**

`TARGETING_KINDS` has six entries. Two atoms with fully working emitters are
missing from it. The `ADD_COUNTER` emitter already refuses an unaimed atom;
handed a `targetId` it emits the complete pair. The H7a warning that lives
inside `TARGETING_KINDS` is about adding an entry whose *emitter cannot serve* —
here the emitter serves, so the precedent supports this rather than forbids it.

1. Add `counter` and `targetGrant` to `TARGETING_KINDS`.
2. **Mandatory companion narrowing:** the spec carries only `opponentOnly`, so
   Snakeskin Veil's *"target creature you control"* would offer the opponent's
   board — a **widening**, the only one anywhere in this plan. Add an
   `ownSideOnly` sibling.
3. One alternation: the rider template is `/^it gains (.+?) until end of turn$/i`,
   so *"That creature gains …"* is unparsed while the identical sentence with
   the pronoun swapped compiles.

| card | deck | today | after |
|---|---|---|---|
| Snakeskin Veil | deck B | `spellParsedNoEmit` 0/1 | **executable 1/1** |
| Eutropia the Twice-Favored | deck B | `silent` 0/1 | **executable 1/1** |
| Rogue's Passage | deck B | 1/2 | **2/2** |

**Delta: +2 cards / +3 abilities, all Kotis.** Report teaching required: **none**
— the probe supplies a target once the entry exists. Say so explicitly in the
commit, against §1a's recurring trap.

---

## P5 — "The Attach Scan Tells the Truth" · FLAT, DECLARED

**Cost: medium. Depends on P1.**

Two defects on HEAD, both in `computeStatics`' attached-permanent loop.

**(a) A live OVER-claim: there is no `for each` guard on the attach path.** The
`FOR_EACH_ANY` guard lives inside `staticClauses`, which is the one scan in the
file this loop never calls. Measured with a real host on an otherwise empty
board:

```
Ancestral Mask       "+2/+2 for each other enchantment on the battlefield"  ->  +2/+2
Blackblade Reforged  "+1/+1 for each land you control"                      ->  +1/+1
Conqueror's Flail    "+1/+1 for each color among permanents you control"    ->  +1/+1
Strong Back          "+2/+2 for each Aura and Equipment attached to it"     ->  +2/+2
Thran Power Suit     "+1/+1 for each Aura and Equipment attached to it"     ->  +1/+1
```

**(b) A live UNDER-claim: `overclaimsKeyword` is a clause-level veto.**
Dragonfire Blade's readable `+2/+2` is discarded along with "hexproof from
monocolored"; Power Fist's `trample` with its quoted trigger; Winged Boots'
`flying` with `ward {4}`.

**What it does:** route the attach loop through `staticClauses` so it inherits
`FOR_EACH_ANY`; turn `overclaimsKeyword` into an item filter **for the
parameterised-keyword arm and the quote arm ONLY**; relax `ATTACH_RE`'s tail to
accept the comma form (Demonic Embrace); and **extend
`unclaimedStaticRestriction` with a quote arm and a `hexproof from` arm in the
same commit**.

**The judgement call, made deliberately.** That last item means Dragonfire Blade
and Power Fist **do not flip to executable**, because half of each printed
sentence still does nothing. Flipping them without the guard recreates the
Aether Tunnel shape 0.6.0 E1 was written to close, one keyword family over. The
reach here is therefore **zero**; the value is that the game stops lying.

**Card delta 0, ability delta 0. Declared flat.** Do not let (a) be reverted:
five cards getting *weaker* in play is the correct answer and will read as a
regression to anyone playing the deck.

---

## P6 — "Conditional and Parameterised Attach" · the centre of gravity

**Cost: large. Depends on P1 (the per-clause verdict) and P5 (the scan routed
through `staticClauses`).**

1. **One shared predicate, consulted by two modules.** Export
   `attachClauseServed(sentence)` from `statics.js`; `STATIC_RE` in the compiler
   consults it before routing an attach clause to `kind:'static'`. Without this
   the rest is invisible to the report — the compiler currently requires
   `(equipped|enchanted) creature (gets|has)` adjacency, so *"As long as
   enchanted creature is green, it gets +1/+1…"* compiles `spell/unparsed` and a
   `statics.js`-only change moves nothing. **Architecture rule 9 applies**: the
   compiler may only *claim* the clause when the scan can actually read it.
2. **Conditional attach scan** — `^as long as (equipped|enchanted) creature`,
   with a **closed** `HOST_CONDITIONS` vocabulary (`legendary`, the five
   colours, `attacking alone`). An unrecognised condition grants **nothing**.
3. **`keywordParams.ward`** → widen `wardCost(card, staticsMap)` and thread the
   map at its three call sites. The flow behind it is already wired for printed
   ward.
4. **`addedTypes`** → widen the **existing, already-wired**
   `effectiveTypeLine(card, staticsMap)`. This settles the type-grant primitive
   in favour of **derived**, honouring the in-code argument at its header and
   killing the three-mechanism collision three clusters walked into
   independently.
5. **`blockExcept`** → one branch beside the existing flying branch in
   `blockPairError`, which already implements exactly this shape.
6. **`landwalk`** plus a defending-player-lands branch — Trailblazer's Boots,
   which is in Kotis under its flavour name "Lórien Brooch".
7. **"Commander" as an anthem subject** — Guardian Augmenter, whose two clauses
   already compile `static/exact` and are refused only because the subject
   vocabulary has no such noun. Commander is the one subject the format
   guarantees has exactly one referent.
8. The **hexproof / shroud reminder-text paraphrases** as plain
   `grantedKeywords` entries — no new field.

| card | today | after |
|---|---|---|
| Canopy Cover | `silent` 1/3 | **3/3** |
| Favor of the Overbeing | `silent` 1/3 | **3/3** |
| Combat Research | `staticPartial` 1/3 | **2/3** |
| Security Bypass | `staticPartial` 1/3 | **2/3** |
| Winged Boots | `staticPartial` 1/2 | **2/2** |
| Thran Power Suit | `staticPartial` 1/2 | **2/2** |
| Brotherhood Regalia | `staticPartial` 2/3 | **3/3** |
| Demonic Embrace | `staticPartial` 1/3 | **2/3** |
| Trailblazer's Boots | 1/2 | **2/2** |
| Guardian Augmenter | 1/3 | **3/3** |
| Champion's Helm | 2/3 | **3/3** |

**Delta: +10 cards / +14 abilities, all Kotis.** Kotis → **76/88 cards, 133/171
abilities**; its `staticPartial` bucket goes 10 → 0.

*Honesty note, to be written into the record rather than discovered in play:*
Dragonfire Blade and Power Fist stay non-executable. Combat Research and
Security Bypass reach 2/3, not 3/3, because granting a **triggered ability** to
a host is a different rung. Demonic Embrace's graveyard-cast rider stays dead.

**Report teaching, in the same commit or it drifts:** `attachClauseServed` is
the single shared answer for both modules; `ownsStaticGrant` gains its
`COND_ATTACH` arm **only through the per-clause function** — a card-level arm
would mark Combat Research's quoted-trigger row served, manufacturing a fresh
phantom of exactly the §1a class inside the milestone meant to fix it;
`unclaimedStaticRestriction` retires arms **one-for-one** with the capability
replacing each.

---

## P7 — "One Keyword Cost Seam" · crew and cycling · CUT THIS FIRST IF LONG

**Cost: medium-large. Depends on P1 and on P6's type primitive.**

`KEYWORD_COST_RE` and `CREW_RE` parse **nine** keyword-cost abilities to
`confidence:'exact'` with fully parsed costs. The only consumers of
`ability.keyword` in the whole non-test tree are three sites, and all three test
`=== 'equip'`. **One seam, nine keywords, three call sites, one served.** This is
0.3.2's inverse: a whole rung absent rather than a template unfed.

Build the executor once at those three sites, then serve **crew** and
**cycling**. `flashback` and `unearth` are explicitly out — they need the cast
origin list widened, a resting-zone rider duplicated at four sites, and a
delayed exile. That is 0.7.1.

Today `validateCosts` returns `{ok:true}` for `Crew 3` with **zero creatures on
the battlefield**, and clicking it pays nothing, taps nothing and resolves to
nothing — a rules violation independent of the missing effect, and one that
makes every Vehicle on the board look like a live response to `canRespond`.

Crew's cost half is four branches beside the existing `tapOther` ones, with a
`metric:'power'` threshold rather than a count. **`payNonManaCosts` must call
`takeChoice(atom)`** or `needIndex` silently shifts every subsequent atom's
picks by one; no card in the corpus would catch it, so the invariant needs the
test. Crew's effect half is an until-end-of-turn type grant, and it **uses the
derived primitive P6 settles**, not a second stamped one.

`CostChoiceModal`'s threshold mode is not polish, it is the wiring — without it
the report moves and the game does not, the exact 0.5.1 lesson-2 failure.
Related: **do not write `crewForAi`.** `equipForAi` is exported, has three
assertions, carries a header comment falsely claiming a call site, and **is
called from nowhere** — the AI equips through the inline branch in
`aiExecutor`. Wire crew through the path the AI genuinely walks.

**Delta: +2 cards / +5 abilities in Dr. Eggman** (Nautiloid Ship and
Weatherlight flip; Demonic Junker, Reaver Titan and The Indomitable gain their
Crew rows). Cycling restores the three Triome rows P1 removes — **net zero
against today's baseline, and say so out loud** — and flips Shark Typhoon in
preset Simic Ramp. Preset Forces of the Imperium **50/83 → 51/83 cards,
100/161 → 103/161 abilities**.

---

## Deliberately not doing

- **CR 613 characteristic layers.** +1 card (Witness Protection) for a new
  module, against 259 non-test `typeLine` reads and 211 `rulesText` reads, and
  a stamped model that contradicts the in-code decision at
  `effectiveTypeLine`'s header. **P2 takes both of its bugs.** A real gap, a
  bad buy.
- **CR 707 copies, and Esix.** Esix is the only dead commander of the four, so
  it is genuinely valuable — but it was claimed twice by two clusters with
  **incompatible decision channels** (`pendingCardPick` vs `chooseOne`) and both
  priced it large. Settle the channel before scoping it, and count it once.
  Gruff Triplets / Rite of Replication / Second Harvest are the strongest 0.7.1
  candidate after this release.
- **The CR 614 damage / life / draw / mana families.** Its cheapest member is 1
  card / 2 abilities for a new family plus a `resolveCombatSide` parameter. Its
  `hasReplacementEffect` gate is card-level and, without P1, would create **+4
  phantom abilities the instant the first regex lands.** P1 removes that hazard
  for free.
- **Valgavoth and the graveyard funnel.** Cards reach a graveyard from 21
  enumerated inline sites. That is a release on its own.
- **Alt-cast from the graveyard.** The non-negotiable when it lands: a flashback
  cast that does not exile on resolve is unlimited free recursion, and the
  counter/fizzle path is the site people forget.
- **Planeswalker loyalty coverage** beyond P2's bug and its `−7` rider. Oko `+1`
  needs CR 613; Oko `−5` needs a second target channel through activation;
  Tasha `−3` needs a use counter on `castPermission`, which has no such field.
- **Modal triggered and activated abilities.** `modalExecutes` is **0 in all
  four decks** while three of seven presets score 1–2 — the rung exists and the
  user's decks get nothing from it. 5 cards, ~8 abilities, entirely unowned by
  the scoping pass. **Top 0.7.1 probe target**, not unscoped work in this plan.
- **Myriad (Cybermen Squadron).** A faithful myriad reads "for each opponent
  *other than* defending player". This engine is two-player, so a correct
  implementation creates **zero tokens, always.** Implementing it would be
  theatre and must never be scored as coverage.
- **The legend rule.** `sba.js` has none. Note it before the copies work does.
- **Biovisionary, Missy, The Valeyard.** Alternate win, face-down permanents and
  voting: none of the three concepts exists anywhere in `src/`.
- **The Kotis long tail P6 does not reach**, named so it is not rediscovered:
  Toski's attack *requirement*, Shadowspear's mass-lose-hexproof activation,
  Leyline Axe's opening-hand clause, Forgotten Ancient's counter-moving upkeep
  trigger, Bear Umbra's totem armor, Conqueror's Flail's casting restriction,
  Strong Back's two cost reducers, Inquisitor's Flail (needs the CR 614 damage
  family). **Two cheap riders if P6 has room:** Rancor's graveyard-return
  trigger and Wingspan Stride's return-to-hand activation, one unparsed atom
  each.

---

## The honesty edges, stated once

1. **P5's item filter applies to two arms only** — parameterised keywords and
   quotes. If `if`/`unless`/`while`/`except` become item filters, *"gets +2/+2
   and has flying if you control an Island"* grants an unconditional +2/+2.
   That is the silent over-claim the whole file exists to prevent.
2. **P6 must not relax `NOT_A_STATIC` on the anthem path.** Its `as long as` arm
   is what refuses Jor Kadeen in a shipped precon with none of the three
   artifacts. The conditional vocabulary is a new pattern on the **attach path
   only**.
3. **`HOST_CONDITIONS` is closed.** An unrecognised condition grants nothing.
4. **Stacked wards use `Math.max`, deliberately.** Two granted wards are two
   triggers in real Magic; the modal charges one. Write the reason at the site
   or someone will "fix" it into a sum.
5. **P4's `ownSideOnly` is not optional.** It is the only widening in the plan.
6. **P7 must not loosen `CREW_RE`.** `/^crew (\d+)$/i` is strict and that is why
   nothing over-claims. Architecture rule 1 wearing a different keyword.
7. **P2(d) must gate the subtype vocabulary**, or it restores the 0.3.2
   filter-that-matches-nothing behaviour.
8. **P3 must hold, not cast, an Aura with no legal host.** Casting it anyway and
   letting it enter unattached is the current bug with a target picker bolted on.
9. **Darksteel Mutation is the dangerous preset card for P6's `addedTypes`** —
   *"is an Insect artifact creature … and it loses all other abilities, card
   types, and creature types"* is a type-**setting** clause a sloppy regex reads
   as a grant while ignoring the "loses all". Anchor strictly on *"in addition
   to its other types."*

---

## Results

*(filled in as each milestone lands)*

| milestone | cards | abilities | notes |
|---|---|---|---|
| baseline (HEAD) | 237/310 | 409/581 | |
| **P1** One Verdict Per Clause | 237/310 | **413/581** | +9 restored, −5 removed; presets flat on cards |
| **P2(a)** the resolving clause | **243/310** | **421/581** | six cards the report had always under-counted |
| **P2(c)** star P/T CDAs | 243/310 | 421/581 | byte-identical, declared; recovered from an unmerged branch |
| **P2(b)** the Aura's free mana | **242/310** | **420/581** | −1 card, declared: a cheat removed |
| **P3** the AI wears its Auras | 242/310 | 420/581 | flat, declared; presets flat |
| **P4** two atoms nothing aimed | **245/310** | **424/581** | +3 cards incl. a commander; presets ROSE |
| **P5** the attach scan tells the truth | **240/310** | **419/581** | −5 cards, declared; presets untouched |
| **P6** conditional + parameterised attach | **244/310** | **427/581** | +4 cards, all Kotis; Imperium +1 |
| **P6b** the computable `for each` | **246/310** | **429/581** | +2 cards, both Kotis |
| **P7** crew | **247/310** | **434/581** | +1 card / +5 abilities; Imperium +1 |

**FINAL: merged 247/310 cards (79.7%), 434/581 abilities (74.7%)** — the
projected ability total exactly, from a different distribution than projected.

| deck | cards | abilities | at baseline |
|---|---|---|---|
| deck A | **80/90 (88.9%)** | **131/162 (80.9%)** | 78/90 · 126/162 |
| **Kotis, the Fangkeeper** | **68/88 (77.3%)** | **127/171 (74.3%)** | 64/88 · 116/171 |
| deck C | 57/74 (77.0%) | **92/125 (73.6%)** | 58/74 · 88/125 |
| deck D | **84/100 (84.0%)** | **137/177 (77.4%)** | 79/100 · 131/177 |

Kotis — the deck this release was scoped around — goes **67.8% → 74.3%** of its
abilities. Kroxa gains most on cards (79 → 84), almost all from P2(a)'s registry
fix. Esix loses one card on purpose (P2(b)) and gains four abilities.

Preset floor: Elvish **67**/78, Simic 63/78, Planar Portal **40**/75, Draconic
Rage **42**/75, Lorehold 50/82, Mind Flayarrrs **47**/82, Imperium **53**/83 —
six of the seven above their 0.6.8 baseline, and the seventh (Lorehold) lost a
live cheat (see P2(a)).

---

## P7 RESULT — LANDED. 246 → 247 cards, 429 → 434 abilities.

All five Vehicles in the corpus gain their Crew row — Nautiloid Ship,
Weatherlight, Demonic Junker, Reaver Titan, The Indomitable — and Demonic Junker
completes. Preset Forces of the Imperium 52 → **53** cards, 103 → **106**
abilities. No other preset moves.

The rules violation this closes is independent of the missing effect:
`validateCosts` answered `{ok: true}` for "Crew 3" with **zero creatures on the
battlefield**, so clicking it paid nothing, tapped nothing, pushed an ability on
the stack and resolved to nothing — and every Vehicle therefore looked like a
live response to `canRespond`.

Driven end to end: refuses with no creatures; the auto-picker takes the fewest
creatures reaching the threshold (a lone 4/2 over a 1/2 plus a 4/2); paying taps
them with a log line; the Vehicle becomes `Legendary Artifact Creature — Vehicle`
and `canDeclareAttacker` goes from *"is not a creature"* to ok; crewing twice is
idempotent; `cleanBattlefield` restores the printed line at end of turn.

Crew took the **stamp**, not P6's derived read, and the distinction is the
point: `effectiveTypeLine` is right for a CONTINUOUS type change, crew is
DURATIONAL and read by ~50 direct `card.typeLine` sites, so one field with one
restore site makes all of them correct without threading a map through any.

**CYCLING DEFERRED, with the reason.** It is activated from HAND, and
`activatableAbilities` is reached from exactly one place — the battlefield
permanent's ability picker. No hand-card activation surface exists anywhere in
the app, so cycling needs one built: the same shape as the cast-origin widening
flashback and unearth need, and not a rider on this seam. Its value is three
Triome rows that net to zero against the pre-P1 baseline plus one preset card.

---

## The named follow-ups this release leaves

Each is a real gap with a written reason, and each says in-code what would
retire it:

1. **A consumer for `addedTypes`.** The data is right and nothing reads it.
   Wiring one retires the exclusion in `grantsAnything` and the
   "in addition to its other types" arm of `unclaimedStaticRestriction`, and
   wins Brotherhood Regalia and Demonic Embrace.
2. **`nonbasic landwalk`**, which needs the defending player's lands threaded
   through `blockDeclarationError`, `assignAiBlocks` and both UI paths. Wins
   Trailblazer's Boots.
3. **A hand-card activation surface**, which serves cycling and is the
   precondition for flashback, unearth and escape.
4. **The trigger funnel's ability identity.** `registryTextOf` keeps a
   whole-card fallback because a trigger wrapper carries no `ability`; teaching
   `events.js` which ability fired closes Sheoldred's each-opponent upkeep and
   The Cruelty of Gix's chapters I–II, both of which still resolve as
   reanimations.
5. **P2(d)**, the wipe-filter subtype rider: one clause in the corpus
   (Liliana's `−7`), gated behind replacing the `DESTROY_ALL` applier's
   substring type test with a word-boundary one.

---

## P2 RESULTS

**P2(a) — LANDED. 237 → 243 cards, 413 → 421 abilities.**
Every registry entry read the whole card rather than the resolving clause, and
the scripted rung sits ABOVE the compiled rung and answers `handled: true` — so
a wrong match did not add an effect, it REPLACED the card's resolution. On the
player's side, where these entries return a REQUEST, the completion handler
popped the stack item and applied only the picked card, so the permanent never
entered at all.

- Casting **Tezzeret, Master of the Bridge** returned a free artifact from the
  graveyard to hand and **the planeswalker never entered**. Same shape for
  Sanctum Gargoyle, Golbez, Metalwork Colossus, Eternal Witness.
- All four of Tezzeret's loyalty abilities returned an artifact. All three of
  **Liliana, Death's Majesty**'s reanimated — the `+1` minted no Zombie and
  milled nothing, the `−7` destroyed nothing.

`registryTextOf` is the one place that decides which text an entry may read;
`scriptedSpellShapeOk` is the non-wrapper type gate `reanimate` got in 0.6.0 E2
and its three siblings never did. **The fallback to whole-card text is kept
deliberately** — a trigger wrapper carries no `ability`, and for a self ETB its
`rulesText` is prose with no clause in it. The residual cost is named in-code:
Sheoldred's each-opponent upkeep and The Cruelty of Gix's chapters I–II still
route to the same entry. Closing that means teaching the trigger funnel which
ability fired.

*Refuted from the scoping pass:* Sheoldred, Liliana, The Cruelty of Gix, Priest
of Fell Rites, Out of the Tombs, Necromancy and Animate Dead do **not** match at
card level — the 0.6.0 E2 guard already covers them. The bug is at the WRAPPER
level only.

*The report had to be taught in the same commit*, and six cards it had always
under-counted came back with it: Sheoldred, Necromancy, Out of the Tombs, Priest
of Fell Rites, Sister Hospitaller, Sakura-Tribe Elder were all scored `silent`
while the engine has served them all along.

*Preset*: Lorehold 51 → 50, and it is a live cheat removed —
`etb-tutor-to-hand` was matching **Angel of the Ruins** on its PLAINSCYCLING
reminder text, so casting it in a shipped precon tutored a Plains into hand and
the Angel never entered.

**P2(c) — LANDED, and it was not written, it was RECOVERED.**
Scoping the planned three-line containment turned up an earlier commit — a
complete CR 604.3 implementation with 31 tests, written 2026-08-21, sitting on
an abandoned agent branch, **never merged**, 79
commits behind. The project's own memory records it as landed. It was not.
Cherry-picked and conflict-resolved against four hunks: the sharp one is
`DAMAGE_CREATURE`, where 0.6.3 H7a and this branch independently taught the same
site to read through the statics layer for different reasons. Resolved to
`effectiveStats`, one formulation, so that site and the SBA cannot drift again.
Cultivator Colossus is 4/4 with four lands and lives; unreadable CDAs read 0/1
rather than dying on entry. **Coverage byte-identical, presets unchanged.**

**P2(b) — LANDED. 243 → 242 cards, declared.**
`getManaProduction` split Imprisoned in the Moon's line on the colon and read
the QUOTED ability inside it, so the Aura tapped for a free `{C}` that
`solveManaPayment` spent. Measured over all 709 cached corpus cards, the
quotation-mark guard changes **exactly one card**; the four others carrying a
quoted mana ability are Treasure reminders already refused by the
activation-cost filter, which the test says out loud rather than crediting the
wrong line.

**P2(d) — DEFERRED, with the reason.** The wipe-filter subtype rider reaches
**exactly one clause in the whole corpus** (Liliana's `−7`), and taking it
requires a closed subtype vocabulary plus replacing the `DESTROY_ALL` applier's
substring type test with a word-boundary one. That substring test is sound
*today* — the current TYPES vocabulary has no colliding pair — and only becomes
unsound *because of* this change, so it is a prerequisite rather than an
independent bug. One ability is not worth re-opening the 0.3.2 wipe-filter
over-claim for in this release.

---

## P3 RESULT — LANDED. Flat, as declared.

Three defects that only add up to a visible bug together: `dummyAi` cast every
non-modal spell with no `targetCardId`; `attachAuraOnResolve` needs one;
and `sweepOrphanedAuras` filtered on `attachedTo` being **set**, so an Aura that
was never attached was not orphaned by that test and was **never swept**. Every
Aura the practice AI cast sat on its battlefield for the rest of the game,
enchanting nothing and impossible to remove.

`bestAuraHost` asks `canEnchant` — the engine's own answer, already used by the
player's path — searches both battlefields, and **holds** an Aura with no legal
host rather than casting it. `aiValidation` refuses an untargeted or
illegally-targeted Aura cast, so the LLM path is bound by the same rule and
architecture rule 4 survives: the validator refuses rather than choosing a host
for the model. The sweep implements CR 704.5m properly and exempts an "Enchant
player" Curse.

---

## P4 RESULT — LANDED. 242 → 245 cards, 420 → 424 abilities.

| card | before → after |
|---|---|
| Snakeskin Veil | `spellParsedNoEmit` → **executes** |
| Eutropia the Twice-Favored | `silent` → **executes** |
| **The Thirteenth Doctor** | `silent` → **executes** — a COMMANDER, not in the plan |
| Rogue's Passage | 1/2 → **2/2** |

Presets **rose**: Elvish 66 → 67, Draconic Rage 41 → 42, Mind Flayarrrs 46 → 47.
Nothing fell.

Two things the plan did not have, both found by driving it:

- **`counter` needs a declining builder and `targetGrant` does not.** A counter
  atom's `target` holds the whole phrase, and on a SELF counter that phrase is
  the card's own name — so the first draft made Chasm Skulker's trigger demand a
  target nobody supplies and its counter never landed. An existing test caught
  it. The guard is the same test the ADD_COUNTER emitter makes.
- **Both `targetGrant` templates emitted their atom with no `target` field**, so
  the kind stayed invisible to the table even after being added. They carry the
  filter now, which is also what lets `ownSideOnly` see the qualifier.

Report teaching required: **none** — `probeTargetFor` supplies a target the
moment the entry exists. Worth saying out loud against §1a's recurring trap.

---

## P5 RESULT — LANDED. 245 → 240 cards, declared negative.

Both defects confirmed by measurement before anything was written, and all
seven presets came through **completely unchanged** in both numbers.

The over-claims closed, measured with a real host on an otherwise empty board:
Ancestral Mask granted +2/+2 for zero enchantments, Blackblade Reforged +1/+1
for zero lands, Conqueror's Flail +1/+1 for zero colours, Strong Back and Thran
Power Suit likewise. The under-claims opened: Dragonfire Blade grants its +2/+2,
Power Fist its trample, Winged Boots its flying, Demonic Embrace its flying
through the comma form.

**The judgement call held.** None of those cards became executable —
`unclaimedStaticRestriction` gained a quote arm and a `hexproof from` arm in the
same commit, so the game stopped lying without the report starting to. Reach
zero by design.

**One bug found on the way**: `unclaimedStaticRestriction` split raw text, and a
cut through a triggered ability's line produced a fragment carrying both
"enchanted creature" and a stray quotation mark — so Animate Dead was named a
partial static claim for a piece of its ETB trigger. It reads the same sentences
the grant scan reads now.

---

## P6 RESULT — LANDED. 240 → 246 cards, 419 → 429 abilities.

| card | before → after | what did it |
|---|---|---|
| Canopy Cover | `silent` 1/3 → **3/3** | `blockExcept` + the hexproof longhand |
| Favor of the Overbeing | `silent` 1/3 → **3/3** | two independent colour conditions |
| Guardian Augmenter | 1/3 → **3/3** | "commander" as an anthem subject |
| Champion's Helm | 2/3 → **3/3** | "as long as … is legendary" |
| Winged Boots | 1/2 → **2/2** | a granted ward that carries its cost |
| Thran Power Suit | 1/2 → **2/2** | the computable `for each` + its ward |
| Strong Back | 1/4 → **2/4** | the computable `for each` |

All seven in Kotis. Preset **Forces of the Imperium 51 → 52** on Bastion
Protector, whose "Commander creatures you control get +2/+2 and have
indestructible" is real for the first time. Nothing anywhere fell.

**Two pieces of the plan were built, measured, and then DELIBERATELY NOT
CLAIMED**, both for the same reason — nothing reads them:

- **`addedTypes`** is recorded and `effectiveTypeLine` can read it, but no call
  site passes it the statics map, so a creature that "is an Assassin in addition
  to its other types" is an Assassin to nobody. It is excluded from
  `grantsAnything` and `unclaimedStaticRestriction` keeps naming the type grant.
  Costs Brotherhood Regalia and Demonic Embrace, which the plan had projected.
- **`nonbasic landwalk`** went into the keyword vocabulary and came back out.
  Landwalk is not a property of the attacker alone — it needs the DEFENDING
  PLAYER'S LANDS, and `blockPairError` has no board in any of its four call
  sites. Costs Trailblazer's Boots.

Both exclusions say in-code exactly what wiring a consumer would retire. This is
the difference between the projected +10 cards and the delivered +6, and it is
the right side to be wrong on.

**A bug the new tests caught before commit**: a granted ability's closing quote
sits AFTER its full stop, so a tail arriving from the sentence split routinely
carries an opening quote and no closing one. Matching quote PAIRS found nothing
to strip, and a `ward {3}` printed inside somebody else's triggered ability
became the host's ward. Everything at or after the first quote mark is treated as
inside it now.

**The regression guards that matter**, each with its own test: the ANTHEM path
still refuses `as long as` (Jor Kadeen grants nothing with no artifacts);
`HOST_CONDITIONS` is closed and an unrecognised condition grants nothing;
Darksteel Mutation's type-SETTING clause is not read as a type grant; a
`can't be blocked except by` phrased in anything but known keywords stays
refused; ward takes the MAX of printed and granted, never the sum.
