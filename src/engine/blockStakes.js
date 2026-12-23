// What the built-in block choice needs from the table beyond the creatures
// themselves: everything that can end the seat's game in this combat, and
// everything that binds its blocks. Read once per declaration and spread into
// `assignAiBlocks`' arguments by both callers (Tabletop's declare-blockers
// handler and blockChoices.js), so the two cannot weigh different things.
//
// Each figure comes from the module that enforces it — the damage step's own
// replacements, the life ledger's doublers and floors, the requirement
// counter — and nothing here reads a hand, a library or the stack.
import { compileAbilities } from './abilities';
import { blockTaxFor, blockPaymentFor } from './blockCosts';
import { blockRequirementsFor } from './blockRequirements';
import { blockRoomFor } from './combatLimits';
import { isBattle } from './battles';
import { lifeGainBlockers, replaceLifeGain, replaceLifeLoss, floorDamageLoss } from './lifeGain';
import { playerCountersOf } from './playerCounters';
import { isLifeLocked } from './playerProtection';
import { grantedPoisonousValues } from './poisonous';
import { grantedRampageValues } from './rampage';
import { collectReplacements } from './replacements';
import { findPermanent, zoneKey } from './seats';
import { computeStatics } from './statics';
import { gameResultPrevented } from './winLossPrevention';

const WHEN_BLOCKS = /^whenever this creature blocks(?: a creature| or becomes blocked)?$/i;
const WHEN_BLOCKED = /^whenever this creature (?:blocks or )?becomes blocked$/i;
// Reading a card's abilities costs far more than the rest of the choice put
// together, so only a card whose text could matter here is read.
const MAY_CHANGE_SIZE = /\bbushido\b|\bflanking\b|\brampage\b|\bpoisonous\b|\bblocks\b|\bbecomes blocked\b/i;
const NONE = Object.freeze({ power: 0, toughness: 0 });

/**
 * The size a creature gains by blocking or being blocked, before any damage:
 * bushido, rampage, flanking, and the plain "Whenever this creature becomes
 * blocked, it gets +N/+N until end of turn". Without it a bushido creature
 * looks like an even trade and is not one. `poisonous` is what one hit on a
 * player adds. Null for the great majority, which have none of these.
 */
export const blockPumpsOf = (card, statics) => {
  const out = { blocks: NONE, blocked: NONE, perExtraBlocker: 0, flanking: 0, poisonous: 0 };
  const text = [card.rulesText, ...(card.keywords || []), ...(card.mergedCards || []).map(c => c.rulesText)].join('\n');
  for (const ability of MAY_CHANGE_SIZE.test(text) ? compileAbilities(card, statics) : []) {
    if (ability.kind !== 'triggered' || ability.optional || ability.interveningIf || ability.costs?.length) continue;
    const when = String(ability.trigger || '');
    if (ability.keyword === 'flanking') { out.flanking += 1; continue; }
    for (const effect of ability.effects || []) {
      if (ability.keyword === 'poisonous') out.poisonous += Number(effect.amount) || 0;
      else if (effect.kind === 'rampagePump') out.perExtraBlocker += Number(effect.amount) || 0;
      else if (effect.kind === 'selfPump' && Number.isFinite(effect.power) && Number.isFinite(effect.toughness)) {
        for (const [side, pattern] of [['blocks', WHEN_BLOCKS], ['blocked', WHEN_BLOCKED]]) if (pattern.test(when)) out[side] = {
          power: out[side].power + effect.power, toughness: out[side].toughness + effect.toughness,
          keywords: [...(out[side].keywords || []), ...(effect.keywords || [])]
        };
      }
    }
  }
  for (const n of grantedRampageValues(card, statics)) out.perExtraBlocker += n;
  for (const n of grantedPoisonousValues(card, statics)) out.poisonous += n;
  return out.blocks !== NONE || out.blocked !== NONE || out.perExtraBlocker || out.flanking || out.poisonous ? out : null;
};

// The life ledger's own arithmetic (services/combatResolve.js), asked once.
// The doublers multiply and the "plus 1" adds, so two answers give the line
// and the search can ask for any amount without scanning the table again.
const lifeSettlerFor = (state, seat) => {
  if (isLifeLocked(state, seat)) return (life) => life;
  const lossFactor = replaceLifeLoss(state, seat, 1).amount;
  const canGain = lifeGainBlockers(state, seat).length === 0;
  const one = replaceLifeGain(state, seat, 1).amount, perPoint = replaceLifeGain(state, seat, 2).amount - one;
  const floors = { lifeFloorsThisTurn: state.lifeFloorsThisTurn };
  return (life, damage, gain) => {
    const gained = gain > 0 && canGain ? one + perPoint * (gain - 1) : 0;
    const lost = damage * lossFactor;
    return life + gained - (floors.lifeFloorsThisTurn?.length ? floorDamageLoss({ ...floors, [zoneKey(seat, 'Life')]: life }, seat, lost).amount : lost);
  };
};

// With a tax on blocking (War Cadence), no more blockers than the seat can pay for.
const affordable = (state, seat, most) => {
  if (!(blockTaxFor(state) > 0)) return most;
  let low = 0, high = Math.min(most, (state[zoneKey(seat, 'Battlefield')] || []).length);
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (blockPaymentFor(state, seat, Array(middle).fill(null)).ok) low = middle; else high = middle - 1;
  }
  return low;
};

export const blockStakesFor = (state, seat, statics = computeStatics(state)) => {
  const pumps = new Map();
  return {
    poison: playerCountersOf(state, seat).poison || 0,
    commanderDamage: state.commanderDamage?.[seat] || {},
    cannotLose: gameResultPrevented(state, seat, 'lose'),
    settleLife: lifeSettlerFor(state, seat),
    attackerSide: state.activePlayer, defenderSide: seat,
    // A shield of "the next N damage" is spent once for the whole combat, and
    // each fight is worked out alone: counting it in each would promise the
    // seat a life it does not have. Left out, the seat is only too careful.
    damageReplacements: collectReplacements(state).filter(r => r.event === 'damage' && !r.shield?.left),
    attackedPermanent: (id) => { const hit = findPermanent(state, id); return hit && isBattle(hit.card) ? hit : null; },
    maxBlockers: affordable(state, seat, blockRoomFor(state, seat, statics).room),
    blockPumps: (card) => {
      if (!pumps.has(card.instanceId)) pumps.set(card.instanceId, blockPumpsOf(card, statics));
      return pumps.get(card.instanceId);
    },
    ...blockRequirementsFor(state, seat)
  };
};
