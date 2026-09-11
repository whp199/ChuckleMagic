# Included Commander deck support

The active implementation target is full printed behavior for Planar Portal,
Draconic Rage, Lorehold Legacies, Mind Flayarrrs, and Forces of the Imperium in
four-player pods. Work is in progress. A parsed ability is not evidence that
all of a card's costs, choices, timing, targets, and effects work.

`npm run precon-support -- --gaps` audits the canonical public card fixture
against the actual included deck lists. `--json <path>` saves the complete
per-ability report; `--check` fails while classified gaps remain. The fixture
contains 353 unique cards and does not depend on a private deck or live API.

## Verified additions

The latest unreleased checkpoint verifies the remaining named Lorehold paths:
Gearhulk's opposing-player decision and damage, Battlesphere's saved Myr tap
choice and departed source, Quicksmith Genius's optional discard, Rout's paid
flash timing, Secret Rendezvous's opponent announcement, Dispatch's metalcraft
and battlefield identity, Laelia's separate exile trigger, and Digsite Engineer's
spurious trigger for nonartifact spells. **87 new tests
and eleven human browser cases** pass; the full suite is **8,620 passing plus one
expected failure across 449 files**. All classified coverage records are
unchanged. See [artifact choices and timing](milestones/precon-artifact-choices.md)
for exact scope and remaining shared limitations.

The unreleased 2026-09-10 checkpoint closes the last five classified gaps:
Triumph of Saint Katherine, Zephyrim, Sister Repentia, Inquisitor Eisenhorn and
Launch the Fleet. Shared actual-draw accounting, private reveals, paid Miracle,
Triumph's graveyard pile and Strive/attack-token grants have **83 new behavioral
tests and twelve human browser cases**. The full suite passes **8,484 tests plus
one expected failure across 445 files**; lint, build and all three corpus
comparisons pass. See [the checkpoint](milestones/precon-draw-strive.md) for exact
scope, payment/identity/persistence evidence and the corrected Triumph ruling.

The earlier additions below shipped in **0.12.0 — Commander Choices and Convoke**. See
[the release milestone](milestones/commander-choices-convoke-0120.md). The full suite passes **8,401 tests plus one expected failure
across 443 files**, adding 1,699 tests. Lint passes with no errors and two standing
warnings; the production build and all three coverage snapshot gates pass.
All 265 human browser scenarios added since 0.11.4 pass, bringing the cumulative
total to 483. Earlier checkpoints also verified four combat-damage distribution regressions, twelve Bag, eleven Lorcan and nine Haunted One cases. Earlier checkpoints verified 61 checks for Background commanders, Haunted One, undying, Revoker naming, Phyrexian payments and exact captures. The final
four-seat Practice pod passes in 88 seconds with zero stalls and zero validator
refusal lines. All driver and chat-audit criteria pass with `--max-rejections 0`.
The chat audit covers 11 turns with 170 logged lines and observes both reply caps.
All ten Suspend browser regressions pass against the current shared graveyard
and casting paths. The nine Psionic Ritual browser cases passed at the preceding checkpoint.
Historical release counts later in this document remain the 0.11.4 evidence.

Printed Convoke now has a shared cost-payment path for humans and every AI
seat. The picker combines creatures, floating mana and mana sources, shows
creature colors, and suggests a legal payment. Summoning sickness does not
prevent convoking; a creature cannot also tap for its mana ability. Commander
tax, X, reductions, additional costs, hybrid and Phyrexian choices use the
normal payment accounting. Exile's mana-spending permissions do not change
which colors a creature can convoke.

Hour of Reckoning destroys nontoken creatures across all seats while preserving
actual tokens. Chord of Calling retains its chosen X in both AI searches and
the human picker; the previous tutor reader silently discarded that bound.
Sixty-four new tests and fifteen human browser scenarios cover payment,
cancellation, countering, commander casting, X-bounded searches, captures and
Resume. Convoke is a cost property, so it is excluded from effect-row counts.
That removes old keyword rows from Hour, Chord, Clever Concealment and City on
Fire; Clever Concealment's phase-out effect remains unsupported. These are
classification changes, not lost effects. The implementation follows
[convoke and casting rules 702.51 and 601.2](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).
Only printed convoke is implemented. Kasla's command-zone payments are verified;
this does not certify its entire printed text. Granted convoke and the existing
snow/monocolored-hybrid cost limitations still need broader engine work.

Berserker's Frenzy now enforces its casting window, rolls two d20 while
ignoring the lower result, and implements both outcomes. Low rolls let the
caster choose any number of creatures that must block if able. High rolls
let that player choose each defender's blockers and assignments for the turn.
The chooser respects flying, menace, other blocking restrictions, mandatory
blocks and the defenders' APNAP declaration order. Human drafts show their
assignments and explain rejected confirmations; exact captures and ordinary
Resume preserve every pending choice.

War Cadence supplies the shared blocking-cost path. Its chosen X is paid on
activation, each resolved tax lasts for the turn, and multiple taxes add.
The defending player pays for proposed blocks, including when Frenzy gives
the proposal to another player. Declining or being unable to pay returns a
fresh proposal. Blocking requirements do not force payment. Mana taps,
pre-floated mana, Treasure sacrifices, damage riders and a blocker tapping
for its own mana ability use the shared payment accounting. Eighty-nine new
tests and twenty human browser scenarios cover these paths. Only Frenzy
changes in the 2,216-row coverage comparison; Draconic Rage now has 155/155
classified effect rows, with its timing restriction excluded from that count.
This follows the [official Frenzy notes](https://magic.wizards.com/en/news/feature/adventures-forgotten-realms-release-notes-2021-07-09),
[War Cadence's Oracle text](https://scryfall.com/card/c13/128/war-cadence), and
[blocking rules 509.1 and departed choices 800.4h](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).
Other forms of blocking costs, such as per-creature Aura costs or life payments,
remain outside this reader. Full printed-behavior review remains necessary.

Share the Spoils now exiles each player's top card into a linked pool and
allows the active player one land or spell from that pool per turn. Normal
casting and land-play rules apply, with any color of mana allowed for colored
costs. Playing a card creates a separate counterable refill trigger; its
allowance remains spent even if the spell or refill is countered. Source
removal, new battlefield visits, control changes and opponent elimination
preserve the correct pool identity. Shared plays order their triggers with
Prosper and landfall after the action finishes. Thirty-six new tests and
thirteen human browser scenarios cover all four seats, costs, separate pools,
trigger ordering, exact capture, named scenarios and ordinary Resume match.
Only Share the Spoils changes in the 2,216-row coverage comparison. Planar
Portal now has 140/140 classified effect rows; printed-behavior review remains
necessary. The implementation follows the
[official Share the Spoils notes](https://magic.wizards.com/en/news/feature/adventures-forgotten-realms-release-notes-2021-07-09).

Bag of Devouring now observes actual sacrifices separately from destruction,
tracks each exiled card to the Bag that exiled it, and rolls a d10 for its
optional return. Both activated abilities pay their mana, tap and sacrifice
costs before priority. The human chooses returned cards and their owners get
them back. Exact captures and Resume match preserve the already-rolled result;
named scenarios preserve live links and keep expired ones disconnected.
Simultaneous sacrifice costs use one departure event, and activation now offers
human ordering for sacrifice and death triggers together. Fifty-eight new tests
and twelve human browser scenarios cover these paths, counterspells, ownership,
all die results and interactions with Lorcan. Only Bag changes in the 2,216-row
classification comparison. The implementation follows the
[Bag release notes](https://magic.wizards.com/en/news/feature/adventures-forgotten-realms-release-notes-2021-07-09)
and [Teysa's sacrifice-trigger ruling](https://magic.wizards.com/en/news/feature/commander-masters-release-notes).
The exile-replacement edge currently follows the published graveyard requirement;
a reported later clarification about following a sacrificed card into another
public zone could not be verified and remains on the rules-review list.

Lorcan now observes opposing creature cards entering graveyards from any
zone, offers its optional life payment, and returns the same graveyard object
under the payer's control with the Warlock type. Native and collected Warlocks
are exiled instead of dying while their controller has Lorcan, including a
simultaneous board wipe. Ability loss, phasing, ownership, control changes,
trigger doublers and fresh entry choices use the shared engine. Card-menu
battlefield moves now use the same departure rules as spells. Combat deaths
also notify suspended Nihilith. Fifty-six new tests and eleven human browser
scenarios cover these paths, exact captures and ordinary Resume match. Only
Lorcan changes in the 2,216-row classification comparison. The implementation
follows the [official Lorcan notes](https://magic.wizards.com/en/news/feature/adventures-forgotten-realms-release-notes-2021-07-09)
and [Teysa's from-anywhere trigger ruling](https://media.wizards.com/2023/downloads/MOM_Release_Notes/EN_MTGMOM_ReleaseNotes_20230412.pdf).

Suspend now pays a hand-only special action, exiles the card with its printed
time counters, and creates separate counterable upkeep and final-counter
triggers. The final trigger offers free casting with normal targets and costs;
creatures gain haste until their controller loses control. Nihilith observes
each card entering an opponent’s graveyard and offers an optional counter
removal. Phthisis destroys its target and uses its current or last-known power
plus toughness for the controller’s life loss, including failed destruction.
Sixty-six new tests and ten human browser scenarios cover four seats, timing,
restricted mana, counterspells, target identity, control changes, capture and
Resume match. Named scenarios preserve Suspend haste. Only Nihilith and
Phthisis change in the 2,216-row coverage comparison; Suspend costs are
properties excluded from effect-row totals. Fixed numeric mana costs are
supported; variable and nonmana Suspend costs remain outside this reader.
The implementation follows [Suspend, rule 702.62](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

- Psionic Ritual now pays its optional Horror taps as part of casting and puts
  replicate on the stack as a separate trigger. Each copy can keep or change its
  graveyard target. Resolution checks the target’s graveyard identity, exiles
  that card, and offers its spell copy for free casting with normal targets and
  additional costs. Countered or illegal-target Rituals go to the graveyard;
  successfully resolved Rituals exile themselves. Unused card copies disappear.
  Human controls, Practice, model prompts, exact captures and ordinary Resume
  match share the implementation. Forty-nine new tests and nine human browser
  scenarios cover payment, independent targets, responses, cancellation and
  saved choices. Only Psionic Ritual changes in the 2,216-row coverage comparison.
  The rules follow [replicate and card copies, 702.56 and 707.12](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

- Mana abilities with self-damage now resolve immediately, including Talisman
colored mana, pain lands, and borrowed versions. The mana and damage use the
same activation transaction, so there is no response window between them.
Damage prevention, lifelink, source sacrifice, mana multipliers, and tap costs
remain enforced. Twenty-seven new tests and six human browser scenarios cover
all four seats, both color choices, normal and borrowed taps, exact capture,
and ordinary Resume match. Coverage totals are unchanged; affected mana-source
rows move to the mana classification.

- Grell Philosopher now announces an opposing artifact target for its entry and
  upkeep trigger, then grants that artifact’s current activated abilities to the
  Horrors present when it resolves. Each recipient uses its own tap, sacrifice,
  counter and loyalty costs. The grant survives the donor leaving, follows
  ability-loss timestamps, and ends at cleanup or a zone change. Blue mana can
  pay colored symbols only for the granted abilities and only for the player
  who resolved the grant; production and surplus keep their actual colors.
  Human controls and AI use the same ability list and payment rules. The chooser
  shows the donor and duration. Exact captures and ordinary Resume match preserve
  both the announced target and paid activations. Sixty-four new tests and nine human browser scenarios
  cover those paths, including all five Staff of Domination abilities, Pyrite
  Spellbomb, Universal Solvent, Sol Ring and summoning sickness. Only Grell changes
  in the 2,216-row coverage comparison. The implementation follows the
  [official Grell rulings](https://magic.wizards.com/en/news/feature/commander-legends-battle-baldurs-gate-release-notes-2022-06-01).

- Choose a Background now works in two-seat and four-seat deck setup. A legal
  selected Background starts beside its commander, with both removed from the
  library. Each keeps its own cast count, command-zone presence and damage total;
  color-identity mana uses their combined colors. Human controls, Practice,
  model prompts, elimination, exact captures and ordinary Resume match read both
  entries. The original single-commander save format remains compatible.
  Unanswered commander recovery choices now survive capture and autosave by
  rebuilding the dialog from the saved graveyard or exile. Declining the return
  cannot be reversed later in normal play; manual recovery remains a Sandbox tool.
  Thirty-seven new regressions and eight human browser scenarios cover these
  paths, including Haunted One's granted ability after command-zone casting.
  The setup and command-zone layouts were inspected visually. The 2,216-row
  comparison changes only Zellix and Jaheira: their Background permissions are
  now deck-construction properties, excluded from effect-row totals. Card-level
  coverage is unchanged. Other partner variants remain on the arbitrary-deck roadmap.
  The implementation follows [rules 702.124b–k, 903.3 and 903.8–9](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

- Haunted One now grants its commander tap ability through attacks, activations,
  manual mana, automatic mana payment, crew, other tap costs and regeneration.
  The trigger waits until costs and state-based actions finish, offers a response
  window, and joins simultaneous triggers in APNAP order. Its resolution uses the
  commander's current creature types or its last known types after departure.
  Other creatures must still share a type when the ability resolves. Control
  changes, ability loss, phasing, copies, repeated grants and new object identities
  are covered. The bonus and undying expire at end of turn. Spending already
  floated mana does not tap its source again or change the amount when its power
  changes. Fifty-two new regressions and nine human browser scenarios cover
  these paths, including exact captures and ordinary Resume match. The trigger
  order picker shows full names and readable ability text. Only Haunted One
  changes in the 2,216-row comparison; the other card records are unchanged.

- Undying now creates a counterable death trigger from the departing creature's
  abilities and counters. It returns only the same graveyard object under its
  owner's control, with the +1/+1 counter included in entry replacements. Tokens,
  exile responses, ability loss, repeated grants and simultaneous deaths use the
  shared engine. A commander can stay in the graveyard or move to the command
  zone before the trigger resolves. Returned permanents make fresh entry choices;
  exact captures and ordinary Resume match preserve the verified naming choice.
  Thirty-three new regressions and seven human browser scenarios cover these
  paths, including Undying Evil, Young Wolf, Doubling Season and Phyrexian Revoker.
  All 2,216 compared per-card coverage records remained unchanged at the undying checkpoint.

- Aboleth Spawn now observes each opposing entering creature's own triggered
  abilities and stacks its optional copy trigger above them in the second APNAP
  pass. Copies retain the original mode and damage allocation, use their new
  controller, and can choose new legal targets or keep unchanged illegal ones.
  The original ability's last targets survive countering; an entry trigger
  removed for lack of legal targets still supplies its required target slots to
  the copy. Simultaneous entry collects the full group before human ordering.
  Fifty-five new regressions cover seats, observers, doublers, ability loss,
  control changes, target identities, modes, divided damage and exact captures.
  Nine human browser scenarios verify flash responses, accept/decline, retargeting,
  no original target, optional returns, capture and ordinary Resume match. The
  copy dialog displays the original ability and its selected mode. Only Aboleth
  changes in the 2,216-row comparison; the other card records are unchanged.
  The timing follows [Aboleth's official release notes](https://magic.wizards.com/en/news/feature/commander-legends-battle-baldurs-gate-release-notes-2022-06-01).

- Outpost Siege now obeys its chosen mode throughout event dispatch. Khans
  cannot create the Dragons departure trigger, and inactive named modes or
  chapters cannot fall through to a broad text matcher. Mandatory fixed-amount
  "any target" damage triggers announce their target before priority and follow
  that object's battlefield incarnation. They cannot repick when the target
  leaves, gains protection or becomes phased out. Their source may leave without
  canceling an already triggered ability. Twenty-four new regressions and six
  human browser scenarios cover mode selection, departures, responses, source
  removal, exact capture and ordinary Resume match. All 2,216 compared card rows
  remain unchanged for that checkpoint.

- Spellskite now announces its target spell or ability before priority, then
  changes one legal target to its original battlefield object on resolution.
  The original controller's targeting rules apply, including protection,
  hexproof, Aura restrictions and ward. Other targets, modes, X and damage
  allocations remain unchanged. Multiple legal occurrences give the human an
  explicit choice with assigned damage shown; captures and ordinary Resume
  match preserve that choice and its paid cost. Unreadable target structures
  still use manual resolution. Practice responds to supported harmful effects
  aimed at another permanent it controls and avoids redundant activations.
  Fifty-three new regressions and seven human browser scenarios verify these
  paths. The shared copy-target patch also preserves divided damage and target
  incarnation stamps.

- Activated Phyrexian costs now use the controller's available life and life
  lock in AI execution, Practice planning and priority checks. Life reserved for
  a separate activated cost cannot also pay a Phyrexian symbol. Automatic
  payments avoid spending the last life; an explicit human choice may still do
  so, and priority preserves that legal option. A life lock prevents paying life
  while allowing the colored-mana alternative. Ability labels use the shared
  mana formatter and retain hybrid and Phyrexian symbols.
  Thirty-five new regressions cover these shared payment paths. Nine human
  browser scenarios verify Souleater and Moltensteel activations, Lashwrithe's
  mixed payment, target-before-payment order, cancellation, low life, life locks
  and a separate fixed life cost. The payment chooser was inspected visually.
  These checks verify costs; they do not claim complete card behavior or teach
  Practice to spend life on an otherwise unhelpful self-pump.
- Sun Titan and Celestine now announce their required graveyard target before
  players receive priority. Returning a card with Sun Titan remains optional;
  the human makes that decision only when its trigger resolves. Celestine's
  return is mandatory and checks life gained this turn when choosing a target
  and again on resolution. A trigger without an eligible target leaves the
  stack. A targeted card that leaves the graveyard and returns is a new object,
  so the old trigger cannot return it or choose another card. Copied triggers
  preserve the original target's identity, while choosing a new target records
  that card's identity. Removing the source does not remove its trigger.
  Exact captures and ordinary autosave preserve both target announcement and the
  verified optional return. The sequence follows [rules 603.3d, 603.5 and 608.2b](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).
  Thirty new regressions cover the shared behavior, response legality, copies,
  seat views and restored choices. Eight human browser scenarios verify the
  controls and production Resume match; the return dialog was visually inspected.
- Token creation now prepares every copy, name, type, color, mode, attachment
  and attacking-defender choice before any token in the event enters. Second
  Harvest preserves simultaneous entry for different token definitions. Esix
  makes one replacement choice for the creation event; token multipliers apply
  once, and their counts survive an interrupted choice. Each copied Clone or
  Copy Enchantment can choose its own form. Co-arriving objects cannot be copy
  or attachment candidates. Once the choices finish, all tokens enter before
  token-creation and individual entry triggers are delivered.
  Exact captures and ordinary Resume match preserve these verified token choices,
  including Esix and multiple Roaming Throne type choices. Restoring clears an
  unconfirmed selection while preserving confirmed answers. Twenty-nine new
  engine and continuation tests and ten human browser cases verify the flow;
  the type picker was visually inspected at desktop size.
- Noncast Aura entry now asks for a legal attachment before moving the source
  card. Reanimation, blink, library entry, simultaneous returns and Aura tokens
  share the same legality checks. Failed entry preserves the source zone;
  a failed resolving spell goes to its owner's graveyard and a token is not
  created. Supplied illegal hosts are refused. Shroud and hexproof do not
  prevent these non-targeted choices, while protection, current types, control
  restrictions and phasing still apply. Confirming rechecks object identity.
  Batch choices finish before any arrival, excluding co-arriving hosts and copy
  candidates. Copy Enchantment preserves its original source through the copy
  and attachment choices, including failed entry.
  Exact captures and autosave admit verified Aura MOVE_CARD and library
  continuations, alongside the verified token choices above. Other unverified
  batch and reveal requests remain excluded.
  The implementation follows [rules 303.4f/g/i](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt)
  and [Copy Enchantment's rulings](https://scryfall.com/card/rvr/39/copy-enchantment).
  Richer enchant predicates and graveyard attachments remain separate gaps. New reveal grammars must
  explicitly route every card that was not put onto the battlefield according
  to the printed effect, rather than assume every selected card entered.
  The slice adds 144 regressions and 14 human browser scenarios covering all
  six included Auras, Copy Enchantment, library entry and failures, missing
  hosts, exact restores and ordinary Resume match. The picker was inspected
  visually at desktop size.
- Versioned exact game captures now preserve the full engine state: every library
  card, object identity, stack item, death snapshot, mode, paid cost, attachment,
  linked exile permission and supported pending continuation. Loading an exact
  capture does not hydrate cards, remint IDs, deliver events or run state actions.
  The older name-authored scenario format remains available. The capture boundary
  rejects unsafe/non-JSON data and unknown versions, while omitting the one known
  reconstructible removal-target callback that live card matching caches.
  The dev Scenario panel uses exact captures and reports unfinished local choices.
  Production autosave can now preserve verified engine-owned requests: single-card
  Revoker naming, Dusk Mangler opponent sequences, trigger ordering, announced
  zone targets and resolved mana allocation. Other unfinished request shapes keep
  the earlier safe save until they finish. Loading clears local choices and undo
  state, and generation checks prevent old timers, AI replies or delayed loads
  from changing the restored board. Same-ID dialogs start without stale selections.
  The slice adds 126 capture, continuation and resolution regressions. Seventeen
  human browser scenarios verify exact restores, ordinary Resume match, stale
  replies, concurrent loads, local selections, Judge reset and fresh Undo history.
- Dead Man's Chest now restricts its host by current controller and creates a
  separate counterable death trigger. It records the creature's effective power
  before departure and exiles from that creature's owner's library, including
  borrowed creatures, tokens, simultaneous deaths, legend choices and vanishing.
  The paid, nonland casting permission survives the Aura leaving play and later
  turns. Any mana can pay colored or explicit colorless requirements; ordinary
  spell timing and additional costs remain in force, and casting consumes the
  permission. Human and Practice paths use the same legality and payment rules.
  The implementation follows the [official card rulings](https://scryfall.com/card/afc/97/dead-mans-chest).
  Shared Aura checks now revalidate current control at casting, resolution,
  attachment cleanup and copy retargeting. Illegal supplied token hosts prevent
  entry. The shared noncast attachment chooser is described above.
  The permission payment fix preserves each Phyrexian symbol's mana-or-life
  alternative instead of charging both. Human spell and ability payments offer
  per-symbol choices, show the exact life payment and support Escape cancellation.
  Automatic payments avoid lethal life payments; deliberate legal choices may
  spend the last life. Colored squad and multikicker costs also honor permissions.
  This slice adds 56 death/permission tests, 54 Aura legality tests, 26 Practice
  checks and 34 shared mana tests. Seventeen human browser scenarios pass,
  including explicit colorless costs, mixed Phyrexian choices, additional costs,
  foreign ownership, saved permissions and gaining control of an enchanted host.
  The exile permission labels and payment dialog were visually inspected.
  Exact captures now preserve the pending stack and its trigger snapshots.
- Collective Effort now announces unique modes and their targets before paying
  one additional creature tap for each mode beyond the first. The cost accepts
  summoning-sick creatures, reserves them against mana activation, and rejects
  stale, duplicate, tapped, phased-out, or opposing selections before payment.
  Free casts still pay Escalate; spell copies retain modes without paying again.
  Practice chooses useful affordable mode combinations and jointly plans creature
  taps with mana. Paid-AI prompts describe those costs and player targets.
  The final mode puts counters on the targeted player's current creatures after
  the earlier destruction modes. Counter replacements read current creature types.
  State actions wait until the whole spell finishes, and death triggers stack so
  their later tokens cannot receive premature counters. Tests cover changed targets,
  partial fizzles, protection, copies, JSON, all seats, and disappearing type effects.
  General exile-until-source-leaves behavior remains an engine prerequisite; its
  specific interaction with this spell is not claimed as implemented.
  The implementation follows the [official Escalate rules and rulings](https://magic.wizards.com/en/news/feature/eldritch-moon-release-notes-2016-07-08).
  Fifty mode/resolution tests, 42 casting/payment tests, and 18 Practice/prompt
  tests cover this slice. Fourteen human browser scenarios cover every mode subset,
  player targets, free casting, mana conflicts and cancellation. Mode and cost
  pickers now support keyboard selection, focus containment and Escape cancellation;
  cast-time mode selection says Continue and offers Cancel cast.
- Phyrexian Revoker now asks for a verified nonland card name before it enters.
  The human picker accepts cards outside the game, rejects land names, and uses
  printed face metadata for split and double-faced card names. Choices survive
  completed-board scenario reloads; copies choose afresh and re-entry clears the
  old name. The shared prohibition applies to every seat and all zones, including
  mana abilities, Equip, cycling and graveyard abilities. It does not stop casting,
  triggered/static abilities, abilities already on the stack, or ordinary tapping
  that produces no mana. Phasing, ability loss and departure release the lock.
  Mana floated before the prohibition remains spendable with its exact colors,
  amount and printed restrictions. Spending it neither reactivates nor retaps its
  source; human and AI payments share that behavior. Eleven human browser scenarios
  verify the controls, and the five existing Sewer Nemesis scenarios pass again.
  The name picker was visually inspected in the browser. Six mocked-network tests
  cover printed face metadata, warm-cache reuse and legacy combined-name refresh.
  General transformation and interchangeable Oracle-name aliases remain separate
  engine gaps; the current double-faced object represents its front face.
- Dusk Mangler's shared additional-cost choice requires a creature sacrifice,
  another card discarded, or four life paid, as well as its mana cost. Human
  and Practice casting use the same legal alternatives. Casting without paying
  mana still pays the additional cost, while noncast entry pays none. Countering
  a completed cast does not refund costs. Cost and cast triggers are collected
  above the spell before priority resumes, including state-based deaths caused
  by losing a sacrificed creature's toughness bonus. Fixed-count alternatives
  can sacrifice multiple creatures together, preserving simultaneous death
  observations, ownership, and commander recovery. Its independent entry
  trigger collects each opponent's creature choice in APNAP order, sacrifices
  all chosen creatures simultaneously, collects hidden discard choices,
  discards those cards simultaneously, then applies four life loss to each
  opponent. Missing creatures/cards and locked life totals do not cancel other
  instructions. Source departure or changed control does not erase the stacked
  trigger; countered triggers do nothing and copies resolve independently.
  Death/discard observers and final state-based death triggers stay on the stack
  until the sequence finishes, and every human controller can order their new
  triggers. Choices persist through JSON, seat transposition and a departing
  opponent. Engine checks cover the shared pattern with other sacrifice types
  and discard/life amounts. The sequence follows the
  [official release notes](https://media.wizards.com/2022/downloads/SNC_Release_Notes/EN_MTGSNC_ReleaseNotes_20220331.pdf).
- Bitter Triumph uses the shared additional-cost choice to discard another card
  or pay three life, and announces a creature or planeswalker target before
  payment. Eighteen behavior tests cover both costs and target types, response
  windows, invalid or changed targets, countering, indestructible, and persisted
  target identity. Six additional parser admission tests refuse unsupported
  cost alternatives. The human browser caught a legacy picker rejecting legal
  planeswalkers; the picker now reads the shared additional-cost target
  specification. Both human target/payment scenarios pass.
- Practice plays a land before planning its next action from the actual entry
  state. It no longer assumes conditional or bounce lands supply immediate
  mana, or tries to discard a land it has just played to Key to the City.
  Seventeen regressions cover these interactions. The pod driver's rejection
  gate now includes blocked validator actions.
- Diagnostic Scryfall caching reuses records requested by an explicit front or
  back face name, retaining one canonical card record. Eight mocked-network
  tests verify matching and repeated lookups without live API calls.
- Scryfall import, token, autocomplete, and named-card requests share a paced
  queue and rate-limit cooldowns. Cached and pending named lookups are reused;
  rate-limited batches use local fallback without a burst of per-card requests.
  Request timeouts include stalled response bodies. Twenty-two mocked-network
  tests verify concurrent and large cold lookups, caching, cooldowns, retries,
  local fallback, and stalled requests without live API calls.

The following additions were verified in 0.11.4 or earlier releases.

- Mana Drain counters the selected spell across pod seats and schedules the
  mana for its controller's next main phase, including uncounterable targets.
- Osgir exiles a chosen artifact as a cost, binds and pays X from its mana
  value, and creates two copies with the copied cost, colors, and keywords.
- Vrondiss's dice/self-damage/enrage chain uses separate choices and triggers.
  Damage can trigger enrage even when lethal. Simultaneous blockers cause one
  enrage trigger; separate damage steps cause separate triggers. Dragon Spirits
  carry their printed damage-sacrifice ability, which uses the stack.
- Dragonborn Champion observes qualifying damage to players from its
  controller's sources and draws separately for each qualifying event.
- Shared effects cover Investigate/Clues, opponent-count tokens, targeted
  pumps, temporary blocking restrictions, attacking-creature keyword grants,
  Dragon attack triggers, power-threshold draw/life gain, Chain Reaction, and
  Magmaquake's creature/planeswalker damage.
- Copy tokens preserve printed characteristics separately from temporary and
  noncopiable keyword grants.
- Earth-Cult Elemental's die result chooses the correct sacrifice audience and
  count. Human choices survive a save/reload without rerolling. Sword of Hours
  compares its roll with the equipped creature's total combat damage.
- First strike and regular combat damage have separate priority windows. Marked
  damage persists, and Dragon Spirits can be sacrificed between those steps.
- Only attacking and blocking creatures create a first-strike damage step.
  Combat status persists through end of combat, enabling Desert to target
  attackers after damage. Desert enforces its step restriction and rechecks
  target legality on resolution. Guiltfeeder's unblocked trigger stacks after
  all blockers are declared and resolves before combat damage, following
  [Comprehensive Rules 509–511](https://media.wizards.com/2026/downloads/MagicCompRules%2020260619.pdf).
- Chaos Dragon rolls for every live player, including its controller, and
  excludes all opponents tied for the highest result and their planeswalkers
  for that combat. Restrictions combine across copied triggers, survive
  seat transposition, and expire at combat's end. Each roller's replacements
  and dice triggers apply. Inactive Class levels no longer create fallback
  dice triggers. The tie behavior follows the
  [official release notes](https://magic.wizards.com/en/news/feature/adventures-forgotten-realms-release-notes-2021-07-09).
- Fiendlash uses the equipped creature's power and damage source, including
  last known characteristics after death. Noncombat lifelink and deathtouch
  apply after prevention. Life gained is tracked separately from life lost.
- Component Pouch offers ten different-color mana pairs and pays its counter
  and tap costs immediately. Ebony Fly enters tapped and grants flying only to
  another attacking creature.
- Pilgrim's Eye and Mycosynth Wellspring search their controller's library for
  basic lands, reveal the chosen cards, and offer a real optional search.
  Declining preserves library order; Wellspring also triggers on its own death.
- Anger's graveyard haste and Jor Kadeen's metalcraft anthem check the actual
  controller's board and disappear when their conditions cease to hold.
- Vexilus Praetor and Reaver Titan enforce protection for targeting, damage,
  blocking, and attachments, following the [official release notes](https://magic.wizards.com/en/news/feature/warhammer-40000-commander-release-notes-2022-09-19).
  Untargeted destruction still affects protected permanents.
- Celestine uses life gained during the current turn, including combat and
  noncombat lifelink. Sun Titan returns eligible permanents on entering and
  attacking. Both announce required targets before priority. Sun Titan offers
  its optional return during resolution; Celestine returns its legal target
  without an optional-return prompt. The verified sequence is described above.
- Mindcrank uses stack triggers for actual opponent life loss from damage,
  effects, and payments. Simultaneous combat damage is counted together;
  first-strike and regular damage remain separate. The payment behavior follows
  [Comprehensive Rules 119.4](https://media.wizards.com/2026/downloads/MagicCompRules%2020260619.pdf).
- Spit Flame deals four to a creature and offers its graveyard return when its
  controller's Dragon enters. Mortuary Mire offers a creature-only graveyard
  choice and puts the chosen card on top of the library.
- Myriad Landscape sacrifices itself, pays two mana, and finds up to two basic
  lands sharing a land type. The human search prevents selecting mismatched
  types. Archaeomancer's Map checks the entering land's controller and checks
  the land-count condition again when its trigger resolves.
- Death Tyrant and Drownyard Temple can be activated from the graveyard through
  the graveyard browser, AI actions, and priority system. They pay their printed
  costs and return tapped after priority. Death Tyrant stacks Zombie triggers
  for its controller's attacking creatures and opposing blocking creatures
  dying, including itself and simultaneous combat casualties.
- Disrupt Decorum, Shiny Impetus, Vengeful Ancestor, and Karazikar use shared
  goad requirements, including multiple goaders, optional attack taxes,
  planeswalker choices, control changes, and expiration. Vengeful Ancestor's
  attacking creature deals its own damage. Karazikar triggers once per player
  attacked, targets only that player's creatures, and rewards attacks between
  its opponents. These behaviors follow the
  [official goad rulings](https://magic.wizards.com/en/news/feature/commander-masters-release-notes).
- Skyline Despot grants monarch through its entry trigger and creates its
  printed Dragon only if its controller is monarch both at upkeep and at
  resolution. The crown has source-free end-step draw and combat-transfer
  triggers, persists without Despot, and transfers when its holder leaves.
  The scoreboard displays the monarch and AI prompts identify that seat.
  Upkeep, beginning-of-combat, and end-step triggers now fire when those steps
  begin in the desktop, with a shared latch preventing duplicate emissions.
- Cascade resolves as a separate cast trigger, exiles through ineligible
  cards, and offers a cast during that resolution. The chosen spell resolves
  before the original spell; declining returns all revealed cards to the
  bottom in a random order. Chained cascades, countered originals, X values,
  free-cast taxes and optional squad payments have behavioral tests.
  Wild-Magic Sorcerer grants additional cascade instances only to the first
  exile cast of each turn, including when earlier casts were countered or
  happened before it entered. These behaviors follow the
  [official cascade rulings](https://magic.wizards.com/en/news/feature/modern-horizons-3-release-notes).
- Throes of Chaos can be retraced from its owner's graveyard. Human and AI
  casts pay 3R and discard a land, trigger cascade, and return it to the
  graveyard after resolution or countering. Hand and cascade casts do not
  charge that discard. Graveyard casts no longer trigger Prosper as exile
  casts. The human picker and four-seat regressions cover this behavior.
  [Official retrace rulings](https://magic.wizards.com/en/news/feature/modern-horizons-release-notes-2019-05-31).
- Etali's attack trigger exiles from every live player's library and offers
  any number of free casts, in the controller's chosen order, during that
  resolution. Finishing removes permission from the uncast cards. Cascades
  created during those choices wait above all the chosen spells. The human
  casting path now removes permitted cards from every seat's exile pile.
- Rishkar's Expertise draws using current creature power before offering a
  free spell of mana value five or less from hand. Epistolary Librarian uses
  the number of attackers when its ability resolves. Both support declining,
  additional costs, and normal spell casting during their resolution windows.
  Four-seat tests and real human controls cover both cards.
  [Official Librarian rulings](https://media.wizards.com/2022/downloads/40K_Release_Notes/EN_40K%20Commander%20Release%20Notes_20220830.pdf).
- Hurl Through Hell exiles its creature target and grants casting permission
  through the end of the caster's next turn. The spell still costs mana,
  retains its owner, and follows normal casting timing. Any-color permissions
  preserve colorless requirements; Gonti's any-type permission also covers
  those. The practice AI now considers paid casts from exile, and a browser
  check casts the fourth seat's Sun Titan without white mana.
- Crippling Fear and And They Shall Know No Fear offer the complete creature
  type list with a searchable human choice. Their temporary effects respect
  changeling, phasing, controller restrictions, and later-entering creatures.
  The same catalog is available for choices as permanents enter.
- The Flesh Is Weak stacks its enter trigger, allowing state-based deaths
  before counters are added. Counters grant artifact types dynamically;
  artifact bonuses, counts, sacrifice costs, and removal targets read those
  types. Permanent spell resolution now checks state-based actions before
  returning priority.
- Fevered Suspicion exiles through each opponent's first nonland and offers
  free casts during resolution. Hand-cast rebound spells exile only after
  successful resolution and create a counterable trigger at their controller's
  next upkeep. Declining that cast leaves the card exiled without permission;
  a rebound cast resolves to the graveyard. Scenario snapshots preserve the
  delayed record. Behavior follows the
  [official rebound rulings](https://magic.wizards.com/en/news/feature/iconic-masters-release-notes-2017-09-11).
- Consuming Vapors announces its player target before casting. That player
  chooses the creature to sacrifice; the caster gains its current toughness,
  then the spell rebounds if cast from hand. The upkeep cast can name a new
  player. Human controls, AI planning, target revalidation, saved choices,
  tokens, empty boards, and four-seat transposition have regression coverage.
- Digsite Engineer offers its two-mana payment before the artifact spell
  resolves. The Construct counts itself and updates with the artifact count.
  Triplicate Titan creates three artifact Golems with flying, vigilance, and
  trample separately after its death trigger resolves.
- Assault Intercessor triggers for each opposing creature death, including
  tokens and creatures dying alongside it. Simultaneous death checks look
  back to the battlefield before a wipe, combat damage, or zero-toughness
  deaths, and group the resulting stack triggers in APNAP order. Phased-out
  sources do not observe events; exile is not death.
- Endless Evil stacks both abilities, copies the enchanted creature as a 1/1,
  omits replaced characteristic-defining power/toughness abilities, and returns
  to its owner's hand after its Horror host dies. Pending copies retain last
  known attachment information when the host or Aura leaves. These behaviors
  follow [Comprehensive Rules 608.2h and 707.9d](https://media.wizards.com/2026/downloads/MagicCompRules%2020260619.pdf).
- Thousand-Year Elixir allows newly entered creatures to activate tap and
  untap abilities, including mana abilities, and can untap a chosen creature.
  It does not grant attack haste, as clarified in the
  [official release notes](https://media.wizards.com/2026/downloads/ECL_Release_Notes_06HVqa76yI/AIuLLXK62r_EN_MTGECL_ReleaseNotes_20260106.pdf).
- Black Market stacks its death-counter and first-main-phase mana triggers.
  Mana uses current charge counters, or last known counters after departure.
- Losheel draws through the stack once per turn for artifact-creature entry,
  including tokens. Its combat protection includes creatures made into
  artifacts by The Flesh Is Weak.
- Brainstealer Dragon's entry trigger charges the entering permanent's owner,
  including its own entry when another player owns it. Raine's attack trigger
  counts other current attackers and causes every opponent to lose that much life.
- Birth of the Imperium creates one vigilant Warrior per opponent, makes
  opponents sacrifice, and draws two per opponent with fewer creatures. Saga
  chapters use the stack; subsequent lore counters arrive as the first main
  phase begins. Saved scenarios preserve the phase-trigger latch so reloading
  the same phase does not advance the Saga again.
- Woe Strider can escape for 3BB and four other graveyard cards. Human casts
  offer a cancellable exile picker; AI casts validate and pay the same costs.
  Escaping adds two +1/+1 counters on entry. Hand casts and reanimation do not
  receive those counters, and countering the spell leaves its costs paid.

- Nighthowler offers bestow before choosing its creature target, pays 2BB,
  and resolves as an Aura. An illegal resolution target or lost host ends
  bestow without a new entry. Countered or removed cards regain their printed
  form; permanent copies and spell copies follow their different bestow rules.
  Save/load preserves the attachment. See the
  [official bestow rules notes](https://magic.wizards.com/en/news/feature/modern-horizons-3-release-notes).
- Wake the Past returns its controller's artifacts together with haste,
  including artifact lands. Entry replacements read the prior battlefield;
  entry observers see the complete batch. Human Cursed Mirror choices occur
  before any artifact enters, and cannot choose another arriving creature.
- Exterminatus removes opposing indestructible before destroying nonlands,
  while the caster's indestructible permanents survive. Wipes now use derived
  card types and skip phased-out permanents.

- Hex and Curtains' Call announce six or two distinct creature targets before
  payment. Surviving legal targets still resolve if others disappear, and
  indestructible is respected. Undaunted counts live opponents. Return to Dust
  offers its optional second target only during the caster's own main phase,
  and preserves that casting-time fact for resolution.
- Pontiff of Blight gives other creatures separate extort instances; multiple
  grants stack. Each instance is counterable, offers one white-or-black payment,
  drains every live opponent, and gains the total life actually lost. Source
  removal after triggering does not remove the trigger. These checks follow
  the [official extort rulings](https://magic.wizards.com/en/news/feature/ravnica-remastered-release-notes).

- Fiend of the Shadows sacrifices a Human before its regeneration ability
  resolves. Shields expire at end of turn, replace destruction or lethal damage,
  tap the creature, clear damage, and remove it from combat. Sacrifice, exile,
  zero toughness, and “can't be regenerated” bypass shields. The human picker
  and four-seat regressions cover the ability, following
  [Comprehensive Rules 701.19](https://media.wizards.com/2026/downloads/MagicCompRules%2020260619.pdf).

- Dark-Dweller Oracle pays its sacrifice and mana before exiling the top card,
  and permits playing it only during that turn, including legal land plays.
- Izzet Chemister announces its graveyard target before paying and links the
  exiled card to that battlefield incarnation. Its sacrifice ability offers
  free casts in the chosen order during resolution. Reentry does not reconnect
  old exiled cards, and leaving exile clears a card's link.
- Dire Fleet Daredevil announces its opposing graveyard target before priority,
  offers a paid any-type-mana cast for the turn, and exiles that spell after
  resolution or countering. A removed source does not remove the trigger.
- Memory Plunder targets an opposing graveyard card before payment and offers
  a free cast during resolution. It supports casting a sorcery at that time,
  declining, owner-correct disposal, and all four seats. Graveyard pickers name
  the owning player's pile, and unfulfillable trigger announcements are removed.

- Savage Ventmaw retains its attack-trigger mana until end of turn, including
  across both combat damage steps and save/load. Klauth uses current attacking
  power, offers a five-color allocation, and restricts that mana to spells.
  The payment solver preserves restrictions on unspent mana and cannot use it
  to pay a mana ability's activation cost.
- The Golden Throne offers all three-mana color combinations after tapping and
  sacrificing a creature. Its loss replacement exiles it and adjusts life to
  one before elimination, including the final two-player check. Failed draws,
  explicit loss effects, commander damage, life locks, stolen ownership, and
  simultaneous losses follow the
  [official rulings](https://magic.wizards.com/en/news/feature/warhammer-40000-commander-release-notes-2022-09-19).

- Feldon chooses a creature in its controller's graveyard before payment,
  creates its artifact token copy with haste and entry abilities, and schedules
  a separate sacrifice trigger. The trigger can be countered and cannot
  sacrifice a token another player now controls. The token's granted haste is
  not copiable and persists if the sacrifice is countered. Token characteristics
  and the delayed record survive save/reload.

- Forgotten Creation and Ruin Grinder collect optional hand-redraw choices,
  including accepting with an empty hand. Ruin Grinder uses APNAP choice and
  draw order, discards chosen hands simultaneously, and checks state-based
  actions only when resolution finishes. Human discards emit their triggers.
- Wharf Infiltrator offers its optional combat-damage draw, then a mandatory
  discard choice from the resulting hand. Discarding a creature creates its
  separate optional payment trigger for a 3/2 Eldrazi Horror. A failed draw
  waits for the discard to finish before loss replacement or elimination.

- Sister of Silence casts with flash and announces its entry trigger's stack
  target before priority. Its filter accepts instants, sorceries, activated
  abilities, and triggered abilities, excludes permanent spells and itself,
  and rechecks the chosen target without switching to another stack item.
  Countering the ability leaves Sister on the battlefield.

- Drown in the Loch chooses and pays for either mode, targets a spell or
  creature using its controller’s graveyard size, includes X on the stack,
  and rechecks that threshold and controller when resolving.

- Return to Nature offers all three modes with the correct battlefield or
  graveyard targets. The practice opponent can exile an announced recursion
  target before that ability resolves. Separate modal targets may be the same
  object when each mode accepts it, following
  [CR 115.3](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

- Nephalia Drownyard and Zellix announce a player target before paying and
  tapping. Player protection and departure invalidate the target. Zellix
  stacks one Horror trigger per qualifying mill event, across all seats,
  and multiple observers are ordered in APNAP order. Colored tokens retain
  their colors for protection checks.

- Consuming Aberration stacks its cast trigger and reveals each opponent’s
  library through the first land. Its size tracks all opposing graveyards.
  These moves do not trigger Zellix; they do qualify for Captain N’ghathrod.
  Leaving a graveyard clears that card’s earlier eligibility stamp.

- Grazilaxx offers an optional return for each blocked creature after
  blockers are declared. Its combat draw stacks once per damaged player
  per damage step, including when Grazilaxx dies in that same step.

- Druid of Purification collects choices starting with its controller,
  shows earlier choices, allows duplicates and declining, and destroys the
  chosen permanents simultaneously. Choices do not target.
- Demanding Dragon announces an opponent before priority and lets that
  player sacrifice a creature or take five damage. Source control and
  last-known lifelink apply even after the Dragon leaves the battlefield.
- Heirloom Blade offers its reveal after the equipped creature dies, using
  that creature's last types and preserving the order of unseen cards.
  Kindred Summons chooses from the complete creature-type list, counts the
  current battlefield, and puts the revealed matches onto the battlefield
  together before shuffling. Both handle changeling and missing matches.
- Scourge of Valkas now triggers for itself and other Dragons, announces a
  player/creature/planeswalker target before priority, and attributes damage
  to the entering Dragon, including its lifelink and protection interactions.
- Ward is a separate stack trigger after costs and targets are announced.
  Each printed or granted instance triggers independently, including on copied
  spells and activated abilities. Its controller can counter the ward trigger;
  the targeting player chooses whether to pay when it resolves. The behavior
  follows the [official ward release notes](https://magic.wizards.com/en/news/feature/strixhaven-school-mages-and-commander-2021-edition-release-notes-2021-04-16).
- Countering immediately removes the spell or ability from the stack. Real
  cards reach their owner's graveyard, flashback spells reach exile, and
  synthetic abilities and copies leave no graveyard card. Later counterspells
  and ward triggers cannot act on the removed object.
- Thunderbreak Regent observes opposing spells and abilities targeting its
  controller's Dragons, including changelings, and damages the targeting player.
  Tectonic Giant also observes attacks, and reacts only to opposing spells.
  Its controller announces a mode before priority, then either damages every
  opponent or exiles two cards and chooses exactly one to play through their
  next turn, including lands. The other card remains exiled without permission.
- Dimir Keyrune pays its animation cost and becomes an unblockable blue and
  black Horror artifact creature. Shared animation preserves colors and proper
  creature subtypes, handles protection and blocking, and clears its temporary
  characteristics on cleanup or a new battlefield entry. Copies take printed
  characteristics.
- Thunderhawk Gunship and Company Commander put their mass keyword grants on
  the stack. Grants use the current eligible creatures and skip phased-out
  permanents. Arco-Flagellant and Dauthi Horror's printed blocking restrictions
  are covered by behavioral checks and the audit now recognizes that support.
- Apex of Power exiles seven before its human mana-color choice, grants ten
  mana only for a cast from hand, and permits casting nonlands until cleanup.
  The choice continuation preserves priority, the spell's owner, copies, and
  casting permissions that require exile afterward.

- Leyline of Anticipation offers opening-hand actions after every seat has
  finished mulligans, in starting-player order. A human may take multiple
  actions or keep the cards in hand. Its standing flash permission is shared
  by casting legality, AI validation, and response detection.
- Arcane Denial counters immediately and creates two separately counterable
  draw triggers for the next turn's upkeep. The affected player may draw zero,
  one, or two cards; the caster draws one. The caster owns both triggers.
- Deny the Witch counters spells or abilities and then makes the target's
  controller lose life for the caster's current creatures. It no longer uses
  a plain-counter name fallback that omitted its rider.
- Herald's Horn offers its private top-card look and optional reveal at
  upkeep. Taking the matching creature is a zone move, not a draw. The chosen
  type also discounts changelings; phased sources and sources without abilities
  stop contributing cost modifiers.
- Primaris Eliminator announces its mode and either a creature or player
  target before priority. Hyperfrag affects only that player's creatures.
  Angel of the Ruins announces zero, one, or two artifact/enchantment targets
  across seats and rechecks them at resolution; Plainscycling also works.
- Pending target prompts render from the current React state, so a newly
  created trigger cannot stall with its choice hidden behind a stale ref.

- You Find Some Prisoners announces its artifact or opponent target before
  payment. Interrogate Them exiles the opponent's top three cards, asks which
  one may be played through the caster's next turn, and preserves its owner.
  Both player and AI land plays consume the permission from the correct exile
  pile and trigger Prosper. Any-color payment preserves colorless requirements.
- Orazca Relic checks ascend continuously, including during resolution and
  before a tenth permanent dies to state-based actions. The city's blessing
  persists after losing permanents, survives serialization and seat changes,
  gates the Relic's sacrifice ability, and appears on the scoreboard. Ascend
  on instants and sorceries checks during resolution, following the
  [official ascend explanation](https://magic.wizards.com/en/news/feature/modern-horizons-3-mechanics).
- Fact or Fiction reveals five cards, lets the caster choose an opponent,
  lets that opponent split the cards into two piles (including an empty pile),
  and lets the caster choose which pile enters their hand. These are neither
  draws nor mills. A shared state-carried resolution-choice channel preserves
  successive questions, their audience, and spell disposal through JSON and
  seat changes, while withholding priority until resolution finishes.
- Reconstruct History announces up to one graveyard target for each printed
  card type before payment. Each category is rechecked on resolution; one
  multitype card may fill separate categories but returns only once. Zero
  targets, partial resolution, copied spells, cancellation, and self-exile
  have behavioral and human browser checks, following
  [Comprehensive Rules 115.3 and 608.2b](https://media.wizards.com/2026/downloads/MagicCompRules%2020260619.pdf).

- Hellkite Tyrant's combat trigger takes only the damaged player's current
  artifacts, preserving their ownership. Its twenty-artifact upkeep win uses
  the stack and checks the condition again on resolution. Shared conditional
  win triggers, including Biovisionary, now give opponents a response window.
- Grey Knight Paragon announces an attacking creature as its entry trigger
  goes on the stack. On resolution it exiles a current Demon, including a
  changeling, or destroys a non-Demon. Target legality and indestructible are
  respected after responses.
- Key to the City pays its tap and discard costs with zero or one announced
  creature target. Becoming untapped creates a separate optional two-mana
  draw trigger. Untap-step triggers wait until upkeep, persist through save/
  reload, and stack in APNAP order alongside upkeep triggers, following
  [Comprehensive Rules 502.4 and 503.1a](https://media.wizards.com/2026/downloads/MagicCompRules%2020260619.pdf).

- Bucknard's Everfull Purse rolls on resolution, creates the activator's
  Treasures, and passes the tapped artifact to the live player on their right.
  Ownership survives the transfer. Dice replacements ignore phased-out sources
  and sources that have lost their abilities.
- Hunted Horror announces its opponent before priority and creates that
  opponent's two Centaurs with protection from black. Countered or illegal
  targets create no tokens; removing the Horror leaves its trigger intact.
- Cybernetica Datasmith announces two different player targets in printed
  order before paying U and tapping. Each legal target resolves independently;
  the Robot retains its artifact type and cannot block. Human targeting can
  be cancelled without payment. Protection from creature types, including
  Robots and changelings, now applies to targeting, damage, and blocking.

- Audacious Reshapers pays its tap and artifact-sacrifice costs before
  revealing through the first artifact, putting it onto the battlefield,
  bottoming the other revealed cards randomly, and dealing self-damage for
  the reveal count. A revealed Cursed Mirror offers its copy choice before
  entry and damage; the pending choice survives JSON and seat changes.
  Clone candidates now exclude phased-out permanents and use current types.
- Steel Hellkite records the players it actually dealt combat damage to,
  including separate first-strike steps and additional combats. Its X ability
  destroys matching nonlands those players currently control, respects
  indestructible, and cannot be activated again that turn even after being
  countered or changing controllers. Scenario save/reload remaps the combat
  history to the newly created card IDs and keeps the spent activation.
  Human and AI activation paths now carry a chosen, paid X value.

- Duplicant announces a nontoken creature before priority and offers optional
  exile on resolution. Its linked power, toughness, and creature types follow
  the most recent creature card still exiled with it, including changing star
  values. Multiple imprints and scenario save/reload preserve the links.
  Departed permanents immediately lose animation, temporary boosts, and counters;
  death triggers retain the departing object’s last known characteristics.

- Opportunistic Dragon announces an opposing Human or artifact, then takes
  control and suppresses its abilities and combat participation while the
  original Dragon remains. Later takeovers preserve the separate restrictions;
  expiring control returns the permanent to the previous controller. Phasing
  out the Dragon ends the duration, while changing its controller does not.
  Human casting, removal, and scenario reload preserve ownership and source
  links. The source and control-change behavior follows the
  [official release notes](https://magic.wizards.com/en/news/feature/throne-eldraine-release-notes-2019-09-20).

- Daretti pays loyalty before priority, then offers its discard/draw choice or
  sacrifices an artifact to return the previously announced graveyard target.
  Spending its last loyalty removes the planeswalker immediately while its
  ability remains on the stack. Its visible emblem creates separate death
  and next-end-step triggers, follows the artifact's graveyard object, and
  persists through scenario save/reload. Its printed commander permission is
  recognized during deck setup.

- Battlemage's Bracers stacks an optional payment after an equipped creature's
  nonmana activation. Copies preserve the original source, paid X, modes, and
  cost choices; they can choose new battlefield, graveyard, and player targets.
  Copying does not pay the original activation costs or trigger Bracers again.
  An independently countered original can still be copied using its last known
  choices. Equipment control determines who pays and controls the copy.
- Demonstrate offers the caster a copy, then a choice of opponent whose copy
  goes on top. Each player chooses their copy's targets before priority returns.
  Excavation Technique destroys its legal nonland target and gives that
  permanent's controller two Treasures, including when indestructible prevents
  destruction. Copies disappear on leaving the stack. The copy choices follow
  the [official Commander 2021 release notes](https://magic.wizards.com/en/news/feature/strixhaven-school-mages-and-commander-2021-edition-release-notes-2021-04-16).

- Bosh and other supported single-target activated damage abilities now
  announce their player, creature, or planeswalker target before costs are
  paid. Resolution rechecks that target, reads Bosh's sacrificed mana value,
  and preserves the chosen target in Bracers copies. Ward can counter the
  activation without refunding the sacrifice. Priority checks now recognize
  damage, player, and graveyard target zones; declined abilities no longer
  append a misleading successful-resolution log message.

- Extract from Darkness mills every live player before choosing a creature
  from any graveyard. The choice includes both existing and newly milled
  cards, is not a target, preserves ownership, and cannot remill when resumed
  from JSON. Copies mill separately; empty libraries cause no draw loss.

- Danse Macabre gathers nontoken sacrifice choices in order before rolling,
  applies deaths simultaneously, and adds only its caster’s sacrificed
  toughness. Low results require one return; high results allow up to two,
  entering together after any clone choices. Commanders stay available during
  resolution. The command-zone sweep now covers all AI seats and waits for
  pending choices, following the [official Forgotten Realms release notes](https://magic.wizards.com/en/news/feature/adventures-forgotten-realms-release-notes-2021-07-09).
- Warlock Class remembers creature deaths throughout the turn, puts its
  end-step abilities on the stack separately, and lets the human choose their
  resolution order. Its level-two trigger offers exactly one of the top three
  cards for the hand and puts the rest in the graveyard without drawing or
  milling. Level three reads each opponent's actual life lost, unaffected by
  life gain. Choices and turn history survive save/reload and seat transposition.
  Class levels are separate from counters, migrate from older saves, reset on
  re-entry, and have a visible battlefield badge. Barbarian Class's paid third
  level now grants its controller's creatures haste. A stacked trigger resolves
  only its recorded ability, even when its source has another matching trigger.
- Indomitable Might offers its creature's controller a combat-damage assignment
  choice after blockers and separately for each damage step. Assigning through
  blockers still leaves the creature blocked, receiving blocker damage; the
  full amount hits the attacked player or planeswalker. Commander damage,
  lifelink, prevention, and damage triggers still apply. Its flash/Aura flow
  and both choices are verified in the browser. Scenarios now retain completed
  block declarations, seat-specific blocker links, and blocked status after
  blockers leave. The same assignment permission works on a creature's own text.
- Callidus Assassin may enter as itself or tapped as a creature copy. Its
  added entry trigger announces zero or one other same-name creature before
  priority and rechecks protection, name, type, and battlefield object identity
  on resolution. Copied entry abilities and the added trigger can be ordered
  separately. Copies of Callidus retain its added ability. Permanent copies
  keep their copy through cleanup and restore their physical card immediately
  in hand, graveyard, exile, or library; death triggers retain the departing
  copy's characteristics. Scenarios preserve permanent copies. These behaviors
  follow the [official Warhammer release notes](https://magic.wizards.com/en/news/feature/warhammer-40000-commander-release-notes-2022-09-19).
- Combat damage can be divided freely among blockers, including zero to any
  blocker. Trample still requires lethal assignment to every blocker before
  damage goes to the attacked player or planeswalker, and the controller may
  assign all damage to blockers. The picker accounts for marked damage and
  deathtouch, validates the complete allocation, and asks again in each damage
  step. All human attackers are assigned before damage is dealt. Decisions
  survive JSON and seat transposition, and follow any as-unblocked choice.
  This replaces the obsolete blocker-order rule, following the
  [Foundations rules update](https://magic.wizards.com/en/news/announcements/foundations-update-bulletin).
- Uchuulon counts a union of Crabs, Oozes, and Horrors, counting each permanent
  once, including changelings and current type changes. Its power updates with
  control and phasing; counters and bonuses apply afterward. Characteristic
  definitions also work in other zones through the shared effective-stat reader.
  Its end-step trigger announces zero or one opposing graveyard creature and
  creates a copy only after exiling that exact graveyard object. It uses the
  source's current copy values or departure information. Multiple triggers
  cannot reuse one exiled card. Endless Evil's 1/1 exception remains intact
  through subsequent self-copies.
- Defenders of Humanity binds X separately for casting and activation. The
  entry trigger waits on the stack, survives the source leaving, and uses X=0
  after noncast re-entry. Its activation exiles the source as a cost and can
  respond to the entry trigger, following the [Warhammer release notes](https://magic.wizards.com/en/news/feature/warhammer-40000-commander-release-notes-2022-09-19).
  Own-turn activation is distinct from sorcery speed. The no-creatures gate
  checks current types and ignores phased-out creatures; gaining a creature
  after activation does not stop resolution. Phased sources cannot activate.
  Practice Mode selects a positive affordable X for casting and activation.
- Redemptor Dreadnought offers its optional creature exile during casting,
  validates the caster's graveyard, and pays it only with an affordable cast.
  The card remains linked to that cast through battlefield entry and scenario
  reload. Attack triggers require a linked card both when triggering and when
  resolving; the bonus uses its current power in exile, including characteristic
  definitions and negative values. Countering the spell does not refund the
  exile cost. New casts, copied creatures, and returned sources cannot inherit
  an old link; a card that leaves exile and returns is a different object.
- Hellish Rebuke grants each opponent's existing permanents a separate,
  temporary damage trigger. The permanent's controller sacrifices that same
  object and loses two life; losing life still happens if sacrifice is no
  longer possible. Repeated casts, different casters, changed spell control,
  uncast copies, ability removal, combat casualties, and double strike follow
  the [Forgotten Realms rulings](https://magic.wizards.com/en/news/feature/adventures-forgotten-realms-release-notes-2021-07-09).
  Grants survive scenario reload and expire on departure or cleanup. Damage
  triggers identify their source in the log. Locked life totals no longer
  suppress actual damage, lifelink, or damage triggers, and combat against a
  locked life total no longer records life loss. There are 38 behavior tests
  and four human browser scenarios, including a response that exiles the attacker.
- Sewer Nemesis chooses a live player before entering; neither its size nor
  entry observers use a provisional answer. Its characteristic definition counts
  the chosen graveyard, including its controller's own, and is zero without a
  chosen player outside the battlefield, following CR 208.2a in the
  [Comprehensive Rules](https://media.wizards.com/2026/downloads/MagicCompRules%2020260619.pdf).
  Its mill trigger waits above spells cast by that player and survives its source
  leaving. Choices reset on re-entry and survive completed-board scenario reload.
  Tokens and simultaneous reanimation gather independent choices before entry;
  later spell instructions and disposal wait until those choices finish.
  Endless Evil's copies retain their 1/1 exception. There are 38 behavior tests
  and five human browser scenarios, including Cursed Mirror's fresh choice.
- Sludge Monster announces zero or one other creature as its entry/attack
  target, rechecks legality and the targeted battlefield object on resolution,
  and leaves a counter even if its source departs before resolution. Its static
  effect reads all four battlefields and any source's slime counters. Horrors,
  changelings, and phased permanents are excluded. The counter effect ends when
  its source stops applying or the creature gains Horror, loses its last counter,
  or stops being a creature, following the
  [Midnight Hunt release notes](https://magic.wizards.com/en/news/feature/innistrad-midnight-hunt-release-notes).
  Suppression includes printed triggers, mana abilities, and static grants;
  counters and power/toughness bonuses apply after the base setting. Supported
  Aura base setters, temporary keyword grants, and Equipment grants follow their
  timestamps. Re-equipping records a fresh attachment timestamp, and scenario
  reload preserves that order. Later Hellish Rebuke grants remain effective
  when an existing Sludge Monster's counter is added afterward. There are 43
  behavior tests and five human browser scenarios. General layer dependencies
  and legacy effects outside these paths still need review.

- Bogardan Hellkite announces up to five distinct targets and divides its five
  damage before players respond. Each chosen target receives at least one;
  choosing zero targets is legal. Illegal targets lose their assigned share
  without reallocating damage. Players, creatures, and multiple planeswalkers
  may be chosen together. Damage and resulting deaths are simultaneous, and
  their combined triggers use APNAP order. Departed sources retain their last
  known damage abilities. Unchanged copies preserve targets and division;
  general copy retargeting remains outstanding. The serializable choice and
  target records survive every seat view. There are 33 behavior tests and four
  human browser scenarios, including a response that removes one target.
- Shadow is now recognized by the coverage classifier. Its existing eight-test
  combat suite checks blocking restrictions in both directions.

- Crucible of the Spirit Dragon chooses X and a mana combination before tapping
  and removing storage counters. X=0 and cancellation work; mana resolves
  immediately without a stack item. The restriction follows floating mana after
  source departure and scenario reload. It pays Dragon spells, including kindred
  and changeling spells, or activated abilities of Dragon permanents, including
  granted abilities. Other-zone abilities and trigger payments are excluded
  under CR 109.2 in the
  [Comprehensive Rules](https://media.wizards.com/2026/downloads/MagicCompRules%2020260619.pdf).
  The solver can fund a Dragon's mana ability during payment for another spell
  without releasing the restriction on leftover mana. Supported multipliers
  scale production without removing extra counters; supported Aura/echo additions
  are separate unrestricted mana. Practice Mode plans storage payments before
  spending the mana. The manual payment dialog explains the restriction. There
  are 40 behavior tests and six human browser scenarios, including chosen-X
  activation, cancellation, a non-Dragon refusal, and scenario reload.

- Klauth's Will announces modes, X, and zero through X distinct artifact or
  enchantment targets before payment. Controlling any unphased commander permits
  both modes; losing it after casting does not change the choices. Modes resolve
  in printed order with no state actions between their instructions. Illegal
  targets lose their effects; if all chosen targets are illegal the entire spell
  fails, while a zero-target cast still resolves its damage mode. Grounded
  creatures on every battlefield take X damage; flying and phased creatures are
  excluded. Copies retain X, modes, target counts, and unchanged target identities.
  The shared copy continuation can choose separate replacement targets for the
  variable mode. Practice Mode selects affordable useful modes and opposing
  targets. There are 48 behavior tests and five human browser scenarios, following
  CR 115.6, 608.2b, 700.2d, and 704.4 in the
  [Comprehensive Rules](https://media.wizards.com/2026/downloads/MagicCompRules%2020260619.pdf).

- Inquisitorial Rosette's attack ability uses the stack and survives departure
  of the host or Equipment. Its 2/2 white Astartes Warrior token enters untapped
  with vigilance, attacking a separately chosen opponent or opposing planeswalker.
  Each doubled token gets its own choice before the batch enters. Entering
  attacking does not declare an attack or trigger attack observers. Menace is
  granted to the creatures actually attacking after entry, including the new
  tokens, and expires at end of turn. An Equipment controlled by a nonattacking
  player creates a nonattacking token but still grants menace to the attackers.
  The entry choice composes with other choices before entry and persists through
  JSON and seat views. Scenario saves now remap planeswalker defenders and keep
  a departed defender from redirecting combat damage to its player. There are
  26 behavior tests and three human browser scenarios, following the
  [official release notes](https://magic.wizards.com/en/news/feature/warhammer-40000-commander-release-notes-2022-09-19)
  and CR 506.3 and 508.4. Battles remain outstanding shared work.

- All seven included Equipment now activate through the ordinary stack for
  human and AI players. Targets and costs are announced before responses;
  existing attachments remain until resolution. Illegal targets fizzle, while
  departed or transformed Equipment cannot attach. Changing Equipment control
  does not change the ability's controller. Copies preserve or replace the
  announced target identity. Attachment legality reads current types and
  protection, and equipping the same host does not reset its timestamp.
  Skullclamp's death draw uses a separate stack trigger, survives source
  departure, and can be countered. The behavior follows
  [Comprehensive Rules 301.5 and 702.6](https://media.wizards.com/2026/downloads/MagicCompRules%2020260619.pdf).

- Overcharged Amalgam has separate exploit and counter triggers. The optional
  sacrifice is chosen at resolution, includes itself, and is not targeted.
  Source departure, blinking, phasing and ability loss prevent the payoff;
  source control and sacrificed trigger multipliers use the event's snapshot.
  Spells, activated abilities and triggered abilities can be countered after
  a separate target announcement. Costs and the sacrifice stay spent when
  a payoff is countered. Generic exploit/draw payoffs, copies, trigger ordering,
  JSON, all seat views and Practice responses have 47 behavior tests and six
  human browser scenarios, following the
  [official exploit rulings](https://magic.wizards.com/en/news/feature/innistrad-crimson-vow-release-notes-2021-11-10).
  Creature casts do not inherit a target from their counter payoff.

Behavioral regression tests are `precon-*.test.js` and `mana-drain.test.js`.
`scripts/drive-precon.mjs` exercises the real human ability, cost, priority,
and choice controls for Osgir, Vrondiss, Atarka, Component Pouch, Pilgrim's Eye,
Vexilus Praetor, Sun Titan, Arco-Flagellant with an opposing Mindcrank,
Spit Flame, Myriad Landscape, Death Tyrant, and Drownyard Temple.
The browser checks also exercise Vengeful Ancestor, goaded attack choices, and
Karazikar's target restriction, Skyline Despot's crown, Dragon and draw,
Desert, Guiltfeeder, Chaos Dragon, cascade choices, a cascaded Zephyrim's paid
squad, Wild-Magic Sorcerer's first-exile-cast grant, retrace's land discard,
Etali's casting order, Rishkar's Expertise, Epistolary Librarian, Hurl Through
Hell, both creature-type spells, The Flesh Is Weak, Fevered Suspicion, and
Consuming Vapors, Digsite Engineer, and a simultaneous Triplicate Titan /
Assault Intercessor wipe, Endless Evil, Thousand-Year Elixir, Black Market,
Losheel, Brainstealer Dragon, Raine, and all three Birth of the Imperium chapters.
Woe Strider's escape picker and cancellation are also checked. Nighthowler bestow, Wake the Past with Cursed Mirror, and Exterminatus also pass.
The Hex, Curtains' Call, and Return to Dust browser controls also pass.
The 0.11.4 release has 218 completed browser scenarios, including extort, regeneration,
Oracle, Chemister, Daredevil, Memory Plunder, retained/restricted mana, and
The Golden Throne’s loss replacement.
The 0.11.4 release's completed full suite passed 6,702
tests with one existing expected failure; lint has no errors (two existing
hook warnings), and the production build passes.
`scripts/drive-precon-target-events.mjs` preserves the ward, Regent and
Tectonic scenarios; `scripts/drive-precon-followups.mjs` preserves Keyrune,
Apex, and Gunship scenarios. The Leyline, delayed-draw, Horn/Deny, and
announced-removal drivers preserve the subsequent human browser checks.
The prisoners, ascend, and fact-fiction drivers cover eight additional
scenarios across exile permissions, blessing status, and pile choices.
The reconstruct driver verifies five targets, zero targets, and cancellation.
The tyrant-paragon and key-city drivers add eight combat, upkeep, target,
discard, and payment scenarios. The purse-horror and datasmith drivers add
six multiplayer recipient, token, and target-cancellation scenarios.
The reshapers and steel-hellkite drivers add five reveal, copy-choice,
X-payment, and scenario-reload checks. The duplicant driver adds optional
exile and decline scenarios with linked characteristics after reload. The
opportunistic driver verifies stealing and releasing both a Human and an artifact.
The daretti driver adds four loyalty, resolution-choice, emblem, and delayed
return scenarios, including a save/reload before the next end step.
The copy-triggers driver adds five Bracers payment/decline, Feldon retarget,
and Excavation Technique demonstrate/decline scenarios using human controls.
The bosh driver adds target cancellation, announced player damage, and a
Bracers copy with a different player target.
The extract-darkness driver verifies choosing both an existing creature and
a newly milled creature from another player's graveyard after all players mill.
The danse-macabre driver covers low/high results, optional zero returns, and
a sacrificed opposing commander through the real human choice controls.
The warlock-class driver covers paid levels, the mandatory card choice,
both end-step orders, persisted levels, and Barbarian Class's haste in combat.
The indomitable-might driver covers flash casting after blocks, both damage
choices, and changing the choice between first-strike and regular damage.
The callidus driver covers flash casting on another player's turn, both
optional decisions, scenario reload, and both orders of the copied and added
entry abilities.
The combat-distribution driver covers nonlethal splits, invalid totals,
trample requirements, choosing no trample damage, and fresh double-strike
allocations. The Indomitable Might browser scenarios were also rechecked.
The uchuulon driver checks optional graveyard targeting, growing copies,
scenario reload, and two triggers competing for one graveyard card.
The defenders-humanity driver checks different paid X values on the same
stack, source exile, vigilant tokens, scenario reload, X=0, activation during
combat, and both the no-creatures and own-turn restrictions.
The redemptor driver checks paying, declining, and canceling the optional
casting cost, an empty graveyard, and linked attack bonuses after reload.
The hellish-rebuke driver checks combat casting, scenario reload, repeated
grants, removing the attacker in response, and prevented combat damage.
The sewer-nemesis driver checks choosing an opponent, oneself, and an empty
graveyard; entry thresholds; cast-trigger milling; reload; and both token and
temporary copies with independent player choices.
The sludge-monster driver checks optional entry targets, Horror immunity,
source removal, attack targets, and Equipment reattachment through reload.
The bogardan-hellkite driver checks numeric division, invalid amounts, an
illegal target on resolution, zero targets, and five targets across all seats.
The crucible-spirit driver checks mixed colors, partial counter payment, X=0,
cancellation, Dragon casting, ordinary and chosen-X Dragon activations, and
restricted mana after scenario reload.
The klauth-will driver checks both modes across seats, zero targets, cancellation,
X=0, and the single-mode restriction without a commander.
The rosette driver checks a different defending player, an opposing planeswalker,
scenario reload, and a response that exiles the equipped attacker.
The equip driver checks paid and zero-cost activation windows, preserving an
old attachment after a removal response, cancellation, and Skullclamp's separate
death-draw trigger.
A four-seat practice pod also passed all driver and chat-audit criteria in
121 seconds, with zero stalls and zero validator refusal lines after the modal
response zone fix.
The exploit driver covers sacrificing another creature, itself, declining,
source removal in response, and countering both Equip and Skullclamp triggers.
The land-fan driver checks a visible offset/count, expansion and individual taps
in both table layouts. A reported lost land remained on the battlefield; identical
untapped lands had grouped together. Return to Nature's response policy now
excludes graveyard-only modes from battlefield removal, with two regressions.
The current working-tree audit reports 0 cards with classified gaps: Planar Portal
140/140 ability rows, Draconic Rage 155/155, Lorehold Legacies 150/150,
Mind Flayarrrs 151/151, and Forces of the Imperium 153/153. Miracle and Strive
are now cost properties, excluded from effect-row counts and tested separately
through actual payment. Dusk Mangler, Phyrexian Revoker, Collective Effort, Dead Man's Chest, Spellskite,
Aboleth Spawn, Haunted One, Zellix, Grell Philosopher, Psionic Ritual, Nihilith, Phthisis, Lorcan, Bag of Devouring and Share the Spoils are removed from the classified gap list. Dusk Mangler's
parsed additional cost, like
Redemptor's, no longer counts as an effect row; payment needs behavior tests
independently of this classification.

## Remaining work

The latest [target timing and scry checkpoint](milestones/precon-target-timing.md)
verifies Alibou, Scrap Trawler and Sanctum Gargoyle's announced targets and
resolution choices, plus Mindcrank's eliminated-recipient no-op. Alibou also
uses a private full-group scry with both piles ordered and saved continuations.

The generated audit now reports zero classified gaps and `--check` passes.
Full printed-behavior review remains necessary across all five decks, including
legacy timing, choices, copy effects, characteristic changes and multiplayer
trigger coverage. Keywords marked served by the old coverage classifier also
need behavioral review, particularly alternate costs and casting during resolution.

Current audit status:

| Deck | Cards with classified gaps |
|---|---|
| Planar Portal | No classified gaps; legacy printed-behavior review remains necessary |
| Draconic Rage | No classified gaps; legacy printed-behavior review remains necessary |
| Mind Flayarrrs | No classified gaps; legacy printed-behavior review remains necessary |
| Forces of the Imperium | No classified gaps; legacy printed-behavior review remains necessary |
| Lorehold Legacies | No classified gaps; legacy printed-behavior review remains necessary |

The shared noncast attachment chooser is implemented for the verified paths
above, including entry-copy choices for newly created tokens. The detailed
behavior gaps and Lorehold review list remain in
[NEXT_SESSION.md](NEXT_SESSION.md). After that review, follow the supplied-deck
then EDHREC priorities in [the roadmap](COMMANDER_SUPPORT_ROADMAP.md).

Known engine-wide timing approximations, including inline triggered effects
and some resolution-only casting windows, must be checked before calling any
deck fully supported. Neither the legacy coverage snapshot nor the absence of
Judge messages certifies complete rules behavior.
