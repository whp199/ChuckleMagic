# 0.6.0 — "Four Decks" (IN PROGRESS, milestone prefix E)

**E12b landed — Kotis, the Fangkeeper (COMMANDER #3) executes. E0–E12
COMPLETE. Merged corpus 247/310 (79.7%), deck A 70 → 71.** It was
smaller than the plan feared: the compiled INLINE path really does never
forward an event payload, but `buildStackItem` already records it on
`triggerContext` — and Kotis' shape is rung-served, so it stacks and the
rung reads the damage directly. **No payload plumbing was needed.**
`soleImpulseExile` now reports WHERE X comes from (`spellX` for
Villainous Wealth, `damage` for Kotis), so both cards share one shape and
one permission-stamping path. The trigger is self-scoped, so the rung
passes the CARD as subject — the serializable snapshot carries no
instanceId, which that check compares on (the E7 rung's shape).

**The review confirmed four, and they were two lessons:**
- **A multi-member shape must be narrowed at EVERY consumer.**
  Generalising `soleImpulseExile` was airtight while it had one member;
  the moment it had two, three consumers doing bare truthiness were
  wrong. `decisionServedTrigger` claimed the spell-X member as
  decision-served with nothing serving it — and coverage-report consumes
  that as THE shared answer, so it would have over-counted the very gate
  this milestone reports. The `compiledSpellEffects` escape had the
  mirror bug. Both narrowed, both pinned.
- **Double strike collapsed two triggers into one.** `resolveCombatSide`
  accumulated a double striker's two damage steps into a single entry, so
  one `combatDamageToPlayer` fired with the TOTAL. Invisible until now
  because X had only ever fed a COUNT (Lathril: 5+5 tokens and 10 tokens
  are the same board) — Kotis is the first consumer where X is a
  **THRESHOLD**, and one merged X=10 made mana-value-10 spells free that
  should not have been. Damage steps are reported separately now
  (mirroring `commanderDamage`, which already did), so a double striker
  produces two triggers at the right X each. **The reviewer also found
  that Fireshrieker is in deck A itself** — inert today only
  because the keyword-only attach path does not grant it, which is a
  named follow-up rather than luck.
1446 tests. The natural path is pinned at the BUS level in the tests
(emitEvent with a combat-damage payload stacks the trigger with the
payload intact and the rung spends it).

**The full UI drive is done too, and the earlier stall was mine, not the
engine's.** Combat does not advance itself out of declare-blockers while
attackers exist — by design, since the defender must get the window
(`isAutoAdvanceStep` returns false there) — so it waits on the explicit
Combat Operations controls: **AI Declare Blockers**, then **Resolve
Damage & Clash**. My drive had only passed priority, which the AI holds
during its own blocker window, so nothing moved. Driven properly, the
whole Kotis chain runs end to end: attack → 2 combat damage (AI 40 → 38)
→ his trigger stacks → the rung reads X=2 off the payload → exactly two
cards leave the AI's library into its exile, both stamped → the AI's
exile pile shows CAST FREE → casting one puts it on MY battlefield for
no mana. Worth writing down because it is the second time a "drive" that
only passes priority has looked like an engine fault: **the combat steps
are driven by controls, not by passing**.

**E12a landed — CASTING FROM A ZONE THAT IS NOT YOUR HAND. Merged corpus
246/310 (79.4%), deck A 69 → 70.** The structural milestone, and the
probe made it smaller than feared: `canCastNow` never checked "is this in
hand" (it is pure timing), and `pushSpellToStack` and resolution were
already zone-agnostic. The hand assumption lived in exactly two removal
sites, one per side.

**Villainous Wealth** exiles the top X of the opponent's library and
stamps `castPermission {by, free, maxMv, sourceName}` on each cheap
non-land card. **The permission travels on the card**, which is what
makes this tractable — nothing models "a spell you may cast eventually",
and it survives a save. Exile is owner-keyed (CR 400.3), so the caster is
routinely casting out of the OPPONENT's pile; both piles are searched by
PERMISSION, never by zone. The AI half is real end to end: the action
schema gained `xValue` (clamped down to what the AI can actually pay
rather than refused), the validator re-derives the permission from state
(rule 4), the executor finds and spends it, and the prompt lists a
CASTABLE FROM EXILE block.

**The review confirmed four bugs, one of them an infinite loop it drove
in the real app:**
- **HIGH — unlimited free casts.** Nothing cleared the stamp when a card
  left exile, and `castMode` was handed to the zone browser
  unconditionally — so a spent Doom Blade sitting in a GRAVEYARD offered
  CAST FREE forever, and a stamped creature that died could be re-cast
  once per click. Fixed three ways: the stamp is **spent** when the card
  goes to the stack, `castMode` is offered only for the exile pile, and
  **`castableFromExile`** is one shared answer (permission AND still in
  an exile pile) consulted by every read site.
- **HIGH — the origin fallback duplicated cards.** `|| 'playerHand'` made
  the removal a silent no-op for any other zone: the card stayed put
  while a copy hit the stack, so one instanceId appeared twice in a pile
  (React key collisions; every lookup ambiguous). An origin that cannot
  be found now **refuses the cast**.
- The AI's exile casts **skipped their additional costs** — the charge sat
  inside the hand-only branch. Hoisted: an alternative cost waives the
  MANA, never the rest of the card.
- **The AI half could never fire**: nothing stamped `xValue` on an AI
  cast, so its own Villainous Wealth always resolved with X=0 — and the
  new test hand-built `xValue`, masking it. The test now drives the REAL
  path (validator → executor → resolution).
Driven after the fixes: the spent card reaches the graveyard unstamped,
the graveyard browser offers ZERO cast buttons, and the exile pile still
offers exactly the live ones. 1438 tests.

**Deferred to E12b, named:** Kotis himself. Event payloads never reach
the compiled trigger path (`applyCompiledTriggers` forwards controller,
subject and state but not `payload`), so "X is the amount of damage
dealt" is structurally unreachable. Contained plumbing now that the
cast-from-exile spine exists.

**E11b landed: merged corpus 245/310 (79.0%), deck C 78 → 79.**
Victimize and Scrap Trawler on the graveyard-pick machinery. **Victimize**
is a STASH chain: the first pick chooses two creature cards in the
graveyard and applies NOTHING (their ids ride the follow-up), the
sacrifice pick applies both halves — the return is contingent on the
sacrifice landing, which is what the card says. **Scrap Trawler** reads
the inverted recursion ("return to your hand target artifact card in your
graveyard with lesser mana value") and compares against the trigger
SUBJECT. Driven compound: Victimize's sacrifice fires Trawler's trigger
naturally off the dies event, whose pick then offers exactly the legal
card. **The review's four confirmed finds, all fixed:**
- **HIGH — the rung fired for the WRONG SIDE's death.** "Another artifact
  YOU CONTROL" fired off the opponent's artifact creature dying, because
  the rung hard-coded `subjectController: controller` and the trigger
  context never recorded whose permanent it was. `triggerContext` now
  carries **`subjectController`**, and `observesDies` reads the side words
  from the whole trigger CONDITION (up to the comma that ends it) rather
  than the first clause — a compound hides "you control" in its second
  half. Driven both ways: own artifact fires, opponent's does not.
- **HIGH — the headline case was UNDELIVERABLE.** `MOVE_CARD` gated the
  dies event on creatures while `DESTROY_ALL` never did, so Trawler's own
  archetype (Signets, Treasures, Wellsprings) was silent through a
  sacrifice and live through a wipe. **The bus now reports every
  permanent's battlefield→graveyard move and the CONSUMERS gate on type** —
  which also fixes a latent registry bug: Blood Artist and Zulaport
  Cutthroat had been paying out for wiped artifacts. `observesDies` shares
  `subjectTypeOf` with the compiled matcher (including its
  preference for the type after "another", without which a compound reads
  its own self-noun's type and refuses the half it exists for).
- **A mandatory own-board pick's Cancel gave up the BEST card.** The
  auto-pick direction is now the request's to state (`autoPick`), because
  biggest-first is right for the opponent-facing destroys and exactly
  wrong for sacrificing your own.
1429 tests; all four preset floors held or rose.

**E11a landed: merged corpus 244/310 (78.7%) — Kroxa and Kunoros,
COMMANDER #2, executes whole; Simic floor 62, deck-4 69/88.** The
graveyard-pick family: "targets" in a non-battlefield zone are
RESOLUTION-TIME PICKS in this engine (off-battlefield cards have no
ward/hexproof, CR 115.10c — no canTarget). **Kroxa**: the "enters or
attacks" compound (triggerEventsOf + the attack scan's selfMatches —
the attack half had been silently dropped, no stack, no log); the
reflexive gate (CR 603.12) as `whenYouDo` recursing onto the existing
reanimate atom; the player pays through a CHAINED graveyard pick —
exile five (declinable; `thenRequiresPick` makes declining skip the
reflexive half), then the mandatory creature return over the LIVE
post-exile pool; the AI pays only when its best creature stays out of
the exile. Driven through the NATURAL attack path (declare → the scan
stacks it → picks → the Archon reanimates, its own ETB stacking
correctly). **Academy Ruins**: the gyToTop shape on activated-ability
wrappers, with **`decisionServedActivated`** — the activated twin of
the shared served answer, taught to coverage-report in the same commit
(honesty move: mana → abilityExecutes). **The review's one confirmed
find, fixed: the compiled-ABILITY rung had no rung-only guard — an
activated ability mixing a readable atom with a decision atom emitted
the readable half and logged full success. `RUNG_ONLY_EFFECT_KINDS` is
now ONE exported list consumed by the spell guard, toMutations' head
(closing the ability rung and every future caller), and the three
shape-helpers' undeliverable checks — the E9b no-drift pattern.**
1417 tests.

**E10a landed: merged corpus 243/310 (78.4%) — Dr. Eggman, deck 1's
COMMANDER, executes whole. deck C 78/90.** The villainous choice
(CR 701.39): the FACING opponent picks. The whole-sentence template
parses both options through `parseVillainousOption` ("That player …"
re-anchors to the facing side); an unreadable option refuses the
sentence — **Missy stays honest over "chaos ensues", Davros over the
lost-life qualifier (a lifeLostThisTurn tracker is the named
enabler), The Valeyard's "an additional time" declared.** The player
faces via the Z5 chooseOne (the controller's pre-draw rides inside
BOTH option lists); the facing AI always takes option A — the
least-agency-lost policy, declared. `scenario.js` grew `triggerEvent`
(any-event trigger wrappers). **The review's two confirmed finds,
fixed and re-verified: (1) HIGH — the milestone was UNREACHABLE in
natural play: the endStep scan's each-opponent excision (built for
Sheoldred's possessive "each opponent's upkeep") matched Eggman's
EFFECT text "each opponent faces…" and silently swallowed the whole
ability, draw included — no enactor, no log, every end step; the
excision now targets only the possessive TRIGGER CONDITION, with a
Sheoldred regression pin, and the natural path is driven (the scan
stacks it, the player faces it). The scenario wrapper had bypassed
emitEvent, which is why three green drives never saw it — scenario
drives prove the RUNG, only the natural path proves the DELIVERY.
(2) The put was precomputed against a hand the pre-draw had already
changed — drawing Steel Overseer then logging "nothing matching";
now an apply-time `PUT_FROM_HAND` mutation resolved against the live
hand (the DISCARD precedent).** 1405 tests.

**E9b landed — E9 COMPLETE: merged corpus 242/310 (78.1%).**
Reveal-top-and-route: Coiling Oracle's trio compiles to ONE deterministic
**`REVEAL_TOP_ROUTE`** mutation (reveal, land → battlefield through
enterBattlefield — landfall/entry rules fire — else → hand) emitted
INLINE, no rung; Chaos Warp rides the same verb through a registry entry
(tuck via MOVE_CARD, CR 400.3 owner shuffle, permanent → battlefield,
else stays revealed on top — the empty-library boomerang driven live).
**Risen Reef declared deferred** (subtype-gated compound observer
trigger + a may-decision — a different machine). **The review's six
confirmed finds, all fixed: FOUR shared one cause — route atoms known to
the parser but unknown to the emitter leaked past every acceptor keyed
on 'unparsed' alone (the modal gate, solePutLandShape, solePayGateShape,
the E7 targeted rung — each would silently drop the reveal); closed at
the SOURCE: parseEffectAtoms re-reads a partial or optional trio as
unparsed, so every existing refusal covers them with no list to drift
(rule 10). Fifth: Chaos Warp tucked a COMMANDER into a library this
engine can never recover it from — CR 903.9b now takes the command zone
instead (MOVE_CARD learned `to: 'commandZone'`; the owner always takes
the zone, declared policy). Sixth: the entry's ownership answer drifted
from MOVE_CARD's ownerOf — one answer now (rule 8).** Floors Elvish 66 /
Simic 61 held; 1396 tests.

**E9a landed: merged corpus 240/310 (77.4%), Simic floor 60 → 61.**
Put-a-land-from-hand: Growth Spiral (a SPELL shape — pre-atoms + one
`putLandFromHand`, escaping compiledSpellEffects the way pay-gates do;
the dispatch applies the pre-atoms with resolvingCard so the draw lands
and the spell reaches its graveyard BEFORE the pick) and Cultivator
Colossus (the repeat loop: pick, draw, fresh candidates and a FRESH
modal remount per iteration; the AI loops inline, capped, and never
draws into a deck-out). The pick pool became a live **`filterTypes`**
filter — frozen candidateIds missed the land Growth Spiral just drew,
found driving. **The review's four confirmed finds, all fixed and
re-verified: (1) HIGH — a forced-tapped put skipped evaluateLandEntry
whole, and events.js deliberately gives shock/karoo/scry/surveil lands
no generic ETB trigger, so the karoo's mandatory bounce and a surveil
land's surveil silently vanished; forced-tapped entries now evaluate
with the tapped-ness DECISIONS removed and the ABILITIES kept; (2) a
resolution-driven land put can open pendingLandRequests, which
pendingDecisionOf did not hold — the AI queue raced the open shock
modal; joined the predicate; (3) latent — solePutLandShape (and
solePayGateShape, same hole) accepted targeted pre-atoms that resolve
with targetId null, silently ignoring the chosen target; TARGETING
kinds now refuse; (4) HIGH — the priority loop's effect deps lacked
isBrainstorming/isSearchingLibrary, so the SECOND landfall trigger the
Colossus loop stacks sat stranded forever after the first chooseOne;
deps added, the Provisioner pile-up drains cleanly.** Plus a
demonstrated double-click double-apply on the chooseOne prompt (two
Food tokens from one trigger) — ref-guarded. Star P/T CDAs (the
Colossus body dies to the SBA) are pre-existing and task-chipped.
1383 tests.

**E8c commit 3 landed: merged corpus 238/310 (76.8%) — E8's
opponent-picker family COMPLETE** (Oildeep, Combustible, Archfiend,
Chaos Defiler, Demonic Junker, Burning-Rune — all six). Burning-Rune
Demon's split search completes E4's story: exactly-two, a name exclusion
and distinct-names — the three constraints parseSearchSpec structurally
refuses — as their own `searchTwoSplit` shape. The opener template sits
ABOVE the generic search claimer (a matched-then-declined template
BREAKS the loop). Two deciders, two channels: the player searches
through LibrarySearchModal's new **`reveal` slot** (cardFilter gained
`notName` + `distinctNames`; slots gained `exact` — Confirm allows zero
or full, nothing between, Fail-to-Find intact), and the opponent splits
— the AI's policy in the completion handler puts the LOWER mana value in
the player's hand; the player splits the AI's finds via a Z5 chooseOne
with both outcomes precomputed. The AI's search takes its two biggest
distinct legal names; fewer than two distinct → declined with a log and
NO shuffle (never searched). Review: zero confirmed findings (the
pre-errata "then shuffle your library" tail hardened anyway). Driven
both ways in the real modal: distinct-names refusal, the exact gate,
and the name exclusion all verified clicking. Floors Elvish 66 /
Simic 60 held; 1373 tests.

**E8c commit 2 landed: merged corpus 237/310 (76.5%) — two up, one honest
down.** The per-player choose-and-destroys. **Chaos Defiler** ("enters or
dies", for each opponent choose a nonland permanent, destroy at random —
a controller CHOICE, not a target, degenerating to the chosen one in
heads-up): mandatory `pendingCardPick` (lands excluded via candidateIds;
Cancel auto-picks the biggest, the keep-sacrifice mirror); the compound
trigger needed **`triggerEventsOf`** — "enters or dies" was classified
'dies'-only by first-match order, so the enters half never fired — plus
the dies event's selfMatches learning the compound (the self-noun sits
next to "enters", not "dies"). **Demonic Junker** (up to one TARGET
creature per player + the own-casualty counter rider): real targets
(canTarget), served as a CHAIN of two declinable picks — own side first,
the rider riding it, applied only while the Vehicle is still fielded; the
self-noun list learned `vehicle|token` ("When this Vehicle enters" had
never matched). AI policies: Defiler takes the biggest nonland; Junker
takes the biggest creature and declines its own side. The widenings also
brought **Stitcher's Supplier, Ashen Rider (both 'enters or dies' halves)
and Reaver Titan** to life — review-verified correct. **The review's
three confirmed finds, all fixed and re-verified: (1) the chained pick
reused the modal instance — request B inherited request A's picked state,
became unselectable, and Confirm logged as a decline (reproduced clicking
the real modal; the dev verbs had bypassed it) — each request now keys a
REMOUNT via pickId; (2) Nautiloid Ship's "exile target player's
graveyard", newly stacked by the vehicle noun, compiled the ZONE as "any
permanent" — the AI exiled a battlefield card; the exile template now
refuses zone nouns whole, which also flipped Return to Nature honest (its
graveyard mode offered battlefield targets) — Elvish floor 67 → 66,
declared, recoverable at E11's graveyard targeting; (3) Junker's picks
never charged Ward — warded cross-side creatures are now WITHHELD from
the candidates (the request channel has no ward prompt yet; under-powered,
never cheaty, named follow-up).** `scenario.js` etbTrigger now links
originalCard to the battlefield instance (a minted ghost broke the rider,
found driving). Floors: Elvish 66 (declared) / Simic 60; top-200 non-land
103/111 held; 1367 tests.

**E8c commit 1 landed: merged corpus 235 → 237/310 (76.5%).** The two
Gearhulk decisions. **Oildeep** (look at target player's hand / may choose
a card / owner discards it, then draws): three atoms recognised whole by
`soleHandPeekPick`; the player's pick is the new **`pendingCardPick`**
game-state request (CostChoiceModal with the AI's hand face up — the
reveal IS the look; Cancel is the may's honest decline), the AI takes the
highest-mana-value card by policy. **Combustible** (target opponent may
have you draw three; if not, mill three and take the milled total mana
value as damage): `solePunisher` over `punisherDraw` + the new
`ifTheyDont` prefix; rides the Z5 chooseOne channel with the mill outcome
PRECOMPUTED at rung time — the label hides the number (the opponent
chooses blind, as printed), the mutations carry it; the AI decider denies
the draw above 9 life. Both shapes joined `decisionServedTrigger` (the
report learned them for free) and the inline-refusal list; a
`RUNG_ONLY_KINDS` guard now also refuses SPELLS carrying any rung-owned
decision atom (keepSacrifice/damageSubjectPower/targetPlayerDrawLose had
no spell-side guard before). `scenario.js` stack entries accept
`etbTrigger: true`, building the events.js buildStackItem shape, so a
drive can start with an AI-controlled trigger waiting. **The adversarial
review earned a structural fix: the four game-state decision requests
(discard/look/keepSacrifice/cardPick) held only the STEP funnel — stack
resolution, priority passing and the AI queue all ran on. Two stacked
Oildeep triggers reproduced it live: the second resolved behind the open
modal and silently overwrote the first (rule 9 violated, no decline
logged). One shared predicate (`pendingDecisionOf`) now gates every
resolution/priority/automation path AND sits in their effect deps so the
answer wakes the loop.** Driven proof: two stacked triggers resolve
strictly in sequence, the second pick reads the post-first-pick hand.
The dev verbs grew `pickCards`/`declinePick`/`choose` (min/range
enforced — a mandatory punisher cannot resolve as nothing) and `prompt()`
reports `cardPick`/`chooseOne`. Floors held: Elvish 67 / Simic 60,
top-200 non-land 103/111.

**Status 2026-08-21: E0–E2 landed.** E0: `--merge` + the multi-deck splitter
+ the flavor-name fallback — `coverage-report deck-playtest.txt --merge` resolves all
310 unique cards, 0 not-found. E1: the report's five lies fixed — Academy
Ruins/Emry/Demonic Junker/Rogue's Passage/Delighted Halfling flipped honest,
Missy and Davros refused (they MIS-executed), the three partial-claim auras
got their own `staticPartial` bucket, affinity vanished from the blocker
lists. E2: the reanimate registry no longer claims permanents at cast, nor
reflexive "When you do" gates (so Kroxa's trigger wrapper refuses too).
**Measured after: merged corpus 226 → 220/310 (71.0%) — the declared honest
regression; deck-4 78 → 72; presets Elvish 67 → 68 (an E1 under-count found,
now the floor) / Simic 59 held; top-200 non-land 102 → 103/111 (92.8%),
bands 98/92/93.**

**E7b landed: merged corpus 233 → 235/310 (75.8%).** Any-target damage with
a subject-power amount (Terror of the Peaks) and the engine's first player
targets (Bloodgift Demon), both riding the Z5 chooseOne channel — labels
plus per-option mutations, no new UI. Two machines came with it:
**`DAMAGE_CREATURE`** — non-combat creature damage that MARKS (CR 120.3),
kills at lethal vs effective toughness, respects indestructible, fires
`dies`, and wears off at end of turn (documented limit: combat damage
computes its own lethality and does not stack with marks) — and **the etb
event became 'observed'**: "whenever another creature enters" listeners
had never fired at all under subject mode, because only the entering card
was ever consulted. Land-entry clauses are excluded from the observer scan
(the landfall event owns them — matching both would double-fire Tireless
Provisioner). **Flayer of the Hatebound honestly refused and declared:**
its zone-qualified trigger ("enters FROM YOUR GRAVEYARD") is unreadable —
probed, it would both over-fire (its own hand-cast ETB) and under-fire
(another reanimated creature) — so `decisionServedTrigger` excludes
zone-qualified enters, in the engine and the report from one shared
answer. Browser-verified: Terror's trigger stacks on a Bears cast, the
five-option prompt opens, and 2 damage MARKS on a 0/4 Wall (sub-lethal —
correctly surviving).

**E8b landed: merged corpus 230 → 233/310 (75.2%).** The opponent's
keep-sacrifice choice (Archfiend of Depravity): the D2 cross-side pass
stacks it on the player's end step, resolution asks the STEP player — an
AI audience keeps its biggest, a player audience gets the CostChoiceModal
keep-picker (Cancel keeps the biggest; the sacrifice is mandatory).
Sacrifices go through MOVE_CARD so `dies` fires. **Found by driving it:
as component state the prompt let the turn roll straight past — the
request now rides GAME state (`pendingKeepSacrifice`), the step funnel
holds on it, and a save resumes into it** (the same lesson as E5's
pendingLookRequest, now twice-learned: a decision the funnel cannot see
is a decision the game walks over). The report learned the decision-served
trigger shapes in the same commit — the ELEVENTH ask-shape.

**E8a landed: merged corpus 229 → 230/310 (74.2%).** The controller
pay-gate: "you may pay {2} / discard two. If you do, <effect>" compiles as
payGate + ifYouDo atoms only the pay rung may serve (spell OR stacked
trigger). Player: pre-atoms apply, the spell reaches its graveyard, a
two-option prompt opens (an unaffordable mana gate auto-declines with a log
line); a discard cost routes through the discard picker with the payoff
riding the pending request — Thrilling Discovery browser-verified: gain 2 →
prompt → discard both → draw three. AI: pays whenever it can, declines
with a log line otherwise. Mirrorworks mints its copy-LITE token from the
triggering artifact's serializable snapshot (buildStackItem now records
one). The 0.3.3 U4 pins ("keeps Thrilling Discovery on the enactor",
"refuses a may that costs cards") were updated to assert the new ownership
— the machinery to ask exists now, which is what those refusals were
waiting for. **Mind's Eye deferred by name: its trigger is "whenever an
opponent draws", and no draw event exists on the bus at all** (the Black
Market Connections class of gap).

**E7 landed: merged corpus 227 → 229/310 (73.9%).** Triggers that TARGET:
a compiled trigger with a targeted atom refuses inline emission (nothing
there can ask) and stacks; the new resolution rung aims it — the player
through the existing click flow (whose regex now reads the ORIGINAL card's
text; an ETB wrapper's own rulesText is a placeholder that could never
match, so targeted ETB triggers had been skipping straight to the enactor
untargeted), the AI picking the first legal opponent-side target itself.
"Up to one"/"you may" make declining a real answer (Esc → "declined", never
enactor fall-through). Noxious Gearhulk end to end (destroy + toughness
gain, browser-verified via `scenarios/noxious-trigger-target.json`);
tapped Powerstone tokens exist for Cityscape Leveler's rider. **E7b
declared:** player targets and subject-power amounts (Bloodgift Demon,
Terror of the Peaks, Flayer of the Hatebound) need a click-a-player picker
and ride with E8's decision kinds.

**E6 landed: merged corpus 230 → 227/310 (73.2%) — another declared honest
regression, and the biggest catch yet.** "Can't be blocked" is real in three
forms: a statics grant from attached auras/equipment (Aqueous Form, Aether
Tunnel), Rogue's Passage's granted until-EOT flag, and a creature's own
standalone sentence — with every qualified form (swampwalk reminder text,
"except by …", "as long as …") deliberately NOT matching. The block is
refused AT DECLARATION with a game-log line (browser-verified via
`scenarios/unblockable-block-refused.json`; the scenario loader gained
`attachedToName`). Widening `unclaimedStaticRestriction` to granted ward and
"in addition to its other types" exposed **two live mis-executions in the
deck A: Combat Research's "as long as … legendary" pump was applied
UNCONDITIONALLY, and Thran Power Suit's for-each pump as a flat +1/+1** —
plus Demonic Embrace and Winged Boots dropping their type/ward halves. All
now honestly refused by the report (the engine still applies the readable
halves; making ATTACH_RE all-or-nothing per line is follow-up work, noted
below).

**E5 landed: merged corpus 229 → 230/310 (74.2%); floor Elvish 68 → 67
(declared honest regression, see below) / Simic 60 held.** Mill and
scry/surveil finally have verbs: `MILL` is pure state; `LOOK_TOP` leaves a
pending request on GAME state for the player (the DISCARD precedent — an
autosave mid-scry resumes into the same question; browser-verified via
`scenarios/compiled-scry.json`) and resolves per card for the AI with the
scry-land policy. Emry's ETB, Stitcher's Supplier, Doom Whisperer,
Perpetual Timepiece and Simulacrum Synthesizer's scry all execute. No new
ask-rung teaching was needed — the atoms emit mutations, which the report
already counts. **The guard the plan demanded found a live bug:** a
triggered ability with an unreadable sibling now refuses WHOLE
(rule 9 at the trigger level, mirrored into the report's probe in the same
commit) — Cemetery Tampering would have milled three and dropped its whole
hideaway payoff, and **Elvish Warmaster had been making a token on EVERY
Elf entry**, ignoring its printed "only once each turn"; both are honestly
on the enactor now. Overlord of the Balemurk is DEFERRED by name: widening
RECURSION_TO_HAND today would hand its cast the same registry mis-claim E2
just removed from reanimate — it needs the E2-style guard first.

**E4 landed: merged corpus 225 → 229/310 (73.9%).** `notTypes` in the
DESTROY_ALL applier (plus 'permanent' matching everything and 'battle' in
the TYPES) — Their Name Is Death and **Ruinous Ultimatum finally compile,
with the right filter** (the 0.3.2 refusal pin updated to assert the
emission); Deadly Tempest's life rider is a flag the applier counts itself;
`parseSearchSpec` accepts "up to N" to a single destination (Buried Alive —
driven in the browser: 3 creatures assigned and confirmed to the graveyard;
Cultivate-style destination splits still refuse via the two-destination
scan); `resolveAiSearch` picks up to N. The library modal's land-centric
copy generalized ("N cards").

**E3 landed (same day): merged corpus 220 → 225/310 (72.6%), Simic 59 → 60
(Rapid Hybridization).** Adrix and Nev's passive-voice doubling, the widened
V3 subject ("That creature's controller"), Overprotect's one-sentence
pump+grant, Snakeskin Veil's "It gains …" aimed at the spell target, One
with the Machine's board-max-MV draw, and Scrapyard Recombiner's Construct
tutor (a CLOSED non-land subtype list, refusing unknowns). `targetGrant`
also accepts "you control" now that E1 stopped the mass templates from
claiming it.

**The benchmark changes here, per the recorded §5 decision (2026-08-16): the
corpus becomes four real Commander decks** (`deck-playtest.txt`, repo root,
gitignored — referred to throughout as decks A–D).
Scoped by a five-agent measurement pass (2026-08-21): every non-executable
card in all four decks was probed against its owning rung before this plan was
written, and the synthesis re-probed the surprising claims. Nothing below is
guessed.

**Baseline at v0.5.2-dev (per-deck, unmerged):**

| deck | executable |
|---|---|
| Dr. Eggman (artifacts) | 68/90 (75.6%) |
| deck A | 69/87 (79.3%) |
| deck D | 52/74 (70.3%) |
| deck B | 78/100 (78.0%) |

**Release headline: three of the four commanders execute by the end** (Eggman
E10, Kroxa E11, Kotis E12). Esix — token copies, CR 707 — is the declared
0.7.0 headline: it is the largest machine (copy minting, the documented
CREATE_TOKEN-skips-enterBattlefield trap, an interactive once-per-turn
replacement stacked on top), and squeezing it in would eat the release.

**Two early milestones are DECLARED honesty regressions** (the 0.3.2
"worse on purpose" pass condition): the report lies about ~10 cards and the
engine mis-executes at least four (Missy, Davros, and the reanimate registry's
cast-time mis-claims). Fix the instrument before aiming the release with it.

## Milestones

- **E0 — Tooling** (0 cards, declared). deck-playtest.txt splitter (blank-line
  multi-deck, commander first), `coverage-report --merge` (union + dedupe
  across decks), and a `fetchCards` flavor-name fallback (deck-2's "Lórien
  Brooch" is the flavor name of Trailblazer's Boots; POST /cards/collection
  never matches flavor names — fall back to /cards/named?exact= per miss).
  Pass: `--merge deck-playtest.txt` resolves every line, 0 not-found.

- **E1 — The report tells the truth.** (a) classify() consults
  getManaProduction before filing abilityCostOnly (Academy Ruins, Rogue's
  Passage, Delighted Halfling flip honest, +3); (b) hasCostModifier learns
  AFFINITY_RE — the blocker list stops naming a clause 0.4.4 A3 already
  executes (Emry, Demonic Junker); (c) refuse the Missy damage misparse and
  Davros conditional-keyword token misparse (−2, and stops live
  MIS-execution every end step); (d) a statics match that silently drops a
  sibling clause ("and can't be blocked") no longer counts executable
  (Aether Tunnel, Brotherhood Regalia, Security Bypass, −3); (e)
  massPump/massGrant stop claiming "Target creature you control …".
  Pass: every named card's bucket matches a direct probe; net change
  documented, direction irrelevant.

- **E2 — The reanimate registry stops resolving ability-embedded text at
  cast.** matchEffect tests RECURSION_TO_FIELD against the FULL rules text,
  and resolveScriptedItem consults it for every resolving item — so ~10
  deck-4 "executable" cards (Kroxa and Kunoros itself, Liliana Death's
  Majesty, Sheoldred, Virtue of Persistence, Necromancy, Incarnation
  Technique, …) perform a FREE unconditional reanimation on cast.
  Probe-pinned 2026-08-21: casting Kroxa issues a graveyardPick request with
  no trigger and no cost. Deck-4 re-measures ~10 lower; that IS the pass
  condition.

- **E3 — Template pass** (~6 cards, template-only): TOKEN_MULTIPLY passive
  voice (Adrix and Nev), V3 subject-stripper widened (Rapid Hybridization),
  one-sentence "gets +N/+N and gains <keywords>" (Overprotect, Snakeskin
  Veil), board-max-MV draw (One with the Machine), parseSearchFilter
  non-land subtypes (Scrapyard Recombiner).

- **E4 — Wipe exclusions + multi-card search** (~4): `notTypes` in the
  DESTROY_ALL applier first, then the template (Their Name Is Death, Ruinous
  Ultimatum — the governing-principle poster card, now in a real deck);
  per-player destroyed counts feeding a loseLife amount (Deadly Tempest);
  search amount>1 + multi-pick (Buried Alive).

- **E5 — Mill and scry/surveil get served** (~6): a MILL verb + routing
  compiled scry/surveil atoms to the existing ScrySurveilModal request
  (atoms compile today; toMutations says "handled elsewhere" and nowhere is
  elsewhere). Stitcher's Supplier, Perpetual Timepiece, Doom Whisperer,
  Emry's ETB, Simulacrum Synthesizer, Overlord of the Balemurk. **This is
  the TENTH resolves-by-asking rung — teach coverage-report in the same
  commit.** Guard: Cemetery Tampering's trigger keeps refusing whole.

- **E6 — "Can't be blocked"** (~3 move, 3 stop lying): statics grant +
  combat.js canBlock consult on the menace precedent; targeted until-EOT
  form. Pass: an illegal block is refused AT DECLARATION with a log line
  (0.4.3 rule 3).

- **E7 — Triggers that target** (~5): the Z5 stack-request channel carried
  into compiledTriggerMutations ("up to one" optionality, first player
  targets, Z7 amountRefs for power/toughness, Powerstone in
  PREDEFINED_TOKENS): Noxious Gearhulk, Cityscape Leveler's ETB half,
  Bloodgift Demon, Terror of the Peaks, Flayer of the Hatebound.

- **E8 — Decision-channel request kinds** (~8): controller pay-gates
  ("you may pay {1}. If you do …" — Mind's Eye, Thrilling Discovery,
  Mirrorworks with a copy-lite CREATE_TOKEN) and opponent pickers
  (Chaos Defiler, Demonic Junker, Archfiend of Depravity, Oildeep Gearhulk,
  Combustible Gearhulk, Burning-Rune Demon's split). Pass per kind: driven
  scenario with human AND dummyAi answering; decline ≠ silence.

- **E9 — Resolution-time library/hand flows** (~5): optional
  put-land-from-hand (Growth Spiral, Cultivator Colossus' trigger) and
  reveal-top-and-route (Coiling Oracle, Risen Reef, Chaos Warp's post-tuck
  reveal).

- **E10 — Villainous choice** (CR 701.39, on E8's machinery, ~4 + COMMANDER
  Eggman): both halves of Dr. Eggman; Missy and Davros get their real
  triggers; The Valeyard partial, declared.

- **E11 — Kroxa and Kunoros executes honestly** (COMMANDER #2, ~3):
  reflexive pay-gate (exile five from graveyard) + E7's trigger-target +
  **graveyard-zone targeting** — targeting.js's first non-battlefield zone,
  which also moves Academy Ruins and Scrap Trawler and unblocks Victimize
  (roadmap item 3's remainder).

- **E12 — Cast from a non-hand zone** (STRUCTURAL, declared; COMMANDER #3
  Kotis): per-card zone-cast permission honored by the cast pipeline,
  solver, AI vocabulary, and the hand strip (closes the carried
  "cast-from-exile UI" backlog item). Kotis, Villainous Wealth, Gonti,
  Brainstealer Dragon, Emry's tap ability.

## Deferred by name (with the reason)

**Added during execution:** per-ability trigger stacking (E8c review,
confirmed with a synthetic card): `compiledTriggerMutations` refuses
decision/targeted/unparsed abilities PER ABILITY, but events.js stacks
wrappers PER CARD on the aggregate — a card with one inline-emitting ETB
sibling and one refused decision sibling fires the first and silently
drops the second, and a card with TWO refused decision abilities gets one
wrapper that only the first-matching rung serves. No real corpus card
trips it today (every decision-shape member is single-trigger), and the
fix is structural — a wrapper that names WHICH ability it carries, the
same class of problem as the single-targetId stack item. Overlord of the
Balemurk (RECURSION_TO_HAND
needs the E2-style registry guard before widening); an "only once each
turn" trigger limiter (Elvish Warmaster — honestly refused by the E5
guard until the latch exists); making ATTACH_RE all-or-nothing per line
(Combat Research applies a conditional pump unconditionally, Thran Power
Suit a for-each pump as flat — the report refuses them, the engine still
applies the wrong half); conditional attach statics ("as long as …") and
granted ward/type lines (Security Bypass, Brotherhood Regalia, Demonic
Embrace, Winged Boots).

Token copies + Esix (0.7.0 headline); delayed one-shot triggers (every
member has a second blocker); modal triggered abilities (structural;
Gargaroth's untargeted slice is the cheap probe if room appears);
crew/Urborg type-changing (CR 613 layer 4); X-targets on one clause;
Inquisitor's Flail (honest only with Gisela's damage-funnel caveat); eight
one-card small-extensions; eleven structural singletons (phasing, fight,
Oracle of Mul Daya, Strionic Resonator, …). Witness Protection's blocker is
CR 613 base-setting, NOT aura attachment — auras attach fine since 0.2.1.

## Standing habits that apply

Re-measure per §1a before and after every milestone; a scenario per
milestone; fixtures from real oracle text only; every new ask-rung taught to
coverage-report in the same commit.
