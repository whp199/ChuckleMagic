// Boards for the block-choice tests: one built by hand, one drawn at random
// from a seed, and the referee both use. The referee is the game itself —
// `applyBlockPlan`, the real damage step in its two halves with state-based
// actions between them, and `lossReasonOf` — so a test here never trusts the
// arithmetic of the choice it is testing.
import { applyBlockPlan, blockPlanProblem, blockingContext } from '../../../engine/blockRequirements';
import { beginChosenBlocks } from '../../../engine/blockChoices';
import { lossReasonOf } from '../../../engine/elimination';
import { resolveCombatDamage } from '../../combatResolve';

export const randomFrom = (seed) => () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// The keywords a printed card carries beside its text, from the lines that are nothing but one.
const keywordsOf = (text) => text.split('\n').filter(line => /^(?:[A-Z][a-z]+(?: strike)?(?: \d+)?|Protection from \w+)$/.test(line)).map(line => line.replace(/ (?:\d+|from .*)$/, ''));

/** creature('Bear', '2/2', { text: 'Flying', cmc: 2, … }) */
export const creature = (name, pt, { text = '', cmc = 2, colors = '', ...over } = {}) => {
  const [power, toughness] = pt.split('/');
  return {
    instanceId: name.toLowerCase().replace(/\W+/g, '_'), name, typeLine: 'Creature — Soldier', manaCost: colors.replace(/./g, '{$&}'), cmc, power, toughness,
    rulesText: text, keywords: keywordsOf(text),
    counters: {}, tapped: false, summoningSickness: false, isToken: false, ...over
  };
};
export const token = (name, pt = '1/1', over = {}) => creature(name, pt, { cmc: 0, isToken: true, ...over });

/** A table in the declare blockers step: `attackers` swing at `seat`, which has `blockers` and `life`. */
export const attackOn = ({ attackers, blockers, life = 40, seat = 'ai', ...over }) => {
  const order = over.turnOrder || ['player', 'ai'], zones = {};
  for (const s of order) Object.assign(zones, { [`${s}Battlefield`]: [], [`${s}Hand`]: [], [`${s}Library`]: [], [`${s}Graveyard`]: [], [`${s}Exile`]: [], [`${s}ManaPool`]: {}, [`${s}Life`]: 40 });
  return {
    turnOrder: order, seats: Object.fromEntries(order.map(s => [s, { kind: s === 'player' ? 'human' : 'ai' }])),
    stack: [], logHistory: [], turnNumber: 5, currentPhase: 'declareBlockers', activePlayer: 'player', priorityPlayer: 'player', attackersDeclared: true,
    playerCounters: {}, commanderDamage: {}, ...zones,
    playerBattlefield: attackers.map(c => ({ attacking: true, attackingPlayer: seat, tapped: true, blockedBy: [], ...c, owner: 'player' })),
    [`${seat}Battlefield`]: blockers.map(c => ({ ...c, owner: seat })), [`${seat}Life`]: life, ...over
  };
};

/** The seat's own declaration, through the door the app uses: [{ blockerId, attackerId }]. */
export const declared = (state, seat = 'ai') => beginChosenBlocks(state, seat)[`${seat}Battlefield`]
  .filter(c => c.blocking).map(c => ({ blockerId: c.instanceId, attackerId: c.blocking }));

/** Play the combat out with these blocks: { dead, life, state }. */
export const playOut = (state, plan, seat = 'ai') => {
  const s = applyBlockPlan(state, seat, plan);
  const marks = [...s.playerBattlefield, ...s[`${seat}Battlefield`]].filter(c => c.damageMarked > 0)
    .map(c => ({ instanceId: c.instanceId, total: c.damageMarked, deathtouch: false }));
  let result = resolveCombatDamage(s, { separateSteps: true, priorMarked: marks });
  let after = result.steps[0].state, dead = lossReasonOf(after, seat);
  if (!dead && result.next) {
    result = resolveCombatDamage(after, result.next);
    after = result.steps[0].state; dead = lossReasonOf(after, seat);
  }
  return { dead: !!dead, life: after[`${seat}Life`], state: after };
};

/** Every set of blocks, one by one, until a legal one keeps the seat alive. */
export const survivorByForce = (state, seat = 'ai') => {
  const { blockers, attackers, legal } = blockingContext(state, seat);
  const choices = blockers.map(b => [null, ...attackers.filter(a => legal(b, a)).map(a => a.instanceId)]);
  const walk = (i, plan) => {
    if (i === blockers.length) return !playOut(state, plan, seat).dead && !blockPlanProblem(state, seat, plan) ? plan : null;
    for (const attackerId of choices[i]) {
      const found = walk(i + 1, attackerId ? [...plan, { blockerId: blockers[i].instanceId, attackerId }] : plan);
      if (found) return found;
    }
    return null;
  };
  return walk(0, []);
};

const LINES = ['Flying', 'Reach', 'Shadow', 'Fear', 'Intimidate', 'Menace', 'Trample', 'First strike', 'Double strike', 'Deathtouch', 'Lifelink',
  'Indestructible', 'Infect', 'Skulk', 'Swampwalk', 'Wither', 'Toxic 2', 'Protection from black', "This creature can't be blocked.", "This creature can't block.",
  "This creature can't block alone.", 'This creature must be blocked if able.', 'All creatures able to block this creature do so.',
  "This creature can't be blocked except by three or more creatures.", "This creature can't be blocked by more than one creature."];
const LURE = 22, ONE_BLOCKER = 24;

/** Up to `most` attackers and blockers, with 0–3 of the lines above each. `requirements: false` leaves out the lure and "must be blocked". */
export const randomBoard = (seed, { attackers = 4, blockers = 4, least = 1, busy = 0.5, requirements = true } = {}) => {
  const r = randomFrom(seed), n = (m) => Math.floor(r() * m);
  const make = (side, i) => {
    const picked = [];
    while (r() < busy && picked.length < 3) {
      const line = n(LINES.length);
      // Asking everyone to block a creature only one may block is a puzzle of
      // its own, not this one.
      if (picked.includes(line) || (picked.includes(LURE) && line === ONE_BLOCKER) || (picked.includes(ONE_BLOCKER) && line === LURE)) continue;
      if (!requirements && (line === 21 || line === LURE)) continue;
      picked.push(line);
    }
    const isToken = r() < 0.3;
    const card = creature(`${side} ${i}`, `${n(6)}/${1 + n(6)}`, { text: picked.map(l => LINES[l]).join('\n'), cmc: isToken ? 0 : 1 + n(6), colors: 'WUBRG'[n(5)], isToken });
    if (r() < 0.15) card.typeLine = 'Artifact Creature — Golem';
    if (r() < 0.15) card.counters = { '+1/+1': 1 + n(2) };
    return card;
  };
  const count = (most) => least + n(most - least + 1);
  const theirs = Array.from({ length: count(attackers) }, (_, i) => make('attacker', i));
  const ours = Array.from({ length: count(blockers) }, (_, i) => make('blocker', i)).map(c => r() < 0.1 && Number(c.toughness) > 1 ? { ...c, damageMarked: 1 } : c);
  const commander = r() < 0.3;
  if (commander) theirs[0].isCommander = true;
  if (r() < 0.3) ours.push({ instanceId: 'swamp', name: 'Swamp', typeLine: 'Basic Land — Swamp', rulesText: '{T}: Add {B}.', keywords: [], counters: {}, tapped: true });
  const power = theirs.reduce((sum, c) => sum + Number(c.power), 0);
  const life = Math.max(1, r() < 0.7 ? Math.ceil(power * (0.3 + r() * 0.8)) : 1 + n(40));
  return attackOn({ attackers: theirs, blockers: ours, life,
    playerCounters: r() < 0.3 ? { ai: { poison: 1 + n(8) } } : {},
    commanderDamage: commander && r() < 0.6 ? { ai: { [theirs[0].instanceId]: n(21) } } : {} });
};
