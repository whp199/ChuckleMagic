// Casting costs finish before the cast event is observed. Triggers produced
// while paying wait until casting finishes, then sit above the new spell.
import { applyMutations, applyTapPlanSacrifices } from './mutations';
import { pushSpellToStack, orderSimultaneousTriggers } from './events';
import { orderNewControllerTriggers } from './triggerOrder';
import { additionalCostSpellTargetSpec, fixedSpellTargetSpec, sequencedSpellTargetSpecs } from './abilities';
import { findPermanent, zoneKey } from './seats';
import { perOpponentRefs } from './fixedTargets';
import { stampGroupedTargets } from './groupedTargets';
import { spellSlots } from './spellSlots';
import { lastKnownRecord } from './lastKnown';
import { emergeSacrificedRecord } from './emerge';
import { sneakDefenderOf } from './sneak';
import { webSlingReturnedRecord } from './webSlinging';
import { selfFlashClause } from './castingTiming';
import { isMainPhase } from './phases';
import { permissionEntryCounters, spendGraveyardPermission } from './graveyardPermissions';

export const pushPaidSpellToStack = (state, stackItem, {
  costMutations = [], manaTapPlan = [], lifePaid = 0, ...ctx
} = {}) => {
  // The chosen cost belongs to this cast, never to the next graveyard object.
  if(stackItem.card?.graveyardMode){
    const card={...stackItem.card},graveyardMode=card.graveyardMode;delete card.graveyardMode;
    stackItem={...stackItem,card,graveyardMode};
    // EDHREC cluster 261 — a permission cast spends that permission for the
    // turn: every other mode is a printed or granted keyword route.
    if(!/^(?:printed|granted)-/.test(String(graveyardMode))){
      const counters=permissionEntryCounters(state,stackItem.controller,String(graveyardMode));
      if(counters)stackItem={...stackItem,card:{...card,nextCastCounters:{...(card.nextCastCounters||{}),...counters}}};
      state=spendGraveyardPermission(state,String(graveyardMode));
    }
  }
  // EDHREC — Necromancy: a cast at a time a sorcery couldn't have been cast
  // (another player's turn, outside a main phase, or with the stack non-empty)
  // owes the cleanup-step sacrifice; the fact is read here, before the push,
  // and rides the card into enterBattlefield.
  if (selfFlashClause(stackItem.card)?.cleanupSacrifice) {
    const sorceryTiming = state.activePlayer === stackItem.controller && isMainPhase(state.currentPhase) && !(state.stack || []).length;
    stackItem = { ...stackItem, card: { ...stackItem.card, instantTimingCast: !sorceryTiming } };
  }
  // Record the additional sacrifice before any cost removes its object.
  // Resolution must not infer its mana value from a later graveyard card.
  // EDHREC cluster 140 — the whole last-known record (engine/lastKnown.js):
  // "the sacrificed creature's power" (Fling), its toughness (Momentous
  // Fall), whether it was legendary (Nasty End), as it was at payment.
  const sacrificed = [...new Set(costMutations.filter(m => m.type === 'SACRIFICE_ALL').flatMap(m => m.filter?.cardIds || []))]
    .map(id => findPermanent(state,id)).filter(Boolean)
    .map(({card,seat}) => lastKnownRecord(state,card,seat));
  if (sacrificed.length) stackItem = {...stackItem, costPaid:{...(stackItem.costPaid || {}),sacrificed}};
  // EDHREC cluster 419 — and the cards an additional cost discarded (Grab the
  // Prize's "If the discarded card wasn't a land card"), as they were.
  const hand = state[zoneKey(stackItem.controller, 'Hand')] || [];
  const discarded = [...new Set(costMutations.filter(m => m.type === 'DISCARD').flatMap(m => m.cardIds || []))]
    .map(id => hand.find(c => c.instanceId === id)).filter(Boolean).map(c => ({ instanceId: c.instanceId, name: c.name, typeLine: c.typeLine || '' }));
  if (discarded.length) stackItem = {...stackItem, costPaid:{...(stackItem.costPaid || {}),discarded}};
  // EDHREC cluster 245 — an emerged spell carries its sacrifice's record to
  // the permanent it becomes (Adipose Offspring's "the sacrificed creature's
  // toughness"); the emerge sacrifice is the cast's last.
  if (stackItem.card?.emerged && sacrificed.length) stackItem = {...stackItem, card:{...stackItem.card, emergeSacrificed:emergeSacrificedRecord(sacrificed.at(-1))}};
  // EDHREC cluster 552 — a sneaked spell records whom its returned attacker
  // was attacking, read before the return: the player its permanent attacks.
  // The record is this cast's: one an earlier cast left is replaced.
  if (stackItem.card?.sneaked) {
    const returned = costMutations.filter(m => m.type === 'MOVE_CARD' && m.to === 'hand').map(m => findPermanent(state, m.cardId)).find(hit => hit?.card?.attacking);
    const card = {...stackItem.card}; delete card.sneakDefender;
    stackItem = {...stackItem, card:returned ? {...card, sneakDefender:sneakDefenderOf(state, returned.card, returned.seat)} : card};
  }
  // EDHREC cluster 552 — and a web-slung one, the creature it returned as it
  // was (Scarlet Spider's "the mana value of the returned creature").
  if (stackItem.card?.webSlung) {
    const returned = costMutations.filter(m => m.type === 'MOVE_CARD' && m.to === 'hand').map(m => findPermanent(state, m.cardId)).find(Boolean);
    const card = {...stackItem.card}; delete card.webSlingReturned;
    stackItem = {...stackItem, card:returned ? {...card, webSlingReturned:webSlingReturnedRecord(returned.card)} : card};
  }
  // EDHREC cluster 276 — and a per-opponent spell's, with the seat each target was chosen from.
  // EDHREC cluster 521 — and Commit's permanent, followed through this visit to the battlefield.
  const fixed = fixedSpellTargetSpec(stackItem.card,state,stackItem.controller);
  if (fixed?.action === 'grantAttackToken' || fixed?.perOpponent || fixed?.spells) stackItem = {...stackItem,
    fixedTargetRefs:perOpponentRefs(state,fixed,stackItem.targetCardIds || [])};
  // Every single battlefield target follows the chosen object through this
  // visit to the battlefield, including copies that keep or change targets.
  const target=findPermanent(state,stackItem.targetCardId)?.card;
  if (target&&!stackItem.targetCardIds?.length || additionalCostSpellTargetSpec(stackItem.card)) stackItem = { ...stackItem,
    spellTargetEnteredAt: target?.enteredAt ?? null };
  // And so do the targets of a spell that prints several (groupedTargets.js).
  if (Array.isArray(stackItem.targetGroups) && spellSlots(stackItem.card)) stackItem = { ...stackItem, targetGroups: stampGroupedTargets(state, stackItem.targetGroups) };
  // EDHREC — a fight spell's two announced targets each follow the object they
  // named; engine/fight.js re-checks identity per spec at resolution.
  if (sequencedSpellTargetSpecs(stackItem.card) && stackItem.targetCardIds?.length) stackItem = { ...stackItem,
    sequencedTargetEnteredAt: stackItem.targetCardIds.map(id => findPermanent(state, id)?.card.enteredAt ?? null) };
  if (!costMutations.length && !manaTapPlan.length && !lifePaid && !state.pendingTappedTriggers?.length && !state.pendingSharedExilePlays?.length) return pushSpellToStack(state, stackItem, ctx);
  const previousStack = state.stack || [];
  const previousIds = new Set(previousStack.map(item => item.instanceId));
  const deferred = { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true };
  let next = { ...state, stack: [...previousStack, stackItem] };
  next = applyTapPlanSacrifices(next, manaTapPlan, stackItem.controller, { ...deferred, lifePaid });
  next = applyMutations(next, costMutations, stackItem.controller, deferred);
  // pushSpellToStack owns counting the cast and free casts during resolution.
  // Its event observes the paid battlefield and hand, never a sacrificed or
  // discarded card that has already left as a cost.
  next = { ...next, stack: next.stack.filter(item => item.instanceId !== stackItem.instanceId) };
  const result = pushSpellToStack(next, stackItem, deferred);
  const spell = result.state.stack.find(item => item.instanceId === stackItem.instanceId);
  next = { ...result.state, stack: [
    ...result.state.stack.filter(item => previousIds.has(item.instanceId)),
    ...(spell ? [spell] : []),
    ...result.state.stack.filter(item => !previousIds.has(item.instanceId) && item.instanceId !== stackItem.instanceId)
  ] };
  // A player may legally pay all remaining life. State actions happen only
  // after the cast is complete and remove that player's spell on elimination.
  next = applyMutations(next, [], stackItem.controller, { ...ctx, resolvingCard: null, deferTriggerAnnouncement: true, forceStackTriggers: true });
  const baseline = [...previousStack, stackItem];
  next = orderNewControllerTriggers(orderSimultaneousTriggers(next, baseline), baseline);
  return { ...result, state: next };
};
