# 0.6.3 — "Granted Keywords" (milestone prefix H)

**Scoped from one debug log, not from the roadmap.** A player saved
`debug-2026-08-23T15-23-55-191Z.json` after two things went wrong in the same
game. Both turned out to be the same shape of mistake, one rung apart: *a
question about a game object, answered without asking which layer owns the
answer.*

---

## H1 — the keyword-only attach clause

**The report.** "I played my commander Aesi, equipped him with Swiftfoot Boots,
passed to combat and tried to swing but was not allowed."

The log holds it exactly. Entry 553 is `[Equip] PLAYER equips "Lightning
Greaves" to "Aesi, Tyrant of Gyre Strait"` (it was Greaves, not Boots — same
card shape). Entries 571, 573 and 575 are three identical lines:

```
Combat: PLAYER declares ALL viable creatures as attackers.
```

and states 572/574/576 are byte-identical to 570. Three confident log lines, no
attacker declared, nothing changed. From the player's side that reads as a
frozen UI; it was a refused declaration with a log line that lied about it.

**Two defects, and fixing either alone changes nothing.**

**H1a — the grant never happened.** `ATTACH_RE` (`statics.js`) required a
`+X/+Y` before its optional `and has <kw>` tail. Lightning Greaves is
*"Equipped creature has haste and shroud."* — no P/T anywhere, so it matched
nothing and the host got no statics record at all. Same for Swiftfoot Boots and
Whispersilk Cloak. Live since Equipment landed in **0.2.2 Q3**, while
`equipment.js`'s own header promised the whole time that "stat/keyword grants
ride the Q2 statics layer".

This is `GRANT_RE`'s lesson one row over: 0.3.1 S4 taught the LORD path the
keyword-only shape ("Other artifacts you control have ward {2}") and left its
attach sibling behind.

**H1b — nobody asked.** `canDeclareAttacker(card)` took one parameter and
gated on plain `hasKeyword(card, 'haste')`. Even with a correct statics record
it would still have refused the swing. Haste is the keyword most often
*granted* rather than printed, and every consumer that decided something by it
read only the card.

**What landed.**

- `statics.js` grants keyword-only attach clauses, **anchored per sentence**
  like the 0.6.0 E6 `can't be blocked` scan. Unanchored, the same pattern reads
  `{2}: Equipped creature gains flying until end of turn` and grants flying
  permanently, for free — the over-claim direction, and the one nobody notices.
  A sentence carrying a quoted ability, a condition (`if`, `while`, `as long
  as`, `unless`, `except`), `until end of turn`, a ward cost, a type grant, or
  a qualified keyword (`hexproof from …`) **refuses whole**, which is 0.6.2
  G8's rule applied here.
- `hasKeywordWithStatics` moved from `statics.js` to `rules.js` and is
  re-exported from its old path. `rules.js` needs it and cannot import
  `statics.js` — `statics.js` imports `rules.js`. One tested copy, two import
  paths, for the reason `canActivateSorcerySpeed` is written down.
- `canDeclareAttacker(card, staticsMap)` and every consumer that decides by a
  keyword now asks the layer: attacker legality (player and both AIs), the
  vigilance tap at declare *and* at clear, the `{T}` cost gate, mana-source
  usability through `ctx.staticsMap`, block legality (`menaceError` gained the
  parameter its two siblings already had), and `mutations.js`'s indestructible
  checks.
- A statics host is now found across **both** battlefields. `auras.js` attaches
  to either side; this scan only ever searched the aura's own field, so an aura
  on an opponent's creature granted — and pumped — nothing at all.
- The lying log line says who was declared, or that nobody could be.

**No number moves, and that is the honest result.** `coverage-report` on the
playtest deck is byte-identical before and after: `unclaimedStaticRestriction`
already returned `null` for Lightning Greaves, so the report already called it
executable. What changed is that it now *is* — for the half of the sentence the
engine owns. See §"Still open" for the other half.

---

## H2 — the basic-land search that offered the whole library

**The report.** "When I played Migration Path it listed *many* nonland targets
such as Arixmethes."

*Migration Path* — "Search your library for up to two **basic land** cards, put
them onto the battlefield tapped, then shuffle." Arixmethes, Slumbering Isle is
a 12/12 Kraken.

**Root cause.** `land-ramp-search` parses the restriction correctly
(`{basicOnly: true, subtype: 'land', count: 2, tapped: true}`) and then handed
the picker `basicOnly: true` **and nothing else**. `basicOnly` was a field the
picker read only *inside* its fetch-land branch. With no `cardFilter`, no
`subtype`, no `fetchSubtypes` and no `rulesText`, the heuristic chain fell past
every branch to its last line:

```js
// Ultimate Fallback: Allow selecting any card
return () => true;
```

Nothing downstream re-validates the pick — the completion handler pushes it
onto the battlefield with `summoningSickness: false` and fires landfall. A
Kraken would have arrived hasted, with a bogus landfall trigger, off a land
search.

**What landed.**

- `land-ramp-search` and `ramp-search` emit an explicit **`cardFilter`**, the
  channel 0.3.4 V1 built for exactly this and the same descriptor shape
  `abilities.matchesSearchFilter` reads — so the picker and the engine agree
  about what is legal instead of guessing separately. `ramp-search` previously
  sent **no filter at all**: Cultivate, Kodama's Reach, Rampant Growth and Grow
  from the Ashes were correct only because the picker substring-matches
  `cultivate|reach|growth|ashes` in the card's **name**. One reprint and that
  reverts to offering the whole library.
- `parseLandRamp` stops reading a bare `"a land card"` as basic-only. The
  clause `|| phrase === 'land'` restricted every nonbasic the spell may legally
  find; it went unnoticed because the picker was ignoring `basicOnly` anyway,
  so the two bugs cancelled into "offers everything".
- `parseLandRamp` **refuses a noun that is not a land noun**. The pattern's
  `land` is optional, so *"search your library for up to two **creature**
  cards, put them onto the battlefield"* matched and the subtype fell back to
  `'land'`. Defense of the Heart was claimed as land ramp — and the AI branch
  is the worse half: it fetched two lands off a creature tutor and logged it as
  if it were right.
- The picker's predicate is lifted out of the modal into
  `components/librarySearchFilter.js`, so what a player may take out of their
  library is a unit-testable function rather than something you learn by
  rendering a modal and looking. It honours a standalone `basicOnly` as a
  belt — nothing in the tree reaches that line today, and it is there so the
  shape that caused this cannot fall through to "anything" again.

**The ability shape counts too.** `rampTextOf` reads an activated ability's
cost-stripped `effectText`, so **Sakura-Tribe Elder** (in the very deck from
the log) and **Burnished Hart** reach the same entry through `matchEffect`'s
`isAbility` path. Six broken ramp cards in that deck, not five. Pinned.

---

## H3 — the anthem that was never an anthem

**Not from the log — from the sweep the log's fix started.** `LORD_RE` and
`GRANT_RE` were GLOBAL regexes run over the whole rules-text blob, so the
phrase "<subject> you control get +X/+Y [and have <kw>]" was matched wherever
it appeared and turned into a permanent, unconditional, free continuous
effect. Measured with the real `computeStatics` against the seven preset decks
plus the playtest decks, with a bystander creature on the board and no mana
spent: **eleven cards over-claimed.**

| Card | Deck | What it handed out for free |
|---|---|---|
| Elvish Warmaster | Golgari Elves | +2/+2 and deathtouch to every Elf |
| Ezuri, Renegade Leader | Golgari Elves | +3/+3 and trample to every Elf |
| Joraga Warcaller | Golgari Elves | a flat +1/+1 with **zero** counters on it |
| Terror of Mount Velus | Draconic Rage | double strike, board-wide |
| Anger | Draconic Rage | haste, from the battlefield, where its condition is false |
| Barbarian Class | Draconic Rage | its **level 3** line, at level 1 |
| Jor Kadeen, the Prevailer | Lorehold Legacies | +3/+0 with no artifacts at all |
| Company Commander | Forces of the Imperium | deathtouch, board-wide |
| Bitter Reunion | playtest | haste, without the sacrifice |
| Heroic Intervention · Boros Charm · For the Emperor! · Overwhelming Stampede | — | one-shots, harmless in play, counted by the report |

The two Elves **stack**: +5/+5 with deathtouch *and* trample, on an empty
board, for zero mana, in a shipped precon. Higher user impact than either bug
in the log that started this milestone.

**The guard.** Same shape as H1 one row over — walk sentence by sentence,
anchor the subject, refuse a sentence that belongs to another rung. Closed
vocabulary, every rule paid for by a measured card:

| Refused | Because of |
|---|---|
| a `:` before the clause | Elvish Warmaster, Ezuri, Bitter Reunion |
| a line opening `Whenever` / `When` / `At the beginning`, including behind an ability word | Terror of Mount Velus, Company Commander (`Bring it Down! — Whenever …`) |
| `until end of turn`, leading or trailing | Overwhelming Stampede leads with it, For the Emperor! trails it |
| `as long as` / `if you control` / `only if` | Jor Kadeen (metalcraft), Anger (from the graveyard) |
| `for each` — a variable amount is not a flat one | Joraga Warcaller |
| a `•` mode | Boros Charm |
| a card with **no permanent type at all** | the four one-shots |
| everything below a level or stage marker | Barbarian Class's level 3 |
| everything below `[Back]` | this engine implements no transform |
| a **negated** subject (`Non-…`) | `[\w']+` cannot cross the hyphen, so "Non-Human creatures you control get +3/+3" drops the `Non-` and lands the anthem on exactly the creatures it excludes |
| `during your turn` | see the follow-up — a deliberate refusal, not an oversight |

An **ability-word prefix is stripped, not refused** — Inquisitor Greyfax's
"Unquestionable Wisdom — Other creatures you control get +1/+0 and have
vigilance", Cryptothrall's "Protector — …" and Vexilus Praetor's "Aegis of the
Emperor — …" are real statics hiding behind an italic label. But **some of
those labels are a gate**, and stripping one is precisely what exposes a clause
that is not in play: a Case's "Solved — Creatures you control get +1/+0" while
unsolved, its "To solve — …" condition read as a grant, and "Max speed — Other
creatures you control have first strike" at speed zero. Closed list, grows by
measurement.

**And one over-claim that has nothing to do with sentence shape.**
`matchesSubtype` asked `typeLine.includes('rat')`, which is true of
`Creature — Human Pirate`. Planar Portal ships Ogre Slumlord ("Rats you control
have deathtouch"), Piper of the Swarm ("Rats you control have menace") **and**
Dire Fleet Daredevil in the same hundred cards — so that precon's Pirates
quietly had deathtouch and menace. Now a word boundary.

**The regression half mattered more than the fix half.** 0.3.0 R1 exists
because a change in this file silently disabled every lord in the Elf deck, so
the guard was measured against the whole corpus in both directions:
**11 over-claims → 0, and all 17 legitimate statics still granting.** Five
defects were caught before landing, every one by running the corpus rather than
reading the patch — and two of them were *created by the guard itself*:

- A first cut refused any type line containing `sorcery`. Thranduil, Sindarin
  Liege // Silvan Rally is `Legendary Creature — Elf Noble // Sorcery —
  Adventure` — **an Elf lord**, refused by its own back half. The rule is now
  "has no permanent type", asked positively.
- `services/scryfall.js` stores a double-faced card as `[Front] …\n\n[Back] …`,
  and that marker sits in front of the subject, defeating the anchor. It killed
  the same Elf lord a second way, by a different mechanism.
- Per-line splitting *repaired* Barbarian Class's parse — at HEAD a newline
  bleed had accidentally kept it silent — and would have handed out board-wide
  haste that HEAD never did. The level gate is load-bearing, not optional. Same
  mechanism for a Spacecraft's `8+ |` station band.
- Stripping the ability-word prefix *exposed* a Case's unsolved "Solved — …"
  clause and a "Max speed — …" clause at speed zero. A label that is really a
  gate must not be stripped.

**The truth half.** `scripts/coverage-report.mjs` decided the `statics` bucket
from the COMPILER's ability kind, never from whether this module grants
anything, and that is where the two drifted. `ownsStaticGrant` is now the
shared answer both ask — the contract `hasCostModifier` and
`decisionServedTrigger` already have. Its first cut answered only for the
anthem patterns and demoted every Equipment and cost reducer in the corpus;
measured, corrected, and pinned. Six preset cards are now named instead of
counted: Joraga Warcaller, Anger, Barbarian Class, Jor Kadeen — plus **Pontiff
of Blight** ("Other creatures you control have extort") and **Vexilus Praetor**
("Commanders you control have protection from everything"), which never granted
anything and had been counted as working coverage the whole time.

**The numbers go down, and that is the pass condition** — 0.3.2's rule, applied
again:

| Deck | CARDS | ABILITIES | what moved |
|---|---|---|---|
| Golgari Elves | 87.2% → **87.2%** | 80.3% → **80.3%** | nothing — Joraga Warcaller is now *correct* rather than dropped |
| Simic Ramp | 79.5% → **78.2%** | 71.6% → **70.1%** | Murkfiend Liege |
| Planar Portal | 52.0% → **50.7%** | 50.0% → **49.3%** | Pontiff of Blight |
| Draconic Rage | 57.3% → **56.0%** | 59.9% → **58.6%** | Anger, Barbarian Class |
| Lorehold Legacies | 64.6% → **62.2%** | 64.1% → **62.7%** | Jor Kadeen, Bronze Guardian |
| Forces of the Imperium | 62.7% → **60.2%** | 62.3% → **61.1%** | Vexilus Praetor, Bastion Protector |
| Mind Flayarrrs | unchanged | unchanged | — |

**One magnitude is computed rather than refused.** "…get +1/+1 **for each +1/+1
counter on this creature**" (Joraga Warcaller, `presetDecks.js:59`) is the only
variable amount in the anthem family across 2649 cards, and the source is right
there in the scan. It used to read as a flat +1/+1 — wrong in every direction,
including on a Warcaller with no counters at all — and a blanket refusal on
"for each" would have cost a named member of the 0.3.0 R1 Elf lord set. It now
scales: 0 counters → nothing, 3 counters → +3/+3. Every other "for each",
including "on **it**" (which counts the *target's* counters), stays refused.

**Two refusals worth naming, because they change behaviour that looked like
coverage.** A subject qualifier a type line can never carry — a colour,
"Commander" — meant Murkfiend Liege and Bastion Protector read as owned
coverage while granting nothing to anybody; they now refuse out loud. And a
granted bare `ward` is charged by nothing: `targeting.js` reads `ward {N}` off
the target's own printed text, never off `grantedKeywords`. Bronze Guardian's
"Other artifacts you control have ward {2}" refuses whole — 0.6.0 E1's call on
the attach side, now made on the anthem side too, and it is why one 0.3.1 S4
test case changed. Same rule kills Dragonfire Blade's "hexproof **from
monocolored**" reading as plain hexproof, and Hellraiser Goblin's silently
dropped "and attack each combat if able". The discriminator is deliberately
*not* "the tail contains something inexpressible": Bear Umbra's quoted trigger
and Akroma's Memorial's "protection from black" yield no keyword this
vocabulary knows, so their correct +2/+2 and five real keywords survive.
Dropping a keyword we don't know under-claims, which is the safe way to be
wrong; broadening one we do know is the over-claim nobody notices.

Reproduces in one paste: `scenarios/free-anthem-overclaim.json`. Driven in the
real app, Llanowar Elves reads **2/2** — its printed 1/1 plus Elvish Archdruid's
real lord — instead of 7/7 with deathtouch and trample.

---

## H4 — the other half of Lightning Greaves

H1 made the card's haste real. Its shroud was still doing nothing — and the
*Equipment* was the thing wearing it.

**Two defects, opposite in direction, on one card.**

**H4a — the under-claim.** `targeting.js`'s `hasShroud`/`hasHexproof` were bare
`hasKeyword` with no statics map, and `canTarget` had no parameter for one.
`computeStatics` recorded `["haste","shroud"]` on the host and targeting never
asked, so opponent removal resolved on a creature that cannot legally be
targeted at all.

**H4b — the over-claim.** `hasKeyword`'s last resort is a word-boundary regex
over the card's own rules text, so a card that HANDS OUT a keyword read as
HAVING it. The Greaves "had" shroud and could not be Naturalized. Measured
across the corpus that is **114 wrong answers**, and the widest one is not an
Equipment at all: **Dwynen, Gilt-Leaf Daen read as a FLIER**, because her Reach
reminder text says "can block creatures with flying". `Plaxcaster Frogling` had
shroud because it can grant shroud. `Eldrazi Monument` had flying and
indestructible because it grants them. This is the class
`block-legality.test.js:58` has recorded as a known limitation since 0.4.2.

**The fix for H4b is that Scryfall already answers the question.** Its
`keywords` array lists what a card HAS and never what it grants:

| card | `keywords` | what it grants |
|---|---|---|
| Lightning Greaves | `["Equip"]` | haste, shroud |
| Swiftfoot Boots | `["Equip"]` | hexproof, haste |
| Eldrazi Monument | `[]` | flying, indestructible |
| Bronze Guardian | `["Ward","Double strike"]` | ward {2} |
| Avacyn, Angel of Hope | `["Flying","Indestructible","Vigilance"]` | indestructible |

So `hasKeyword` now stops at the array when a card carries one. **An empty
array is an answer, not a missing one** — Eldrazi Monument is the case that
proves it. `scryfall.js` and `deckImport.js` both stamp `keywords: … || []`, so
every real card takes the structured path; engine-made tokens and hand-written
fixtures carry no array and keep the text fallback, which is the right default
for a card whose whole text is "Flying". Measured over the corpus:
**114 over-claims fixed, 0 regressions.**

`wardCost` and `protectionFrom` read rules text directly rather than through
`hasKeyword`, so both are now gated on possession too — Champion's Helm was
charging the opponent a ward to target the *Helm*, and an artifact granting
"protection from red" was reading itself as protected from red.

**What real shroud means, and it is not a bug.** A creature wearing Lightning
Greaves cannot be targeted **by its own controller either** — no pump spell, no
aura, no second Equipment onto it. That is what shroud says, and it is what
makes the Greaves a commitment rather than a free upgrade. The refusal message
says so out loud: *"has shroud and can't be targeted — not even by you."*

**Scope, stated exactly, because the first draft of this section over-claimed
it.** H4 makes granted shroud real for SPELLS, for the resolution-time fizzle
check, for the AI validator and for the equip click. **It does not reach
targeted ACTIVATED abilities**, which never arm a targeting session at all —
see follow-up 5. Immaculate Magistrate, in the same deck as the Greaves, still
resolves "put a +1/+1 counter on target creature" with no target requested, no
refusal shown, and a log line that reads like success.

**What it does NOT block is moving the Greaves.** Equip targets the creature
the Equipment is moving **to**, and that creature has no shroud yet, so the
activation is legal and the Greaves comes off normally. A check that read the
current HOST instead would strand every shroud-granting Equipment on its first
target. Pinned as a test, and the whole reason it is written down.

Verified on the live board through the app's own modules:

| | |
|---|---|
| AI Murder → the Greaves-wearing commander | **refused** (was allowed) |
| AI Murder → its own Grizzly Bears | allowed |
| your Giant Growth → your own Greaves-wearing commander | **refused** — shroud binds you too |
| your Giant Growth → your Llanowar Elves | allowed |
| your Naturalize → the Greaves itself | **allowed** (was refused) |
| moving the Greaves to Llanowar Elves | **allowed** |
| a second Equipment onto the shrouded commander | refused |

Reproduces in one paste: `scenarios/greaves-shroud-targeting.json`.

---

## H5 — what the adversarial pass found after H4 landed

Three defects, one of them a **hard stall in a shipped precon that H1 caused**.

### The Eldrazi Monument stall — highest impact in this milestone

`handleAiDeclareBlockers` was the last caller in the app that decided block
legality by itself, with three raw substring tests:

```js
attackerRules.includes('flying')   blockerRules.includes('reach')   .includes('menace')
```

It never called `blockPairError`, `menaceError` or `isUnblockableAttacker` —
the three functions `combat.js`'s header has said since 0.4.2 exist *"so
DECLARATION and RESOLUTION cannot disagree about what is legal."*

That was survivable while the damage step was wrong in the same direction.
**H1 gave the damage step the statics map and left this behind**, and the two
halves immediately disagreed. Reproduced in the running app:

> Golgari Elves, **Eldrazi Monument** on the board. The player attacks with two
> Elves. The AI blocks both with ground Bears. Pressing *Resolve Damage* gives
> `Illegal Blocks Declared … Please correct the blocks before resolving combat
> damage` — blocks **the player never made**. Combat cannot be resolved; the
> heuristic is deterministic, so the button reproduces it exactly. Recovery is
> clicking each AI blocker off, or Undo.

Bisected to H1. Clean at 0.6.2 shipped, where both
halves read bare `hasKeyword` and therefore agreed.

The assignment now lives in `services/combat.js` as `assignAiBlocks` — pure,
testable, and asking the same three predicates the damage step asks. The census
of disagreements it closes, all measured:

| board | old declaration | resolve gate | |
|---|---|---|---|
| ground blocker vs a creature under Eldrazi Monument | legal | *"has Flying…"* | **stall** |
| ground blocker vs Aqueous Form | legal | *"can't be blocked."* | **stall** |
| one blocker vs a granted-menace attacker | legal | *"…only one creature."* | **stall** |
| Dwynen or Poison-Tip Archer blocking a flier | refused | legal | AI declined a legal block |
| Piper of the Swarm attacking (it GRANTS menace to Rats) | treated as menace | legal | AI demanded two blockers |

### An asymmetry H4 created

Before H4 granted shroud bound nobody, so both sides ignored it equally. After
it, only the player was bound: `aiExecutor`'s equip branch picks its best
creature by power and never asked `canTarget`, so the AI could bolt a second
Equipment onto its own shrouded creature while the player was refused the
identical play. It asks now.

### A phantom in the graveyard

The countered and fizzle branches in `resolution.js` put the stack item's card
into a graveyard with no `isAbility`/`isTrigger` guard — the guard
`Tabletop.jsx:2052` has had on its own path all along. An ability's stack item
wraps a synthetic *"&lt;source&gt; Ability"* with `typeLine: 'Activated Ability'`, so
a fizzled AI ability left a phantom that inflated the graveyard count and became
the zone widget's preview card. Pre-existing on the countered branch; **H4 made
the fizzle branch newly reachable**, because an ability aimed at a creature that
has since put on Lightning Greaves now fizzles rather than resolving.

---

## H6 — the target an activated ability never asked for

`finalizeAbilityActivation` built the ability's stack item with
`targetCardId: null`, and nothing ever filled it in. The resolution-time
hand-back that exists for TRIGGERS is gated on `isTrigger`, which an activated
ability item never has, so **the question was never asked of anybody.**

Measured over the seven preset decks plus the playtest decks: **43 activated
abilities target something.** Seven have a readable target spec —
Thousand-Year Elixir, Unstable Obelisk, Dispeller's Capsule, Chittering Witch,
Pia Nalaar, Piper of the Swarm, Hoard-Smelter Dragon — and all seven silently
did nothing. The other 36 target a graveyard card, a player, a spell or "any
target", shapes the spec reader cannot model; they fall to the enactor, which is
honest.

**And one did something worse than nothing.** Immaculate Magistrate, in the same
deck as Lightning Greaves, reads *"{T}: Put a +1/+1 counter on target creature
for each Elf you control."* The counter atom's fallback is
`cardId: targetId || sourceCard.instanceId` — right for *"put a +1/+1 counter on
**this creature**"*, catastrophic here. It put the counter on **the Magistrate**
and logged

```
[Ability] "Immaculate Magistrate" resolves: Put a +1/+1 counter on target creature for each Elf you control.
```

A wrong effect, on the wrong permanent, reported as a success. Every other
targeting atom in that switch already guarded with `if (targetId)`; this was the
one that did not.

**Targets are chosen at activation, not at resolution.** CR 601.2c via 602.2b,
and it is where this app already asks for a *spell's* targets. Nothing above the
insertion point has spent anything — the mana payment is a plan and the cost
modals only record choices — so **Esc backs out clean**. An ability with no
legal target is refused outright rather than charged and then wasted.

The whole existing gate comes along for free, because the pick funnels through
the same `completeTargeting` a spell uses: shroud, hexproof, protection, spec
legality, and the **ward prompt** — ward triggers on becoming the target of a
spell *or an ability* (CR 702.21b), and the ward-paid resume path re-enters
through that one function.

**The guard that had to be right.** The first cut refused whenever the atom's
`target` field was set. That field holds the subject *phrase*, and a
self-reference fills it too — `"Chasm Skulker"`, `"this creature"` — so Chasm
Skulker's draw trigger stopped growing it. The test is the **word**: refuse only
when the phrase literally says *target* and none was supplied.

The AI is bound by the same rules. `aiExecutor` stamped `action.targetCardId`
onto the stack item and nothing checked it; the validator now requires the
target to satisfy the spec and survive `canTarget`, and refuses an ability that
names no target at all.

Verified end to end in the running app through its own dev harness:

```
activate("Thousand-Year Elixir")   -> no cost paid, the game asks for a creature
target("Grizzly Bears")            -> [Cost] PLAYER taps "Thousand-Year Elixir"
                                      [Ability] PLAYER activates … {1}, {T}: Untap target creature.
resolve                            -> "Grizzly Bears" is untapped.
```

Grizzly Bears untapped, Llanowar Elves still tapped, and the mana spent only
after the target was chosen.

Reproduces in one paste: `scenarios/ability-targeting.json`.

---

## H6b — what the adversarial pass found in H6

Two refutations, both upheld on re-execution, and they are one bug seen from
two sides: **the *asking* half is wired to `triggerTargetSpec`, the *delivering*
half is `toMutations`, and those are different sets.** H6 put a live UI gate in
front of the wrong one.

### H6's own regression — Hoard-Smelter Dragon

*"{3}{R}: Destroy target artifact. This creature gets +X/+0 until end of turn,
where X is that artifact's mana value."* The second sentence compiles to
`unparsed`. Before H6 the item carried no target, `toMutations` returned `[]`,
and the **whole** clause went to the enactor. H6 supplied the target, so the
readable half emitted and resolution logged the **full** oracle text:

```
LOG: "Mind Stone" moves to AI's graveyard.
LOG: [Ability] "Hoard-Smelter Dragon" resolves: Destroy target artifact. This creature gets +X/+0 …
Board: Mind Stone destroyed; Hoard-Smelter's power UNCHANGED.
```

That is the 0.6.0 E5 half-resolution, and the guard immediately above it in
`toMutations` says so in its own comment — it just never listed `unparsed`.
Spells already refuse whole (`compiledSpellEffects` is all-or-nothing) and
triggers already refuse whole (the rule-9 guard); the compiled-ABILITY rung was
the one that did not. It does now, which also closes three pre-existing
half-resolutions: both of Deathrite Shaman's exile abilities (drained or gained
life, exiled nothing) and Tasha's +1 (drew, exiled nothing).

### A refusal that was a false statement

`legalForFilter` took the **first** type word it found and dropped the rest.
Silent before; H6 put the filter in front of the player and made it a stated
falsehood:

| card | filter | matched | refusal said |
|---|---|---|---|
| Dispeller's Capsule | `artifact or enchantment` | artifact only | *"that ability targets artifact or enchantment"* — while refusing every enchantment |
| Pia Nalaar | `artifact creature` | creature only | Llanowar Elves **offered to the player and accepted from the AI** |

It reads every type word now, and whether they are an OR-list (any) or a
qualifier chain (all). 0.6.2 G4's `nonland` handling is pinned so it cannot
regress.

### The two gates disagreeing about protection

`allTargetsInvalid` re-checks a target at resolution with `canTarget(item.card,
…)`, and for an ability `item.card` is the synthetic *"&lt;source&gt; Ability"*
wrapper with `manaCost: ''` — so `cardColors` read `[]` and protection never
bit. Measured: AI Piper of the Swarm ({1}{B}) **took control of Chameleon
Colossus**, which has protection from black, after the activation gate had
correctly refused it. It reads the source now. CR 608.2b is precisely the case:
protection granted *after* activation must fizzle the ability.

### Two more, both pre-existing, both reachable through H6

**Priority advertised a play the rules forbid.** `respondableOptions`' ability
walk had a cost check and no targeting check, so a Thousand-Year Elixir on a
creature-free board was offered as a response and then dead-ended on H6's
refusal. It narrows now, exactly as the spell walk has since 0.5.x — and only
on a spec it can *read*, because an unreadable spec is not evidence of "no
target".

**The registry auto-pick never asked `canTarget`** (`grep -c canTarget
src/engine/effects.js` was `0`). With no target on the item it picked the
opponent's best permanent and destroyed it — including a Priest of Titania
wearing Lightning Greaves that `legalTargetsForSpec` had already excluded.
`allTargetsInvalid` cannot catch it either: it returns `false` immediately when
the item carries no ids, so an auto-picked target was never re-checked anywhere.

### Named, not fixed

`damage` atoms ignore their target completely — **10 rows across 10 cards**, and
`toMutations` is byte-identical with and without a `targetId`. Shivan Hellkite's
*"deals 1 damage to any target"* burns **its own controller**; Desert names a
creature and hits a face. Adding `damage` to `TARGETING_KINDS` without first
writing an emitter would reproduce this hole with a question attached, which is
the mistake H6 made once already. Follow-up 6.

---

## H7 — damage goes where the card points it

`toMutations`' `case damage:` ended with

```js
out.push({ type: 'CHANGE_LIFE',
           target: /opponent|player/i.test(e.target) ? opponent : controller,
           amount: -e.amount })
```

Every phrase the compiler could not read became a hit on a **face** — and, in
the absence of the words *opponent* or *player*, on the ability **controller's
own** face. Ten damage rows in the corpus carry the word *target*, and for every
one `toMutations` was byte-identical with and without a `targetId`.

| card | oracle | it actually did |
|---|---|---|
| **Bituminous Blast** | "deals 4 damage to target creature" | **4 to the caster** |
| **Spit Flame** | "deals 4 damage to target creature" | **4 to the caster** |
| **Shivan Hellkite** | "deals 1 damage to any target" | 1 to its own controller |
| Outpost Siege · Sanguinary Priest | "any target" | same |
| **Blasphemous Act** | "deals 13 damage to **each creature**" | **13 to the caster** |
| Theater of Horrors | "target opponent or planeswalker" | the opponent — right by luck |
| Demanding Dragon | "target opponent **unless** that player sacrifices…" | drained 5, dropped the unless |

Blasphemous Act is not even in the targeted ten: *"each creature"* names no
player, so the fallback sent thirteen damage to the person who cast the wipe.

**The order is the whole point, and it is 0.6.3 H6's lesson written down.** The
**emitter** comes first; the target spec second. H6 shipped the other order one
rung over — it wired a UI question to `triggerTargetSpec` while `toMutations`
could not use an answer, so two abilities charged a cost, asked a question and
did nothing.

**The emitter.** The *phrase* decides the kind of destination; the target id only
decides which permanent.

- a closed, **anchored** list of player nouns (`you`, `each opponent`,
  `each player`, `that player`, `its controller`, `target opponent`,
  `target player`, optionally `… or planeswalker`) → `CHANGE_LIFE`, to the
  controller for *you* and *its controller*, to the opponent otherwise;
- `itself` → `DAMAGE_CREATURE` on the source, unchanged from 0.6.2 G3;
- anything else → `DAMAGE_CREATURE` on the target, or **nothing at all** when
  none was chosen.

And only a phrase that actually says *target* may consume a target id. "Each
creature" is mass damage, not a single hit, and the AI stamps
`action.targetCardId` onto any ability's stack item — without the word-test a
stray id would have dealt Blasphemous Act's thirteen to exactly one creature.
Found by re-running the census against the committed code rather than by
reading the patch.

Measured over the whole corpus, the non-target set is **byte-identical except
for three cards**, all of them mass damage that now refuses instead of hitting
a face: Blasphemous Act (13 to the caster), Piru, the Volatile (7 to the
caster), Plague Spitter (1 to the opponent while dropping every creature). The
painlands still deal 1 to you, "each opponent" still hits the opponent,
Thunderbreak Regent still hits that player, Vrondiss still damages itself.

Anchoring is what keeps Demanding Dragon out: *"target opponent unless that
player sacrifices a creature of their choice"* starts with a player noun and
carries a clause that would be dropped, so it refuses whole (0.6.2 G8).

**The spec was added and then taken back out — H7a.** `damage` joined
`TARGETING_KINDS` and the adversarial pass measured what that actually bought
over the 710-card corpus: **exactly one new working effect, and it was a bug.**
Rip Apart's *"target creature or planeswalker"* became askable, and
`DAMAGE_CREATURE` **annihilated the walker**. Meanwhile **18 rows** — Desert
among them — gained a spec the emitter could not serve, so they demanded a
target, charged a cost and did nothing: the exact 0.6.3 H6 hole whose warning
this very milestone quoted, dug again by the milestone that quoted it.
Bituminous Blast, Spit Flame and Rile gained a `triggerTargetSpec` **no consumer
reads** — they are spells, and every reader of that function iterates activated
abilities or triggers.

So the spec is gone and **the emitter is the whole fix**: damage goes where the
card points it instead of to the caster's face. Aiming it needs the E7b decision
rung widened to spells and activated abilities, not a battlefield-only target
spec — follow-up 6b.

The "builder may decline" plumbing stays, because it is general and it caught a
real regression on the way through: `hasTargetedEffect` read the *table* rather
than asking the builder, so Vrondiss's *"deals 1 damage to **itself**"* counted
as a targeted effect the moment `damage` joined, which routed its dice trigger
to the stack and stopped it firing at all.

**And the landmine underneath.** `DAMAGE_CREATURE` finds its victim by a bare
`instanceId` scan with **no type check**, and `getStats` returns toughness `0`
for any card with no printed P/T — so the lethal test `marked >= tough` was
`N >= 0`, always true. **One damage destroyed a planeswalker or an artifact
outright:**

```
"Rip Apart" deals 1 damage to "Chandra, Torch of Defiance".
"Chandra, Torch of Defiance" dies and moves to AI's Graveyard.
"Sol Ring" dies and moves to AI's Graveyard.
```

Latent for as long as that mutation has existed, and H7 is what made it
reachable. Damage to a non-creature permanent now does nothing and says so; a
planeswalker losing loyalty (CR 306.8) lives in combat's `walkerDamage` and this
rung does not reach it.

Verified on a live board through the app's own modules: Spit Flame aimed at
Grizzly Bears emits `DAMAGE_CREATURE … amount 4`; with no target it emits
nothing. Before H7 it was `CHANGE_LIFE player −4`.

**What this does not deliver.** A planeswalker still cannot be damaged outside
combat, so Theater of Horrors' walker half stays unreachable and hits the face
instead. `"any target"` is refused rather than routed to the E7b decision rung
that already offers exactly that choice — that rung serves triggers only today,
and widening it to activated abilities and spells is its own piece of work.

---

## Gates

| | |
|---|---|
| `npm test` | **1751 passed** + 1 expected-fail, 112 files (H added 152 across seven new files) |
| `npm run lint` | 0 errors, 2 warnings (the standing `exhaustive-deps` pair) |
| `npm run build` | clean |
| `coverage-report` | unchanged by H1/H2; **down by design** in H3, five presets, see the table above |

Five scenarios reproduce them in one paste each:
`scenarios/greaves-granted-haste.json`, `scenarios/migration-path-basics.json`,
`scenarios/free-anthem-overclaim.json`, `scenarios/greaves-shroud-targeting.json`,
`scenarios/ability-targeting.json`.

Driven in the real app: the first now logs
`Combat: PLAYER declares ALL viable creatures as attackers: "Aesi, Tyrant of
Gyre Strait".` and leaves the un-equipped summoning-sick Llanowar Elves at
home; the second offers **Forest** and **Island** and refuses Command Tower.

---

## Where this stands

**0.6.3 SHIPPED 2026-08-24 (v0.6.3).** The gates at release: `npm test` 1751
passed + 1 expected-fail across 112 files, `npm run lint` 0 errors / 2 intended
warnings, `npm run build` clean.

**The release carries one thing this document does not otherwise cover.** The
seven opponents have had portrait slots since 0.6.1 and no portraits, so every
one of them rendered as the monogram sigil fallback; 0.6.3 ships the images.
That is content work, not engine work, and it is recorded here only so the
tag's contents are not a surprise later.

Eleven commits, H1 through H7a. Every one was measured against the seven shipped
preset decks plus the playtest decks, and every one was put through an
adversarial verification pass afterwards.

**That pass is the reason to keep doing it.** It refuted five of the seven
milestones, and three of the defects it found were introduced by the milestone
being reviewed:

| | |
|---|---|
| H1 | gave the damage step the statics map and left the AI's blocker declaration on raw substrings — a **hard combat stall** in Golgari Elves, fixed in H5 |
| H6 | supplied a target to an ability whose emitter could not use one — Hoard-Smelter Dragon **half-resolved and logged full success**, fixed in H6b |
| H7 | added a target spec whose one new working effect was **1 damage annihilating a planeswalker**, taken back out in H7a |

Each time the fix was found by *running the corpus*, not by reading the patch.
Twice the patch looked right and the measurement disagreed.

**The H7 verification brief is in the repo: `docs/h7-damage-brief.md`.** That
pass ran in a local workflow whose transcript lives outside the repository and
cannot be resumed from another session or another machine, so a run id would
have been a dead pointer. The brief is saved verbatim instead, with a header
saying which of its findings were acted on and which are still open.

Its live worklist is section 1 (the emitter's unbuilt branches) and the E7b
finding. Both are carried as follow-ups below.

**One guarantee in this milestone is weaker than the rest**, and it is written
down rather than implied: Demanding Dragon's damage atom is correct *by
construction* — no code path supplies a target id to a trigger whose spec is
null — rather than *by check*. If a path ever does, it will damage a permanent
for a clause that names a player.

**One more thing H7 broke and H7a fixed: the coverage report itself.**
`scripts/coverage-report.mjs` handed every atom a probe target id — a question
the game may never answer, because an atom whose ability has no readable target
spec is never aimed by any rung. Once H7's emitter began refusing an unaimed
phrase, Shivan Hellkite, Sanguinary Priest, Plague Spitter and Piru emitted
nothing in play while the report went on scoring them executable. *Before H7 the
report was true and the effect was wrong; after H7 the report was false.* That is
the E1 report-truth failure the script's own header warns about. The probe now
asks the engine whether a card can be aimed, and six preset decks came **down**
— 12 cards and 16 abilities — which is the pass condition.

The follow-up list below is the roadmap. Items 1b, 1c, 5, 6b, 6c and the
`damage` emitter's remaining gaps are all measured, all named with their card
counts, and none of them is speculative.

---

## Still open — found by the sweep, deliberately not in H

Ranked by user impact. Each was reproduced by execution.

1. ~~Granted shroud / hexproof are inert for targeting.~~ **Done — this became
   H4 above.**

5. ~~Targeted ACTIVATED abilities never enter a targeting session at all.~~
   **Done — this became H6 above**, for the seven abilities whose target spec
   the engine can read. The other 36 still fall to the enactor, and that is the
   honest place for them until the spec reader grows: they target graveyard
   cards, players, spells and "any target". One shape is worth naming as the
   next candidate — a `counter` atom is not in `TARGETING_KINDS` at all, so
   "put a +1/+1 counter on target creature" cannot be aimed even when its
   amount is a flat number (Simic Ascendancy). Adding it would also have to
   refuse a variable amount, the way H3 refuses "for each": Immaculate
   Magistrate's "for each Elf you control" reads as a flat 1 today.

6. ~~`damage` atoms ignore their target entirely.~~ **Done — this became H7
   above.** Two pieces of it survive, both named there: a planeswalker cannot
   be damaged outside combat, and `"any target"` is refused rather than routed
   to the E7b decision rung, which serves triggers only.

6b. **The E7b any-target rung serves triggers only — and it is now the ONLY
   route left for aiming damage.** H7a took `damage` back out of
   `TARGETING_KINDS` because a battlefield-only spec cannot express what these
   cards target. Widening the rung is what would let Shivan Hellkite, Outpost
   Siege, Sanguinary Priest, Bituminous Blast, Spit Flame and Desert actually
   deliver instead of refusing.

6e. **The emitter's phrase list is measured against 710 cards and the real
   phrase space is wider.** From the verification brief, all measured against
   ~2600 commander-legal cards: `"each player"` hits only the opponent, so
   **Flame Rift never touches its caster**; a granted quoted ability leaves a
   trailing `."` on the phrase and defeats every anchor (10 atoms, e.g. Circle
   of Power); and a *referent* phrase — `"them"` (10 cards, Razorkin
   Needlehead), `"that creature's controller"` (5, Rampaging Ferocidon) — names
   a player this rung cannot identify from the atom alone and now emits
   nothing. `docs/h7-damage-brief.md` §1 has the exact branch bodies.

6f. **The E7b any-target rung never calls `canTarget`.** Measured: Warstorm
   Surge offers "Deal 5 to Guarded Bear" and "Deal 5 to Hexy Bear" as options
   when those creatures have shroud and hexproof, and offers no option at all
   for a planeswalker on the same board. 0.6.3 H4's targeting layer is bypassed
   by the one rung follow-up 6b proposes to route `"any target"` into, so 6f
   should land before or with 6b.

6c. **Damage to a planeswalker outside combat still does nothing.** H7a stopped
   it destroying the walker, which is the urgent half; removing loyalty is the
   other half and it needs a mutation this rung does not have. `walkerDamage`
   in `services/combat.js` is combat-only.

6d-old. **The original E7b note:** `resolution.js` already
   offers "creature, your face, or theirs" through the chooseOne channel for a
   `damageSubjectPower` trigger, with the AI answering by policy. Widening it
   to activated abilities and spells is what would let Shivan Hellkite, Outpost
   Siege and Sanguinary Priest deliver their `"any target"` instead of refusing
   it — five cards in the shipped decks.

5-old. **The original note, for the record:**
   Bigger than anything H4 touched, and not caused by it.
   `finalizeAbilityActivation` builds the stack item with `targetCardId: null`,
   and the only resolution-time targeting gate requires `isTrigger`, which an
   ability item never has. Measured: **33 targeted activated abilities across
   the seven shipped presets** travel this route — Immaculate Magistrate,
   Ezuri, Deathrite Shaman, Kiora's Follower, Shivan Hellkite, Osgir, Rogue's
   Passage, Slayers' Stronghold and more. Mana is spent, the source taps, no
   target is ever requested, no refusal is shown, and the Magistrate's log line
   reads like success while the counter goes nowhere. Their fallback, the LLM
   enactor, has no targeting enforcement either — `validateEnactorMutations`
   contains no `canTarget` call. This is a missing feature, not a leak in H4,
   and it is the reason H4's scope had to be stated narrowly above.

1b. **Granted PROTECTION still reaches nobody.** `protection` is not in
   statics.js's `KEYWORD_WORDS`, so an anthem or Equipment that grants
   protection from a colour contributes nothing to the statics map, and
   `protectionFrom` reads only the printed clause and the `tempProtection`
   flag. H4 made the printed half honest; the granted half is untouched. Adding
   it means carrying the COLOUR through the map, not just the word — a bare
   `protection` in `grantedKeywords` would be exactly the empty claim H3
   refused for `ward`.

1c. **Granted WARD is refused rather than carried, deliberately.**
   `grantedKeywords` has no room for a cost, and charging {0} is not what the
   card says, so statics.js refuses to grant ward at all (H3) and `wardCost`
   reads only the printed clause (H4). Champion's Helm's "equipped creature has
   ward {2}" therefore protects nobody. Carrying `{ ward: 2 }` through the map
   is the fix, and it is a shape change to the statics record.

2. ~~`LORD_RE` / `GRANT_RE` read the effect half of an activated or triggered
   ability as a permanent static.~~ **Done — this became H3 above.** One claim
   in the original write-up was wrong and worth recording: Eldrazi Monument was
   said to drop its comma-form flying and indestructible. It never did. It
   grants +1/+1 with both, at HEAD and after. Measured, not recalled.

2b. **Turn-scoped statics are refused rather than evaluated.** "During your
   turn, creatures you control get +1/+0 and have trample" (Street Riot) is a
   real continuous ability of a permanent, and `computeStatics` could answer it
   — `state.activePlayer` is already in hand, and the whole change is a leading
   clause to strip plus one comparison. It refuses instead because none of the
   nine cards carrying that wording is in the shipped corpus, and this file's
   vocabularies are built from measurement. Worth doing the moment one shows
   up. Note refusing already beats what it replaced: granting unconditionally
   was right half the time and silent about it.

2c. **Level and stage bands are gated, not tracked.** H3 stops reading a
   Class's level 3 or a leveler's LEVEL 5+ band as though it were in play, but
   the engine still has no level machinery at all (`grep -rn "classLevel\|levelUp" src/`
   returns nothing), so those abilities are simply unreachable. Barbarian Class
   is in the Draconic Rage precon; Kabira Vindicator and Lumen-Class Frigate are
   the same family outside it.

3. **The AI's auto-block never asks whether the block is legal.**
   `handleAiDeclareBlockers` reads raw `rulesText.includes('flying'|'reach')`
   and the same for menace — the substring approach `combat.js`'s header says
   was replaced — and never calls `blockPairError` / `blockDeclarationError`.
   The damage step then re-checks *with* the statics map, so the player gets
   `Illegal Blocks Declared` for blocks the AI made and they cannot correct.

4. **`rulesText` is a dead prop on the search picker.** It is only ever written
   as `''`, so three of the picker's heuristic branches can never fire. Delete
   or wire it; leaving it reads as coverage that does not exist.

5. **Nothing re-validates a search pick.** The picker is the only enforcement.
   Latent today (every battlefield-destination search is a land search), but it
   is a second line of defence that does not exist.

6. **`computeStatics` is rebuilt from scratch at every call site.** It is a
   `Map` + a regex sweep over all battlefield text, and H put it inside the
   ability-cost loop and every mana context. Its own doc comment already tells
   callers to memoize on state identity; nothing does. Note it cannot be a
   plain `WeakMap` memo — `aiExecutor` mutates its working state object in
   place between calls.
