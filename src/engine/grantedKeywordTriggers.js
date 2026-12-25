import { computeStatics } from './statics';
import { effectiveTypeLine, extraTriggerTimes } from './replacements';
import { isEliminated, zoneKey } from './seats';
import { getStats } from '../services/rules';
import { interveningConditionHolds } from './abilityTriggers';

// EDHREC cluster 354 — the triggered keywords a static GRANTS, stacked for
// the permanent that has them (the annihilator precedent, annihilatorGrants.js):
//   prowess   "Equipped creature has prowess." (Wizard's Staff) — each grant
//             is an instance, on its controller's noncreature spell;
//   mobilize  "Equipped creature has menace and mobilize X, where X is its
//             power." (Infantry Shield) — on the creature's attack, X locked
//             as the trigger is put on the stack.
//   melee, dethrone  "Other creatures you control have melee." (Adriana),
//             "… have dethrone." (Marchesa) — each grant an instance, on the
//             creature's attack; dethrone only at the player with the most life;
//   afflict   "Artifact creatures you control have afflict 3." (Cyberman
//             Patrol) — as the creature becomes blocked (EDHREC cluster 357).
// A printed instance is the card's own compiled ability and is not counted here.
export const grantedProwessAbility = (card, index = 0) => ({
  id: `${card.instanceId}#prowessGrant.${index}`, kind: 'triggered', timing: 'triggered',
  keyword: 'prowess', grantedKeyword: true, trigger: 'Whenever you cast a noncreature spell',
  raw: 'Prowess', effectText: 'This creature gets +1/+1 until end of turn.', costs: [],
  effects: [{ kind: 'selfPump', power: 1, toughness: 1 }], confidence: 'exact'
});

export const grantedMeleeAbility = (card, index = 0) => ({
  id: `${card.instanceId}#meleeGrant.${index}`, kind: 'triggered', timing: 'triggered', keyword: 'melee', grantedKeyword: true,
  trigger: 'Whenever this creature attacks', raw: 'Melee', effectText: 'This creature gets +1/+1 until end of turn for each opponent you attacked this combat.',
  costs: [], effects: [{ kind: 'meleePump' }], confidence: 'exact'
});

export const grantedDethroneAbility = (card, index = 0) => ({
  id: `${card.instanceId}#dethroneGrant.${index}`, kind: 'triggered', timing: 'triggered', keyword: 'dethrone', grantedKeyword: true,
  trigger: 'Whenever this creature attacks', raw: 'Dethrone', effectText: 'put a +1/+1 counter on it', costs: [],
  effects: [{ kind: 'counter', amount: 1, counterType: '+1/+1', target: 'it', raw: 'put a +1/+1 counter on it' }],
  interveningIf: { kind: 'attackingMostLife' }, confidence: 'exact'
});

export const grantedAfflictAbility = (card, amount, index = 0) => ({
  id: `${card.instanceId}#afflictGrant.${index}`, kind: 'triggered', timing: 'triggered', keyword: 'afflict', grantedKeyword: true,
  trigger: 'Whenever this creature becomes blocked', raw: `Afflict ${amount}`, effectText: `defending player loses ${amount} life`, costs: [],
  effects: [{ kind: 'life', amount: -amount, who: 'opponent', scope: 'defending', raw: `defending player loses ${amount} life` }], confidence: 'exact'
});

export const grantedMobilizeAbility = (card, amount, index = 0) => ({
  id: `${card.instanceId}#mobilizeGrant.${index}`, kind: 'triggered', timing: 'triggered',
  keyword: 'mobilize', grantedKeyword: true, trigger: 'Whenever this creature attacks', raw: `Mobilize ${amount}`, costs: [],
  effects: [{ kind: 'token', amount, power: 1, toughness: 1, color: 'red', colors: ['R'], subtype: 'Warrior',
    tapped: true, attacking: true, delayedDeparture: { action: 'sacrifice', group: true } }], confidence: 'exact'
});

// EDHREC cluster 466 — a granted exalted: "Other creatures you control have
// exalted" (Sublime Archangel), "creatures you control with defender gain
// exalted until end of turn" (Rammas Echor). Each instance triggers as a
// creature its controller controls attacks alone, and pumps that creature.
export const grantedExaltedAbility = (card, index = 0) => ({
  id: `${card.instanceId}#exaltedGrant.${index}`, kind: 'triggered', timing: 'triggered', keyword: 'exalted', grantedKeyword: true,
  trigger: 'Whenever a creature you control attacks alone', raw: 'Exalted', effectText: 'That creature gets +1/+1 until end of turn.',
  costs: [], effects: [{ kind: 'attackAlonePump', power: 1, toughness: 1 }], confidence: 'exact'
});

const instancesOf = (rec, keyword) => Math.max(rec?.keywordInstances?.[keyword] || 0, rec?.grantedKeywords?.includes(keyword) ? 1 : 0);
const isCreature = (card, statics) => !card.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(card, statics));
const copies = (state, card, side, event, statics) => 1 + extraTriggerTimes(state, card, side, event, statics);

export const grantedProwessTriggersFor = (state, event, makeItem) => {
  if (event.type !== 'cast' || !event.subject || !event.controller || isEliminated(state, event.controller)) return [];
  if (/\bcreature\b/i.test(String(event.subject.typeLine || ''))) return [];
  const statics = computeStatics(state), side = event.controller;
  return (state[zoneKey(side, 'Battlefield')] || []).filter(card => isCreature(card, statics)).flatMap(card => {
    const rec = statics.get(card.instanceId);
    const instances = instancesOf(rec, 'prowess');
    return Array.from({ length: instances }, (_, index) =>
      Array.from({ length: Math.max(0, copies(state, card, side, event, statics)) }, () => makeItem(card, side, event, grantedProwessAbility(card, index)))).flat();
  });
};

export const grantedMobilizeTriggersFor = (state, event, makeItem) => {
  if (event.type !== 'attack' || !event.subject || isEliminated(state, event.controller)) return [];
  const statics = computeStatics(state), card = event.subject, rec = statics.get(card.instanceId);
  if (!rec || !isCreature(card, statics)) return [];
  const times = () => Math.max(0, copies(state, card, event.controller, event, statics));
  const mobilize = (rec.mobilizeValues || []).flatMap((value, index) => {
    const amount = value === 'power' ? Math.max(0, getStats(card, rec).power) : value;
    return Array.from({ length: times() }, () => makeItem(card, event.controller, event, grantedMobilizeAbility(card, amount, index)));
  });
  // EDHREC cluster 357 — melee, and dethrone at the player with the most life.
  const melee = Array.from({ length: instancesOf(rec, 'melee') }, (_, index) =>
    Array.from({ length: times() }, () => makeItem(card, event.controller, event, grantedMeleeAbility(card, index)))).flat();
  const dethrone = Array.from({ length: instancesOf(rec, 'dethrone') }, (_, index) => grantedDethroneAbility(card, index))
    .filter(ability => interveningConditionHolds(ability, { state, controller: event.controller, payload: event.payload }))
    .flatMap(ability => Array.from({ length: times() }, () => makeItem(card, event.controller, event, ability)));
  return [...mobilize, ...melee, ...dethrone];
};

// EDHREC cluster 466 — the static grants (one instance each) and the turn's
// grants (each GRANT_TEMP of it, unless a later loss of all abilities took it).
export const grantedExaltedTriggersFor = (state, event, makeItem) => {
  if (event.type !== 'attack' || !event.subject || !event.payload?.attackingAlone || isEliminated(state, event.controller)) return [];
  const statics = computeStatics(state), side = event.controller;
  return (state[zoneKey(side, 'Battlefield')] || []).filter(card => !card.phasedOut).flatMap(card => {
    const rec = statics.get(card.instanceId);
    const temporary = (card.tempKeywordGrants || []).filter(g => g.keyword === 'exalted' && (rec?.abilityLossAt == null || g.timestamp > rec.abilityLossAt)).length;
    return Array.from({ length: instancesOf(rec, 'exalted') + temporary }, (_, index) =>
      Array.from({ length: Math.max(0, copies(state, card, side, event, statics)) }, () => makeItem(card, side, event, grantedExaltedAbility(card, index)))).flat();
  });
};

// A granted renown ("Attacking creatures you control have … renown 1", Aragorn,
// Hornburg Hero; CR 702.112a): the creature's own trigger as it connects.
export const grantedRenownAbility = (card, amount, index = 0) => ({
  id: `${card.instanceId}#renownGrant.${index}`, kind: 'triggered', timing: 'triggered', keyword: 'renown', grantedKeyword: true,
  trigger: 'Whenever this creature deals combat damage to a player', raw: `Renown ${amount}`, costs: [], interveningIf: { kind: 'sourceNotRenowned' },
  effectText: `Put ${amount === 1 ? 'a +1/+1 counter' : `${amount} +1/+1 counters`} on this creature and it becomes renowned.`,
  effects: [{ kind: 'counter', amount, counterType: '+1/+1', target: 'this creature', raw: 'put +1/+1 counters on this creature' }, { kind: 'becomeRenowned' }], confidence: 'exact'
});
export const grantedRenownTriggersFor = (state, event, makeItem) => {
  if (event.type !== 'combatDamageToPlayer' || !event.subject || isEliminated(state, event.controller)) return [];
  const statics = computeStatics(state), card = event.subject, rec = statics.get(card.instanceId);
  if (!rec?.renownValues?.length || !isCreature(card, statics)) return [];
  return rec.renownValues.map((amount, index) => grantedRenownAbility(card, amount, index))
    .filter(ability => interveningConditionHolds(ability, { state, controller: event.controller, sourceCard: card }))
    .flatMap(ability => Array.from({ length: Math.max(0, copies(state, card, event.controller, event, statics)) }, () => makeItem(card, event.controller, event, ability)));
};

// EDHREC cluster 357 — a granted afflict, as the creature becomes blocked.
export const grantedAfflictTriggersFor = (state, event, makeItem) => {
  if (event.type !== 'becomesBlocked' || !event.subject || isEliminated(state, event.controller)) return [];
  const statics = computeStatics(state), card = event.subject, rec = statics.get(card.instanceId);
  if (!rec?.afflictValues?.length || !isCreature(card, statics)) return [];
  return rec.afflictValues.flatMap((amount, index) => Array.from({ length: Math.max(0, copies(state, card, event.controller, event, statics)) }, () =>
    makeItem(card, event.controller, event, grantedAfflictAbility(card, amount, index))));
};
