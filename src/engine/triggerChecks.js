// The enforcing half of engine/triggerReading.js: does the event that just
// happened meet every word the grammar took? One entry here for each test and
// condition the grammar can produce; unenforcedParts (asked by the tests)
// names any that has none. Asked as the event happens and never again at resolution: a
// trigger condition decides whether the ability triggers, and only an
// intervening "if" is looked at a second time (CR 603.2, 603.4). A fact the
// caller did not hand over (a probe with no table) refuses nothing.
import { dealtDamageThisTurn, hasDealtDamage } from './damageLedger';
import { cardHasName } from './cardNames';
import { cardColors } from './colors';
import { creatureTypeNames } from './creatureTypeEffects';
import { goadersOf } from './goad';
import { isModified } from './modified';
import { isCombatStep, isFirstUpkeep, isMainPhase, turnOrdinal } from './phases';
import { spellManaValue } from './delayedMana';
import { playerCountersOf } from './playerCounters';
import { currentPlayerMetrics } from './playerMetrics';
import { effectiveTypeLine } from './replacements';
import { isSaddled } from './saddle';
import { allOf, findPermanent, liveSeats, opponentsOf, seatOfPermanent, zoneKey } from './seats';
import { ownerOf } from './ownership';
import { computeStatics, effectiveStats, staticsFor, underItsName } from './statics';
import { readTriggerPhrase } from './triggerReading';
import { getStats, hasKeywordWithStatics, normalizeCounters } from '../services/rules';

const OUTLAWS = ['assassin', 'mercenary', 'pirate', 'rogue', 'warlock'];
const PERMANENT_LINE = /\b(?:artifact|battle|creature|enchantment|land|planeswalker)\b/i;
const COLOR_NAMES = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };
const lower = v => String(v ?? '').toLowerCase();
const inRange = (n, { min = null, max = null, among = null }) => Number.isFinite(n) && (min === null || n >= min) && (max === null || n <= max) && (!among || among.includes(n));

/** What every test may ask: the listener, its controller, the table as it is and (for a departure) as it was. */
const envOf = (card, eventType, ctx, ability) => {
  const state = ctx.state || null;
  const before = ctx.before || state;
  // The host may have died in the same combat its trigger speaks of (CR 603.10a).
  const host = ability?.scope === 'host' && card?.attachedTo && state ? findPermanent(state, card.attachedTo) || findPermanent(before, card.attachedTo) : null;
  let statics;
  return { card, self: host?.card || card, you: host?.seat || ctx.controller, state, before, eventType, ability,
    fact: key => ctx[key] ?? ctx.payload?.[key], actor: ctx.subjectController ?? null, subject: ctx.subjectUntold ? null : ctx.subject || null,
    get statics() { return statics === undefined ? (statics = before ? computeStatics(before) : null) : statics; } };
};

const lineOf = (o, env) => env.aim ? effectiveTypeLine(o, env.statics) || '' : o.castFaceDown || o.faceDown ? 'Creature' : ['cast', 'discard', 'spellCopied'].includes(env.eventType) ? o.typeLine || '' : o.lastKnownTypeLine || effectiveTypeLine(o, env.statics) || '';
const onTable = (state, o) => !!state && allOf(state, 'Battlefield').some(c => c.instanceId === o.instanceId);
const statOf = (o, stat, env) => {
  // A target is asked as it is now, with every counter and static ability.
  if (env.aim) return stat === 'mana value' ? spellManaValue({ ...o, xValue: 0 }) : o.power == null && o.toughness == null ? NaN : getStats(o, staticsFor(env.statics || new Map(), o))[stat];
  if (stat === 'mana value') return env.eventType === 'cast' || env.eventType === 'spellCopied' ? spellManaValue({ ...o, xValue: o.xValue ?? 0 }) : Number(o.cmc ?? o.manaValue ?? 0);
  const known = stat === 'power' ? o.combatPower ?? o.lastKnownPower : o.lastKnownToughness;
  if (known != null) return Number(known);
  if (o.power == null && o.toughness == null) return NaN;
  return env.eventType !== 'cast' && onTable(env.before, o) ? effectiveStats(env.before, o)[stat] : Number(o[stat]);
};
const attachedTo = (o, env, wanted) => !env.before || allOf(env.before, 'Battlefield').some(a => a.attachedTo === o.instanceId && !a.phasedOut && wanted(a));
const isAuraCard = a => /\baura\b/i.test(a.typeLine || ''), isEquipmentCard = a => /\bequipment\b/i.test(a.typeLine || '');
const stackItemOf = (env, id) => (env.state?.stack || []).find(i => i.instanceId === id);
const targetIdsOf = item => [...new Set([item?.targetCardId, ...(item?.targetCardIds || [])].filter(Boolean))];

/** One entry per test the grammar can put on an object. */
const TESTS = {
  any: () => true,
  permanent: (t, o, env) => PERMANENT_LINE.test(lineOf(o, env)) || !lineOf(o, env),
  token: (t, o, env) => !!o.isToken || (!!env.aim && /^token\b/i.test(o.typeLine || '')),
  commander: (t, o) => !!o.isCommander,
  type: (t, o, env) => new RegExp(`\\b${t.v}\\b`, 'i').test(lineOf(o, env)),
  sub: (t, o, env) => {
    if (o.faceDown || o.castFaceDown) return false;
    return creatureTypeNames(o, env.statics).some(n => lower(n) === t.v) || new RegExp(`(?:^|\\s)${t.v}(?:$|\\s)`, 'i').test(lineOf(o, env).split(/\s[—–-]\s|—/)[1] || '');
  },
  super: (t, o, env) => new RegExp(`\\b${t.v}\\b`, 'i').test(lineOf(o, env)),
  color: (t, o, env) => {
    const colors = cardColors(o, env.statics);
    return t.v === 'colorless' ? colors.size === 0 : t.v === 'multicolored' ? colors.size > 1 : t.v === 'monocolored' ? colors.size === 1 : colors.has(t.v);
  },
  historic: (t, o, env) => /\b(?:legendary|artifact|saga)\b/i.test(lineOf(o, env)),
  outlaw: (t, o, env) => creatureTypeNames(o, env.statics).some(n => OUTLAWS.includes(lower(n))),
  modified: (t, o, env) => !env.before || isModified(env.before, o, env.actor),
  enchanted: (t, o, env) => attachedTo(o, env, isAuraCard),
  equipped: (t, o, env) => attachedTo(o, env, isEquipmentCard),
  enchantedByYou: (t, o, env) => attachedTo(o, env, a => isAuraCard(a) && seatOfPermanent(env.before, a.instanceId) === env.you),
  atMostCount: (t, o, env) => !env.state || statOf(o, t.stat, env) <= allOf(env.state, 'Battlefield').filter(c => !c.phasedOut &&
    matchesAny(t.alts, c, { ...env, sideOf: x => seatOfPermanent(env.state, x.instanceId) })).length,
  total: (t, o, env) => inRange(statOf(o, 'power', env) + statOf(o, 'toughness', env), t),
  blocked: (t, o) => !!o.attacking && (o.blockedBy || []).length > 0,
  host: (t, o, env) => { const on = env.before && o.attachedTo ? findPermanent(env.before, o.attachedTo) : null; return !env.before || !!on && matchesAny(t.alts, on.card, { ...env, actor: on.seat }); },
  is: (t, o, env) => matchesAny(t.alts, o, env),
  // Any activated ability it has now, a mana ability included (CR 602.1, 605.1a).
  tapAbility: (t, o, env) => /\bbasic\b.*\bland\b/i.test(lineOf(o, env)) || !staticsFor(env.statics, o).losesAbilities &&
    [o.rulesText, ...(staticsFor(env.statics, o).manaGrants || [])].some(text => /(?:^|[\n"])[^\n":]*\{T\}[^\n":]*:/.test(String(text || ''))),
  size: (t, o, env) => statOf(o, 'power', env) === t.power && statOf(o, 'toughness', env) === t.toughness,
  'face-down': (t, o) => !!(o.faceDown && o.faceDownFront) || !!o.castFaceDown,
  'double-faced': (t, o) => ['transform', 'modal_dfc', 'meld'].includes(o.layout) || (o.cardFaces || []).length > 1 && !['split', 'adventure', 'flip'].includes(o.layout),
  goaded: (t, o, env) => env.fact('wasGoaded') === true || !env.before || goadersOf(env.before, o, env.statics).length > 0,
  suspected: (t, o) => !!o.suspected,
  kicked: (t, o) => !!o.isKicked,
  named: (t, o, env) => cardHasName(env.state ? underItsName(env.state)(o) : o, t.v || String(env.self?.name || '').split(' // ')[0]),
  dealtDamage: (t, o, env) => !env.state || Number(o.damageMarked) > 0 || (env.state.creatureDamageThisTurn || []).some(r => r.targetId === o.instanceId && r.targetEnteredAt === (o.enteredAt ?? null)),
  controllerHas: (t, o, env) => { const seat = env.state && seatOfPermanent(env.state, o.instanceId); return !seat || (env.state[zoneKey(seat, 'Battlefield')] || []).some(c => !c.phasedOut && matchesAny(t.alts, c, { ...env, actor: seat, sideOf: null })); },
  damageDealer: (t, o, env) => !env.state || hasDealtDamage(env.state, o, t.v === 'you' ? env.you : null),
  attachment: (t, o, env) => !env.before || allOf(env.before, 'Battlefield').some(a => a.attachedTo === o.instanceId && !a.phasedOut && matchesAny(t.alts, a, { ...env, sideOf: c => seatOfPermanent(env.before, c.instanceId) })),
  renowned: (t, o) => !!o.renowned,
  saddled: (t, o, env) => !env.state || isSaddled(env.state, o),
  attacking: (t, o) => !!o.attacking,
  blocking: (t, o) => !!o.blocking,
  tapped: (t, o) => !!o.tapped,
  untapped: (t, o) => !o.tapped,
  anyOf: (t, o, env) => t.of.some(one => holds(one, o, env)),
  other: (t, o, env) => o.instanceId !== env.self?.instanceId,
  control: (t, o, env) => {
    const side = env.sideOf ? env.sideOf(o) : env.actor;
    if (!side || !env.you) return true;
    return t.v === 'you' ? side === env.you : t.v === 'actor' ? !env.actor || side === env.actor : t.v === 'enchantedPlayer' ? side === env.card.attachedToPlayer : side !== env.you;
  },
  own: (t, o, env) => {
    if (env.aim && !env.you) return true;
    const owner = ownerOf(o, env.actor);
    return t.v === 'notController' ? owner !== env.actor : t.v === 'you' ? owner === env.you : owner !== env.you;
  },
  // The X chosen for it, once it is (CR 601.2b, 601.2c); asked before that, any.
  numberX: (t, o, env) => !env.card?.xChosen || inRange(statOf(o, t.stat, env), t.or === 'less' ? { max: Number(env.card.xValue) || 0 }
    : t.or === 'greater' ? { min: Number(env.card.xValue) || 0 } : { min: Number(env.card.xValue) || 0, max: Number(env.card.xValue) || 0 }),
  number: (t, o, env) => inRange(statOf(o, t.stat, env), t),
  parity: (t, o, env) => { const n = statOf(o, 'mana value', env); return Number.isFinite(n) && n % 2 === (t.v === 'odd' ? 1 : 0); },
  base: (t, o, env) => ['power', 'toughness'].every(stat => { const key = stat === 'power' ? 'basePower' : 'baseToughness'; return Number(staticsFor(env.statics, o)[key] ?? o[key] ?? o[stat]) === t[stat]; }),
  compare: (t, o, env) => {
    const power = statOf(o, 'power', env), toughness = statOf(o, 'toughness', env);
    if (t.v === 'powerOverBase') return power > Number(staticsFor(env.statics, o).basePower ?? o.basePower ?? o.power);
    return t.v === 'toughnessOverPower' ? toughness > power : power === toughness;
  },
  chosenNumber: (t, o, env) => {
    const live = env.state ? findPermanent(env.state, env.card?.instanceId)?.card : null, n = Number((live || env.card)?.chosenNumber);
    return Number.isFinite(n) && t.stats.some(stat => statOf(o, stat, env) === n);
  },
  manaValueIsCounters: (t, o, env) => statOf(o, 'mana value', env) === (Number(normalizeCounters(env.self)[t.v]) || 0),
  manaValueOverExperience: (t, o, env) => statOf(o, 'mana value', env) > (playerCountersOf(env.state, env.you).experience || 0),
  manaValueBelowSelfPower: (t, o, env) => statOf(o, 'mana value', env) < (env.state ? effectiveStats(env.state, env.self).power : Number(env.self?.power)),
  besideSelfPower: (t, o, env) => beside(statOf(o, t.stat, env), env.state ? effectiveStats(env.state, env.self).power : Number(env.self?.power), t),
  withinCounters: (t, o, env) => statOf(o, t.stat, env) <= (Number(normalizeCounters(env.self)[t.v]) || 0),
  besideLife: (t, o, env) => !env.state || !env.you || beside(statOf(o, t.stat, env), lifeOf(env.state, env.you), { ...t, or: true }),
  extremePower: (t, o, env) => !env.state || allOf(env.state, 'Battlefield').every(c => c.phasedOut || !/\bcreature\b/i.test(lineOf(c, env)) ||
    beside(statOf(o, 'power', env), statOf(c, 'power', env), { v: t.v === 'greatest' ? 'greater' : 'less', or: true })),
  costSymbol: (t, o) => new RegExp(`\\{[^}]*${t.v}[^}]*\\}`, 'i').test(o.manaCost || ''),
  adventure: (t, o) => o.layout === 'adventure' || (o.cardFaces || []).some(f => /\badventure\b/i.test(f?.typeLine || '')),
  chosenName: (t, o, env) => cardHasName(o, env.card?.chosenCardName),
  nameInGraveyard: (t, o, env) => !env.state || (env.state[zoneKey(t.v === 'you' ? env.you : env.actor, 'Graveyard')] || []).some(c => c.instanceId !== o.instanceId && c.name === o.name),
  counter: (t, o) => { const counters = normalizeCounters(o); return (t.v ? Number(counters[t.v]) || 0 : Object.values(counters).reduce((n, v) => n + (Number(v) || 0), 0)) >= t.min; },
  keyword: (t, o, env) => hasKeywordWithStatics(o, t.v, env.statics) || Number(normalizeCounters(o)[t.v]) > 0,
  chosenType: (t, o, env) => {
    const chosen = lower(env.card?.chosenType);
    return !!chosen && (lineOf(o, env).toLowerCase().split(/\W+/).includes(chosen) || creatureTypeNames(o, env.statics).some(n => lower(n) === chosen));
  },
  chosenColor: (t, o, env) => { const chosen = lower(env.card?.chosenColor); return !!chosen && cardColors(o, env.statics).has(COLOR_NAMES[chosen.toUpperCase()] || chosen); },
  sharesType: (t, o, env) => { const mine = creatureTypeNames(env.self, env.statics); return creatureTypeNames(o, env.statics).some(n => mine.includes(n)); },
  dealtDamageBy: (t, o, env) => {
    if (!env.state) return true;
    const source = t.v === 'self' ? env.self : findPermanent(env.before, env.card?.attachedTo)?.card;
    return !!source && dealtDamageThisTurn(env.state, source, o);
  },
  enteredThisTurn: (t, o, env) => !env.state || o.enteredTurn === turnOrdinal(env.state),
  blockingSelf: (t, o, env) => !!o.blocking && o.blocking === env.self?.instanceId,
  // The targets the spell on the stack was announced with (CR 601.2c).
  targets: (t, o, env) => {
    if (!env.state) return true;
    const item = stackItemOf(env, env.fact('stackInstanceId')) || (env.state.stack || []).find(i => i.card?.instanceId === o.instanceId);
    const ids = targetIdsOf(item);
    if (!ids.length || (t.only && ids.length !== 1)) return false;
    if (t.self) return ids.includes(env.self?.instanceId);
    if (!t.alts) return true;
    if (t.player && ids.some(id => t.player === 'you' ? id === env.you : opponentsOf(env.state, env.you).includes(id))) return true;
    const table = { ...env, eventType: 'target', sideOf: c => seatOfPermanent(env.state, c.instanceId) };
    return ids.map(id => findPermanent(env.state, id)?.card).filter(Boolean).some(c => matchesAny(t.alts, c, table));
  }
};
const beside = (mine, other, { v, or }) => (or && mine === other) || (v === 'greater' ? mine > other : mine < other);
const holds = (test, o, env) => { const ok = !!TESTS[test.t](test, o, env); return test.not ? !ok : ok; };
const matchesAny = (alts, o, env) => alts.some(tests => tests.every(t => holds(t, o, env)));

const boardOf = (env, who) => (who === 'opponent' ? opponentsOf(env.state, env.you) : [env.you]).map(seat => ({ seat, cards: (env.state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut) }));
const lifeOf = (state, seat) => Number(state[zoneKey(seat, 'Life')]) || 0;
const mostLife = (state, seat) => liveSeats(state).every(other => lifeOf(state, other) <= lifeOf(state, seat));
const attackedIsPlayer = env => !env.subject?.attackingWalkerId && env.fact('targetKind') !== 'permanent' && (env.fact('targetKind') ?? 'player') === 'player';
const attackedLine = env => env.fact('targetTypeLine') || (env.subject?.attackingWalkerId && env.state ? effectiveTypeLine(findPermanent(env.state, env.subject.attackingWalkerId)?.card || {}, env.statics) : '') || '';
const recipientHolds = (v, env) => {
  const seat = env.fact('defender') ?? null, player = attackedIsPlayer(env);
  if (v === 'self') return env.eventType === 'damageDealt' ? env.fact('damagedId') === undefined || env.fact('damagedId') === env.self?.instanceId : true;
  if (v === 'playerOrPlaneswalker') return player || /\bplaneswalker\b/i.test(attackedLine(env));
  if (v === 'playerOrBattle') return player || /\bbattle\b/i.test(attackedLine(env));
  if (v === 'yours') return (!seat || seat === env.you) && !/\bbattle\b/i.test(attackedLine(env));
  if (!player) return false;
  if (!seat || v === 'player') return true;
  if (v === 'you') return seat === env.you;
  if (v === 'opponent') return seat !== env.you;
  if (v === 'enchanted') return seat === env.card?.attachedToPlayer;
  if (!env.state) return true;
  if (v === 'monarch') return env.state.monarch === seat;
  if (v === 'mostLife') return mostLife(env.state, seat);
  return currentPlayerMetrics(env.state, seat).lands > currentPlayerMetrics(env.state, env.you).lands;
};
// How often this turn already: the ledgers count the event that just happened.
const firstThisTurn = env => {
  if (env.eventType === 'cardsDiscarded') return !env.state || (Number(env.state.discardsThisTurn?.[env.actor]) || 0) - (Number(env.fact('count')) || 0) <= 0;
  if (env.eventType === 'attack') return env.fact('firstAttackThisTurn') !== false;
  const ledger = env.eventType === 'lifeGained' ? ['lifeGainedThisTurn', 'lifeGained'] : env.eventType === 'lifeLost' ? ['lifeLostThisTurn', 'lifeLost'] : null;
  if (!ledger || !env.state) return true;
  return (Number(env.state[ledger[0]]?.[env.actor]) || 0) - (Number(env.fact(ledger[1])) || 0) <= 0;
};
const spellOrdinal = (alts, env) => {
  const plain = alts.every(tests => tests.every(t => t.t === 'any')), tally = env.state?.spellsCastThisTurn?.[env.actor];
  if (plain) return env.fact('castOrdinal') ?? tally?.all ?? null;
  return Array.isArray(tally?.cards) ? tally.cards.filter(c => matchesAny(alts, c, env)).length : null;
};
const selfIs = {
  attacking: o => !!o.attacking, blocking: o => !!o.blocking, tapped: o => !!o.tapped, untapped: o => !o.tapped,
  monstrous: o => !!o.monstrous, renowned: o => !!o.renowned, saddled: (o, env) => isSaddled(env.state, o), enchanted: (o, env) => attachedTo(o, env, isAuraCard), equipped: (o, env) => attachedTo(o, env, isEquipmentCard)
};
const liveSelf = env => (env.state && findPermanent(env.state, env.self?.instanceId)?.card) || env.self;

const cameFrom = (c, from, env) => {
  const zone = lower(from?.zone);
  if (c.not) return zone !== c.not;
  return zone === c.zone && (c.own === undefined || !from?.seat || !env.you || (from.seat === env.you) === c.own);
};

/** One entry per condition the grammar can put on an event. */
const CONDITIONS = {
  turn: (c, env) => { const active = env.state?.activePlayer;
    return !active || !env.you || c.v === 'any' || (c.v === 'actor' ? !env.actor || active === env.actor : c.v === 'you' ? active === env.you : active !== env.you); },
  combat: (c, env) => !env.state?.currentPhase || isCombatStep(env.state.currentPhase),
  mainPhase: (c, env) => !env.state?.currentPhase || env.state.activePlayer === env.you && isMainPhase(env.state.currentPhase),
  firstUpkeep: (c, env) => isFirstUpkeep(env.state),
  alone: (c, env) => env.fact('attackingAlone') !== false,
  // The latch is the ability's own once-a-turn stamp (settleTrigger puts it there).
  firstTime: (c, env) => c.latch ? !!env.ability?.oncePerTurn : firstThisTurn(env),
  all: (c, env) => c.of.every(one => conditionHolds(one, env)),
  anyOf: (c, env) => c.of.some(one => conditionHolds(one, env)),
  selfIs: (c, env) => !env.state || !!selfIs[c.v](liveSelf(env), env),
  selfCounters: (c, env) => (Number(normalizeCounters(liveSelf(env))[c.v]) || 0) >= c.min,
  selfOnBattlefield: (c, env) => !env.state || !!findPermanent(env.state, env.card?.instanceId),
  selfInGraveyard: (c, env) => !env.state || (env.state[zoneKey(env.you, 'Graveyard')] || []).some(o => o.instanceId === env.card?.instanceId),
  graveyardTypes: (c, env) => !env.state || new Set((env.state[zoneKey(env.you, 'Graveyard')] || []).flatMap(o => lower(o.typeLine).match(/\b(?:artifact|battle|creature|enchantment|instant|kindred|land|planeswalker|sorcery)\b/g) || [])).size >= c.min,
  graveyardCards: (c, env) => !env.state || (env.state[zoneKey(env.you, 'Graveyard')] || []).length >= c.min,
  hand: (c, env) => !env.state || inRange((env.state[zoneKey(env.you, 'Hand')] || []).length, c),
  life: (c, env) => !env.state || inRange(lifeOf(env.state, env.you), c),
  mostLife: (c, env) => !env.state || mostLife(env.state, env.you),
  monarch: (c, env) => !env.state || env.state.monarch === env.you,
  totalStat: (c, env) => !env.state || boardOf(env)[0].cards.filter(o => /\bcreature\b/i.test(effectiveTypeLine(o, env.statics)))
    .reduce((n, o) => n + (Number(effectiveStats(env.state, o)[c.stat]) || 0), 0) >= c.min,
  differentPowers: (c, env) => !env.state || new Set(boardOf(env)[0].cards.filter(o => /\bcreature\b/i.test(effectiveTypeLine(o, env.statics)))
    .map(o => Number(effectiveStats(env.state, o).power) || 0)).size >= c.min,
  defenderMoreLands: (c, env) => { const seat = env.fact('defender'); return !env.state || !!seat && currentPlayerMetrics(env.state, seat).lands > currentPlayerMetrics(env.state, env.you).lands; },
  youDefend: (c, env) => !env.fact('defender') || env.fact('defender') === env.you,
  permanentLeft: (c, env) => !env.state || !!env.state.permanentLeftThisTurn?.[env.you],
  controls: (c, env) => !env.state || boardOf(env, c.who).some(({ seat, cards }) => {
    const table = { ...env, eventType: 'board', actor: seat, before: env.state, sideOf: () => seat };
    return inRange(cards.filter(o => matchesAny(c.alts, o, table)).length, c);
  }),
  subjectIs: (c, env) => !env.subject || (c.v === 'legendary' ? TESTS.super({ v: 'legendary' }, env.subject, env) : !!env.subject.tapped === (c.v === 'tapped')),
  subjectNumber: (c, env) => !env.subject || holds(c.test, env.subject, env),
  side: (c, env) => !env.actor || !env.you || (c.v === 'you') === (env.actor === env.you),
  owner: (c, env) => !env.subject || !env.you || (c.v === 'you') === (ownerOf(env.subject, env.actor) === env.you),
  // A batch says of each entrant where it was (batchOf asks them one by one).
  from: (c, env) => env.eventType === 'enteredBatch' ||
    cameFrom(c, env.eventType === 'cast' ? { zone: env.fact('castFrom') ?? 'hand', seat: env.subject ? ownerOf(env.subject, env.actor) : null } : env.fact('from'), env),
  notPlayed: (c, env) => env.eventType === 'enteredBatch' || !env.fact('from')?.played,
  target: (c, env) => recipientHolds(c.v, env),
  attackedPlayer: (c, env) => recipientHolds(c.v, env),
  targetObject: (c, env) => {
    if (env.eventType !== 'damageDealt' || env.fact('targetKind') === 'player') return env.eventType === 'attack' ? !!env.subject?.attackingWalkerId && matchesAny(c.alts, { typeLine: attackedLine(env) }, { ...env, sideOf: () => env.fact('defender') }) : false;
    const hit = env.before && env.fact('damagedId') ? findPermanent(env.before, env.fact('damagedId')) || findPermanent(env.state, env.fact('damagedId')) : null;
    return hit ? matchesAny(c.alts, hit.card, { ...env, eventType: 'target', sideOf: () => env.fact('defender') ?? hit.seat }) : matchesAny(c.alts.map(a => a.filter(t => t.t === 'type')), { typeLine: attackedLine(env) }, env);
  },
  // The attackers a player declared, by the facts the declaration kept of each.
  attackers: (c, env) => {
    const facts = env.fact('attacks');
    if (!Array.isArray(facts)) return true;
    return facts.map(a => env.state && findPermanent(env.state, a.cardId)).filter(Boolean).filter(hit => matchesAny(c.alts, hit.card, { ...env, eventType: 'attack', sideOf: () => hit.seat })).length >= c.min;
  },
  attackersWithSelf: (c, env) => {
    const facts = env.fact('attacks');
    if (!Array.isArray(facts)) return true;
    const cards = facts.map(a => env.state && findPermanent(env.state, a.cardId)).filter(Boolean);
    return cards.some(hit => hit.card.instanceId === env.self?.instanceId) &&
      cards.filter(hit => hit.card.instanceId !== env.self?.instanceId && matchesAny(c.alts, hit.card, { ...env, eventType: 'attack', sideOf: () => hit.seat })).length >= c.min;
  },
  milled: (c, env) => !Array.isArray(env.fact('milledCards')) || env.fact('milledCards').some(o => matchesAny(c.alts, o, { ...env, eventType: 'discard' })),
  firstOfSource: (c, env) => env.fact('firstForSource') !== false,
  damageIsToughness: (c, env) => {
    const hit = env.before && env.fact('damagedId') ? findPermanent(env.before, env.fact('damagedId')) : null;
    return !!hit && Number(env.fact('damageToRecipient') ?? env.fact('damage')) === effectiveStats(env.before, hit.card).toughness;
  },
  metSelf: (c, env) => !env.subject || env.subject.instanceId === env.self?.instanceId,
  blocksSelf: (c, env) => env.fact('attackerId') === undefined || env.fact('attackerId') === env.self?.instanceId,
  blocked: (c, env) => { const hit = env.state && findPermanent(env.state, env.fact('attackerId')); return !hit || matchesAny(c.alts, hit.card, { ...env, eventType: 'target', sideOf: () => hit.seat }); },
  // The creatures on the other side of a block: the one this event pairs it with, or any of them.
  met: (c, env) => !env.subject || matchesAny(c.alts, env.subject, env),
  metMany: (c, env) => {
    if (!env.state) return true;
    const ids = env.eventType === 'block' ? [env.fact('attackerId')] : env.subject?.blockedBy || [];
    return ids.map(id => findPermanent(env.state, id?.instanceId || id)).filter(Boolean).some(hit => matchesAny(c.alts, hit.card, { ...env, sideOf: () => hit.seat }));
  },
  damage: (c, env) => (c.combat === undefined || env.eventType !== 'damageDealt' && env.eventType !== 'damageReceived' || env.fact('isCombat') === undefined || env.fact('isCombat') === c.combat) &&
    (!c.min || !(Number(env.fact('damage')) < c.min)),
  departedTo: (c, env) => lower(env.fact('departureZone')) === c.v,
  notDead: (c, env) => lower(env.fact('departureZone')) !== 'graveyard',
  targetedBySpell: (c, env) => {
    if (env.fact('isSpell') === false) return false;
    if (!c.alts || !env.state) return true;
    const item = stackItemOf(env, env.fact('stackItemId'));
    return !!item?.card && matchesAny(c.alts, item.card, { ...env, eventType: 'cast', actor: item.controller });
  },
  sourceSide: (c, env) => env.fact('sourceSide') == null || (c.v === 'you') === (env.fact('sourceSide') === env.you),
  castSelf: (c, env) => !env.subject || env.subject.instanceId === env.self?.instanceId,
  spell: (c, env) => !env.subject || matchesAny(c.alts, env.subject, env),
  nthSpell: (c, env) => { const n = spellOrdinal(c.alts, env); return n === null || (c.after ? n > c.after : n === c.n); },
  nthDraw: (c, env) => env.fact('drawIndex') === undefined || env.fact('drawIndex') === c.n,
  object: (c, env) => !env.subject || matchesAny(c.alts, env.subject, env),
  objectHost: (c, env) => !env.subject || !!env.card?.attachedTo && env.subject.instanceId === env.card.attachedTo,
  placed: (c, env) => (env.fact('amount') === undefined || Number(env.fact('amount')) > 0) && (!c.v || env.fact('counterType') === undefined || lower(env.fact('counterType')) === c.v),
  looked: (c, env) => env.fact('mode') === undefined || c.v.includes(env.fact('mode')),
  onBattlefield: (c, env) => (env.fact('sourceZone') ?? 'battlefield') === 'battlefield',
  loyaltyAbility: (c, env) => env.fact('loyalty') === true,
  // What went together: the cards of one discard, the permanents of one sacrifice.
  discarded: (c, env) => !Array.isArray(env.fact('cards')) || env.fact('cards').filter(o => matchesAny(c.alts, o, { ...env, eventType: 'discard' })).length >= c.min,
  sacrificed: (c, env) => !Array.isArray(env.fact('left')) || env.fact('left').filter(o => o.sacrificed && matchesAny(c.alts, { ...o, instanceId: o.cardId }, env)).length >= c.min,
  objectSelf: (c, env) => !env.subject || env.subject.instanceId === env.self?.instanceId,
  damagedPlayer: (c, env) => (env.fact('targetKind') ?? 'player') === 'player' && env.fact('firstOfRecipients') !== false
};
const conditionHolds = (c, env) => !!CONDITIONS[c.c](c, env);

const seatIs = (who, seat, env) => !seat || !env.you || who === 'any' || (who === 'you' ? seat === env.you : who === 'enchanted' ? seat === env.card?.attachedToPlayer :
  who === 'chosen' ? seat === env.card?.chosenPlayer : who === 'monarch' ? !env.state || env.state.monarch === seat :
  who === 'hostController' ? !env.state || !env.card?.attachedTo || findPermanent(env.state, env.card.attachedTo)?.seat === seat : seat !== env.you);
/** Everything a batch event names, when it names more than its subject. */
const batchItems = env => env.eventType === 'combatDamageBatch' || env.eventType === 'combatDamageBatchAll' ? env.fact('attackers') : env.eventType === 'tokenEnters' ? env.fact('tokens') :
  env.eventType === 'enteredBatch' ? env.fact('entered') : env.eventType === 'leftBatch' ? env.fact('left') : null;
const batchOf = (verb, env) => {
  const items = batchItems(env);
  if (!Array.isArray(items)) return null;
  // An entrant or a departure is told by its record; an entrant is on the table too.
  const here = env.eventType === 'enteredBatch' && env.state;
  const zones = env.eventType === 'enteredBatch' ? verb.conds.filter(c => c.c === 'from' || c.c === 'notPlayed') : [];
  return items.filter(item => zones.every(c => c.c === 'from' ? cameFrom(c, item.from, env) : !item.from?.played))
    .filter(item => env.eventType !== 'leftBatch' || (verb.events.includes('dies') ? item.died : !item.died || !verb.conds.some(c => c.c === 'notDead')))
    .map(item => item.cardId ? (here && findPermanent(env.state, item.cardId)?.card) || { ...item, instanceId: item.cardId } : item);
};
const subjectHolds = (s, verb, env) => {
  if (s.step) return seatIs(s.step, env.actor, env);
  if (s.player && verb.conds.some(c => c.c === 'placed')) return s.player === 'any' || (!!env.fact('by') && seatIs(s.player, env.fact('by'), env));
  if (s.player) return seatIs(s.player, verb.conds.some(c => c.c === 'damagedPlayer') ? env.fact('defender') : env.actor, env);
  const batch = batchOf(verb, env);
  if (Array.isArray(batch)) return !s.alts || batch.filter(o => s.self && o.instanceId === env.self?.instanceId || matchesAny(s.alts, o, env)).length >= (s.min || 1);
  if (!env.subject) return true;
  if (verb.pair) {
    // Whose block this is about: the creature the pair's other member met.
    const met = env.fact(env.eventType === 'block' ? 'attackerId' : 'blockerId'), hit = env.state && met ? findPermanent(env.state, met) : null;
    return !!hit && ((s.self && met === env.self?.instanceId) || (s.host && met === env.card?.attachedTo) || (!!s.alts && matchesAny(s.alts, hit.card, { ...env, actor: hit.seat })));
  }
  if (s.self && env.subject.instanceId === env.self?.instanceId) return true;
  if (s.is && !matchesAny(s.is, env.subject, env)) return false;
  if (s.host && !!env.card?.attachedTo && env.subject.instanceId === env.card.attachedTo) return true;
  if (!s.alts || !matchesAny(s.alts, env.subject, env)) return false;
  // "One or more Goblins you control attack" is one trigger for the whole
  // declaration: the first of them that qualifies speaks for the rest.
  const declared = s.min && env.eventType === 'attack' && env.state ? env.fact('declaredIds') : null;
  if (!declared) return true;
  const named = declared.map(id => findPermanent(env.state, id)?.card).filter(o => o && matchesAny(s.alts, o, env));
  return named.length >= s.min && named[0].instanceId === env.subject.instanceId;
};

/** Does the event meet a fully read phrase? True for one this grammar does not read. */
export const triggerReadingHolds = (ability, card, eventType, ctx = {}) => {
  const reading = readTriggerPhrase(ability.trigger, card);
  if (reading.unread) return true;
  // A departure told by where it went is a death when that was a graveyard (CR 700.4).
  const died = eventType === 'leavesBattlefield' && lower(ctx.departureZone ?? ctx.payload?.departureZone) === 'graveyard';
  const heard = reading.clauses.flatMap(clause => clause.verbs.filter(v => v.events.includes(eventType) || died && v.events.includes('dies')).map(verb => ({ clause, verb })));
  if (!heard.length) return true;
  const env = envOf(card, eventType, ctx, ability);
  return heard.some(({ clause, verb }) => subjectHolds(clause.subject, verb, env) && verb.conds.every(c => conditionHolds(c, env)) && clause.conds.every(c => conditionHolds(c, env)));
};

/** Does a condition readIfCondition read hold now, for `ctx.sourceCard` and its controller? */
export const readConditionHolds = (condition, ctx) => !!ctx.state && conditionHolds(condition, envOf(ctx.sourceCard, 'if', ctx, null));

/** Every test and condition of a reading that nothing here enforces (none, or the grammar outran the checks). */
export const unenforcedParts = reading => {
  const out = [];
  const tests = alts => (alts || []).flat().forEach(t => { if (!TESTS[t.t]) out.push(t.t); if (t.of) tests([t.of]); if (t.alts) tests(t.alts); });
  const cond = c => { if (!CONDITIONS[c.c]) out.push(c.c); (c.of || []).forEach(cond); tests(c.alts); };
  for (const { subject, verbs, conds } of reading.clauses) { tests(subject.alts); [...conds, ...verbs.flatMap(v => v.conds)].forEach(cond); }
  return out;
};

/** Is this permanent what the words of readObjectWords ask for? Whose it is stays with the caller. */
export const objectWordsHold = (alts, o, { state = null, statics } = {}) => matchesAny(alts, o, { card: null, self: null, you: null, state, before: state, eventType: 'target', actor: null, subject: o,
  fact: () => undefined, get statics() { return statics || (state ? computeStatics(state) : null); } });

/**
 * Is this object what a printed target asks for (readTargetPhrase)? `you` is
 * the player choosing it, `source` the spell or permanent whose target it is;
 * whose object it is stays with the caller's own side check when `you` is not
 * known.
 */
export const targetReadingHolds = (reading, o, { state = null, statics, you = null, source = null } = {}) => {
  let map = statics instanceof Map || typeof statics?.get === 'function' ? statics : undefined;
  const seat = state && o?.instanceId ? seatOfPermanent(state, o.instanceId) : null;
  you ??= (state && source?.instanceId && seatOfPermanent(state, source.instanceId)) || null;
  return matchesAny(reading.alts, o, { card: source, self: source, you, state, before: state, aim: true, eventType: 'target', actor: seat, subject: o, fact: () => undefined,
    get statics() { return map === undefined ? (map = state ? computeStatics(state) : null) : map; } });
};
