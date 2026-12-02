// EDHREC cluster 561 — Recover (CR 702.59):
// "Recover [cost]" means "When a creature is put into your graveyard from the
// battlefield, you may pay [cost]. If you do, return this card from your
// graveyard to your hand. Otherwise, exile this card."
// Functions only while the card with recover is in its owner's graveyard (must
// already be in the graveyard before the creature died; if it has left the
// graveyard before the trigger resolves, nothing happens).
import { zoneKey, labelFor, seatIsHuman, seatsOf, findPermanent, isEliminated } from './seats';
import { ownerOf } from './ownership';
import { parseManaCost, solveManaPayment } from '../services/rules';
import { computeStatics } from './statics';
import { effectiveTypeLine } from './replacements';
import { payManaPool, applyManaTapPlan } from './manaPool';
import { applyMutations, applyTapPlanSacrifices } from './mutations';
import { isLifeLocked } from './playerProtection';
import { registerResumer } from './resumers';
import { rememberGraveyardTarget } from './zoneTargets';

const RECOVER_LINE_RE = /^recover(?:\s*[—–-]\s*|\s+)(.+?)\.?$/i;

/** Parse the recover cost from `card`'s rulesText, or return null if absent/unsupported. */
export const recoverCost = card => {
  if (!card) return null;
  const lines = String(card.rulesText || '').replace(/\([^)]*\)/g, '').split('\n').map(l => l.trim()).filter(Boolean);
  const match = lines.map(l => RECOVER_LINE_RE.exec(l)).find(Boolean);
  if (!match) return null;
  const raw = match[1].trim();
  if (/^pay half your life,\s*rounded up$/i.test(raw)) {
    return { kind: 'halfLife', label: 'half your life, rounded up' };
  }
  if (/^(?:\{(?:\d+|[WUBRGCX]|(?:[WUBRG2]\/[WUBRG])|(?:[WUBRG]\/P))\})+$/.test(raw) && !/\{X\}/i.test(raw)) {
    return { kind: 'mana', manaCost: raw, label: raw };
  }
  return null;
};

/** True when `card` prints a supported Recover ability. */
export const hasRecover = card => !!recoverCost(card);

const liveGraveyardCard = (state, record) => {
  if (!record?.owner || !record?.cardId) return null;
  const grave = state[zoneKey(record.owner, 'Graveyard')] || [];
  return grave.find(c => c.instanceId === record.cardId &&
    (!record.graveyardObjectId || c.graveyardObjectId === record.graveyardObjectId)) || null;
};

const recoverPaymentPlan = (state, owner, cost) => {
  if (cost.kind === 'halfLife') {
    if (isLifeLocked(state, owner)) return { ok: false, reason: 'Life total cannot change.' };
    const life = Number(state[zoneKey(owner, 'Life')] || 0);
    return { ok: true, lifeCost: life > 0 ? Math.ceil(life / 2) : 0 };
  }
  if (cost.kind === 'mana') {
    const field = state[zoneKey(owner, 'Battlefield')] || [];
    return solveManaPayment(parseManaCost(cost.manaCost), state[zoneKey(owner, 'ManaPool')], field, 0, {
      battlefield: field,
      opponentBattlefields: seatsOf(state).filter(s => s !== owner).map(s => state[zoneKey(s, 'Battlefield')] || []),
      staticsMap: computeStatics(state),
      allowTokenSelfSac: true
    });
  }
  return { ok: false };
};

/**
 * Practice AI policy for Recover:
 * - Never pays if unaffordable.
 * - For Garza's Assassin ("half your life, rounded up"): pays when life >= 12.
 * - For mana Recover costs: pays when affordable without sacrificing non-treasure permanents.
 */
export const recoverAiPolicy = (state, owner, cost, payment) => {
  if (!payment?.ok) return false;
  if (cost.kind === 'halfLife') return (Number(state[zoneKey(owner, 'Life')] || 0)) >= 12;
  if (cost.kind === 'mana') {
    const sacrifices = (payment.tapPlan || []).some(p => p.sac || p.sacrifice);
    if (!sacrifices) return true;
    const noSac = solveManaPayment(parseManaCost(cost.manaCost), state[zoneKey(owner, 'ManaPool')], state[zoneKey(owner, 'Battlefield')] || [], 0, {
      battlefield: state[zoneKey(owner, 'Battlefield')] || [],
      opponentBattlefields: seatsOf(state).filter(s => s !== owner).map(s => state[zoneKey(s, 'Battlefield')] || []),
      staticsMap: computeStatics(state),
      allowTokenSelfSac: false
    });
    return noSac.ok;
  }
  return false;
};

/**
 * Collect Recover triggers when `departedCard` is put into its owner's graveyard
 * from the battlefield (`toGraveyard && !leftGame`).
 * Cards that entered the graveyard in the same batch (`beforeBattlefieldState`)
 * were not yet in the graveyard when the creature died, so they do not trigger.
 */
export const recoverTriggersForDeath = (state, departedCard, controller, beforeBattlefieldState, makeId) => {
  if (!departedCard) return { state, items: [] };
  const beforeStatics = beforeBattlefieldState ? computeStatics(beforeBattlefieldState) : computeStatics(state);
  const typeLine = departedCard.lastKnownTypeLine || effectiveTypeLine(departedCard, beforeStatics);
  if (!/\bcreature\b/i.test(typeLine || '')) return { state, items: [] };
  const owner = ownerOf(departedCard, controller);
  if (isEliminated(state, owner)) return { state, items: [] };
  const graveKey = zoneKey(owner, 'Graveyard');
  const grave = state[graveKey] || [];
  let next = state;
  const items = [];
  for (const candidate of grave) {
    if (candidate.instanceId === departedCard.instanceId) continue;
    if (beforeBattlefieldState && findPermanent(beforeBattlefieldState, candidate.instanceId)) continue;
    const cost = recoverCost(candidate);
    if (!cost) continue;
    const stackId = makeId('stack');
    const remembered = rememberGraveyardTarget(next, candidate.instanceId, stackId);
    next = remembered.state;
    items.push({
      instanceId: stackId,
      controller: owner,
      isTrigger: true,
      card: {
        instanceId: makeId('trigger'),
        owner,
        name: `${candidate.name} — Recover`,
        typeLine: 'Triggered Ability',
        isTrigger: true,
        originalCard: candidate,
        recover: {
          cardId: candidate.instanceId,
          graveyardObjectId: remembered.objectId,
          cost,
          sourceName: candidate.name,
          owner
        },
        rulesText: `You may pay ${cost.label}. If you do, return ${candidate.name} from your graveyard to your hand. Otherwise, exile it.`
      }
    });
  }
  return { state: next, items };
};

const finishRecover = (state, itemId, pay, ctx = {}) => {
  const item = (state.stack || []).find(i => i.instanceId === itemId);
  const record = item?.card?.recover;
  if (!item || !record) return state;
  const popped = { ...state, stack: state.stack.filter(i => i.instanceId !== itemId) };
  if (item.countered || isEliminated(popped, record.owner)) return popped;
  const live = liveGraveyardCard(popped, record);
  if (!live) {
    return {
      ...popped,
      logHistory: [...(popped.logHistory || []), `[Recover] "${record.sourceName}" is no longer in ${labelFor(record.owner)}'s graveyard — nothing happens.`]
    };
  }
  const payment = pay ? recoverPaymentPlan(popped, record.owner, record.cost) : { ok: false };
  if (pay && payment.ok) {
    let paid = popped;
    if (record.cost.kind === 'halfLife') {
      const lost = payment.lifeCost || 0;
      paid = applyMutations({
        ...paid,
        logHistory: [...(paid.logHistory || []), `[Recover] ${labelFor(record.owner)} pays ${lost} life to recover "${record.sourceName}".`]
      }, [
        ...(lost > 0 ? [{ type: 'CHANGE_LIFE', target: record.owner, amount: -lost, isDamage: false }] : []),
        { type: 'MOVE_CARD', cardId: live.instanceId, to: 'hand' }
      ], record.owner, { ...ctx, resolvingCard: null });
      return paid;
    }
    const fieldKey = zoneKey(record.owner, 'Battlefield');
    const poolKey = zoneKey(record.owner, 'ManaPool');
    paid = applyTapPlanSacrifices({
      ...paid,
      [fieldKey]: applyManaTapPlan(paid[fieldKey], payment.tapPlan),
      [poolKey]: payManaPool(paid[poolKey], payment),
      logHistory: [...(paid.logHistory || []), `[Recover] ${labelFor(record.owner)} pays ${record.cost.label} to recover "${record.sourceName}".`]
    }, payment.tapPlan, record.owner, { ...ctx, resolvingCard: null });
    return applyMutations(paid, [{ type: 'MOVE_CARD', cardId: live.instanceId, to: 'hand' }], record.owner, { ...ctx, resolvingCard: null });
  }
  return applyMutations({
    ...popped,
    logHistory: [...(popped.logHistory || []), `[Recover] ${labelFor(record.owner)} does not pay ${record.cost.label}; "${record.sourceName}" is exiled.`]
  }, [{ type: 'MOVE_CARD', cardId: live.instanceId, to: 'exile' }], record.owner, { ...ctx, resolvingCard: null });
};

registerResumer('recover', (request, ctx) => ({
  decide: () => null,
  settle: (state, answers) => finishRecover(state, request.payload.itemId, answers.at(-1)?.answer === 0, ctx)
}));

/** Rebuild the expected Recover choice request for save/reload verification (captureEligibility.js). */
export const expectedRecoverRequest = (state, item) => {
  const record = item?.card?.recover;
  if (!item?.card?.isTrigger || item.countered || !record || !seatIsHuman(state, record.owner)) return null;
  if (!liveGraveyardCard(state, record)) return null;
  const payment = recoverPaymentPlan(state, record.owner, record.cost);
  if (!payment.ok) return null;
  const costText = record.cost.kind === 'halfLife'
    ? `half your life, rounded up (${payment.lifeCost} life)`
    : record.cost.label;
  return {
    type: 'resolutionChoice',
    kind: 'options',
    controller: record.owner,
    who: record.owner,
    audience: record.owner,
    sourceCardName: record.sourceName,
    choiceLabel: 'Recover',
    choiceNote: `Pay ${costText} to return "${record.sourceName}" from your graveyard to your hand, or exile it.`,
    labels: [`Pay ${costText} — return ${record.sourceName} to hand`, `Decline — exile ${record.sourceName}`],
    min: 1,
    max: 1,
    resumeKey: 'recover',
    remainingSeats: [],
    answers: [],
    payload: { itemId: item.instanceId }
  };
};

/** Resolve a Recover trigger stack item. */
export const resolveRecover = (state, item, ctx = {}) => {
  const record = item?.card?.recover;
  if (!record) return { handled: false };
  if (item.countered || isEliminated(state, record.owner) || !liveGraveyardCard(state, record)) {
    return { handled: true, state: finishRecover(state, item.instanceId, false, ctx) };
  }
  const payment = recoverPaymentPlan(state, record.owner, record.cost);
  if (!seatIsHuman(state, record.owner)) {
    return { handled: true, state: finishRecover(state, item.instanceId, recoverAiPolicy(state, record.owner, record.cost, payment), ctx) };
  }
  const request = expectedRecoverRequest(state, item);
  if (!request) {
    return { handled: true, state: finishRecover(state, item.instanceId, false, ctx) };
  }
  return { handled: true, state: { ...state, pendingResolutionChoice: request } };
};
