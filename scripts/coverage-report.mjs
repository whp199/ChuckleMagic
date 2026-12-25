#!/usr/bin/env node
// Coverage diagnostic: what does the engine actually EXECUTE? (0.3.3 U1)
//
//   node scripts/coverage-report.mjs <deck> [deck2] [--md out.md] [--json out.json]
//
// This is the honest sibling of deck-report.mjs.
//
// deck-report answers "what can the compiler READ", which is a question about
// the parser. 0.3.2 proved that is not the same question as "what does the
// engine DO": resolution.js had no branch for compiled spell text at all, so
// every instant and sorcery the compiler read perfectly still went to the LLM
// — and did nothing whatsoever in Practice Mode. The report said those cards
// were readable. They were. They also did not work.
//
// So this script asks a card one question instead:
//
//     Is there a rung that will produce a deterministic result for you,
//     with no language model involved?
//
// A card is EXECUTABLE if any of these claims it and actually emits:
//
//   registry     a named entry in effects.js / triggers.js — has a resolve()
//   mana         a mana source read by rules.js getManaProduction
//   keywords     a bare keyword line, read by rules.js hasKeyword
//   landEntry    special-land behavior owned by landEntry.js
//   statics      an anthem/grant/cost-modifier owned by statics.js
//   spell        compiled instant/sorcery text that emits mutations   (0.3.2 T3)
//   ability      a compiled activated/triggered ability that emits    (0.3.0 R3/R4)
//
// The mana and keyword rungs are here because the FIRST run of this script
// reported Sol Ring, Command Tower and every basic land as "nothing at all",
// and listed "Flying" as a blocking phrasing. Both are wrong, and both are the
// same recurring trap the project has now hit five times: a report over-counts
// whenever it does not know which rung owns a clause. A diagnostic that lies
// in this direction is worse than no diagnostic, because it aims the roadmap
// at cards that already work.
//
// Everything else is enactor-dependent: fine with an LLM configured, dead in
// Practice Mode.
//
// NOTE ON TARGETS: a targeted effect emits nothing until a target is chosen,
// and choosing is a UI step, not a compiler step. So mutations are probed with
// a placeholder target id. The question is "would this emit once targeted",
// which is the right question for scoring the compiler.

import { writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { loadDecks, loadPresetDecks, fetchCards, toEngineCard, loadEngine, fetchTopCommanderCards } from './lib/deck-source.mjs';

// 0.6.3 H7a — the probe used to hand every atom a target id. That is a
// question the GAME may never answer: an atom whose ability has no readable
// target spec is never aimed by any rung, so probing it WITH a target measures
// a code path that cannot happen and scores the card executable.
//
// H7 made that lie material. Shivan Hellkite, Sanguinary Priest, Plague Spitter
// and Piru emit nothing in play once the emitter refuses an unaimed phrase, and
// the report went on counting all four as executable — "before H7 the report was
// true and the effect was wrong; now the report is false". That is the E1
// report-truth failure this script's own header warns about: a diagnostic that
// lies in this direction is worse than no diagnostic.
//
// The probe now supplies a target only when the card can actually be aimed —
// asked of the ENGINE (triggerTargetSpec / compiledSpellTargetSpec), so the two
// cannot drift.
const PROBE_TARGET = '__probe_target__';

// 0.7.5 U4 — the Q2/Q4 reasoning, generalized: an EACH-sweep ("put a +1/+1
// counter on each Plant creature you control") emits one mutation per
// matching permanent and nothing on a board with no match — and the probe
// board cannot hold every subtype. So the probe synthesizes one matching
// permanent per each-filter the ability carries, exactly as probeTargetFor
// synthesizes a target: the question is "would this emit once the GAME
// hands it what it needs".
const probeStateFor = (ability, baseState, source = null, engine = null) => {
  // EDHREC cluster 250 — a pump of the attacking creatures (Rabble-Rouser's
  // "+X/+0") resolves in combat, where the game has an attacker.
  // EDHREC cluster 362 — and Within Range's life loss, counted per attacked opponent.
  if ((ability?.effects || []).some(e => (e.kind === 'massPump' && e.filter === 'attacking') || e.kind === 'opponentsLoseAttackers')) baseState = {
    ...baseState, playerBattlefield: baseState.playerBattlefield.map(c => c.instanceId === 'probe_c1' ? { ...c, attacking: true, tapped: true } : c)
  };
  // EDHREC cluster 556 — and a counterspell sized by the spell it counters
  // (Electrosiphon's energy): a spell on the stack, which it always has.
  if ((ability?.effects || []).some(e => e.xFrom?.kind === 'targetSpellMv')) baseState = {
    ...baseState, stack: [{ instanceId: PROBE_TARGET, controller: 'ai', card: { instanceId: PROBE_TARGET, name: 'Probe Spell', typeLine: 'Sorcery', manaCost: '{2}{B}', cmc: 3 } }]
  };
  // EDHREC cluster 246 — and a trigger that returns its card from the
  // graveyard (Auntie's Snitch), which listens from there (events.js).
  if ((ability.activationZone === 'graveyard' || (ability.kind === 'triggered' && (ability.effects || []).some(e => e.kind === 'returnSelfFromGraveyard'))) && source) baseState = {
    ...baseState, playerGraveyard: [...baseState.playerGraveyard, source]
  };
  // EDHREC cluster 547 — and a card returning, transformed, from the
  // graveyard its death put it into (Accursed Witch, Radiant Grace, Vengeful
  // Strangler), where the game finds it as the trigger resolves.
  if (source && (ability?.effects || []).some(e => e.kind === 'returnSelfTransformedAttached')) baseState = {
    ...baseState, playerGraveyard: [...baseState.playerGraveyard, source]
  };
  // EDHREC cluster 558 — a grant to "each other creature you control with
  // toxic" (Plague Nurse) reaches one where the game has one: the Bear has toxic.
  if ((ability?.effects || []).some(e => e.kind === 'massGrant' && e.withToxic)) baseState = {
    ...baseState, playerBattlefield: baseState.playerBattlefield.map(c => c.instanceId === 'probe_c1' ? { ...c, rulesText: 'Toxic 1' } : c)
  };
  // EDHREC cluster 119 — Station charges the permanent it was activated on,
  // which is on the battlefield whenever the game activates it.
  if (ability.keyword === 'station' && source) baseState = {
    ...baseState, playerBattlefield: [...baseState.playerBattlefield, source]
  };
  // EDHREC cluster 152 — the control changes of the permanent ITSELF (Gilded
  // Drake's exchange, Humble Defector's donation, Alexios' and Coveted
  // Jewel's pass, Bronze Bombshell's sacrifice) resolve with it on the
  // battlefield, where the game has it.
  // EDHREC cluster 282 — and a permanent returning itself by name (Arcanis).
  // EDHREC cluster 389 — and the Trees' exchange of a life total with their toughness.
  if (source && (ability?.effects || []).some(e => ['exchangeSelfWithTarget', 'donateSelf', 'passSelf', 'sacrificeSelfThenDamage', 'returnSelfToHand', 'returnNamedSelf', 'exchangeLifeToughness'].includes(e.kind))) baseState = {
    ...baseState, playerBattlefield: [...baseState.playerBattlefield, source]
  };
  // EDHREC cluster 153 — Worldgorger Dragon's return reads what it exiled,
  // and Sting untaps what it is attached to: the board they resolve on.
  if (source && (ability?.effects || []).some(e => e.kind === 'returnLinkedExiled')) baseState = {
    ...baseState, playerExile: [...(baseState.playerExile || []),
      { instanceId: 'player_probe_linked', owner: 'player', name: 'Probe Linked', typeLine: 'Creature — Bear', linkedExile: `${source.instanceId}:${source.enteredAt ?? 'initial'}` }]
  };
  // EDHREC cluster 307 — and Robe of Stars phases out what it is attached to.
  // EDHREC cluster 368 — and Pemmin's Aura's grants to its host.
  if (source && (ability?.effects || []).some(e => ['untapHost', 'phaseOutHost', 'hostPumpGrant'].includes(e.kind))) baseState = {
    ...baseState, playerBattlefield: [...baseState.playerBattlefield.map(c => c.instanceId === 'probe_c1' ? { ...c, tapped: true } : c), { ...source, attachedTo: 'probe_c1' }]
  };
  // "Destroy target creature if it's tapped" (Deathbringer Liege) is aimed at a tapped one.
  if ((ability?.effects || []).some(e => e.ifTargetTapped)) baseState = {
    ...baseState, aiBattlefield: baseState.aiBattlefield.map(c => c.instanceId === PROBE_TARGET ? { ...c, tapped: true } : c)
  };
  // EDHREC cluster 388 — a Vehicle animated without crew (Mech Hangar) is
  // aimed at a Vehicle, as the game's target would be.
  if ((ability?.effects || []).some(e => e.kind === 'vehicleAnimate')) baseState = {
    ...baseState, aiBattlefield: baseState.aiBattlefield.map(c => c.instanceId === PROBE_TARGET ? { ...c, typeLine: 'Artifact — Vehicle' } : c)
  };
  // EDHREC cluster 543 — an artifact made a creature for good (Tezzeret,
  // Betrayer of Flesh's −2) is aimed at an artifact, as the game's target is.
  if ((ability?.effects || []).some(e => e.kind === 'animateArtifact' && e.target)) baseState = {
    ...baseState, aiBattlefield: baseState.aiBattlefield.map(c => c.instanceId === PROBE_TARGET ? { ...c, typeLine: 'Artifact' } : c)
  };
  // EDHREC cluster 173 — Sunspine Lynx's damage counts nonbasic lands: a
  // board with one.
  if ((ability?.effects || []).some(e => e.kind === 'damageEachPlayerNonbasics')) baseState = {
    ...baseState, aiBattlefield: [...baseState.aiBattlefield, { instanceId: 'probe_nonbasic', name: 'Probe Tower', typeLine: 'Land', tapped: false }]
  };
  // EDHREC cluster 299 — a copy of "target creature token that entered the
  // battlefield this turn" (Octomancer) is aimed at one: the target is a
  // token that entered this turn, as the game's target would be.
  if ((ability?.effects || []).some(e => e.kind === 'tokenCopyOfTarget' && e.enteredThisTurn)) baseState = {
    ...baseState, aiBattlefield: baseState.aiBattlefield.map(c => c.instanceId === PROBE_TARGET ? { ...c, isToken: true, enteredTurn: 2 } : c)
  };
  // EDHREC cluster 172 — and "Tap enchanted creature" (Freed from the Real),
  // on the creature the Aura is on.
  // EDHREC cluster 251 — and "Exile enchanted creature" (Cooped Up).
  // EDHREC cluster 536 — and "Regenerate enchanted creature" (Blessing of
  // Leeches), "Prevent the next 1 damage that would be dealt to enchanted
  // creature this turn" (Fylgja), and Ward of Piety's redirection from it.
  if (source && (ability?.effects || []).some(e => e.kind === 'tapHost' || e.kind === 'exileHost' || e.kind === 'regenerateHost' || (e.kind === 'combatShield' && e.host) || (e.kind === 'redirectShield' && e.from === 'host'))) baseState = {
    ...baseState, playerBattlefield: [...baseState.playerBattlefield, { ...source, attachedTo: 'probe_c1' }]
  };
  // EDHREC cluster 237 — "suspect enchanted creature" reads the Aura's host,
  // and Repeat Offender's branch reads the creature itself on the battlefield.
  if (source && (ability?.effects || []).some(e => (e.kind === 'suspect' && e.scope === 'host') || e.kind === 'suspectOrCounter')) baseState = {
    ...baseState, playerBattlefield: [...baseState.playerBattlefield, { ...source, ...(/\baura\b/i.test(source.typeLine || '') ? { attachedTo: 'probe_c1' } : {}) }]
  };
  // "Put a +1/+1 counter on equipped creature if it's red" (Ring of Valkas):
  // worn by a creature of that color.
  const wornIf = (ability?.effects || []).find(e => e.kind === 'counter' && ['white', 'blue', 'black', 'red', 'green'].includes(e.onlyIf))?.onlyIf;
  if (source && wornIf) baseState = {
    ...baseState, playerBattlefield: [...baseState.playerBattlefield.map(c => c.instanceId === 'probe_c1' ? { ...c, colors: [wornIf === 'blue' ? 'U' : wornIf[0].toUpperCase()] } : c), { ...source, attachedTo: 'probe_c1' }]
  };
  // EDHREC cluster 165 — a discard or sacrifice trigger's "that card" lies in
  // a graveyard when the trigger resolves; the probe's subject is the card.
  // EDHREC cluster 350 — and the God-Eternals' tuck of the card that went there.
  if (source && (ability?.effects || []).some(e => ['exileSubjectFromGraveyard', 'putSubjectFromGraveyard', 'toLibraryBottom', 'tuckSubject'].includes(e.kind))) baseState = {
    ...baseState, playerGraveyard: [...baseState.playerGraveyard, source]
  };
  // EDHREC cluster 161 — The Scarab God's delayed return reads the card in
  // its graveyard, where the game has it when the dies trigger resolves.
  // EDHREC cluster 167 — and Liesa's "that card", the probe's subject.
  if (source && (ability?.effects || []).some(e => ['delayedReturnSelfToHand', 'delayedReturnSubjectToHand'].includes(e.kind))) baseState = {
    ...baseState, playerGraveyard: [...baseState.playerGraveyard, source]
  };
  // EDHREC cluster 167 — Amulet of Vigor's subject entered tapped, and sits
  // on the battlefield tapped when the trigger resolves.
  if (source && /\benters tapped\b/i.test(ability?.trigger || '') && (ability?.effects || []).some(e => e.kind === 'untapIt')) baseState = {
    ...baseState, playerBattlefield: [...baseState.playerBattlefield, { ...source, tapped: true }]
  };
  // EDHREC cluster 301 — an untap of the controller's creatures (Vitalize,
  // Village Bell-Ringer, Tifa) resolves when they are tapped, and Full
  // Throttle's "that attacked this turn" when one did: a board with a tapped
  // creature that attacked.
  if ((ability?.effects || []).some(e => e.kind === 'untapAll' && !e.everyone && ['creatures', 'attacked', 'modified'].includes(e.filter))) baseState = {
    ...baseState, playerBattlefield: baseState.playerBattlefield.map(c => c.instanceId === 'probe_c1' ? { ...c, tapped: true, counters: { '+1/+1': 1 } } : c),
    attackedCreatureRefsThisTurn: [{ cardId: 'probe_c1', enteredAt: null }]
  };
  // EDHREC cluster 167 — Intruder Alarm untaps every player's creatures: a
  // board that has a tapped one (the lands and the rock above are tapped
  // for the same reason).
  if ((ability?.effects || []).some(e => e.kind === 'untapAll' && e.everyone)) baseState = {
    ...baseState, aiBattlefield: baseState.aiBattlefield.map(c => c.instanceId === 'probe_ac1' ? { ...c, tapped: true } : c)
  };
  // EDHREC cluster 152 — Homeward Path returns creatures to their OWNERS:
  // the board it is used on holds one another player took.
  if ((ability?.effects || []).some(e => e.kind === 'homeward')) baseState = {
    ...baseState, aiBattlefield: [...baseState.aiBattlefield,
      { instanceId: 'player_probe_taken', owner: 'player', name: 'Probe Taken', typeLine: 'Creature — Bear', tapped: false, power: '2', toughness: '2' }]
  };
  const eachFilters = (ability?.effects || [])
    .map(e => (e.kind === 'counter' && typeof e.target === 'string')
      ? (e.target.match(/^each\s+(.+?)(?:\s+you control)?$/i)?.[1] ?? null)
      // EDHREC — a mass pump over a SUBTYPE LIST ("Birds, Frogs, Otters, and
      // Rats you control", Valley Floodcaller) emits nothing on a board with
      // none of them, exactly as an each-sweep does; one permanent of the
      // first listed type is synthesized for the same reason.
      // EDHREC cluster 172 — and a subtype's mass grant (Lord of the Accursed).
      : ((e.kind === 'massPump' || e.kind === 'massGrant') && Array.isArray(e.subtypes) && e.subtypes.length)
        ? `Creature — ${e.subtypes[0].replace(/s$/, '')}`
        : null)
    .filter(Boolean);
  // And a pump of the "white", "other Faerie", "Samurai" or "legendary" creatures
  // (Guardians' Pledge, Faerie Noble, Iizuka, Hajar): one of those is there.
  // Only a word the engine asks of a permanent, never a state such as "equipped".
  const kinds = (ability?.effects || []).filter(e => ['massPump', 'massGrant'].includes(e.kind)).map(e => /^(?:other )?([a-z]+)$/.exec(e.filter || '')?.[1])
    .filter(w => w && w !== 'attacking' && (w === 'snow' || engine?.statics?.hostIsOf?.(w)));
  if (kinds.length) baseState = { ...baseState, playerBattlefield: [...baseState.playerBattlefield, ...kinds.map((w, i) => ({ instanceId: `probe_kind_${i}`, name: 'Probe Kind',
    typeLine: `Legendary Snow Artifact Enchantment Creature — ${w[0].toUpperCase()}${w.slice(1)}`, colors: [{ blue: 'U' }[w] || w[0].toUpperCase()], tapped: false, power: '1', toughness: '1' }))] };
  if (eachFilters.length === 0) return baseState;
  return {
    ...baseState,
    playerBattlefield: [
      ...baseState.playerBattlefield,
      ...eachFilters.map((f, i) => ({
        instanceId: `probe_each_${i}`, name: 'Probe Each',
        typeLine: f, tapped: false, power: '1', toughness: '1'
      }))
    ]
  };
};
const probeTargetFor = (card, ability, engine) => {
  const A = engine.abilities;
  const spec=(ability&&A.triggerTargetSpec?.(ability))||A.compiledSpellTargetSpec?.(card);
  // A player-targeted effect cannot emit against a permanent-shaped probe.
  // Use a real seat admitted by its spec (Brain Freeze is the regression).
  return spec?(['players','damageTargets'].includes(spec.zone)?(spec.ownSideOnly?'player':'ai'):PROBE_TARGET):null;
};

// 0.8.5 S19 — an ability naming TWO targets with different specs (Oko's −5)
// resolves with `targetCardIds` in spec order, gathered by the sequenced
// session. Asked of the ENGINE (sequencedTargetSpecs), like the single-target
// probe above; the ids are the own-side probe permanent and the opponent's,
// which the exchange emitter carries blind — legality is the rung's question
// at resolution, not the emitter's.
const PROBE_TARGET_OWN = '__probe_target_own__';
const probeTargetIdsFor = (ability, engine) => {
  const specs = ability ? engine.abilities.sequencedTargetSpecs?.(ability) : null;
  return specs ? specs.map((_, i) => (i === 0 ? PROBE_TARGET_OWN : PROBE_TARGET)) : null;
};

// 0.7.19 — a spell whose mana cost contains {X} resolves with the cast's
// chosen X stamped on the stack card; the probe stamps one for the same
// reason PROBE_STATE holds turn trackers — the question is "would this emit
// once the GAME hands it what it needs".
// EDHREC — "any type that a land you control could produce" (Reflecting
// Pool) reads the lands in play: the probe hands it one Forest, as
// probeStateFor hands an effect its board, and to a card that says "could
// produce" a Gate and an opponent's Island too (Gond Gate, Exotic Orchard).
const manaProbeSource = card => {
  const text=String(card.rulesText||''),counter=text.match(/for each ([\w+/-]+) counter on (?:this|it)\b/i);
  return {...card,...(/of the chosen colou?r/i.test(text)?{chosenColor:card.chosenColor||'green'}:{}),
    ...(/of the chosen type/i.test(text)?{chosenType:card.chosenType||'Elf'}:{}),
    // EDHREC — the probe wears an imprint (Chrome Mox), as it wears a chosen colour.
    ...(/exiled card'?s colou?rs/i.test(text)?{imprintedColors:card.imprintedColors||['G']}:{}),
    ...(counter?{counters:{...(typeof card.counters==='object'?card.counters:{}),[counter[1]]:2}}:{})};
};
// EDHREC cluster 162 — a mana ability with a board restriction ("Activate
// only if you control three or more artifacts", "… a Dragon") is asked on a
// board that meets it, as every other probe hands an effect its board.
const RESTRICTION_BOARD = [
  {instanceId:'probe_mana_relic_1',name:'Probe Relic',typeLine:'Artifact',rulesText:''},
  {instanceId:'probe_mana_relic_2',name:'Probe Relic',typeLine:'Artifact',rulesText:''},
  {instanceId:'probe_mana_relic_3',name:'Probe Relic',typeLine:'Artifact',rulesText:''},
  {instanceId:'probe_mana_dragon',name:'Probe Dragon',typeLine:'Legendary Creature — Dragon',rulesText:'',power:'5',toughness:'5',colors:['R']},
  // EDHREC cluster 186 — three lands sharing a name (Sceptre of Eternal Glory).
  ...[1,2,3].map(i=>({instanceId:`probe_mana_island_${i}`,name:'Probe Island',typeLine:'Land — Island',rulesText:'({T}: Add {U}.)'}))
];
const manaProbeCtx = (text,source) => ({battlefield:[
  ...(source?[source]:[]),
  ...(/\bactivate only if you control\b/i.test(`${source?.rulesText||''}\n${text||''}`)?RESTRICTION_BOARD:[]),
  {instanceId:'probe_mana_forest',name:'Forest',typeLine:'Basic Land — Forest',rulesText:'({T}: Add {G}.)'},
  {instanceId:'probe_mana_swamp',name:'Swamp',typeLine:'Basic Land — Swamp',rulesText:'({T}: Add {B}.)'},
  {instanceId:'probe_mana_elf',name:'Elvish Mystic',typeLine:'Creature — Elf Druid',rulesText:'{T}: Add {G}.',manaCost:'{G}',colors:['G']},
  ...(/\bcould produce\b/i.test(text||'')?[{instanceId:'probe_mana_gate',name:'Probe Gate',typeLine:'Land — Gate',rulesText:'{T}: Add {W}.'}]:[])
],...(/\bcould produce\b/i.test(text||'')?{opponentBattlefields:[[
  {instanceId:'probe_mana_foe_island',name:'Island',typeLine:'Basic Land — Island',rulesText:'({T}: Add {U}.)'}]]}:{})});

// EDHREC cluster 161 — and a chosen type, as the mana probe wears one: "for
// each token you control of the chosen type" (Renewed Solidarity) reads the
// source's, which the game stamps as it enters.
const probeSourceFor = (card) => {
  // An X named by the cost or by its additional cost (Toxic Deluge's life).
  const namesX = /\{X\}/i.test(String(card.manaCost || card.mana_cost || '')) || /^as an additional cost to cast this spell, pay X life\b/im.test(String(card.rulesText || ''));
  const withX = namesX ? { ...card, xValue: 3 } : card;
  return /of the chosen type/i.test(String(card.rulesText || '')) && !withX.chosenType ? { ...withX, chosenType: 'Elf' } : withX;
};

// 0.7.19 — a payment record, supplied ONLY where the game would record one:
// an ability whose cost list carries a controller-sized 'X' count. The
// answer is the engine's own hasVariableCountCost, so the report cannot
// hand a costPaid to an ability whose activation never records one.
// EDHREC — and a FIXED sacrifice cost ("Sacrifice a creature:"), which the
// game records the same way, power and toughness included (Greater Good's
// "the sacrificed creature's power").
// EDHREC cluster 140 — the paid record the game keeps (engine/lastKnown.js):
// every field a reader may ask, as a nonlegendary 2/2 of mana value 2.
const PROBE_SACRIFICED = { instanceId: 'probe_sacrificed', name: 'Probe', manaValue: 2, cmc: 2, power: 2, toughness: 2,
  typeLine: 'Creature — Bear', legendary: false, isToken: false, controller: 'player', owner: 'player' };
// A spell's additional sacrifice is its own compiled clause; the spell's
// ability carries no cost, so the card is asked.
const additionalSacrifice = (card, engine) => !!card && engine.abilities.compileAbilities(card)
  .some(a => a.kind === 'additionalCost' && (a.costs || []).some(c => c.kind === 'sacrifice'));
const probeCostPaidFor = (ability, engine, card = null) =>
  // EDHREC cluster 119 — Station's tap: the creature the game records.
  ability?.keyword === 'station' ? { sacrificed: [], tapped: ['probe_c1'], tappedPowers: { probe_c1: 2 } }
  : engine.abilities.hasVariableCountCost?.(ability)
    ? { sacrificed: [PROBE_SACRIFICED, { ...PROBE_SACRIFICED, instanceId: 'probe_sacrificed_2' }], tapped: ['probe_c1', 'probe_t1'] }
    : (ability?.costs || []).some(c => c.kind === 'exile')
      ? { sacrificed: [], tapped: [], exiled: [{ instanceId: 'probe_exiled_cost', name: 'Probe Artifact', typeLine: 'Artifact', manaCost: '{3}', cmc: 3, rulesText: '' }] }
      // EDHREC cluster 140 — a self-sacrifice records the source too (Syr
      // Ginger's "its power"), and a spell's additional sacrifice (Fling).
      : (ability?.costs || []).some(c => c.kind === 'sacrifice') || (ability?.kind === 'spell' && additionalSacrifice(card, engine))
        ? { sacrificed: [PROBE_SACRIFICED], tapped: [] }
        : null;

// EDHREC cluster 141 — the facts a trigger's OWN event carries, as the game
// builds them, the amount read by the engine's eventAmountOf. The Q7b probe
// handed every ability damage, life lost and life gained whatever its event,
// so an entry trigger's "that much damage" (Ingenious Artillerist) scored as
// emitting while the game never has a number for it.
const PROBE_EVENT_PAYLOADS = {
  lifeLost: { lifeLost: 3, affectedPlayer: 'ai' },
  lifeGained: { lifeGained: 3, affectedPlayer: 'ai' },
  damageReceived: { damage: 3, sourceSide: 'ai' },
  damageDealt: { damage: 3, damageBySource: 3, damageToRecipient: 3, defender: 'ai', targetKind: 'player', isCombat: true },
  combatDamageToPlayer: { damage: 3, defender: 'ai' },
  countersPlaced: { amount: 3, counterType: '+1/+1', total: 3, by: 'player' },
  // EDHREC cluster 556 — the energy a player got (Aether Revolt's "that much").
  playerCountersPlaced: { amount: 2, counterType: 'energy', by: 'player' },
  // EDHREC cluster 448 — becoming monstrous carries its X (Hydra Broodmaster).
  becameMonstrous: { amount: 3 },
  // EDHREC cluster 542 — an untap step carries how many permanents it untapped (The Millennium Calendar).
  untapStepUntaps: { count: 3 },
  playerAttack: { attackerCount: 3, defender: 'ai' },
  // EDHREC cluster 288 — an attack carries the player it is aimed at (Mage Slayer).
  attack: { defender: 'ai' },
  // So do its block and its lack of one (Tormentor's Helm, CR 509.3).
  becomesBlocked: { defender: 'ai' },
  attackUnblocked: { defender: 'ai' },
  // EDHREC cluster 295 — a discard carries how many cards it discarded (Magmakin Artillerist).
  cardsDiscarded: { count: 2, nonland: 2 },
  // EDHREC cluster 239 — an attack declaration's attackers ("create that many", Rabble Rousing).
  attackDeclared: { attackerCount: 3, defender: 'ai', attacks: [1, 2, 3].map(i => ({ cardId: `probe_attacker_${i}`, defender: 'ai', subtypes: [], power: 2 })) },
  // EDHREC cluster 163 — a cast event always carries its spell's stack id
  // ("counter that spell", Jin-Gitaxias; Boromir).
  cast: { stackInstanceId: 'probe_cast_spell' },
  // EDHREC cluster 422 — a token batch names its tokens (Kambal, Profiteering
  // Mayor), and a departure batch its permanents, each with whether it died
  // and its last-known power (The Skullspore Nexus).
  tokenEnters: { tokens: [{ instanceId: 'probe_token_1', name: 'Soldier Token', typeLine: 'Token Creature — Soldier', isToken: true, power: 1, toughness: 1 }] },
  // EDHREC cluster 533 — an entry batch names its permanents and where each
  // came from (Twilight Diviner's "a copy of one of them").
  enteredBatch: { entered: [{ cardId: 'probe_entered_1', name: 'Grizzly Bears', typeLine: 'Creature — Bear', isToken: false, from: { zone: 'Graveyard', seat: 'player' }, castFrom: null }] },
  leftBatch: { left: [{ cardId: 'probe_left_1', name: 'Grizzly Bears', typeLine: 'Creature — Bear', isToken: false, controller: 'player', died: true, power: 2 },
    { cardId: 'probe_left_2', name: 'Hill Giant', typeLine: 'Creature — Giant', isToken: false, controller: 'player', died: false, power: 3 }] }
};
const probeEventFacts = (ability, engine) => {
  if (ability?.kind !== 'triggered') return {};
  const event = (engine.abilityTriggers.triggerEventsOf(ability.trigger) || []).find(e => PROBE_EVENT_PAYLOADS[e]);
  if (!event) return {};
  const payload = PROBE_EVENT_PAYLOADS[event];
  const eventAmount = engine.eventAmount.eventAmountOf(event, payload, ability);
  return { ...payload, damaged: payload.affectedPlayer ?? payload.defender ?? null, ...(eventAmount !== null ? { eventAmount } : {}),
    ...(Array.isArray(payload.tokens) ? { eventTokens: payload.tokens } : {}) };
};

// EDHREC cluster 141 (review) — "destroy it" of a damage trigger destroys the
// creature that dealt the damage (Mikaeus, No Mercy): the game's subject is a
// permanent on the battlefield, so the probe's is a creature of the probe board.
// EDHREC cluster 350 — and a creature whose death fired the trigger is read
// as it last existed: its power and the counters it had (Rakdos Joins Up,
// Essence Channeler), which the game stamps on the departed card.
const DEPARTED_READS = new Set(['subjectPower', 'subjectCounterTotal']);
const readsDeparted = ability => (ability?.effects || []).some(e => e.kind === 'departedCountersTo' || DEPARTED_READS.has(e.xFrom?.kind));
// EDHREC cluster 397 — "destroy that creature" of a damage dealt TO a creature
// (Stinkweed Imp) names the damaged creature, which the game hands the
// trigger as `damagedId`; the probe hands it the probe subject.
const probeDamagedFor = (ability, engine, subject) => engine.abilities.damagedBackReference?.(ability) && subject?.instanceId
  ? { damagedId: subject.instanceId, damagedEnteredAt: subject.enteredAt ?? null } : {};
const probeSubjectFor = (ability, engine, state, card) => engine.abilities.subjectBackReference?.(ability)
  ? ([...(state?.aiBattlefield || []), ...(state?.playerBattlefield || [])].find(c => /\bcreature\b/i.test(c.typeLine || '')) || card)
  : readsDeparted(ability) ? { ...card, lastKnownPower: 3, lastKnownToughness: 3, counters: { '+1/+1': 2 } } : card;

// Some atoms read the BOARD rather than the text — Windfall's redraw count is
// the largest hand pitched, "untap up to three lands" needs lands that are
// actually tapped. Probing them against no state at all makes them emit
// nothing and score as "parses but does nothing", which is the same
// over-strict lie the report exists to avoid, just in the other direction.
// So the probe is a small, plausible board rather than an empty one.
const PROBE_STATE = {
  // EDHREC cluster 450 — a permanent left each seat's battlefield this turn,
  // so revolt's cap (Fatal Push's 4) reaches the probe target's mana value 3:
  // "would this emit once aimed", for a cap the game raises.
  permanentLeftThisTurn: { player: true, ai: true },
  playerHand: [{ instanceId: 'probe_h1', name: 'Card', typeLine: 'Instant' },
    { instanceId: 'probe_h2', name: 'Card', typeLine: 'Instant' }],
  aiHand: [{ instanceId: 'probe_ah1', name: 'Card', typeLine: 'Instant' }],
  playerBattlefield: [
    { instanceId: 'probe_l1', name: 'Island', typeLine: 'Basic Land — Island', tapped: true },
    { instanceId: 'probe_l2', name: 'Forest', typeLine: 'Basic Land — Forest', tapped: true },
    { instanceId: 'probe_c1', name: 'Bear', typeLine: 'Creature — Bear', tapped: false, power: '2', toughness: '2' },
    // 0.7.1 Q2 — a TOKEN, for the same reason the lands above are tapped and
    // the hand above is non-empty: an effect sized by the board emits nothing
    // against a board that cannot supply it, and scoring that as "parses but
    // does nothing" is the over-strict lie in the other direction. Second
    // Harvest copies every token you control.
    // EDHREC cluster 161 — and it entered THIS turn (turnOrdinal of this
    // two-seat state with no turn number is 2): "for each token you control
    // that entered this turn" (Ocelot Pride, Renewed Solidarity).
    { instanceId: 'probe_t1', name: 'Elf Warrior', typeLine: 'Token Creature — Elf Warrior', tapped: false, power: '1', toughness: '1', isToken: true, enteredTurn: 2 },
    // EDHREC — a TAPPED nonland permanent, for the same reason the lands
    // above are tapped: "Untap all nonland permanents you control" (Dramatic
    // Reversal) emits nothing against a board with none to untap.
    { instanceId: 'probe_a1', name: 'Mana Rock', typeLine: 'Artifact', tapped: true }
  ],
  aiBattlefield: [
    { instanceId: 'probe_al1', name: 'Swamp', typeLine: 'Basic Land — Swamp', tapped: true },
    { instanceId: 'probe_ac1', name: 'Ogre', typeLine: 'Creature — Ogre', tapped: false, power: '3', toughness: '3' },
    // 0.7.1 Q4 — the card `PROBE_TARGET` names. Most emitters put the id
    // straight into a mutation and never look it up, so this was never needed;
    // an emitter that READS the target (a token copy has to, it copies its
    // characteristics) found nothing on the board and emitted nothing. Handing
    // an atom a target that does not exist is the H7a mistake wearing different
    // clothes: a probe measuring a board the game cannot present.
    // 0.7.19 — `cmc` so a targetMv-sized X (Hoard-Smelter's +X/+0) resolves
    // in the probe: the question is "would this emit once aimed", and an
    // aimable target with no mana value scores the card dead for a field the
    // game always supplies.
    { instanceId: PROBE_TARGET, name: 'Probe Target', typeLine: 'Creature — Ogre', tapped: false, power: '3', toughness: '3', cmc: 3 }
  ],
  // EDHREC cluster 328 — a creature card in an opponent's graveyard, for the
  // same reason: "each opponent loses 1 life for each creature card in that
  // player's graveyard" (One Ring to Rule Them All) emits nothing against
  // empty graveyards the game rarely presents.
  playerGraveyard: [], aiGraveyard: [{ instanceId: 'probe_ag1', name: 'Fallen Ogre', typeLine: 'Creature — Ogre', power: '3', toughness: '3', cmc: 3 }],
  // EDHREC cluster 344 — a commander in the command zone, which every
  // Commander game has: "X is the greatest mana value among your commanders"
  // (Cactus Preserve) sizes nothing against a table without one.
  playerCommandZone: { commander: { instanceId: 'probe_cmd', name: 'Probe Commander', typeLine: 'Legendary Creature — Human', manaCost: '{2}{G}{G}', cmc: 4, power: '4', toughness: '4' }, inZone: true },
  playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  // 0.6.7 M3 — the probe supplies the turn trackers a rung may read, for the
  // same reason it supplies `probeTargetFor`: the question this script asks is
  // "would this emit once the GAME hands it what it needs", not "does it emit
  // against an empty board". An effect sized by how much life an opponent lost
  // this turn correctly refuses at zero — 0.6.2's rule that an amount nobody
  // can compute must not become a mutation — so probing at zero would score
  // every such card dead and the rung that serves them would measure as having
  // done nothing.
  lifeLostThisTurn: { player: 3, ai: 3 },
  // EDHREC — the per-turn cast tally pushSpellToStack keeps, for the same
  // reason: "for each spell you've cast this turn" (Aetherflux Reservoir)
  // refuses without the tally rather than guessing zero.
  spellsCastThisTurn: { player: { all: 2, noncreature: 1 }, ai: { all: 1, noncreature: 1 } }
};

// ---------------------------------------------------------------------------
// Classification
// ---------------------------------------------------------------------------

const isSpellCard = (card) => /\b(instant|sorcery)\b/i.test(card.typeLine || '');

// Bare keyword lines ("Deathtouch, lifelink") are keyword abilities read by
// rules.js hasKeyword, not clauses the compiler should be scored against.
const KEYWORDS = new Set([
  'riot',
  'flying', 'first strike', 'double strike', 'deathtouch', 'lifelink', 'trample',
  'haste', 'hexproof', 'indestructible', 'vigilance', 'menace', 'reach', 'shroud',
  'defender', 'flash', 'infect', 'wither', 'skulk', 'intimidate', 'fear', 'shadow',
  'protection', 'ward', 'prowess', 'convoke', 'delve', 'cascade', 'storm', 'gravestorm', 'ripple', 'split second',
  // Annihilator is scored by its actual triggered-ability resolver below.
  'persist', 'undying', 'exalted', 'battle cry', 'melee',
  'myriad', 'horsemanship', 'banding', 'changeling', 'devoid',
  // EDHREC cluster 473 — compleated: the walker's entering loyalty (engine/planeswalkers.js).
  'compleated',
  // 0.8.0 S9 — basic landwalk: enforced at block time by services/combat.js
  // (blockPairError reads the defending field), off Scryfall's keyword list.
  'swampwalk', 'islandwalk', 'forestwalk', 'mountainwalk', 'plainswalk', 'nonbasic landwalk',
  // EDHREC cluster 123 — toxic N: the poison beside combat damage to a player,
  // added by services/combat.js through engine/toxic.js.
  'toxic',
  // EDHREC cluster 220 — modular N: the entry counters and the death trigger
  // (abilities.js keyword trigger); cluster 221 — devour N, typed devour too
  // (the as-enters sacrifice, mutations.js enterBattlefield, engine/devour.js);
  // cluster 560 — amplify N (the as-enters reveal from hand, engine/amplify.js).
  'modular', 'devour', 'amplify',
  // EDHREC cluster 247 — "Modular—Sunburst" (Arcbound Wanderer): modular's
  // trigger, its entry counters sunburst's (mutations.js seedEnterCounters).
  'modular—sunburst',
  // EDHREC cluster 232 — start your engines!: the seat's speed (engine/speed.js sweepSpeed).
  'start your engines!',
  // EDHREC cluster 534 — daybound and nightbound: the face day and night
  // keep up (engine/dayNight.js: the designation, the untap step's check,
  // the transform, the entry at night, and no transform any other way).
  'daybound', 'nightbound',
  // EDHREC cluster 538 — phasing: out and in as its controller's untap step
  // begins (services/gameEngine.js, engine/phasing.js phasingPermanentIds).
  'phasing',
  // EDHREC cluster 553 — storied: the enduring story its controller gains
  // and keeps (engine/storied.js, checked with the state-based actions).
  'storied'
]);

// EDHREC cluster 359 — "hexproof from <quality>" is the keyword only for a
// quality targeting.js enforces (MIRRORS engine/hexproofFrom.js QUALITY; edit
// both); any other "hexproof from" stays unread.
const HEXPROOF_FROM_READ = /\bhexproof from (?:activated and triggered abilities|each color|activated abilities|triggered abilities|monocolored|multicolored|colorless|white|blue|black|red|green|instants|sorceries|artifacts|creatures|enchantments|planeswalkers)\b/gi;
// EDHREC cluster 550 — a partner ability ("Partner", "Partner—Friends
// forever", "Doctor's companion") is a pairing the seats really make: two
// such commanders are seated, cast and played from the command zone
// (engine/commanderPermission.js commandPair, services/gameEngine.js). It
// is credited by that fact, read by the engine's own reader once it is
// loaded. "Partner with <name>" is not: it is also a trigger, which the row
// chain measures like any other.
// A companion's condition and a draft-only line never apply at this table
// (engine/deckLines.js): no sideboard, no draft. Credited as the inert lines
// they are; a line that reads what a draft noted is not one of them.
let partnerLine = () => false;
let inertDeckLine = () => null;
const pairingLine = (text) => partnerLine(text);
const isKeywordLine = (text) => {
  if (pairingLine(text) || inertDeckLine(text)) return true;
  text = String(text || '').replace(HEXPROOF_FROM_READ, 'hexproof');
  if (/\bhexproof from\b/i.test(text)) return false;
  // EDHREC cluster 184 — "Protection from white and from black" (Animar):
  // a COLOUR "and from" continuation is the same keyword (targeting.js reads
  // it); "… and from Wizards" or "… from permanents …" stays unread.
  // EDHREC cluster 333 — and a semicolon list ("Vigilance; menace", Abomination of Llanowar).
  // EDHREC cluster 503 — and a creature type ("protection from Demons and
  // from Dragons", Baneslayer Angel), which the row check below confirms the
  // engine reads (targeting.js protectionFrom).
  const parts = String(text || '').replace(/,? and from (white|blue|black|red|green)\b/gi, ' from $1').replace(/,? and from ([A-Z][a-z]+s)\b/g, ' from $1').split(/[,;]|\band\b/).map(s => s.trim().toLowerCase()).filter(Boolean);
  if (parts.length === 0) return false;
  return parts.every(p => KEYWORDS.has(p) || [...KEYWORDS].some(k => p === k || p.startsWith(`${k} `)));
};

// EDHREC cluster 537 — "<effect>. If this spell was kicked, <effect>
// instead." compiles as the text the cast made it (abilities.js
// classifyClause), so such a card is measured twice — as an unkicked spell
// and as a kicked one — and is executable, and a row served, only when both are.
const kickedReading = (card, engine) => !card.isKicked && engine.abilities.compileAbilities(card).some(a => a.kickedInstead) ? { ...card, isKicked: true } : null;
// A spell with several targets, each its own printed "target", resolves on the
// rung that gives every target its part (engine/spellSlots.js); served when
// something is done to each of them.
const slotsServed = (card, engine) => {
  const shape = engine.spellSlots?.spellSlots(card);
  if (!shape) return false;
  return shape.parts.every(part => !part.spec || engine.spellSlots.slotMutations({ parts: part.both ? shape.parts : [part] },
    shape.slots.map(() => (['players', 'damageTargets'].includes(part.spec.zone) ? 'ai' : PROBE_TARGET)), { controller: 'player', sourceCard: probeSourceFor(card), state: PROBE_STATE }).length > 0);
};
// The rows below ask each rung about a clause. Whether the resolver takes the
// spell as a whole is a question of its own, and its answer is what a player
// gets: a cast it leaves to the players is not served, however readable its
// lines look one by one ("put a land card from your hand onto the battlefield"
// after a targeted instruction).
export const refusedAsCast = (card, engine) => {
  if (!engine.unreadEffects || !isSpellCard(card)) return false;
  const front = card.cardFaces?.length && engine.castFaces?.castableFaces?.(card, 'hand')?.includes(0) ? engine.castFaces.faceForCast(card, 0) : card;
  return !!engine.unreadEffects.isUnreadSpell({ ...front, instanceId: front.instanceId || 'probe', owner: front.owner || 'player' });
};
/** The rows with the spell's own instructions unserved, when its cast does nothing. */
export const rowsAsCast = (card, abilities, rows, engine) => {
  if (!rows.some(r => r.served) || !refusedAsCast(card, engine)) return rows;
  const own = abilities.map((a, i) => (a.kind === 'spell' || a.kind === 'modal' ? i : -1)).filter(i => i >= 0 && rows[i]);
  return rows.map((r, i) => ((own.length ? own : [0]).includes(i) ? { ...r, served: false, by: null } : r));
};
const classify = (card, engine) => {
  const verdict = classifyRead(card, engine);
  return EXECUTABLE.has(verdict.bucket) && refusedAsCast(card, engine)
    ? { bucket: 'spellRefused', executable: false, blockers: String(card.rulesText || '').split('\n').filter(Boolean) } : verdict;
};
const classifyRead = (card, engine) => {
  const printed = classifyAs(card, engine), kicked = EXECUTABLE.has(printed.bucket) && kickedReading(card, engine);
  const other = kicked ? classifyAs(kicked, engine) : null;
  return other && !EXECUTABLE.has(other.bucket) ? other : printed;
};
const classifyAs = (card, engine) => {
  const { compileAbilities, toMutations, compiledSpellEffects, activatableAbilities, handActivatableAbilities, soleSearchSpec, soleModalClause, soleReorderSpec, soleChoiceAtom, soleLookPick } = engine.abilities;
  const { matchEffect } = engine.effects;
  const { hasRegisteredTrigger, getInterventionByName } = engine.triggers;
  const LE = engine.landEntry;

  // --- rung 1: named registry (exact overrides, always wins) ---------------
  // 0.4.2 Y5 — an intervention compiled from the card's own text resolves
  // through the same pay/decline machinery a registry entry does. Fifth rung
  // to need teaching here; the lesson has not changed.
  // 0.7.0 P2 — the wrapper question, in the bucket check as well as the row
  // chain. A permanent's registry effect resolves as its ETB trigger or its
  // activated ability, never as the permanent, so once P2 stopped the four
  // graveyard/search entries claiming permanents at CAST, asking only at card
  // level filed Solemn Simulacrum, Tezzeret and Eternal Witness as doing
  // nothing at all. One question, asked of the shape the engine puts on the
  // stack.
  const registryWrapperMatches = (c) => compileAbilities(c).some((a, i) => matchEffect({
    ...c,
    name: `${c.name} Ability`,
    typeLine: a?.kind === 'triggered' ? 'Triggered Ability' : 'Activated Ability',
    instanceId: `${c.instanceId}_w${i}`,
    isTrigger: a?.kind === 'triggered',
    isAbility: a?.kind !== 'triggered',
    originalCard: c,
    ability: a,
    rulesText: a?.effectText || a?.raw || ''
  }));

  const inRegistry = !!matchEffect(card) ||
    registryWrapperMatches(card) ||
    !!getInterventionByName(card.name) ||
    !!engine.triggers.compileIntervention?.(card) ||
    ['etb', 'landfall', 'upkeep', 'endStep', 'dies', 'cast', 'attack', 'combatDamageToPlayer']
      .some(ev => hasRegisteredTrigger(ev, card));
  if (inRegistry) return { bucket: 'registry', executable: true };
  if (engine.abilities.soleGraveyardReturnSpell?.(engine.abilities.compiledSpellEffects(card))) return {bucket:'spellExecutes',executable:true};

  // --- special lands, owned by landEntry.js --------------------------------
  const landOwned = LE.isLand(card) && (
    LE.isShockLand(card) || LE.isCheckLand(card) || LE.isRevealLand(card) ||
    LE.isBeholdLand?.(card) ||
    LE.isKarooLand(card) || LE.isScryLand(card) || LE.isSurveilLand(card) ||
    LE.isFetchLand(card) || LE.entersTappedAlways(card));
  if (landOwned) return { bucket: 'landEntry', executable: true };

  // 0.6.5 K1 — an ability whose STAGE the engine cannot reach is not executable,
  // however well its text compiles. Barbarian Class's level-3 line, a Saga's
  // chapter II and Outpost Siege's Dragons bullet are all real abilities the
  // card will have LATER; counting them now would be the over-count trap this
  // script has been taught to avoid at every previous rung. `stageReachable` is
  // the shared answer and each of K2/K3/K4 flips its own flag in the same commit
  // it builds the machinery, so the movement each milestone claims is the
  // movement it caused.
  const abilities = compileAbilities(card).filter(a => engine.abilities.stageReachable?.(a) ?? true);
  // EDHREC cluster 139 — a gift gate emits nothing itself: the row is served
  // only when its PROMISED form emits too (Starfall Invocation's return
  // would otherwise ride the wipe beside it).
  // A gate that ADDS effects must add mutations; an `instead` gate only has
  // to emit in its promised form.
  const giftHonest = (ability, count) => {
    if (!ability?.effects?.some(e => e.kind === 'giftGate')) return true;
    const promised = count(engine.gift.resolveGiftGates(ability, true));
    if (promised === 0) return false;
    // EDHREC cluster 240 — an unpromised gate ("If the gift wasn't promised")
    // must add to the unpromised form, a promised one to the promised form.
    const gates = ability.effects.filter(e => e.kind === 'giftGate');
    const unpromised = count(engine.gift.resolveGiftGates(ability, false));
    return gates.every(e => e.instead) || ((!gates.some(e => !e.instead && !e.notPromised) || promised > unpromised) &&
      (!gates.some(e => e.notPromised) || unpromised > promised));
  };
  const emits = (ability) => giftHonest(ability, emitCount) && emitCount(ability) > 0;
  const emitCount = (ability) => {
    try {
      return toMutations(ability, {
        controller: 'player',
        // 0.7.19 — an {X}-cost spell's X exists only on the cast stack item
        // (the Q7b 'damage: 3' pattern, applied to spell-X): probe with one
        // stamped, or Blue Sun's Zenith scores refused over a value the game
        // always supplies.
        sourceCard: probeSourceFor(card),
        targetId: probeTargetFor(card, ability, engine), targetIds: probeTargetIdsFor(ability, engine), state: probeStateFor(ability, PROBE_STATE, probeSourceFor(card), engine),
        // 0.7.1 Q7b — see the sibling probe in classifyPerAbility.
        ...probeEventFacts(ability, engine), subject: probeSubjectFor(ability, engine, probeStateFor(ability, PROBE_STATE, probeSourceFor(card), engine), card), subjectController: 'ai',
        ...probeDamagedFor(ability, engine, probeSubjectFor(ability, engine, probeStateFor(ability, PROBE_STATE, probeSourceFor(card), engine), card)),
        // 0.7.19 — a payment record, ONLY for an ability whose cost list
        // carries a controller-sized 'X' (the shared hasVariableCountCost
        // answer): the game always records one before such an effect resolves.
        costPaid: probeCostPaidFor(ability, engine, card),
        // EDHREC cluster 229 — and an X loyalty cost's X, which the activator names.
        // EDHREC cluster 528 — and a discard's bound X (Kozilek), stamped as its target's mana value.
        // EDHREC cluster 556 — and "Pay X {E}" (Sphinx of the Revelation), the X its activator names.
        ...(ability.costs?.some(c=>(c.kind==='mana'&&c.cost.x>0)||(c.kind==='loyalty'&&c.x)||(c.kind==='discard'&&c.manaValueX)||(c.kind==='energy'&&c.x))?{xValue:3}:{})
      }).length;
    } catch {
      return 0;
    }
  };

  if(String(card.rulesText||'').split('\n').some(line=>engine.drawLimits?.drawLimitOf(line)!=null))return {bucket:'drawLimit',executable:true};

  // --- compiled MODAL (0.3.4 V4) -------------------------------------------
  // Same shape as search below: resolves through a request, so `emits` sees
  // nothing. Second time this script has needed teaching about a rung that
  // asks the UI — worth remembering when the next one is added.
  if (soleModalClause(card)) return { bucket: 'modalExecutes', executable: true };
  if (engine.abilities.soleRevealPiles?.(compiledSpellEffects(card))) return {bucket:'abilityExecutes',executable:true};
  if (engine.abilities.groupedGraveyardReturnShape?.(compiledSpellEffects(card))) return {bucket:'abilityExecutes',executable:true};
  if (engine.abilities.handResolutionCastShape?.(compiledSpellEffects(card))) {
    return { bucket: 'choiceExecutes', executable: true };
  }
  if (engine.abilities.soleCreatureTypePump?.(compiledSpellEffects(card))) {
    return { bucket: 'choiceExecutes', executable: true };
  }
  if (engine.abilities.soleChooseTypeEffect?.(compiledSpellEffects(card))) {
    return { bucket: 'choiceExecutes', executable: true };
  }
  if (engine.abilities.soleKindredSummons?.(compiledSpellEffects(card))) {
    return { bucket: 'choiceExecutes', executable: true };
  }
  if (engine.abilities.soleOpponentNonlandCast?.(compiledSpellEffects(card))) {
    return { bucket: 'choiceExecutes', executable: true };
  }
  if (engine.abilities.soleSacrificeGain?.(compiledSpellEffects(card))) {
    return { bucket: 'choiceExecutes', executable: true };
  }

  // --- compiled SEARCH (0.3.4 V1) ------------------------------------------
  // A search resolves through a REQUEST, not a mutation: the player picks in
  // the library modal, the AI picks in resolution.js. `emits` therefore sees
  // nothing and would file every tutor under "parses but does nothing".
  //
  // This is the sixth time the recurring trap has bitten, and the first time
  // it bit THIS script — the one written to be honest about exactly this. A
  // rung that resolves by asking the UI is still a rung.
  // 0.7.19 — and the HAND surface alongside the battlefield one. Typecycling
  // ("Plainscycling {2}") is a tutor activated from hand, so asking only
  // `activatableAbilities` — which is the battlefield list by construction —
  // could not see it, and Angel of the Ruins and Ruin Grinder scored "nothing
  // at all" while the search modal opened for them in a real game. The eighth
  // instance of this file's recurring lesson, and the same fix as the other
  // seven: ask the rung, in the commit that adds it.
  if (soleSearchSpec(isSpellCard(card)
    ? compiledSpellEffects(card)
    : [...activatableAbilities(card), ...(handActivatableAbilities?.(card) || [])])) {
    return { bucket: 'searchExecutes', executable: true };
  }

  // --- REPLACEMENT effects (0.5.0 B1) --------------------------------------
  // A replacement effect emits nothing of its own — it modifies the mutations
  // OTHER cards produce, from inside applyMutations. So `emits` sees nothing
  // and files Doubling Season under "nothing at all", which is the exact
  // opposite of the truth: it changes almost every token and counter in the
  // game. Same shape as the statics bucket, which is scored the same way.
  //
  // The SEVENTH rung this script has had to be taught about. The lesson has
  // not changed and neither has the fix: teach it in the same commit.
  // Asks ONE question with one answer. Asking `collectReplacements` instead
  // knew only the mutation-replacing family and filed Roaming Throne — whose
  // replacement is on a TRIGGERING EVENT — as a card doing nothing.
  if (engine.replacements?.hasReplacementEffect?.(card)) {
    return { bucket: 'replacementExecutes', executable: true };
  }

  // --- a TRIGGER carrying a choice (0.4.3 Z5) ------------------------------
  // Tireless Provisioner. Emits nothing on purpose: the trigger goes on the
  // stack and asks. The SIXTH rung this script has been taught about, every
  // one of them the same shape — resolves by asking, so `emits` sees nothing.
  // EDHREC cluster 247 — and an ACTIVATED one (Lunar Avenger), the same rung.
  if (abilities.some(a => (a.kind === 'triggered' || a.kind === 'activated') && soleChoiceAtom(a))) {
    return { bucket: 'choiceExecutes', executable: true };
  }

  // --- compiled REORDER (0.4.3 Z3) -----------------------------------------
  // Ponder. The FIFTH rung this script has had to be taught about, all of them
  // the same shape: they resolve by ASKING, so `emits` sees nothing and would
  // file them under "parses but does nothing". Taught in the same commit as
  // the rung itself, which is the habit 0.3.4 earned after learning it twice.
  if (isSpellCard(card) && soleReorderSpec(compiledSpellEffects(card))) {
    return { bucket: 'reorderExecutes', executable: true };
  }

  // --- compiled IMPULSE EXILE (0.6.0 E12a) ---------------------------------
  // Villainous Wealth. Same shape as every rung above it: the exile stamps a
  // cast permission and the CAST PIPELINE spends it later, so `emits` sees
  // one mutation and nothing about the payoff. soleImpulseExile is THE
  // shared answer, so the report and the rung cannot drift.
  if (isSpellCard(card)) {
    const impulse = compiledSpellEffects(card);
    if (impulse.length === 1 && engine.abilities.soleImpulseExile?.(impulse[0])) {
      return { bucket: 'spellExecutes', executable: true };
    }
    // 0.6.2 G1 — the self-impulse with a window (Light Up the Stage) is the
    // same story one rung over: exile my own top N, stamp a permission that
    // expires. Taught here in the SAME commit as the rung, because a rung the
    // report does not know is a rung the report scores as refused — and the
    // roadmap is aimed with this number.
    if (impulse.length === 1 && engine.abilities.soleSelfImpulse?.(impulse[0])) {
      return { bucket: 'spellExecutes', executable: true };
    }
    // EDHREC cluster 323 — and a pump paragraph before it (Blazing Crescendo).
    if (impulse.length === 2 && engine.abilities.spellSelfImpulse?.(impulse)) {
      return { bucket: 'spellExecutes', executable: true };
    }
    // 0.7.19 — Apex of Power: the same self-impulse plus a cast-from-hand mana
    // rider, which is a CARD-level shape (two sentences, two abilities) and so
    // sits outside the length-1 checks above. `soleApexShape` is the shared
    // answer the escape in compiledSpellEffects and the spell rung both read.
    //
    // Taught here in the SAME commit as that rung, and it is not optional: the
    // card compiles cleanly and emits NOTHING inline (both atoms are rung-only),
    // so without this line it scores `spellParsedNoEmit` — measured, and it is
    // exactly the Q2/Q4 trap where a working milestone reads as zero.
    // Deck D — the mandatory mill-then-choose spell (Incarnation Technique):
    // rung-only, so `emits` sees nothing; the shared shape is the answer.
    if (impulse.length === 1 && engine.abilities.soleMillThenPick?.(impulse[0])) {
      return { bucket: 'spellExecutes', executable: true };
    }
    // EDHREC — the edict spell (Blasphemous Edict): rung-only, same terms.
    // EDHREC cluster 238 — and a cast-origin branch between two edicts (Extract a Confession).
    if (impulse.length === 1 && (engine.abilities.soleKeepSacrifice?.(impulse[0]) || engine.abilities.castBranchEdict?.(impulse[0]))) {
      return { bucket: 'spellExecutes', executable: true };
    }
    // EDHREC cluster 155 — the edict after an untargeted effect (Crackling
    // Doom), and the survivor wipes (Single Combat): their rungs'.
    // EDHREC cluster 515 — and the targeted edict with its caster's token (Cornered by Black Mages).
    if (impulse.length === 1 && (engine.abilities.edictAfterEffectsShape?.(impulse[0]) || engine.abilities.edictThenDiscardShape?.(impulse[0]) || engine.abilities.edictThenTokenShape?.(impulse[0]) || engine.abilities.survivorWipeShape?.(impulse[0]))) {
      return { bucket: 'spellExecutes', executable: true };
    }
    // EDHREC — the change-the-target spell (Bolt Bend, Deflecting Swat): rung-only.
    // EDHREC cluster 265 — and Beseech the Mirror's pick and window (engine/beseech.js).
    // EDHREC cluster 268 — and Time Wipe's choice and wipe (engine/timeWipe.js).
    if (engine.abilities.consultationShape?.(impulse) || engine.abilities.soleChangeTarget?.(impulse) || engine.abilities.soleBeseech?.(impulse) || engine.abilities.soleTimeWipe?.(impulse)) {
      return { bucket: 'spellExecutes', executable: true };
    }
    // EDHREC — the chosen-colour protection spell (Sejiri Shelter): rung-only.
    // EDHREC cluster 486 — and for every creature its caster controls (Akroma's Blessing).
    if (engine.abilities.soleChosenColorProtection?.(impulse) || engine.abilities.chosenColorProtectionWithRiders?.(impulse) || engine.abilities.soleMassChosenColorProtection?.(impulse)) {
      return { bucket: 'spellExecutes', executable: true };
    }
    // EDHREC — the hand-renewal spell (Wheel of Fortune): the renewal rung's.
    if (engine.abilities.soleHandRenewal?.(impulse)) {
      return { bucket: 'spellExecutes', executable: true };
    }
    // EDHREC — the counter-unless-pay tax (Spell Pierce, Mana Leak): rung-only.
    if (impulse.length === 1 && impulse[0].effects?.length === 1 && impulse[0].effects[0].kind === 'counterUnlessPay') {
      return { bucket: 'spellExecutes', executable: true };
    }
    // EDHREC — the fight spells (Bridgeworks Battle, Prey Upon) and the
    // target-power sweep (Chandra's Ignition): rung-only (engine/fight.js).
    if (engine.abilities.fightSpellShape?.(impulse) || engine.abilities.targetPowerSweepShape?.(impulse) || engine.abilities.predationShape?.(impulse)) {
      return { bucket: 'spellExecutes', executable: true };
    }
    if (engine.abilities.soleApexShape?.(impulse)) {
      return { bucket: 'spellExecutes', executable: true };
    }
    if (impulse.length === 1 && impulse[0].effects?.length === 1 && impulse[0].effects[0].kind === 'undyingFlamesDamage') {
      return { bucket: 'spellExecutes', executable: true };
    }
  }

  // --- modal ABILITIES (0.6.2 G4) ------------------------------------------
  // A modal trigger resolves through the same request/heuristic pair the modal
  // SPELL rung uses, so `emits` sees nothing here either. `modalAbilityClause`
  // is the shared answer, refusals included: a card with one unreadable mode
  // returns null and stays honestly silent, which is three of the four modal
  // abilities in the shipped decks.
  // EDHREC cluster 137 — and only a trigger whose event the bus delivers
  // (Caesar's reflexive header is not).
  if (compileAbilities(card).some(a => engine.abilities.modalAbilityClause?.(a) &&
    (a.kind !== 'triggered' || (engine.events?.triggerReachable ? engine.events.triggerReachable(card, a) : true)))) {
    return { bucket: 'abilityExecutes', executable: true };
  }

  // Frenzy's complete spell owns the ignored roll and both blocking outcomes.
  if (compileAbilities(card).some(a => a.frenzy)) return { bucket: 'spellExecutes', executable: true };

  // --- dice (0.6.2 G3) -----------------------------------------------------
  // A roll and its outcome table. `diceTable` is the shared answer the rung
  // uses, so a table this reports as runnable is exactly a table that rung
  // will run — including the refusals: a table with a hole in it, or a row
  // needing another rung, returns null here and the card stays honest.
  if (engine.abilities.diceTable?.(card)) {
    return { bucket: 'abilityExecutes', executable: true };
  }
  // 0.7.19 — the INLINE dice shapes, the same shared answer the rung uses:
  // "Roll a dN." followed by a consequence sentence rather than by outcome
  // rows (Ebony Fly, Underdark Rift, Bag of Tricks, Maddening Hex). The rung
  // rolls and builds the mutations itself, so `emits` sees nothing here.
  if (compileAbilities(card).some(a => engine.abilities.soleInlineDiceShape?.(a))) {
    return { bucket: 'abilityExecutes', executable: true };
  }
  // 0.7.19 — Neverwinter Hydra's entry roll. A CR 614.1c replacement executed
  // inside enterBattlefield, invisible to every compiler-shaped question above,
  // so the module that runs it is asked directly — the handSize/equipment
  // precedent, and the reason `diceEntrySeed` is exported at all.
  if (engine.dice?.diceEntrySeed?.(card)) {
    return { bucket: 'abilityExecutes', executable: true };
  }

  // --- Squad (0.6.2 G5) ----------------------------------------------------
  // The keyword is not an IR clause at all — its meaning is entirely in
  // reminder text, which the compiler strips — so no rung above can see it.
  // The cast flow charges it and enterBattlefield spends it, which makes the
  // card do something deterministic, and that is what this report measures.
  //
  // STATED LIMIT: this is per-CARD, like everything else here. Space Marine
  // Devastator's squad works and its Grav-cannon trigger may not; the card
  // counts once either way. G1 hit the same wall with Prosper. Do not read a
  // +1 here as "the whole card works".
  if (engine.rules.getSquadCost?.(card)) {
    return { bucket: 'registry', executable: true };
  }

  // --- compiled LOOK-PICK (0.6.2 G2) ---------------------------------------
  // Harald, Elvish Rejuvenator. A triggered ability that emits nothing inline:
  // the rung asks the player through the tutor picker, or answers for the AI.
  // `emits` therefore sees nothing, exactly like search and the impulse pair,
  // and without this the cards read as silent while working perfectly.
  // Taught in the SAME commit as the rung — the whole of G0.
  // EDHREC cluster 134 — never a SPELL's trio: the look-pick rung serves
  // triggers and activations only (Once Upon a Time was over-claimed).
  if (compileAbilities(card).some(a => a.kind !== 'spell' && soleLookPick?.(a))) {
    return { bucket: 'abilityExecutes', executable: true };
  }

  // --- instants and sorceries: the 0.3.2 T3 rung ---------------------------
  if (isSpellCard(card)) {
    const compiled = compiledSpellEffects(card);
    if (compiled.length === 0) {
      return { bucket: 'spellRefused', executable: false, blockers: unparsedRaws(abilities) };
    }
    // 0.7.1 Q6b — a SPELL pay-gate is served by the pay rung and emits nothing
    // inline, exactly like the trigger-side decisions below. The report used to
    // score Thrilling Discovery `spellExecutes` because `toMutations` emitted
    // its PRE-atoms (gain 2 life) and dropped the gate — which is the
    // half-resolution `compiledSpellEffects`' own gate guard exists to prevent.
    // It was right about the card and right for the wrong reason. Ask the rung.
    // EDHREC cluster 413 — the divided-damage spell: announced as it is cast,
    // dealt by the division rung (Forked Bolt, Rolling Thunder, Fire Covenant).
    if (engine.abilities.spellDivisionShape?.(card)) return { bucket: 'spellExecutes', executable: true };
    // EDHREC cluster 417 — the chosen-number wipe (Expel the Interlopers).
    if (compiled.length === 1 && compiled[0].effects?.length === 1 && compiled[0].effects[0].kind === 'chooseNumberWipe') return { bucket: 'spellExecutes', executable: true };
    // EDHREC cluster 540 — an attach instruction with choices (Inventory Management): engine/attachMoves.js.
    if (engine.abilities.soleAttachMoveSpell?.(card)) return { bucket: 'spellExecutes', executable: true };
    // EDHREC cluster 432 — Eerie Ultimatum (engine/distinctReturn.js).
    if (compiled.length === 1 && compiled[0].effects?.length === 1 && compiled[0].effects[0].kind === 'distinctReturn') return { bucket: 'spellExecutes', executable: true };
    // Lich-Knights' Conquest: a sacrifice and the return that counts it (engine/exchangeReturn.js).
    if (compiled.length === 1 && engine.abilities.soleExchangeReturn?.(compiled[0])) return { bucket: 'spellExecutes', executable: true };
    // EDHREC cluster 431 — Patriarch's Bidding (engine/typeBidding.js).
    if (compiled.length === 1 && compiled[0].effects?.length === 1 && compiled[0].effects[0].kind === 'typeBidding') return { bucket: 'spellExecutes', executable: true };
    // EDHREC cluster 539 — a poll of the players: a vote, a choice each makes, join forces (engine/polls.js).
    if (compiled.length === 1 && engine.abilities.solePoll?.(compiled[0])) return { bucket: 'spellExecutes', executable: true };
    // EDHREC cluster 559 — Fell Beast's Shriek each-opponent tap/goad (engine/splice.js).
    if (compiled.length === 1 && engine.abilities.soleEachOpponentTapGoad?.(compiled[0])) return { bucket: 'spellExecutes', executable: true };
    // EDHREC cluster 420 — Ad Nauseam's repeated reveal (engine/adNauseam.js).
    if (compiled.length === 1 && compiled[0].effects?.length === 1 && compiled[0].effects[0].kind === 'adNauseam') return { bucket: 'spellExecutes', executable: true };
    if (compiled.length === 1 && engine.abilities.solePayGateShape?.(compiled[0])) {
      return { bucket: 'abilityExecutes', executable: true };
    }
    // 0.7.19 — "Roll two dN and choose one result" (Reckless Endeavor, Wild
    // Endeavor). Served by the dice rung, which rolls, asks which result to
    // use and applies both halves; nothing is emitted inline, so `emits` below
    // is false by construction. Same shape and same reason as the pay-gate arm
    // directly above, asked of the shared answer the rung itself consults.
    if (compiled.length === 1 && engine.abilities.soleRollTwoChoose?.(compiled[0])) {
      return { bucket: 'abilityExecutes', executable: true };
    }
    // 0.7.20 ZG — the two spell decisions resolution.js's spell block raises
    // (any-target damage, target-player draw-and-lose). Taught in the same
    // commit as the rung, asked of the shared shape answers it reads.
    if (compiled.length === 1 && (engine.abilities.soleTargetPlayerDrawLose?.(compiled[0]) ||
        Number.isFinite(engine.abilities.soleAnyTargetDamage?.(compiled[0])?.amount) ||
        // EDHREC cluster 140 — damage sized by the additional sacrifice (Fling).
        (/^sacrificed/.test(engine.abilities.soleAnyTargetDamage?.(compiled[0])?.fromCost || '') && additionalSacrifice(card, engine)))) {
      return { bucket: 'spellExecutes', executable: true };
    }
    // 0.8.1 — an X-target spell (Curse of the Swine) emits only once the cast
    // flow has collected its targets, so a target-less probe sees nothing;
    // asked of the shape the cast flow reads (variableTargetSpec).
    if (engine.abilities.variableTargetSpec?.(card)) return { bucket: 'spellExecutes', executable: true };
    // EDHREC cluster 109 — the graveyard X session (Agadeem's Awakening; engine/graveyardVariable.js).
    if (engine.abilities.graveyardVariableSpec?.(card)) return { bucket: 'spellExecutes', executable: true };
    // EDHREC cluster 112 — the mill-then-reanimate pick as a shape (Breach the
    // Multiverse's per-player form; engine/millReanimate.js) and the tempting
    // offer (Tempt with Discovery; engine/temptingOffer.js): decision rungs,
    // asked of the shape answers the rungs read.
    // EDHREC cluster 549 — and an opponent's creature card of their choice (Visions of Dread; engine/graveyardGift.js).
    if (engine.abilities.soleMillReanimate?.(compiled) || engine.abilities.soleTemptingOffer?.(compiled) || engine.abilities.soleTemptingOfferEffects?.(compiled) || engine.abilities.soleGraveyardGift?.(compiled) ||
      engine.abilities.soleChosenSourceShield?.(compiled)) return { bucket: 'spellExecutes', executable: true };
    // Fixed target sessions also emit in the resolution rung, after the
    // announced targets have been rechecked (Return to Dust, Hex).
    if (engine.abilities.fixedSpellTargetSpec?.(card, PROBE_STATE, 'player')) return { bucket: 'spellExecutes', executable: true };
    if (slotsServed(card, engine)) return { bucket: 'spellExecutes', executable: true };
    if(compiled.length===1&&engine.abilities.librarySelectionShape?.(compiled[0]))return {bucket:'spellExecutes',executable:true};
    // EDHREC cluster 134 — Forbidden Alchemy's look-choose-graveyard rung.
    if(compiled.length===1&&compiled[0].effects?.length===1&&compiled[0].effects[0].kind==='lookChooseGraveyard')return {bucket:'spellExecutes',executable:true};
    // EDHREC cluster 210 — manifest dread's rung (engine/manifest.js).
    if(compiled.length===1&&compiled[0].effects?.length===1&&compiled[0].effects[0].kind==='manifestDread')return {bucket:'spellExecutes',executable:true};
    // EDHREC cluster 66 — the card-selection spells' decision rungs (Valakut
    // Awakening's hand choice, Gitaxian Probe's look), asked of the shared shapes.
    if (engine.abilities.soleHandBottomDraw?.(compiled) || engine.abilities.lookHandSpellShape?.(compiled)) return { bucket: 'spellExecutes', executable: true };
    // EDHREC cluster 67 — Chain of Vapor's chain (engine/copyRiders.js), and
    // the graveyard copy-cast the graveyard-spell rung runs (Mizzix's Mastery).
    if (engine.abilities.chainCopySpellShape?.(compiled)) return { bucket: 'spellExecutes', executable: true };
    if (compiled.length === 1 && engine.abilities.graveyardSpellShape?.(compiled[0])?.action === 'copyCast') return { bucket: 'spellExecutes', executable: true };
    // EDHREC clusters 59/60 — the hand-to-battlefield put (Through the Breach)
    // and the typed graveyard exile with riders as spells: decision rungs,
    // asked of the shared shape answers the rungs read.
    if (compiled.length === 1 && (engine.abilities.solePutFromHandShape?.(compiled[0]) || engine.abilities.drawThenPutShape?.(compiled[0]) || engine.abilities.graveyardExileRiderShape?.(compiled[0]))) {
      return { bucket: 'spellExecutes', executable: true };
    }
    // EDHREC cluster 145 — discover (Hit the Mother Lode): the discover rung.
    if (compiled.length === 1 && engine.abilities.soleDiscover?.(compiled[0])) return { bucket: 'spellExecutes', executable: true };
    // EDHREC cluster 147 — a punisher spell (Torment of Hailfire): the punisher rung.
    if (compiled.length === 1 && engine.abilities.punisherShape?.(compiled[0])) return { bucket: 'spellExecutes', executable: true };
    // EDHREC cluster 151 — the split searches (engine/splitSearch.js), and
    // cluster 150's hand-put walk as a spell.
    if (compiled.length === 1 && (engine.abilities.soleSplitSearch?.(compiled[0]) || engine.handPuts?.handPutWalkShape?.(compiled[0]))) return { bucket: 'spellExecutes', executable: true };
    // EDHREC cluster 556 — energy paid by an amount as the spell resolves (engine/energyPayment.js).
    if (compiled.length === 1 && engine.abilities.energyPaymentShape?.(compiled[0])) return { bucket: 'spellExecutes', executable: true };
    if (compiled.some(emits)) return { bucket: 'spellExecutes', executable: true };
    // Parses cleanly but produces nothing the applier can run — a UI-driven
    // effect with no rung to service it. Honest to call this not executable.
    return { bucket: 'spellParsedNoEmit', executable: false, blockers: [] };
  }

  // --- permanents: activated / triggered abilities, plus statics -----------
  const hasStatic = abilities.some(a => a.kind === 'static');
  // EDHREC cluster 248 — and the abilities activated from the HAND (a
  // bloodrush creature's only ability), which the game offers there.
  // EDHREC cluster 250 — and from the GRAVEYARD (Skarrgan Firebird's return),
  // the list the game offers there (manuallyActivatedAbilities).
  const activated = [...activatableAbilities(card), ...(handActivatableAbilities?.(card) || []),
    ...(engine.abilities.graveyardActivatableAbilities?.(card) || [])];
  const activatedEmits = activated.some(emits);
  // 0.6.0 E5 — mirror compiledTriggerMutations' rule-9 guard: a triggered
  // ability with ANY unreadable effect refuses whole in the engine, so it
  // must not count here either (probing toMutations alone would over-count).
  // 0.6.2 audit — a trigger with no event behind it can never fire, however
  // well it compiles. Chasm Skulker's "whenever you draw a card" emits a clean
  // ADD_COUNTER and there is no draw event on this bus; it counted as a
  // working card for seven releases. Seventeen triggers across the shipped
  // decks are in that state. Asked of the BUS, so the catalog decides.
  const reachable = (a) => engine.events?.triggerReachable
    ? engine.events.triggerReachable(card, a) : true;
  const triggeredEmits = abilities.some(a => a.kind === 'triggered' &&
    !(a.effects || []).some(e => e.kind === 'unparsed') && reachable(a) && emits(a));
  // 0.6.0 E8/E7b — triggers served by the DECISION rungs (pay-gates, the
  // keep-sacrifice choice, any-target damage, player targets) emit nothing
  // inline by design; the rungs resolve them. decisionServedTrigger is THE
  // shared answer, so this cannot drift from the engine's own guard.
  // Same rule: a decision rung is keyed off the trigger's event, so an
  // unreachable trigger is not served by it either.
  const decisionServed = abilities.some(a =>
    engine.abilities.decisionServedTrigger?.(a) && (a.kind !== 'triggered' || reachable(a)));
  if (decisionServed) return { bucket: 'abilityExecutes', executable: true };
  // 0.6.0 E11a — the ACTIVATED twin: an activated ability fully served by
  // a decision rung (Academy Ruins' graveyard-to-top pick) emits nothing
  // inline by design. decisionServedActivated is THE shared answer, same
  // no-drift contract as decisionServedTrigger.
  const decisionServedAct = abilities.some(a => engine.abilities.decisionServedActivated?.(a));
  if (decisionServedAct) return { bucket: 'abilityExecutes', executable: true };

  if (activatedEmits || triggeredEmits) return { bucket: 'abilityExecutes', executable: true };
  if (hasStatic) {
    // 0.6.0 E1 — a statics claim that silently DROPS a sibling restriction
    // ("gets +1/+0 and can't be blocked") is a partial claim, not coverage:
    // Aether Tunnel counted executable while its evasion did nothing.
    const dropped = engine.statics.unclaimedStaticRestriction?.(card);
    if (dropped) {
      return { bucket: 'staticPartial', executable: false, blockers: [dropped, ...unparsedRaws(abilities)] };
    }
    // 0.6.3 H3 — ASK THE RUNG, do not infer from the compiler's kind. The
    // compiler files a clause as `static` from its wording; whether
    // computeStatics actually GRANTS anything is a different question, and
    // this line is where the two drifted. Jor Kadeen's conditional anthem,
    // Anger's graveyard-gated haste and Barbarian Class's level-3 line are all
    // compiled as statics and all now grant nothing. ownsStaticGrant is the
    // shared answer, the same no-drift contract hasCostModifier and
    // decisionServedTrigger already have.
    if (engine.statics.ownsStaticGrant && !engine.statics.ownsStaticGrant(card)) {
      return {
        bucket: 'staticPartial', executable: false,
        blockers: [staticRawsOf(abilities), ...unparsedRaws(abilities)].flat()
      };
    }
    return { bucket: 'statics', executable: true };
  }
  // 0.5.0 B4 — a COST modifier is a static this rung has owned since 0.3.1 S4,
  // but the compiler files it as unparsed SPELL text (statics.js owns it, so
  // the compiler deliberately does not). The check above only sees the
  // compiler's `static` kind, so Herald's Horn read as a card doing nothing
  // while its discount worked. The EIGHTH rung this script has been taught.
  if (engine.statics.hasCostModifier?.(card)) {
    return { bucket: 'statics', executable: true };
  }
  // Deck D — Urborg's board-wide land type grant: statics.js owns it (every
  // land on every field), the compiler files the sentence as unparsed spell
  // text, so the `static` gate above never sees it.
  if (engine.statics.landTypeGrantOf && engine.statics.staticClauses?.(card).some(s => !!engine.statics.landTypeGrantOf(s))) {
    return { bucket: 'statics', executable: true };
  }
  // EDHREC — the casting restrictions statics.js owns WHOLE (Grand Abolisher,
  // Drannith Magistrate): the compiler files the sentence as unparsed spell
  // text, the cast-timing check and validateCosts serve it, and
  // staticClauseServed claims it — the same no-drift answer the per-ability
  // measure asks. A card is this bucket only when EVERY non-keyword line is
  // such a claim; one unclaimed line keeps it where it was.
  // EDHREC cluster 245 — a way to CAST the card (a property, an alternative
  // or additional cost: Drownyard Behemoth's emerge) is the cast flow's, as
  // the per-ability measure (abilitiesOf) already reads it.
  const castWays = a => !a.unread && ['property', 'altCast', 'additionalCost'].includes(a.kind);
  if (engine.statics.staticClauseServed && abilities.some(a => !isKeywordLine(a.raw) && !castWays(a)) &&
      abilities.every(a => isKeywordLine(a.raw) || castWays(a) || engine.statics.staticClauseServed(card, String(a.raw || a.effectText || '')))) {
    return { bucket: 'statics', executable: true };
  }
  // Mana sources: rules.js getManaProduction owns basics, duals, Signets and
  // Sol Ring. They have no compiled ability and need none. 0.6.0 E1 moved
  // this ABOVE abilityCostOnly: a real mana source carrying one extra
  // enactor-bound ability (Academy Ruins, Rogue's Passage) filed as
  // non-executable while its mana worked every game.
  if (engine.rules.getManaProduction(manaProbeSource(card), manaProbeCtx(card.rulesText,card))) return { bucket: 'mana', executable: true };
  // Cost is known but the effect is not — 0.3.0 rule 5 keeps these activatable,
  // and the cost really is charged, but the EFFECT still needs the enactor.
  if (activated.length > 0) return { bucket: 'abilityCostOnly', executable: false, blockers: unparsedRaws(abilities) };

  // 0.4.2 Y4 — attack taxes (Propaganda, Ghostly Prison). A continuous
  // ability owned by statics.js that gates declare-attackers; it emits no
  // mutations and has no compiled clause, so nothing above sees it. Fourth
  // rung to need teaching here, after search, modal and orphaned mana.
  if (engine.statics.attackTaxFor?.({ playerBattlefield: [card], aiBattlefield: [] }, 'player') > 0) {
    return { bucket: 'attackTax', executable: true };
  }

  // 0.4.2 Y1c — mana abilities whose cost is a sacrifice (Lotus Petal,
  // Ashnod's Altar). getManaProduction deliberately refuses them and
  // activatableAbilities deliberately excludes them, so before this rung
  // existed they were owned by nobody. They resolve with no stack, so `emits`
  // would see nothing — this is the THIRD rung that had to be taught here
  // after the search rung and the modal rung, and the lesson keeps being the
  // same one: a rung that does not emit through toMutations is still a rung.
  const orphanMana = (engine.abilities.orphanedManaAbilities?.(card) || [])
    .filter(a => engine.abilities.manaAbilityProduction?.(a));
  if (orphanMana.length > 0) return { bucket: 'manaAbility', executable: true };

  // A vanilla creature, or one whose whole text is keyword lines. hasKeyword
  // reads these directly and combat honours them.
  // EDHREC cluster 145 — and the cascade grants the cast flow counts
  // (Imoti, Zhulodok), as it counts the cascade keyword itself.
  // EDHREC cluster 242 — and a served graveyard route (mayhem, harmonize),
  // which the cast flow counts as it counts flashback.
  const graveRoute = a => a.kind === 'activated' && a.activationZone === 'graveyard' &&
    ((a.keyword === 'mayhem' && engine.mayhem?.mayhemCostOf?.(card) != null) ||
     (a.keyword === 'harmonize' && (engine.abilities.graveyardCastOptions?.(card) || []).some(o => o.id === 'printed-harmonize')));
  // EDHREC cluster 246 — and every other way to cast the card (a vanilla
  // creature with prowl or freerunning is its keyword line and its body).
  const meaningful = abilities.filter(a => !isKeywordLine(a.raw) && !graveRoute(a) && !castWays(a));
  if (meaningful.length === 0) return { bucket: 'keywords', executable: true };
  // EDHREC cluster 537 — "If this creature was kicked, it enters with …" is an
  // entry replacement (CR 614.1c) seedKickedEntry runs for a cast that paid
  // the kicker; it has no compiled clause for the rungs above to see.
  if (meaningful.some(a => engine.mutations?.kickedEntryServed?.({ ...card, rulesText: a.raw || '' }, card))) return { bucket: 'replacementExecutes', executable: true };
  // EDHREC cluster 552 — and Scarlet Spider's web-slinging entry (seedWebSlingEntry).
  if (meaningful.some(a => engine.mutations?.webSlingingEntryOf?.({ ...card, rulesText: a.raw || '' }))) return { bucket: 'replacementExecutes', executable: true };
  // EDHREC cluster 544 — a Siege's intrinsic abilities (CR 310.4b, 310.11):
  // it enters with its printed defense under a protector its controller
  // chooses, is attacked, and its defeat casts its back face. They are
  // printed as reminder text only, so no clause above can see them; a front
  // line that does not read stays a dead row of a half-working card.
  if (engine.battles?.isSiege?.(card) && engine.battles.printedDefense(card) > 0 && engine.transform?.canTransform?.(card)) return { bucket: 'replacementExecutes', executable: true };

  return { bucket: 'silent', executable: false, blockers: unparsedRaws(abilities) };
};

const unparsedRaws = (abilities) =>
  abilities.flatMap(a => (a.effects || []).filter(e => e.kind === 'unparsed').map(e => e.raw))
    .filter(Boolean)
    .filter(raw => !isKeywordLine(raw));

/** 0.6.3 H3 — the static lines a card compiles, to NAME as blockers when the
 *  statics rung turns out not to own any of them. */
const staticRawsOf = (abilities) =>
  abilities.filter(a => a.kind === 'static').map(a => a.raw).filter(Boolean);

/** Collapse an unparsed sentence into a shape so near-identical text groups. */
const shapeOf = (text) => String(text)
  .toLowerCase()
  .replace(/\{[^}]+\}/g, '{M}')
  .replace(/\b\d+\b/g, 'N')
  .replace(/\b(a|an|the|target|each|another|other|its|their|your|you|controller|owner)\b/g, '')
  .replace(/[^\w\s{}]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()
  .split(' ').slice(0, 7).join(' ');

// ---------------------------------------------------------------------------
// Analysis
// ---------------------------------------------------------------------------

const BUCKETS = [
  ['registry', 'named registry entry', true],
  ['mana', 'mana source (rules.js)', true],
  ['manaAbility', 'mana ability with a real cost (0.4.2)', true],
  ['attackTax', 'attack tax (statics.js, 0.4.2)', true],
  ['keywords', 'keywords only (rules.js hasKeyword)', true],
  ['landEntry', 'special land (landEntry.js)', true],
  ['statics', 'anthem / grant (statics.js)', true],
  ['abilityExecutes', 'compiled ability emits', true],
  ['spellExecutes', 'compiled SPELL emits', true],
  ['searchExecutes', 'compiled search / tutor (0.3.4)', true],
  ['modalExecutes', 'compiled modal spell (0.3.4)', true],
  ['reorderExecutes', 'compiled library reorder (0.4.3)', true],
  ['choiceExecutes', 'triggered ability choice (0.4.3)', true],
  ['replacementExecutes', 'replacement effect (0.5.0)', true],
  ['drawLimit', 'draw limit', true],
  ['abilityCostOnly', 'ability cost known, effect to enactor', false],
  ['staticPartial', 'static claims a clause it drops (E1)', false],
  ['spellParsedNoEmit', 'spell parses but emits nothing', false],
  ['spellRefused', 'spell text refused by the compiler', false],
  ['silent', 'nothing at all', false]
];

const EXECUTABLE = new Set(BUCKETS.filter(([, , ok]) => ok).map(([k]) => k));
const isLand = (card) => /\bland\b/i.test(card.typeLine || '');

/**
 * Scores a list of already-resolved Scryfall cards. `ordered` marks a corpus
 * whose sequence is meaningful (the EDHREC top list), which turns on the
 * rank-band and non-land breakdowns.
 */
// ---------------------------------------------------------------------------
// PER-ABILITY coverage (0.6.2 G6)
//
// `classify` above answers a question about a CARD: is there any rung that
// will run some part of it? That number flattered the engine four times in
// five 0.6.2 milestones, and always the same way:
//
//   Prosper, Tome-Bound     counted executable while Mystic Arcanum — the
//                           ability the whole deck is built on — did nothing.
//   Space Marine Devastator counted once; squad works, Grav-cannon may not.
//   Vrondiss                counted executable while his dice ability had no
//                           event to fire on, so it had NEVER run.
//   the modal cards         one readable mode is not a working card.
//
// A per-card metric cannot see half a card working, and a roadmap aimed with
// it will keep picking milestones that move the count without moving a game.
// So this asks the SAME question one level down: for each ability the card
// has, is there a rung that runs THAT?
//
// It deliberately reuses `classify`'s own predicates rather than restating
// them. The recurring trap in this file is a second copy of a rule drifting
// from the first, and a second coverage measure is exactly where that would
// happen.
// ---------------------------------------------------------------------------

/** Abilities that are ways the card DOES something, in print order. */
const abilitiesOf = (card, engine) => engine.abilities.compileAbilities(card)
  // 0.6.5 K1 — same gate as the card-level measure above: a band the engine
  // cannot reach is not a way the card DOES something yet.
  .filter(a => engine.abilities.stageReachable?.(a) ?? true)
  // 0.8.2 S13 — a granted quoted trigger is a DERIVED row, not a printed
  // line; the static row that carries the quote is the one that scores.
  .filter(a => !a.derived)
  // `property`, `altCast` and `additionalCost` describe how the card is CAST
  // rather than what it does once it resolves. They are charged by the cast
  // flow, not run by a rung, and counting them would pad both halves of the
  // fraction with things this measure has nothing to say about.
  // An alternative cost the cast flow cannot read is never offered: that line counts as unread.
  .filter(a => a.unread || !['property', 'altCast', 'additionalCost'].includes(a.kind));

/**
 * Per-ability coverage for one card.
 * -> { total, served, rows: [{ text, served, by }], wholeCard }
 *
 * 0.7.0 P1 — THE RULE THIS MEASURE NOW FOLLOWS: **a rung that owns a CARD
 * does not own every CLAUSE on it.**
 *
 * Until P1 this function opened with `if (wholeCardRung) return { served:
 * true }` for every row, on the reasoning quoted below — "the entry implements
 * the card". That is true of a named registry entry and false of the other two
 * arms. `landEntry.js` implements a land's ENTRY, not its `Cycling {3}`;
 * `replacements.js` implements one replacement clause, not the ward line
 * printed beside it. Five separate clusters in the 0.7.0 scoping pass each
 * discovered a piece of this and each budgeted a fifth of one fix.
 *
 * Both narrowed arms now ask THE OWNING RUNG about the clause — literally the
 * same predicate, handed a card wearing only that sentence — so they cannot
 * drift from the engine. The `registry` arm stays card-level here on purpose:
 * an entry really does implement the whole card, and narrowing it needs the
 * wrapper question P2 builds.
 */
const classifyFaceAbilities = (card, engine) => {
  const printed = classifyFaceAbilitiesAs(card, engine), kicked = kickedReading(card, engine);
  if (!kicked) return printed;
  // EDHREC cluster 537 — and as the kicked spell: a row is served both ways or not at all.
  const other = classifyFaceAbilitiesAs(kicked, engine);
  const rows = printed.rows.map((row, i) => row.served && !other.rows[i]?.served ? { ...row, served: false, by: null } : row);
  return { ...printed, rows, served: rows.filter(r => r.served).length };
};
const classifyFaceAbilitiesAs = (card, engine) => {
  const A = engine.abilities;
  const triggerIsReachable = (c, a) =>
    engine.events?.triggerReachable ? engine.events.triggerReachable(c, a) : true;
  const { matchEffect } = engine.effects;
  const { hasRegisteredTrigger, getInterventionByName } = engine.triggers;
  const LE = engine.landEntry;

  const abilities = abilitiesOf(card, engine);

  // 0.7.0 P2 — the wrapper question. A PERMANENT's registry effect does not
  // resolve as the permanent; it resolves as the permanent's ETB trigger or its
  // activated ability, through a wrapper. P2 gave the four graveyard/search
  // entries the non-wrapper type gate `reanimate` has had since 0.6.0 E2, so
  // Solemn Simulacrum, Tezzeret and Eternal Witness correctly stopped matching
  // at CARD level — and this script, which only ever asked at card level, filed
  // them as doing nothing.
  //
  // Asked with the ABILITY stamped, which is the same shape Tabletop and
  // aiExecutor build and therefore the same answer `registryTextOf` gives them.
  // Deliberately NOT asked with the whole card: the engine's own trigger
  // wrapper carries no ability and does read the whole card, but crediting a
  // card's other abilities with an entry meant for one of them is precisely
  // the phantom P1 exists to remove.
  const registryWrapperFor = (a, i) => ({
    ...card,
    name: `${card.name} Ability`,
    typeLine: a?.kind === 'triggered' ? 'Triggered Ability' : 'Activated Ability',
    instanceId: `${card.instanceId}_w${i}`,
    isTrigger: a?.kind === 'triggered',
    isAbility: a?.kind !== 'triggered',
    originalCard: card,
    ability: a,
    rulesText: a?.effectText || a?.raw || ''
  });

  // A triggered or activated ability an Aura or Equipment gives its host in
  // quotes is served when every word of it is: The Sword of Kahless was judged
  // by "look at the top five cards" alone, and Heartseeker's "Destroy target
  // creature" taken for a spell. (Mana abilities have readers of their own.)
  const quotesUnread = (a) => a.kind === 'static' && /^(?:enchanted|equipped) (?:creature|permanent|land)\b/i.test(rawOf(a)) && [...rawOf(a).replace(/\([^)]*\)/g, '').matchAll(/["“]([^"”]+)["”]/g)].some(([, q]) => {
    if (!/^(?:when(?:ever)?|at) /i.test(q) && !/^(?:\{|[A-Z])[^.]*: (?!Add\b)/.test(q)) return false;
    return A.compileAbilities({ instanceId: 'quote_probe', name: card.name, typeLine: 'Creature', rulesText: q, keywords: [] }).some((x, k) =>
      (x.costs || []).some(c => c.kind === 'unparsed') || (x.effects || []).some(e => e.kind === 'unparsed') && !matchEffect(registryWrapperFor(x, `q${k}`)));
  });

  // A named registry entry genuinely implements the whole card, so the
  // card-level arm stays card-level.
  const wholeCardRung =
    (!!matchEffect(card) || !!getInterventionByName(card.name) ||
      !!engine.triggers.compileIntervention?.(card) ||
      ['etb', 'landfall', 'upkeep', 'endStep', 'dies', 'cast', 'attack', 'combatDamageToPlayer']
        .some(ev => hasRegisteredTrigger(ev, card))) ? 'registry' : null;

  // The full clause text, NOT the 70-char display string — a predicate handed
  // a truncated sentence answers about a sentence the card does not have.
  const rawOf = (a) => String(a?.raw || a?.effectText || '');

  // The card wearing exactly one of its sentences. Every per-clause question
  // below is the CARD-level predicate asked about this, which is what makes
  // "ask the owning rung" literal rather than a re-implementation.
  const clauseCard = (a) => ({ ...card, rulesText: rawOf(a) });

  // 0.7.0 P1 — the two narrowed arms. Both were card-level and both marked
  // every row on the card served.
  const clauseRung = (a) => {
    const probe = clauseCard(a);
    // landEntry.js owns a land's ENTRY clause. isLand reads the TYPE line, so
    // it is asked of the real card; every entry shape is asked of the clause.
    if (LE.isLand(card) && (LE.isShockLand(probe) || LE.isCheckLand(probe) || LE.isRevealLand(probe) ||
      LE.isBeholdLand?.(probe) || LE.isFetchLand(probe) && LE.isFetchAbility({ ...probe, ability: a }) || LE.entersTappedAlways(probe))) return 'landEntry';
    if (engine.replacements?.hasReplacementEffect?.(probe)) return 'replacement';
    return null;
  };

  const giftHonest = (ability, count) => {
    if (!ability?.effects?.some(e => e.kind === 'giftGate')) return true;
    // EDHREC cluster 524 — an `instead` gate whose promised spell is the
    // announced-target session (Wear Down's two artifacts and/or
    // enchantments) emits on that rung, which delivers the gift first.
    if (ability.kind === 'spell' && ability.effects.every(e => e.kind !== 'giftGate' || e.instead) &&
      A.fixedSpellTargetSpec?.({ ...card, giftPromised: 'ai' }, { activePlayer: 'player', currentPhase: 'main1' }, 'player')) return true;
    const promised = count(engine.gift.resolveGiftGates(ability, true));
    if (promised === 0) return false;
    // EDHREC cluster 240 — an unpromised gate ("If the gift wasn't promised")
    // must add to the unpromised form, a promised one to the promised form.
    const gates = ability.effects.filter(e => e.kind === 'giftGate');
    const unpromised = count(engine.gift.resolveGiftGates(ability, false));
    return gates.every(e => e.instead) || ((!gates.some(e => !e.instead && !e.notPromised) || promised > unpromised) &&
      (!gates.some(e => e.notPromised) || unpromised > promised));
  };
  const emits = (ability) => giftHonest(ability, emitCount) && emitCount(ability) > 0;
  const emitCount = (ability) => {
    try {
      return A.toMutations(ability, {
        controller: 'player', sourceCard: probeSourceFor(card), targetId: probeTargetFor(card, ability, engine), targetIds: probeTargetIdsFor(ability, engine), state: probeStateFor(ability, PROBE_STATE, probeSourceFor(card), engine),
        // 0.7.1 Q7b — the EVENT facts a clause may be sized by, supplied for
        // the same reason `lifeLostThisTurn` is in PROBE_STATE (0.6.7 M3): the
        // question is "would this emit once the GAME hands it what it needs",
        // and an amount nobody can compute correctly refuses. Probing at zero
        // scores every such card dead and the rung that serves them measures as
        // having done nothing. EDHREC cluster 141 — the facts of the
        // trigger's own event only (probeEventFacts).
        ...probeEventFacts(ability, engine), subject: probeSubjectFor(ability, engine, probeStateFor(ability, PROBE_STATE, probeSourceFor(card), engine), card), subjectController: 'ai',
        ...probeDamagedFor(ability, engine, probeSubjectFor(ability, engine, probeStateFor(ability, PROBE_STATE, probeSourceFor(card), engine), card)),
        // 0.7.19 — see the card-level probe: only where the game records one.
        costPaid: probeCostPaidFor(ability, engine, card),
        // EDHREC cluster 229 — and an X loyalty cost's X, which the activator names.
        // EDHREC cluster 528 — and a discard's bound X (Kozilek), stamped as its target's mana value.
        // EDHREC cluster 556 — and "Pay X {E}" (Sphinx of the Revelation), the X its activator names.
        ...(ability.costs?.some(c=>(c.kind==='mana'&&c.cost.x>0)||(c.kind==='loyalty'&&c.x)||(c.kind==='discard'&&c.manaValueX)||(c.kind==='energy'&&c.x))?{xValue:3}:{})
      }).length;
    } catch {
      return 0;
    }
  };

  // Squad is not an IR clause at all — its meaning is entirely in reminder
  // text, which the compiler strips — so it has to be counted explicitly or
  // it is an ability nobody measures. Same for a card that is purely a mana
  // source with no compiled ability (a basic land).
  const extras = [];
  if (abilities.length === 0 && engine.rules.getManaProduction(manaProbeSource(card),manaProbeCtx(card.rulesText,card))) {
    extras.push({ text: 'taps for mana', by: 'mana', served: true });
  }
  if (abilities.length === 0 && engine.statics.hasCostModifier?.(card)) {
    extras.push({ text: 'cost modifier', by: 'statics', served: true });
  }
  if (abilities.length === 0 &&
      engine.statics.attackTaxFor?.({ playerBattlefield: [card], aiBattlefield: [] }, 'player') > 0) {
    extras.push({ text: 'attack tax', by: 'statics', served: true });
  }

  const table = A.diceTable?.(card) || null;
  const rowOf = (a, i) => {
    const text = (a.raw || a.effectText || '').split('\n')[0].slice(0, 70);
    if (a.grantsExtort) return {text,served:true,by:'extort grant'};
    // A trigger with a word nobody enforces is not carried out by any rung
    // (abilityTriggers.js settleTrigger), so none of them serves it here.
    if (a.unreadTrigger) return { text, served: false, by: null };
    // EDHREC cluster 133 — a flashback row is served only when the card really
    // has that graveyard route, even under a rung that owns the card (a
    // registry entry does not cast it from the graveyard).
    if (a.kind === 'activated' && String(a.keyword).toLowerCase() === 'flashback')
      return (A.graveyardCastOptions?.(card) || []).some(o => o.id === 'printed-flashback')
        ? { text, served: true, by: 'flashback' } : { text, served: false, by: null };
    // EDHREC cluster 242 — harmonize's graveyard route, and mayhem's (the
    // route opens on the turn the card is discarded; a land's is a land play).
    if (a.kind === 'activated' && String(a.keyword).toLowerCase() === 'harmonize')
      return (A.graveyardCastOptions?.(card) || []).some(o => o.id === 'printed-harmonize')
        ? { text, served: true, by: 'harmonize' } : { text, served: false, by: null };
    if (a.kind === 'activated' && String(a.keyword).toLowerCase() === 'mayhem')
      return engine.mayhem?.mayhemCostOf?.(card) != null ? { text, served: true, by: 'mayhem' } : { text, served: false, by: null };
    // What carries out the spell does not make it cheaper, castable at more times or a vote.
    if (/\b(?:instant|sorcery)\b/i.test(card?.typeLine || '') && A.isUnreadSideLine?.(a)) return { text, served: false, by: null };
    // Nor what the card does when it is discarded.
    if (wholeCardRung && !(a.kind === 'triggered' && /\bdiscard this card$/i.test(a.trigger || ''))) return { text, served: true, by: wholeCardRung };
    // 0.7.0 P2 — this ability's own wrapper, which is what the engine puts on
    // the stack for it.
    if (quotesUnread(a)) return { text, served: false, by: 'statics (partial)' };
    if (matchEffect(registryWrapperFor(a, i))) return { text, served: true, by: 'registry' };
    // 0.7.0 P1 — the per-CLAUSE replacements for the two arms that used to sit
    // in wholeCardRung. A clause the rung owns is served; its siblings are not.
    const owned = clauseRung(a);
    if (owned) return { text, served: true, by: owned };
    // EDHREC cluster 57 — the "Gift a …" line: asked at cast, delivered by the spell rung.
    if ((a.effects || []).length === 1 && a.effects[0].kind === 'gift') return { text, served: true, by: 'gift' };
    // A bare keyword line is an ability, and rules.js hasKeyword runs it.
    // EDHREC cluster 503 — a protection from creature types only when the
    // engine reads each of them.
    if (isKeywordLine(a.raw) && /\band from [A-Z][a-z]+s\b/.test(a.raw || '')) {
      const types = [...String(a.raw).matchAll(/\bfrom ([A-Z][a-z]+?)s\b/g)].map(m => m[1]);
      const read = engine.targeting?.protectionFrom?.(clauseCard(a)) || [];
      return types.every(type => read.includes(`creature type:${type}`)) ? { text, served: true, by: 'keywords' } : { text, served: false, by: null };
    }
    if (pairingLine(a.raw)) return { text, served: true, by: 'partner' };
    if (inertDeckLine(a.raw)) return { text, served: true, by: inertDeckLine(a.raw) };
    if (isKeywordLine(a.raw)) return { text, served: true, by: 'keywords' };
    // EDHREC cluster 241 — a control Aura's static, applied by the SBA sweep.
    if (engine.controlAuras?.isControlAuraLine?.(a.raw)) return { text, served: true, by: 'controlAura' };
    // EDHREC cluster 548 — "As this creature transforms into …, you get an
    // emblem with "…"": the TRANSFORM applier gives the emblem as the permanent
    // turns to the face that prints it; served when the quote is one the
    // engine reads (quotedEmblemServed) and the line names that face.
    if (engine.transform?.isTransformEmblemLine?.(a.raw)) {
      const grant = engine.quotedEmblem?.quotedEmblemGrant?.(engine.transform.transformEmblemOf(clauseCard(a)));
      return grant?.who === 'you' && A.quotedEmblemServed?.(grant.text) ? { text, served: true, by: 'emblem' } : { text, served: false, by: null };
    }
    if (engine.targeting?.protectionClauseServed(clauseCard(a))) return { text, served: true, by: 'protection' };
    if (engine.targeting?.wardClauseServed(clauseCard(a))) return { text, served: true, by: 'ward payment' };
    if(A.graveyardGrantOf?.(a.raw))return {text,served:true,by:'graveyard casting grant'};
    if(A.conditionalGraveyardCastOf?.(a.raw))return {text,served:true,by:'graveyard permission'};
    if (engine.castingTiming?.flashPermissionClause?.(clauseCard(a))) return {text,served:true,by:'flash permission'};
    // EDHREC cluster 335 — "Any player may cast Sliver spells as though they had flash." (Quick Sliver).
    if (engine.castingTiming?.anyPlayerFlashClause?.(clauseCard(a))) return {text,served:true,by:'flash permission'};
    // EDHREC — Necromancy's self-flash and its cleanup-step sacrifice (engine/castingTiming.js).
    if (engine.castingTiming?.selfFlashClause?.(clauseCard(a))) return {text,served:true,by:'flash permission'};
    // EDHREC cluster 549 — Open the Way's bound on X, asked as X is announced (engine/castingTiming.js).
    if (engine.castingTiming?.xPlayersCapClause?.(clauseCard(a)) && A.compiledSpellEffects?.(card).length) return {text,served:true,by:'cast limit'};
    if (engine.openingHand?.openingHandClauseServed?.(clauseCard(a))) return {text,served:true,by:'opening hand'};
    if (engine.mutations.discardEntryShape?.(clauseCard(a))) return {text,served:true,by:'entry replacement'};
    if (engine.combat?.combatRestrictionClauseServed?.(clauseCard(a))) return {text,served:true,by:'combat restriction'};
    // EDHREC cluster 545 — a line that also reads "the exiled cards used to
    // craft it" (Apex Observatory's as-enters choice among their card types)
    // is not the entry rung's: nothing asks that choice yet.
    if (engine.mutations.selfEntersTapped?.(clauseCard(a)) &&
        !/\bwith\b/i.test(a.raw || '') && !/\bused to craft\b/i.test(a.raw || '')) return { text, served: true, by: 'entry' };
    // 0.7.0 P1 — "Vanishing 3" / "Fading 2". A bare keyword line whose meaning
    // is entirely in reminder text the compiler strips, so isKeywordLine above
    // does not know it and nothing downstream can tell the machine exists. It
    // does, both halves, since 0.2.2 Q1 — ask the rung that runs it.
    if (/^(?:vanishing|fading)\b/i.test(rawOf(a).trim()) &&
        engine.events?.vanishingCounterType?.(card)) {
      return { text, served: true, by: 'vanishing' };
    }
    // EDHREC cluster 534 — "If it's neither day nor night, it becomes day as
    // this creature enters.": the entry funnel asks engine/dayNight.js.
    if (engine.dayNight?.becomesDayOnEntry?.(clauseCard(a))) return { text, served: true, by: 'day/night' };
    // 0.7.0 P1 — an enters-with-counters clause is run by seedEnterCounters on
    // the single battlefield-entry path. Asked by MUTATING the probe, because
    // the rung's answer is a card and not a boolean. 0.7.19 — its state-aware
    // sibling seedEnterCountersX (Zegana's greatest-power X) is asked the
    // same way, against the probe board so an X another creature defines has
    // one to read.
    // 0.7.19 — the probe hands the card ONE kick. "Enters with a +1/+1 counter
    // for each time it was kicked" seeds nothing when it was never kicked, and
    // that is now the correct answer — so a probe that does not kick would
    // score Joraga Warcaller and Everflowing Chalice DEAD the moment the
    // seeder stopped over-claiming. The question this measure asks is "would
    // this run once the GAME hands it what it needs", exactly as probeTargetFor
    // supplies a target and probeStateFor supplies a board.
    if(engine.mutations?.chosenTypeEntryCounterOf?.(clauseCard(a)))return {text,served:true,by:'entersWith'};
    // EDHREC cluster 547 — a planeswalker's "enters with an additional loyalty
    // counter … for each instant and sorcery spell you've cast this turn"
    // (Ral, Leyline Prodigy): seeded by seedSpellLoyalty as it enters.
    if(engine.mutations?.spellLoyaltyEntryOf?.(clauseCard(a)))return {text,served:true,by:'entersWith'};
    // EDHREC cluster 552 — Scarlet Spider's "If … was cast using web-slinging,
    // he enters with X +1/+1 counters on him, where X is the mana value of the
    // returned creature": seeded by seedWebSlingEntry from the cast's record.
    if(engine.mutations?.webSlingingEntryOf?.(clauseCard(a)))return {text,served:true,by:'entersWith'};
    // EDHREC cluster 537 — "If this creature was kicked[ with its {A}
    // kicker], it enters with …": seeded by seedKickedEntry for a cast that
    // paid a kicker the card prints; an ability it enters with in quotation
    // marks must itself be served, measured as the creature's own line.
    { const kickedEntry = engine.mutations?.kickedEntryServed?.(clauseCard(a), card);
      if (kickedEntry) return kickedEntry.quoted.every(quoted => { const own = classifyFaceAbilitiesAs({ ...card, rulesText: quoted, keywords: [] }, engine); return own.total > 0 && own.served === own.total; })
        ? { text, served: true, by: 'entersWith' } : { text, served: false, by: null }; }
    // EDHREC cluster 109 — dredge: a draw replacement read from the graveyard
    // by the draw loop (engine/drawReplacements.js), parked as a choice.
    if (/^dredge \d+/i.test(rawOf(a).trim()) && engine.drawReplacements?.dredgeOf?.(clauseCard(a))) return { text, served: true, by: 'dredge' };
    // A trigger with an instruction nobody reads is no static ability for what
    // stands behind that instruction or in the quotation marks of a token it
    // makes (Gluttonous Hellkite, Don & Raph, Consuming Blob).
    const unreadTrigger = a.kind === 'triggered' && (a.effects || []).some(e => e.kind === 'unparsed');
    // "… enters with a +1/+1 counter on it for each creature card in your
    // graveyard": a count the entry reads (and none when it cannot).
    // … or "… on it if a creature died this turn", a condition it reads.
    if (!unreadTrigger && (engine.mutations?.entryCountOf?.(clauseCard(a)) || engine.mutations?.entryIfOf?.(clauseCard(a)))) return { text, served: true, by: 'entersWith' };
    if (!unreadTrigger && /\benters\b/i.test(rawOf(a)) && /\bcounters?\b/i.test(rawOf(a)) &&
        // EDHREC cluster 247 — sunburst's and converge's counters read the cast's colors.
        (engine.mutations?.seedEnterCounters?.({ ...clauseCard(a), counters: 0, timesKicked: 1, castColorsSpent: 2 })?.counters ||
         // EDHREC — the probe hands the card an entry X of 2, as a cast entry
         // stamps one (Walking Ballista's "enters with X +1/+1 counters").
         engine.mutations?.seedEnterCountersX?.({ ...clauseCard(a), counters: 0, entryX: 2 }, PROBE_STATE, 'player')?.counters)) {
      return { text, served: true, by: 'entersWith' };
    }
    // 0.7.0 P1 — a cost-modifier clause ("Affinity for artifacts", "this spell
    // costs {1} less for each …"). statics.js has EXECUTED these since 0.4.4
    // A3, and hasCostModifier has known them since 0.6.0 E1 — but the row
    // chain only ever asked as an `extras` row gated on the card having NO
    // compiled abilities, so on the three cards in the corpus that carry
    // affinity beside two real abilities it scored dead. Asked per clause, so
    // it cannot double-count with that extras row.
    if (!unreadTrigger && engine.statics.hasCostModifier?.(clauseCard(a))) {
      return { text, served: true, by: 'statics' };
    }
    // AUDIT FIX 1 — Squad was counted TWICE and wrongly: the compiled
    // "Squad {2}" line scored dead while a synthetic row scored served, so six
    // cards carried one phantom dead ability each. The keyword has no IR
    // clause (its meaning is all reminder text), so the LINE is the ability
    // and getSquadCost is what serves it.
    if (/^squad\b/i.test((a.raw || '').trim()) && engine.rules.getSquadCost?.(card)) {
      return { text, served: true, by: 'squad' };
    }
    // 0.7.0 P1 — ask the MANA rung, not the compiler's kind. `{T}: Add {B}.`
    // compiles `kind:'mana'` and `{T}: Add {U}, {B}, or {R}.` does not, so
    // every Triome and tri-land scored its own mana line dead the moment the
    // landEntry arm above stopped covering for it. getManaProduction has read
    // the `or` form since 0.3.1 S1 — the same fix that stopped a Triome
    // tapping for TWO mana — so this is asking the rung that runs it.
    //
    // Asked with a NEUTRAL type line, and that is the whole care in this
    // question. `getManaProduction` derives mana from BASIC LAND TYPES as well
    // as from text, so a Triome — `Land — Island Swamp Mountain` — answers
    // "yes, mana" to every clause printed on it, and the first draft of this
    // line scored `Cycling {3}` as a working mana ability. Neutralising the
    // type line asks the only question a row is entitled to: does THIS TEXT
    // produce mana?
    // EDHREC — "Add one mana of the chosen color" (Heraldic Banner, Throne of
    // Eldraine) produces nothing until the colour is chosen as the permanent
    // enters, so the probe wears one — the probeHost rule manaScaleServed
    // already follows — and the row is judged on whether the TEXT can be read.
    // EDHREC cluster 162 — a mana ability with an activation restriction is
    // the text reader's to serve (rules.js reads the restrictions it knows
    // and refuses the rest); the compiled kind alone would over-claim it.
    // And a mana line is served when its amount AND the rest of what it does
    // are read: "Add {G}. When you next cast …" is not served by its {G}.
    if ((a.kind === 'mana' && !a.activationCondition) ? engine.abilities.manaAbilityServed(a, manaProbeSource(card), manaProbeCtx(text, manaProbeSource(card))) :
        engine.abilities.manaLineServed(a.raw) &&
        engine.rules.getManaProduction({ ...manaProbeSource(clauseCard(a)), typeLine:'Artifact' },manaProbeCtx(text,card))) {
      return { text, served: true, by: 'mana' };
    }
    // EDHREC cluster 182 — a compiled mana ability with a cost the auto-payer
    // does not take (Spire of Industry's "Pay 1 life") is activated by hand,
    // and validateCosts asks its restriction: served when the activation gate
    // reads that restriction as holding on the restriction board.
    // EDHREC cluster 308 — and a restriction that reads the game: the probe
    // entered this turn (Mirrex), and the opponent has the poison (Glistening
    // Sphere). The table's turn ordinal is 2 (round one, the first seat).
    if (a.kind === 'mana' && a.activationCondition && engine.abilities.manaLineServed(a.raw) && engine.abilityCosts?.activationConditionHolds?.(a.activationCondition,
      { turnOrder: ['player', 'ai'], playerBattlefield: [{ ...card, enteredTurn: 2 }, ...RESTRICTION_BOARD], aiBattlefield: [],
        playerCounters: { ai: { poison: 10 } } }, 'player', { ...card, enteredTurn: 2 })?.ok) {
      return { text, served: true, by: 'mana' };
    }
    // 0.7.0 P1 — an as-enters choice (CR 614.12) is run by asEnters.js, and a
    // type the card grants ITSELF from that choice is read derived by
    // effectiveTypeLine. Both shipped in 0.5.0/0.5.1; neither was ever asked,
    // and both sat under the card-level `replacement` arm that used to answer
    // for every row on the card.
    // EDHREC cluster 544 — a Siege's protector is its type's choice
    // (CR 310.11a), answered for the card and never for one of its clauses.
    if (engine.asEnters?.asEntersChoice?.(clauseCard(a),card) && !engine.asEnters.asEntersChoice(clauseCard(a),card).protector) {
      return { text, served: true, by: 'asEnters' };
    }
    if (engine.replacements?.effectiveTypeLine &&
        engine.replacements.effectiveTypeLine({ ...clauseCard(a), chosenType: 'Probe' }) !== (card.typeLine || '')) {
      return { text, served: true, by: 'typeGrant' };
    }
    // 0.7.0 P1 — asked PER CLAUSE, and asked regardless of the compiler's
    // `kind`. Two separate corrections, in opposite directions:
    //
    //  · ownsStaticGrant answers about the CARD, so a card with one
    //    expressible static sentence marked its inexpressible siblings served
    //    too. staticClauseServed is the same predicate at the right
    //    granularity.
    //  · the gate was `a.kind === 'static'`, so a clause the statics rung
    //    genuinely grants from went unasked whenever the COMPILER filed it as
    //    something else. Aqueous Form is the case: statics.js has granted
    //    `unblockable` for the bare "Enchanted creature can't be blocked" form
    //    since 0.6.0 E6, while the sentence compiles `spell/unparsed` — so the
    //    engine did the work and the report scored it dead.
    if(engine.drawLimits?.drawLimitOf(rawOf(a))!=null)return {text,served:true,by:'draw limit'};
    const staticOwned = engine.statics.staticClauseServed
      ? engine.statics.staticClauseServed(card, unreadTrigger ? rawOf(a).replace(/["“][^"”]*["”]|\bhas affinity for [\w ]+/g, '') : rawOf(a))
      : (a.kind === 'static');
    if(a.kind==='static'&&A.decisionServedTrigger?.(a))return {text,served:true,by:'decision'};
    // A quoted trigger the attachment gives counts when it is read whole
    // (Ninja's Blades drew and discarded, and nobody lost life).
    const given = /^(?:Equipped|Enchanted) \w+ .*["“]((?:When|Whenever|At)\b[^"”]+)["”]/i.exec(rawOf(a))?.[1];
    if (given && A.compileAbilities({ ...clauseCard(a), rulesText: given, typeLine: 'Creature', keywords: [] }).some(x => (x.effects || []).some(e => e.kind === 'unparsed')))
      return { text, served: false, by: 'statics (partial)' };
    if (a.kind === 'static' || staticOwned) {
      // Still a CARD-level question, deliberately. A sibling restriction the
      // vocabulary drops taints the claim on this card; P5 and P6 retire its
      // arms one-for-one with the capability that replaces each.
      const dropped = engine.statics.unclaimedStaticRestriction?.(card);
      if (dropped) return { text, served: false, by: 'statics (partial)' };
      return { text, served: staticOwned, by: staticOwned ? 'statics' : 'statics (not owned)' };
    }
    // The recurring trap, hit again by THIS measure the first time it ran: a
    // clause another module owns reads as dead here unless this asks that
    // module. Both of these were in the first half-working list and both work.
    //
    // handSize.js owns "you have no maximum hand size" (Reliquary Tower,
    // Thought Vessel, Nezahal); equipment.js owns the equip cost. Asked by
    // running the rung, not by matching a phrase, so a rewording cannot
    // silently make them dead again.
    if (!Number.isFinite(engine.handSize?.maxHandSizeFor?.(
      { playerBattlefield: [card], aiBattlefield: [], playerHand: [], aiHand: [] }, 'player'))) {
      if (/no maximum hand size/i.test(a.raw || '')) return { text, served: true, by: 'handSize' };
    }
    // EDHREC cluster 170 — an explicit maximum (Twenty-Toed Toad's twenty) and
    // an opponent's reduction (Jin-Gitaxias, Core Augur), asked the same way:
    // the rung's answer moves off the default seven.
    if (/maximum hand size/i.test(a.raw || '') && (
      engine.handSize?.maxHandSizeFor?.({ playerBattlefield: [card], aiBattlefield: [], playerHand: [], aiHand: [] }, 'player') !== 7 ||
      engine.handSize?.maxHandSizeFor?.({ playerBattlefield: [], aiBattlefield: [card], playerHand: [], aiHand: [] }, 'player') !== 7))
      return { text, served: true, by: 'handSize' };
    // EDHREC cluster 359 — only an equip line that compiles to an equip
    // ability: Dragonfire Blade's discounted equip was credited here while it
    // compiled to nothing and the Blade could never be attached.
    if (engine.equipment?.isEquipment?.(card) && /^equip\b/i.test((a.raw || '').trim()) &&
        engine.abilities.compileAbilities({ ...card, rulesText: (a.raw || '').trim(), keywords: [] }).some(x => x.keyword === 'equip')) {
      return { text, served: true, by: 'equipment' };
    }
    // AUDIT FIX 2 — "Enchant creature" is a casting restriction, and auras.js
    // enforces it (canEnchant). It read as a dead ability on every Aura.
    // Only for a clause it reads: an Aura with any other ("Enchant noncommander
    // creature", Become the Pilot) finds nothing it may enchant, and is never cast.
    if (engine.auras?.isAura?.(card) && /^enchant\b/i.test((a.raw || '').trim())) {
      return { text, served: !!engine.auras.enchantSpec({ typeLine: 'Enchantment — Aura', rulesText: a.raw }), by: 'auras' };
    }
    // EDHREC cluster 137 — a modal trigger is served only when its event is
    // (Caesar's "you may sacrifice another creature. When you do" header).
    if (A.modalAbilityClause?.(a) && (a.kind !== 'triggered' || triggerIsReachable(card, a))) return { text, served: true, by: 'modal' };
    // 0.6.5 K2 — the SAME reachability gate the card-level measure applies. A
    // decision rung is keyed off the trigger's event, so a trigger the bus can
    // never deliver is not served by it however well its text compiles.
    //
    // This measure had the gate missing, and the file's own header warns that a
    // second coverage measure is exactly where a rule drifts from the first.
    // Found by Outpost Siege's Dragons chapter: "Whenever a creature you control
    // leaves the battlefield" has NO event pattern, `triggerReachable` says
    // false, the card-level measure correctly excluded it — and this one counted
    // it anyway.
    if (a.grantsExtort) return {text,served:true,by:'extort grant'};
    if (A.decisionServedTrigger?.(a) && (a.kind !== 'triggered' || triggerIsReachable(card, a))) {
      return { text, served: true, by: 'decision' };
    }
    if (A.decisionServedActivated?.(a)) return { text, served: true, by: 'decision' };
    if(a.kind==='spell'&&A.compiledSpellEffects(card).length===1&&A.librarySelectionShape?.(A.compiledSpellEffects(card)[0]))return {text,served:true,by:'decision'};
    // EDHREC cluster 272 — a spell copying a target ability (Vantress Visions): the copy rung.
    if(a.kind==='spell'&&A.compiledSpellEffects(card).length===1&&A.targetedCopyShape?.(A.compiledSpellEffects(card)[0]))return {text,served:true,by:'decision'};
    if(a.kind==='spell'&&A.compiledSpellEffects(card).length===1&&A.compiledSpellEffects(card)[0].effects?.length===1&&A.compiledSpellEffects(card)[0].effects[0].kind==='lookChooseGraveyard')return {text,served:true,by:'decision'};
    if(a.kind==='spell'&&A.compiledSpellEffects(card).length===1&&A.compiledSpellEffects(card)[0].effects?.length===1&&A.compiledSpellEffects(card)[0].effects[0].kind==='manifestDread')return {text,served:true,by:'decision'};
    // EDHREC cluster 66 — Valakut Awakening's hand choice and Gitaxian Probe's look row (its draw row emits).
    if (a.kind === 'spell' && (A.soleHandBottomDraw?.(A.compiledSpellEffects(card)) || (a.effects?.[0]?.kind === 'lookTargetHand' && A.lookHandSpellShape?.(A.compiledSpellEffects(card))))) return { text, served: true, by: 'decision' };
    // EDHREC cluster 67 — Chain of Vapor's chain.
    if (a.kind === 'spell' && A.chainCopySpellShape?.(A.compiledSpellEffects(card))) return { text, served: true, by: 'decision' };
    // EDHREC cluster 112 — the tempting offer's row: each opponent's answer and the caster's searches are the rung's (engine/temptingOffer.js).
    if (a.kind === 'spell' && A.soleTemptingOffer?.(A.compiledSpellEffects(card))) return { text, served: true, by: 'decision' };
    // EDHREC cluster 275 — a tempting offer of plain effects (engine/temptingOffers.js).
    if (a.kind === 'spell' && A.soleTemptingOfferEffects?.(A.compiledSpellEffects(card))) return { text, served: true, by: 'decision' };
    // EDHREC cluster 279 — Deflecting Palm's chosen source (engine/chosenSourceShield.js).
    if (a.kind === 'spell' && A.soleChosenSourceShield?.(A.compiledSpellEffects(card))) return { text, served: true, by: 'decision' };
    // EDHREC cluster 106 — Last March of the Ents' draw-then-put: the put rung
    // asks the human or puts for the engine seat (taught at the card level in
    // that cluster; this row was scored dead while the rung served it).
    if (a.kind === 'spell' && A.compiledSpellEffects(card).length === 1 && A.drawThenPutShape?.(A.compiledSpellEffects(card)[0])) return { text, served: true, by: 'decision' };
    if (a.kind==='spell' && A.soleGraveyardReturnSpell?.(A.compiledSpellEffects(card))) return {text,served:true,by:'decision'};
    if (a.kind === 'spell' && A.compiledSpellEffects(card).length === 1 && (A.solePutFromHandShape?.(A.compiledSpellEffects(card)[0]) || A.graveyardExileRiderShape?.(A.compiledSpellEffects(card)[0]))) return { text, served: true, by: 'decision' };
    if (a.kind === 'spell' && A.soleRevealPiles?.(A.compiledSpellEffects(card))) return {text,served:true,by:'decision'};
    // Deck D — the mandatory mill-then-choose spell (Incarnation Technique).
    if (a.kind === 'spell' && A.soleMillThenPick?.(A.compiledSpellEffects(card)?.[0])) return { text, served: true, by: 'decision' };
    // EDHREC — the edict spell (Blasphemous Edict).
    if (a.kind === 'spell' && (A.soleKeepSacrifice?.(A.compiledSpellEffects(card)?.[0]) || A.castBranchEdict?.(A.compiledSpellEffects(card)?.[0]))) return { text, served: true, by: 'decision' };
    // EDHREC cluster 155 — and after an untargeted effect (Crackling Doom).
    // EDHREC cluster 515 — and the targeted edict with its caster's token (Cornered by Black Mages).
    if (a.kind === 'spell' && A.compiledSpellEffects(card).length === 1 && (A.edictAfterEffectsShape?.(A.compiledSpellEffects(card)[0]) || A.edictThenDiscardShape?.(A.compiledSpellEffects(card)[0]) || A.edictThenTokenShape?.(A.compiledSpellEffects(card)[0]) || A.survivorWipeShape?.(A.compiledSpellEffects(card)[0]))) return { text, served: true, by: 'decision' };
    // EDHREC — the change-the-target spell.
    if (a.kind === 'spell' && (A.consultationShape?.(A.compiledSpellEffects(card)) || A.soleChangeTarget?.(A.compiledSpellEffects(card)) || A.soleBeseech?.(A.compiledSpellEffects(card)) || A.soleTimeWipe?.(A.compiledSpellEffects(card)))) return { text, served: true, by: 'decision' };
    if (a.kind === 'spell' && (A.soleChosenColorProtection?.(A.compiledSpellEffects(card)) || A.chosenColorProtectionWithRiders?.(A.compiledSpellEffects(card)) || A.soleMassChosenColorProtection?.(A.compiledSpellEffects(card)))) return { text, served: true, by: 'decision' };
    if (a.kind === 'spell' && A.soleHandRenewal?.(A.compiledSpellEffects(card))) return { text, served: true, by: 'decision' };
    // EDHREC cluster 540 — an attach instruction with choices (Inventory Management): engine/attachMoves.js.
    if (a.kind === 'spell' && A.soleAttachMoveSpell?.(card)) return { text, served: true, by: 'decision' };
    // EDHREC cluster 145 — discover (Hit the Mother Lode): the discover rung.
    if (a.kind === 'spell' && A.compiledSpellEffects(card).length === 1 && A.soleDiscover?.(A.compiledSpellEffects(card)[0])) return { text, served: true, by: 'decision' };
    // EDHREC cluster 147 — a punisher spell (Torment of Hailfire): the punisher rung.
    if (a.kind === 'spell' && A.compiledSpellEffects(card).length === 1 && A.punisherShape?.(A.compiledSpellEffects(card)[0])) return { text, served: true, by: 'decision' };
    // EDHREC cluster 347 — a hand pick (Duress, Thoughtseize): engine/handPick.js.
    if (a.kind === 'spell' && A.compiledSpellEffects(card).length === 1 && A.soleRevealPickDiscard?.(A.compiledSpellEffects(card)[0])) return { text, served: true, by: 'decision' };
    if (a.kind === 'spell' && A.compiledSpellEffects(card).length === 1 && A.soleSplitSearch?.(A.compiledSpellEffects(card)[0])) return { text, served: true, by: 'decision' };
    // EDHREC — the counter-unless-pay tax.
    if (a.kind === 'spell' && A.compiledSpellEffects(card)?.[0]?.effects?.[0]?.kind === 'counterUnlessPay') return { text, served: true, by: 'decision' };
    // EDHREC cluster 312 — a spell's sacrifice gate (Reactor Raid): engine/sacrificeGate.js.
    if (a.kind === 'spell' && a.effects?.length === 1 && a.effects[0].kind === 'sacrificeGate' && !a.effects[0].reflexive) return { text, served: true, by: 'decision' };
    // EDHREC — the fight spells and the target-power sweep (engine/fight.js).
    if (a.kind === 'spell' && (A.fightSpellShape?.(A.compiledSpellEffects(card)) || A.targetPowerSweepShape?.(A.compiledSpellEffects(card)) || A.predationShape?.(A.compiledSpellEffects(card)))) return { text, served: true, by: 'decision' };
    if (a.kind === 'spell' && A.groupedGraveyardReturnShape?.(A.compiledSpellEffects(card))) return {text,served:true,by:'announced targets'};
    if (a.kind === 'spell' && A.handResolutionCastShape?.(A.compiledSpellEffects(card))) {
      return { text, served: true, by: 'decision' };
    }
    // EDHREC cluster 488 — and on a trigger (Selfless Safewright's entry).
    if ((a.kind === 'spell' && A.soleCreatureTypePump?.(A.compiledSpellEffects(card))) || (a.kind === 'triggered' && A.soleCreatureTypePump?.([a]))) {
      return { text, served: true, by: 'decision' };
    }
    if (a.kind === 'spell' && A.soleChooseTypeEffect?.(A.compiledSpellEffects(card))) {
      return { text, served: true, by: 'decision' };
    }
    if (a.kind === 'spell' && A.soleKindredSummons?.(A.compiledSpellEffects(card))) {
      return { text, served: true, by: 'decision' };
    }
    if (a.kind === 'spell' && A.soleApexShape?.(A.compiledSpellEffects(card))) return {text,served:true,by:'decision'};
    if (a.kind === 'spell' && A.soleOpponentNonlandCast?.(A.compiledSpellEffects(card))) {
      return { text, served: true, by: 'decision' };
    }
    if (a.kind === 'spell' && A.fixedSpellTargetSpec?.(card, {activePlayer:'player',currentPhase:'main1'}, 'player')) return {text,served:true,by:'announced targets'};
    if (a.kind === 'spell' && slotsServed(card, engine)) return {text,served:true,by:'announced targets'};
    // EDHREC cluster 413 — a divided-damage spell's announced division (zoneTargets.js, resolution.js).
    if (a.kind === 'spell' && (a.effects || []).some(e => e.kind === 'dividedDamage') && A.spellDivisionShape?.(card)) return {text,served:true,by:'announced targets'};
    // EDHREC cluster 417 — a number chosen as the spell resolves (engine/numberChoice.js).
    if (a.kind === 'spell' && (a.effects || []).length === 1 && a.effects[0].kind === 'chooseNumberWipe' && A.compiledSpellEffects(card).length === 1) return {text,served:true,by:'decision'};
    // EDHREC cluster 463 — a keyword of the caster's choice, asked as it resolves (engine/keywordChoice.js).
    if (a.kind === 'spell' && A.keywordChoiceShape?.(A.compiledSpellEffects(card))) return {text,served:true,by:'decision'};
    // EDHREC cluster 432 — the cards with different names, picked as it resolves (engine/distinctReturn.js).
    if (a.kind === 'spell' && (a.effects || []).length === 1 && a.effects[0].kind === 'distinctReturn' && A.compiledSpellEffects(card).length === 1) return {text,served:true,by:'decision'};
    // A sacrifice and the return that counts it, both chosen as the spell resolves (engine/exchangeReturn.js).
    if (a.kind === 'spell' && A.soleExchangeReturn?.(a) && A.compiledSpellEffects(card).length === 1) return { text, served: true, by: 'decision' };
    // EDHREC cluster 431 — every player's creature type, asked in turn order (engine/typeBidding.js).
    if (a.kind === 'spell' && (a.effects || []).length === 1 && a.effects[0].kind === 'typeBidding' && A.compiledSpellEffects(card).length === 1) return {text,served:true,by:'decision'};
    // EDHREC cluster 539 — each listed player's vote or choice, asked in turn order (engine/polls.js).
    if (a.kind === 'spell' && A.solePoll?.(a) && A.compiledSpellEffects(card).length === 1) return { text, served: true, by: 'decision' };
    // EDHREC cluster 559 — each opponent chooses a creature they control, tap and goad (engine/splice.js).
    if (a.kind === 'spell' && A.soleEachOpponentTapGoad?.(a) && A.compiledSpellEffects(card).length === 1) return { text, served: true, by: 'decision' };
    // EDHREC cluster 420 — Ad Nauseam's repeat, asked a round at a time (engine/adNauseam.js).
    if (a.kind === 'spell' && (a.effects || []).length === 1 && a.effects[0].kind === 'adNauseam' && A.compiledSpellEffects(card).length === 1) return {text,served:true,by:'decision'};
    if (a.kind === 'spell' && A.soleSacrificeGain?.(A.compiledSpellEffects(card))) {
      return { text, served: true, by: 'decision' };
    }
    if (A.soleChoiceAtom?.(a) && (a.kind === 'triggered' || a.kind === 'activated')) return { text, served: true, by: 'choice' };
    // The roll and its outcome rows are ONE ability wearing several lines.
    if (table && (a.effects || []).some(e => e.kind === 'rollDice')) return { text, served: true, by: 'dice' };
    if (table && /^\d+(\s*[—–-]\s*\d+)?\s*\|/.test(a.raw || '')) return { text, served: true, by: 'dice' };
    // 0.7.19 — the INLINE dice family. The roll-and-consequence abilities are
    // already covered by the `decision` arms above (soleInlineDiceShape is one
    // of their answers); these two rows are the clauses NO compiled ability can
    // represent, so the module that executes each is asked directly.
    //
    //   * Barbarian Class level 1, a static dice REPLACEMENT that performRoll
    //     consults on every roll in the game;
    //   * Neverwinter Hydra's "As this creature enters, roll X d6", a CR 614.1c
    //     entry replacement enterBattlefield runs.
    if (engine.dice?.ownsDiceModifier?.(clauseCard(a))) return { text, served: true, by: 'dice' };
    if (engine.dice?.diceEntrySeed?.(clauseCard(a))) return { text, served: true, by: 'dice' };
    // EDHREC cluster 287 — Krark's Thumb, which performFlips consults on every flip.
    if (engine.coins?.ownsCoinModifier?.(clauseCard(a))) return { text, served: true, by: 'coins' };
    // 0.7.19 — the roll-two-choose SPELL is one ability wearing three
    // sentences, and it is served by the dice rung rather than by an emitter.
    if (A.soleRollTwoChoose?.(a)) return { text, served: true, by: 'dice' };
    // 0.7.20 ZG — the two SPELL decisions (any-target damage, target-player
    // draw-and-lose), the same shapes the card-level arm asks and the
    // resolution.js spell block serves. Only a SPELL clause: the trigger and
    // activated forms are `decision` rows above.
    if (a.kind === 'spell' && (A.soleTargetPlayerDrawLose?.(a) ||
        Number.isFinite(A.soleAnyTargetDamage?.(a)?.amount) ||
        (/^sacrificed/.test(A.soleAnyTargetDamage?.(a)?.fromCost || '') && additionalSacrifice(card, engine)))) {
      return { text, served: true, by: 'decision' };
    }
    if (A.soleModalClause?.(card) && a.kind === 'modal') return { text, served: true, by: 'modal' };
    // 0.7.19 — a HAND-activated ability whose effect is a tutor (typecycling:
    // "Basic landcycling {1}", "Plainscycling {2}"). It resolves by opening the
    // library-search request, so `emits` is false for it by construction and
    // the row would score dead while the mechanic works end to end.
    //
    // The predicate is literally the one resolution.js consults to decide the
    // same thing (`card.isAbility && card.ability` -> soleSearchSpec([ability])),
    // asked of the engine rather than re-derived here — the no-drift contract
    // this file's header is about.
    if (a.kind === 'activated' && a.activationZone === 'hand' && A.soleSearchSpec?.([a])) {
      return { text, served: true, by: 'search' };
    }
    // EDHREC — and the BATTLEFIELD-activated sole search (Expedition Map's
    // "{2}, {T}, Sacrifice this artifact: Search your library for a land card
    // …", Inventors' Fair): the same rung, the same predicate, asked for the
    // ability in any zone. The card-level measure asked activatableAbilities
    // all along; this row was scored dead while the search modal opened.
    // EDHREC cluster 174 — and a planeswalker's loyalty search (Liliana of the
    // Dark Realms' +1, Tezzeret, Cruel Captain's −3): the loyalty item is an
    // ability item, served by the same rung.
    if ((a.kind === 'activated' || a.kind === 'loyalty') && A.soleSearchSpec?.([a])) {
      return { text, served: true, by: 'search' };
    }
    if (a.kind === 'altCast' && a.bestowCost && A.bestowCostOf?.(card)) return { text, served: true, by: 'bestow' };
    // EDHREC cluster 58 — dash: the alternative cost the cast asks, the haste and the return the entry path owns.
    if (a.kind === 'altCast' && a.dashCost && A.dashCostOf?.(card)) return { text, served: true, by: 'dash' };
    if (/^retrace\b/i.test((a.raw || '').trim()) && A.graveyardCastOption?.(card)?.keyword === 'retrace') {
      return { text, served: true, by: 'retrace' };
    }
    // EDHREC cluster 554 — jump-start: the graveyard route the cast asks (engine abilities.js graveyardCastOptions).
    if (/^jump-start\.?$/i.test((a.raw || '').trim()) && A.graveyardCastOptions?.(card)?.some(o => o.keyword === 'jump-start')) {
      return { text, served: true, by: 'jump-start' };
    }
    if ((/^escape\s*[—-]/i.test((a.raw || '').trim()) || /^this creature escapes with \w+ \+1\/\+1 counters? on it\.?$/i.test((a.raw || '').trim())) && A.escapeCostOf?.(card)) {
      return { text, served: true, by: 'escape' };
    }
    if (/^rebound\b/i.test((a.raw || '').trim()) && engine.rebound?.reboundsOnResolution({ card, castFrom: 'hand' })) {
      return { text, served: true, by: 'rebound' };
    }
    // EDHREC cluster 553 — paradigm: the spell exiled as it resolves, and the
    // copy its controller may cast at each precombat main phase.
    if (/^paradigm\.?$/i.test((a.raw || '').trim()) && engine.paradigm?.hasParadigm(card)) return { text, served: true, by: 'paradigm' };
    // EDHREC cluster 561 — haunt, recover, epic (engine/haunt.js, engine/recover.js, engine/epic.js).
    if (/^haunt\b/i.test((a.raw || '').trim()) && engine.haunt?.hasHaunt(card)) return { text, served: true, by: 'haunt' };
    if (/^recover\s*[—-]/i.test((a.raw || '').trim()) && engine.recover?.hasRecover(card)) return { text, served: true, by: 'recover' };
    if (/^epic\b/i.test((a.raw || '').trim()) && engine.epic?.hasEpic(card)) return { text, served: true, by: 'epic' };
    if (isSpellCard(card) && a.kind === 'spell') {
      const compiled = A.compiledSpellEffects(card);
      if (compiled.length === 1 && (A.soleImpulseExile?.(compiled[0]) || A.soleSelfImpulse?.(compiled[0]))) {
        return { text, served: true, by: 'impulse' };
      }
      // EDHREC cluster 323 — Blazing Crescendo's pump, then its impulse.
      if (compiled.length === 2 && A.spellSelfImpulse?.(compiled)) return { text, served: true, by: 'impulse' };
      if (A.soleSearchSpec?.(compiled)) return { text, served: true, by: 'search' };
      if (A.soleReorderSpec?.(compiled)) return { text, served: true, by: 'reorder' };
      // 0.7.1 Q6b — the spell-side pay-gate, asked of the rung that serves it.
      if (compiled.length === 1 && A.solePayGateShape?.(compiled[0])) {
        return { text, served: true, by: 'decision' };
      }
      // 0.8.1 — the X-target session (Curse of the Swine), same reasoning as
      // the card-level arm.
      if (A.variableTargetSpec?.(card)) return { text, served: true, by: 'decision' };
      // EDHREC cluster 109 — the graveyard X session (Agadeem's Awakening).
      if (A.graveyardVariableSpec?.(card)) return { text, served: true, by: 'decision' };
      // EDHREC cluster 549 — the opponent's choice from their graveyard (Visions of Dread).
      if (A.soleGraveyardGift?.(compiled)) return { text, served: true, by: 'decision' };
      // EDHREC cluster 561 — Undying Flames' exile-and-damage body (engine/epic.js).
      if (compiled.length === 1 && compiled[0].kind === 'undyingFlamesDamage') return { text, served: true, by: 'epic' };
    }
    if ((a.effects || []).some(e => e.kind === 'unparsed')) return { text, served: false, by: null };
    // AUDIT FIX 3 — a compiled trigger with NO event behind it can never fire,
    // however well it emits. Seventeen of these were sitting in the shipped
    // decks counted as working, Prosper's Pact Boon among them: "whenever you
    // play a card from exile" is not an event this bus has. Asked of the BUS
    // (eventReachesCard) rather than re-derived from the trigger text, so the
    // catalog's own patterns decide it and the two cannot drift.
    if (a.kind === 'triggered' && engine.events?.triggerReachable &&
        !engine.events.triggerReachable(card, a)) {
      return { text, served: false, by: null };
    }
    // "Return X target cards …", X paid in the ability's cost (Shigeki's channel; engine/graveyardXReturn.js).
    if (a.kind === 'activated' && a.effects?.length === 1 && a.effects[0].kind === 'returnXCards') return { text, served: true, by: 'decision' };
    // The mana alone is not the line: "Spend this mana only to foretell …".
    if (a.kind === 'mana' && !engine.abilities.manaLineSpendServed(a.raw)) return { text, served: false, by: null };
    if (emits(a)) return { text, served: true, by: 'emits' };
    return { text, served: false, by: null };
  };
  // EDHREC cluster 146 — "If this is the second time this ability has
  // resolved this turn, …": served only when every way it can resolve is.
  const rows = abilities.map((a, i) => {
    const variants = A.nthResolutionVariants?.(a) || A.conditionBranchVariants?.(a);
    if (!variants) return rowOf(a, i);
    const each = variants.map(v => rowOf(v, i)), dead = each.find(r => !r.served);
    return dead ? { ...each[0], served: false, by: dead.by } : { ...each[0], by: a.nthResolution ? 'nth resolution' : 'monarch branch' };
  }).concat(extras);
  // The survey past the fixed top 1,000 clusters dead rows by mechanism, and
  // the 70-character `text` cuts the clause it needs to read.
  abilities.forEach((a, i) => { rows[i].full = a.raw || a.effectText || ''; });

  const cast = rowsAsCast(card, abilities, rows, engine);
  if (cast !== rows) return { total: cast.length, served: cast.filter(r => r.served).length, rows: cast, wholeCard: false };

  return {
    total: rows.length,
    served: rows.filter(r => r.served).length,
    rows,
    wholeCard: !!wholeCardRung
  };
};

// A parsed back face is unreachable until the game can choose or transform to it.
// Include its text and access path in the denominator rather than silently
// treating the front as the entire physical card.
export const classifyPerAbility = (card, engine) => {
  const front=classifyFaceAbilities(card,engine);
  if(!card.cardFaces?.length)return front;
  const rows=[...front.rows];
  // EDHREC cluster 136 — a transforming card's back face is reached through
  // a front activated or triggered ability that transforms it (anywhere in its
  // effects, inside "if you do" and conditionals too), and only when that
  // ability's own row is served: a transform beside an unread clause, or
  // behind an unread activation condition, reaches nothing.
  // EDHREC cluster 541 — or an Aura's return as its back face when its creature dies (Journey to Eternity).
  // EDHREC cluster 545 — or craft's return, transformed, of the card its cost exiled.
  // EDHREC cluster 547 — or its own delayed return with its back face up
  // (Loyal Cathar's death, Biolume Egg's sacrifice).
  // …or its exile at end of combat and return (Conqueror's Galleon).
  // …or the delayed return its own fight sets up for the turn (Golden Guardian).
  // EDHREC cluster 548 — or at the beginning of the next upkeep (Archangel Avacyn).
  // …or returned from the graveyard with its back face up (Garland, Knight of Cornelia).
  const transformsSelf=e=>e?.kind==='transformSelf'||e?.kind==='transformSelfNextUpkeep'||(e?.kind==='returnSelfFromGraveyard'&&e.transformed)||(['returnDepartedSelf','exileReturnSelf','returnSubjectNextEndStep','exileReturnSelfEndCombat'].includes(e?.kind)&&e.transformed)||(e?.kind==='fight'&&e.diesReturnTransformed)||e?.kind==='returnSelfTransformedAttached'||e?.kind==='returnHostThenSelfTransformed'||e?.kind==='craft'||
    (['ifYouDo','conditional'].includes(e?.kind)&&(e.then||[]).some(transformsSelf));
  const fronts=abilitiesOf(card,engine);
  // EDHREC cluster 547 — or a spell that puts itself onto the battlefield
  // transformed when cast from a graveyard (Esper Origins), where a served
  // row of the card casts it from there (its flashback).
  const graveyardTurnover=fronts.some((a,k)=>a.kind==='spell'&&(a.effects||[]).some(e=>e?.kind==='graveyardCastTurnover')&&front.rows[k]?.served)&&
    fronts.some((a,k)=>a.keyword==='flashback'&&front.rows[k]?.served);
  // EDHREC cluster 222 — or cast from the graveyard as the back face (disturb).
  // EDHREC cluster 546 — or a mode of a front triggered ability (Henrika Domnathi's "Transform Henrika.").
  // EDHREC cluster 548 — a loyalty ability transforms its planeswalker too
  // (Arlinn Kord's 0), and so does the Nth resolution of a trigger in a turn
  // (Sephiroth, Fabled SOLDIER's fourth), which the trigger's own row measures.
  const reachesBack=!!engine.transform?.canTransform(card)&&(graveyardTurnover||fronts.some((a,k)=>
    ['activated','triggered','loyalty'].includes(a.kind)&&([...(a.effects||[]),...(a.nthResolution||[]).flatMap(n=>n.effects||[])].some(transformsSelf)||(a.modes||[]).some(mode=>(mode.effects||[]).some(transformsSelf)))&&front.rows[k]?.served)||!!engine.disturb?.disturbCostText?.(card)||
    // EDHREC cluster 260 — or cast from the hand converted (More Than Meets the Eye).
    !!engine.convert?.mtmteCostOf?.(card)||
    // EDHREC cluster 534 — or turned over as day becomes night (daybound).
    !!engine.dayNight?.dayboundCard?.(card)||
    // EDHREC cluster 544 — or cast transformed when the Siege is defeated
    // (CR 310.11b): a battle with a printed defense is attacked and damaged
    // down to it (engine/battles.js).
    (!!engine.battles?.isSiege?.(card)&&engine.battles.printedDefense(card)>0));
  // EDHREC cluster 546 — a flip card's other half (CR 710) is reached through
  // a served front ability that flips it — a state trigger, a rider behind a
  // count, "you may flip it" — or returns it flipped as it dies (Homura).
  const flipsSelf=e=>e?.kind==='flipSelf'||(e?.kind==='returnDepartedSelf'&&e.flipped)||(['ifYouDo','conditional'].includes(e?.kind)&&(e.then||[]).some(flipsSelf));
  const reachesFlip=!!engine.transform?.canFlip?.(card)&&fronts.some((a,k)=>['activated','triggered'].includes(a.kind)&&(a.effects||[]).some(flipsSelf)&&front.rows[k]?.served);
  for(const [i,face] of card.cardFaces.entries()){
    if(i===0)continue;
    // EDHREC cluster 129 — a land face is reached by playing it only on a
    // modal double-faced card: landFaceForPlay hands back the WHOLE card for
    // any other card whose front is a land, which credited a Town's Adventure
    // (and Westvale Abbey's back) with the front land's rows.
    const landFace=engine.modalFaces?.landFaceForPlay(card,i);
    const land=card.layout==='modal_dfc'&&landFace?.modalFaceIndex===i?landFace:null;
    const transformed=reachesBack?engine.transform.transformFace(card,i):null;
    // EDHREC cluster 113 — an aftermath half is reached by casting it from the
    // graveyard (engine/splitFaces.js); its rows are measured as that face.
    const aftermath=engine.splitFaces?.aftermathFaceIndex?.(card)===i?engine.splitFaces.splitFaceCard(card,i):null;
    // EDHREC cluster 114 — either half of a split card without aftermath is cast from the hand by choice.
    const half=!aftermath&&engine.splitFaces?.castableHalves?.(card,'hand').includes(i)?engine.splitFaces.splitFaceCard(card,i):null;
    // EDHREC cluster 129 — an adventurer's Adventure and a modal double-faced
    // card's nonland face are cast from the hand by choice (engine/castFaces.js).
    const castable=engine.castFaces?.castableFaces?.(card,'hand')||[];
    const adventure=card.layout==='adventure'&&engine.castFaces.adventureFaceIndex(card)===i&&castable.includes(i)?engine.castFaces.faceForCast(card,i):null;
    const modalFace=card.layout==='modal_dfc'&&!land&&castable.includes(i)?engine.castFaces.faceForCast(card,i):null;
    // EDHREC cluster 380 — a prepare card's spell, cast as a copy while the
    // creature is prepared: reached when a served front row prepares it.
    const prepared=i===1&&engine.prepare?.isPrepareCard?.(card)&&fronts.some((a,k)=>front.rows[k]?.served&&(a.entersPrepared||
      // EDHREC cluster 546 — or watches a creature whose combat damage prepares it (Stensian Sanguinist).
      [...(a.effects||[]),...(a.effects||[]).flatMap(e=>e.then||[])].some(e=>e?.kind==='becomePrepared'||e?.kind==='prepareOnCombatHit')))?engine.prepare.preparedSpellCopy(card,'player'):null;
    const flipped=i===1&&reachesFlip?engine.transform.flipFace(card):null;
    const access=!!(land||transformed||aftermath||half||adventure||modalFace||prepared||flipped);
    rows.push({text:`[${face.name}] Play or reach this face`,served:access,by:land?'modalLand':transformed?'transform':aftermath?'aftermath':half?'splitHalf':adventure?'adventure':modalFace?'modalFace':prepared?'prepared':flipped?'flip':null,face:face.name});
    const other={...card,...face,name:face.name,cardFaces:undefined,layout:undefined};
    const measured=classifyFaceAbilities(land||transformed||aftermath||half||adventure||modalFace||prepared||flipped||other,engine);
    rows.push(...measured.rows.map(row=>({...row,text:`[${face.name}] ${row.text}`,face:face.name,
      served:access&&row.served,by:access?row.by:null})));
  }
  return {total:rows.length,served:rows.filter(r=>r.served).length,rows,wholeCard:front.wholeCard&&rows.every(r=>r.served)};
};

const analyseCards = (label, rawCards, engine, { ordered = false, cardCount = null, missing = [] } = {}) => {
  const stats = {
    deckName: label,
    cardCount: cardCount ?? rawCards.length,
    uniqueResolved: rawCards.length,
    missing,
    ordered,
    buckets: Object.fromEntries(BUCKETS.map(([k]) => [k, []])),
    rows: [],
    shapes: new Map(),
    // 0.6.2 G6 — the per-ABILITY measure, alongside the per-card one.
    abilityTotal: 0,
    abilityServed: 0,
    halfWorking: [],
    perCard: [],
    deadRows: []
  };

  rawCards.forEach((raw, index) => {
    const card = toEngineCard(raw, index);
    const { bucket, blockers = [] } = classify(card, engine);
    stats.buckets[bucket].push(card.name);
    stats.rows.push({ rank: index + 1, name: card.name, bucket, land: isLand(card) });

    const per = classifyPerAbility(card, engine);
    stats.abilityTotal += per.total;
    stats.abilityServed += per.served;
    stats.perCard.push({
      name: card.name,
      // 0.9.0 W0 0C — the card-level verdict beside the per-ability one, so
      // coverage-diff.mjs can name a per-CARD regression: the JSON otherwise
      // carries bucket COUNTS only, and a count cannot say which card moved.
      bucket,
      served: per.served,
      total: per.total,
      by: per.rows.map(r => r.served ? (r.by || 'served') : `DEAD:${r.by || '-'}`)
    });
    per.rows.filter(r => !r.served).forEach(r => stats.deadRows.push({ rank: index + 1, name: card.name,
      typeLine: card.typeLine, text: r.full || r.text, face: r.face || null }));
    // The actionable list: cards the per-card number calls executable while
    // part of them is dead. This is the roadmap the old metric could not show.
    if (per.total > 1 && per.served > 0 && per.served < per.total) {
      stats.halfWorking.push({
        name: card.name,
        served: per.served,
        total: per.total,
        dead: per.rows.filter(r => !r.served).map(r => r.text)
      });
    }
    blockers.forEach(text => {
      const shape = shapeOf(text);
      if (!shape) return;
      if (!stats.shapes.has(shape)) stats.shapes.set(shape, { count: 0, examples: new Set() });
      const row = stats.shapes.get(shape);
      row.count += 1;
      if (row.examples.size < 3) row.examples.add(`${card.name}: "${text}"`);
    });
  });
  return stats;
};

const analyse = async (deck, engine) => {
  const { found, missing } = await fetchCards(deck.cards.map(c => c.name));
  return analyseCards(deck.name, [...found.values()], engine, {
    cardCount: deck.cards.reduce((n, c) => n + c.count, 0),
    missing
  });
};

// ---------------------------------------------------------------------------
// Render
// ---------------------------------------------------------------------------

const bar = (n, total, width = 28) => {
  const filled = total === 0 ? 0 : Math.round((n / total) * width);
  return '█'.repeat(filled) + '░'.repeat(width - filled);
};
const pct = (n, total) => total === 0 ? '0.0%' : `${((n / total) * 100).toFixed(1)}%`;

const render = (all) => {
  const L = [];
  const say = (s = '') => L.push(s);

  say('═'.repeat(72));
  say('  ChuckleMagic coverage — what does the engine actually EXECUTE?');
  say('═'.repeat(72));
  say('  Executable = a rung produces a deterministic result with no LLM.');
  say('  Everything else works only with a model configured, and does');
  say('  nothing at all in Practice Mode.');

  all.forEach(s => {
    const total = s.uniqueResolved;
    const execCount = BUCKETS.filter(([, , ok]) => ok)
      .reduce((n, [k]) => n + s.buckets[k].length, 0);

    say();
    say(`── ${s.deckName} ${'─'.repeat(Math.max(0, 66 - s.deckName.length))}`);
    say(`   ${s.cardCount} cards · ${total} unique resolved` +
        (s.missing.length ? ` · ${s.missing.length} NOT FOUND on Scryfall` : ''));
    say();
    say(`   CARDS           ${bar(execCount, total)}  ${execCount}/${total} (${pct(execCount, total)})`);
    // 0.6.2 G6 — the honest number. A card counts once even when half of it is
    // dead; an ability counts once per ability. Steer by THIS one.
    say(`   ABILITIES       ${bar(s.abilityServed, s.abilityTotal)}  ${s.abilityServed}/${s.abilityTotal} (${pct(s.abilityServed, s.abilityTotal)})`);
    say();
    BUCKETS.forEach(([key, label, ok]) => {
      const n = s.buckets[key].length;
      if (n === 0) return;
      say(`     ${ok ? '✓' : '·'} ${String(n).padStart(3)}  ${label}`);
    });

    // The headline number for 0.3.3.
    const spellTotal = s.buckets.spellExecutes.length + s.buckets.spellParsedNoEmit.length +
      s.buckets.spellRefused.length;
    if (spellTotal > 0) {
      say();
      say(`   Instants & sorceries outside the registry: ${spellTotal}`);
      say(`     executing now: ${s.buckets.spellExecutes.length} · ` +
          `parse-no-emit: ${s.buckets.spellParsedNoEmit.length} · ` +
          `refused: ${s.buckets.spellRefused.length}`);
      const listed = [...s.buckets.spellParsedNoEmit, ...s.buckets.spellRefused];
      if (listed.length) say(`     not executing: ${listed.join(', ')}`);
    }

    // Play-rate corpus: a single percentage is misleading here, because the
    // most-played cards in Commander are overwhelmingly lands and mana rocks —
    // 86 of the top 200 — and those are the easiest things the engine does.
    // The bands show whether failures cluster at the popular end, and the
    // non-land line is the number worth steering by.
    if (s.ordered) {
      const band = (lo, hi) => {
        const seg = s.rows.filter(r => r.rank >= lo && r.rank <= hi);
        if (seg.length === 0) return null;
        const ok = seg.filter(r => EXECUTABLE.has(r.bucket)).length;
        return `   rank ${String(lo).padStart(4)}–${String(hi).padStart(4)}  ${bar(ok, seg.length, 20)}  ${ok}/${seg.length} (${pct(ok, seg.length)})`;
      };
      say();
      say('   BY PLAY RANK — are the failures at the popular end?');
      [[1, 50], [51, 100], [101, 200], [201, 500], [501, 1000]]
        .map(([lo, hi]) => band(lo, Math.min(hi, s.rows.length)))
        .filter(Boolean)
        .forEach(l => say(l));

      const nonLand = s.rows.filter(r => !r.land);
      const okNL = nonLand.filter(r => EXECUTABLE.has(r.bucket)).length;
      say();
      say(`   NON-LAND ONLY   ${bar(okNL, nonLand.length)}  ${okNL}/${nonLand.length} (${pct(okNL, nonLand.length)})`);
      say(`   ${s.rows.length - nonLand.length} of ${s.rows.length} are lands — steer by the non-land number.`);

      const failing = nonLand.filter(r => !EXECUTABLE.has(r.bucket));
      if (failing.length) {
        say();
        say(`   MOST-PLAYED CARDS THAT DO NOT WORK (${failing.length}) — the roadmap, in play order:`);
        failing.slice(0, 30).forEach(r => say(`     #${String(r.rank).padStart(4)}  ${r.name.padEnd(32)} ${r.bucket}`));
        if (failing.length > 30) say(`     … and ${failing.length - 30} more`);
      }
    }

    // The list the per-card number could not produce: cards it calls
    // executable while part of them does nothing. This is the roadmap.
    if (s.halfWorking.length > 0) {
      say();
      say(`   HALF-WORKING (${s.halfWorking.length}) — counted as executable, partly dead:`);
      s.halfWorking
        .sort((a, b) => (a.served / a.total) - (b.served / b.total))
        .slice(0, 12)
        .forEach(h => {
          say(`     ${String(`${h.served}/${h.total}`).padStart(5)}  ${h.name}`);
          h.dead.slice(0, 2).forEach(d => say(`            dead: ${d}`));
        });
      if (s.halfWorking.length > 12) say(`     … and ${s.halfWorking.length - 12} more`);
    }

    if (!s.ordered && s.buckets.silent.length) {
      say();
      say(`   ⚠ ${s.buckets.silent.length} card(s) with no rung at all: ${s.buckets.silent.join(', ')}`);
    }
  });

  const combined = new Map();
  all.forEach(s => s.shapes.forEach((row, shape) => {
    if (!combined.has(shape)) combined.set(shape, { count: 0, examples: new Set() });
    const c = combined.get(shape);
    c.count += row.count;
    row.examples.forEach(e => { if (c.examples.size < 3) c.examples.add(e); });
  }));

  say();
  say('═'.repeat(72));
  say('  WHAT IS BLOCKING THE NON-EXECUTABLE CARDS');
  say('═'.repeat(72));
  [...combined.entries()].sort((a, b) => b[1].count - a[1].count).slice(0, 20).forEach(([shape, row], i) => {
    say();
    say(`${String(i + 1).padStart(2)}. ×${row.count}  "${shape}…"`);
    [...row.examples].forEach(e => say(`       ${e}`));
  });

  say();
  return L.join('\n');
};

const toJson = (all) => JSON.stringify(all.map(s => {
  const nonLand = s.rows.filter(r => !r.land);
  return {
    deck: s.deckName,
    uniqueResolved: s.uniqueResolved,
    executable: BUCKETS.filter(([, , ok]) => ok).reduce((n, [k]) => n + s.buckets[k].length, 0),
    buckets: Object.fromEntries(Object.entries(s.buckets).map(([k, v]) => [k, v.length])),
    // 0.6.2 G6 — the per-ABILITY measure. `executable` above counts CARDS with
    // any working rung; this counts the abilities themselves, and the gap
    // between them is what the old number was hiding.
    abilityTotal: s.abilityTotal,
    abilityServed: s.abilityServed,
    // 0.7.0 P1 — the per-CARD ability fraction, so a milestone that changes
    // this measure can enumerate every card it moved instead of asserting a
    // net total. P1 narrowed three card-level verdicts to per-clause ones and
    // its pass condition is that both directions are listed card by card;
    // without this the only visible number is the net, which is exactly how a
    // milestone hides an over-count under a restoration.
    perCard: s.perCard,
    halfWorking: s.halfWorking,
    spellsNotExecuting: [...s.buckets.spellParsedNoEmit, ...s.buckets.spellRefused],
    ...(s.ordered ? {
      nonLandExecutable: nonLand.filter(r => EXECUTABLE.has(r.bucket)).length,
      nonLandTotal: nonLand.length,
      topFailures: nonLand.filter(r => !EXECUTABLE.has(r.bucket))
        .map(r => ({ rank: r.rank, name: r.name, bucket: r.bucket }))
    } : {})
  };
}), null, 2);

// ---------------------------------------------------------------------------

const main = async () => {
  const args = process.argv.slice(2);
  const takeFlag = (flag) => {
    const i = args.indexOf(flag);
    if (i === -1) return null;
    const val = args[i + 1];
    args.splice(i, 2);
    return val;
  };
  const mdOut = takeFlag('--md');
  const jsonOut = takeFlag('--json');
  // Every unserved row with its FULL clause text, for clustering a survey by
  // mechanism (the main JSON keeps its shape for coverage-diff.mjs).
  const deadOut = takeFlag('--dead-rows');
  const usePresets = args.includes('--presets');
  if (usePresets) args.splice(args.indexOf('--presets'), 1);
  const merge = args.includes('--merge');
  if (merge) args.splice(args.indexOf('--merge'), 1);
  const topN = takeFlag('--top');
  // 0.6.2 audit — inspect ONE card's per-ability breakdown. Written for the
  // audit of the ability measure itself: the only way to tell a real gap from
  // a rung the measure has not been taught is to look at the card.
  const inspect = takeFlag('--abilities');

  if (args.length === 0 && !usePresets && !topN && !inspect) {
    console.error('usage: node scripts/coverage-report.mjs <deck.txt | moxfield-url> [deck2] [--md out.md] [--json out.json]');
    console.error('       node scripts/coverage-report.mjs --presets     # the decks shipped in this repo');
    console.error('       node scripts/coverage-report.mjs --abilities "Vrondiss, Rage of Ancients"   # one card, ability by ability');
    console.error('       node scripts/coverage-report.mjs --top 200     # the most-played Commander cards (EDHREC rank)');
    console.error('       node scripts/coverage-report.mjs deck-playtest.txt --merge   # pool several decks into ONE deduplicated corpus');
    process.exit(1);
  }

  const engine = await loadEngine();
  { const ability = engine.commanderPermission?.partnerAbility;
    if (ability) partnerLine = (text) => !/\n/.test(String(text || '')) && ['partner', 'group', 'companion'].includes(ability({ rulesText: String(text || '') })?.kind); }
  { const lines = engine.deckLines;
    if (lines) inertDeckLine = (text) => /\n/.test(String(text || '')) ? null : lines.companionLine(text) ? 'companion' : lines.draftOnlyLine(text) ? 'draft' : null; }

  if (inspect) {
    const { found, missing } = await fetchCards([inspect]);
    if (missing.length > 0) {
      console.error(`no such card: ${inspect}`);
      await engine.close();
      process.exit(1);
    }
    const card = toEngineCard([...found.values()][0], 0);
    const per = classifyPerAbility(card, engine);
    const cardLevel = classify(card, engine);
    console.log(`\n  ${card.name}  —  ${card.typeLine}`);
    console.log(`  card bucket: ${cardLevel.bucket} (${cardLevel.executable ? 'executable' : 'not executable'})`);
    console.log(`  abilities:   ${per.served}/${per.total}${per.wholeCard ? '  (whole card claimed by a rung)' : ''}\n`);
    per.rows.forEach(r => console.log(`   ${r.served ? '✓' : '✗'} ${(r.by || '—').padEnd(12)} ${r.text}`));
    console.log();
    await engine.close();
    return;
  }

  const results = [];

  // --top scores a play-rate corpus rather than a deck: the N most-played
  // Commander cards, most-played first. This is the release-scoping
  // instrument — four decks, two of them personal, is an idiosyncratic sample
  // and it under-reported what was worth building next.
  if (topN) {
    // Past the fixed top 1,000 (cached as its own ranking and never busted by
    // a wider run: the cache is keyed per N) the survey toward arbitrary
    // decklists reads further down the list.
    const n = Math.max(1, Math.min(5000, parseInt(topN, 10) || 200));
    process.stderr.write(`fetching the EDHREC top ${n} …\n`);
    const cards = await fetchTopCommanderCards(n);
    results.push(analyseCards(`EDHREC top ${n} (most-played first)`, cards, engine, { ordered: true }));
  }

  // --presets scores the repo's own decks. CI uses this because the personal
  // playtest lists are gitignored, so it has nothing else to measure.
  let decks = usePresets ? await loadPresetDecks(engine) : [];
  for (const spec of args) {
    process.stderr.write(`loading ${spec} …\n`);
    // A file may hold several blank-line-separated decks (deck-playtest.txt) — each
    // scores separately unless --merge pools them.
    decks.push(...await loadDecks(spec));
  }

  // --merge (0.6.0 E0): union the decks into ONE deduplicated corpus. This is
  // what makes a pooled percentage meaningful — scored separately, a card in
  // four decks counts four times and the number describes nothing.
  if (merge && decks.length > 1) {
    const seen = new Map();
    decks.forEach(d => d.cards.forEach(c => {
      const key = c.name.toLowerCase();
      if (!seen.has(key)) seen.set(key, { count: 1, name: c.name });
    }));
    decks = [{
      name: `merged: ${decks.length} decks (${[...new Set(args)].join(', ') || 'presets'})`,
      cards: [...seen.values()]
    }];
  }

  for (const deck of decks) results.push(await analyse(deck, engine));
  await engine.close();

  const text = render(results);
  console.log(text);
  if (mdOut) {
    await writeFile(mdOut, '```\n' + text + '\n```\n', 'utf8');
    process.stderr.write(`wrote ${mdOut}\n`);
  }
  if (jsonOut) {
    await writeFile(jsonOut, toJson(results), 'utf8');
    process.stderr.write(`wrote ${jsonOut}\n`);
  }
  if (deadOut) {
    await writeFile(deadOut, JSON.stringify(results.map(s => ({ deck: s.deckName, deadRows: s.deadRows })), null, 1), 'utf8');
    process.stderr.write(`wrote ${deadOut}\n`);
  }
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(err => {
    console.error(`\ncoverage-report failed: ${err.message}\n`);
    process.exit(1);
  });
}
