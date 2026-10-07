import { computeStatics } from './statics';
import { effectiveTypeLine, extraTriggerTimes } from './replacements';
import { isEliminated, zoneKey } from './seats';
import { getStats } from '../services/rules';

// EDHREC cluster 354 — the triggered keywords a static GRANTS, stacked for
// the permanent that has them (the annihilator precedent, annihilatorGrants.js):
//   prowess   "Equipped creature has prowess." (Wizard's Staff) — each grant
//             is an instance, on its controller's noncreature spell;
//   mobilize  "Equipped creature has menace and mobilize X, where X is its
//             power." (Infantry Shield) — on the creature's attack, X locked
//             as the trigger is put on the stack.
// A printed prowess or mobilize is the card's own compiled ability and is not
// counted here.
export const grantedProwessAbility = (card, index = 0) => ({
  id: `${card.instanceId}#prowessGrant.${index}`, kind: 'triggered', timing: 'triggered',
  keyword: 'prowess', grantedKeyword: true, trigger: 'Whenever you cast a noncreature spell',
  raw: 'Prowess', effectText: 'This creature gets +1/+1 until end of turn.', costs: [],
  effects: [{ kind: 'selfPump', power: 1, toughness: 1 }], confidence: 'exact'
});

export const grantedMobilizeAbility = (card, amount, index = 0) => ({
  id: `${card.instanceId}#mobilizeGrant.${index}`, kind: 'triggered', timing: 'triggered',
  keyword: 'mobilize', grantedKeyword: true, trigger: 'Whenever this creature attacks', raw: `Mobilize ${amount}`, costs: [],
  effects: [{ kind: 'token', amount, power: 1, toughness: 1, color: 'red', colors: ['R'], subtype: 'Warrior',
    tapped: true, attacking: true, delayedDeparture: { action: 'sacrifice', group: true } }], confidence: 'exact'
});

const isCreature = (card, statics) => !card.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(card, statics));
const copies = (state, card, side, event, statics) => 1 + extraTriggerTimes(state, card, side, event, statics);

export const grantedProwessTriggersFor = (state, event, makeItem) => {
  if (event.type !== 'cast' || !event.subject || !event.controller || isEliminated(state, event.controller)) return [];
  if (/\bcreature\b/i.test(String(event.subject.typeLine || ''))) return [];
  const statics = computeStatics(state), side = event.controller;
  return (state[zoneKey(side, 'Battlefield')] || []).filter(card => isCreature(card, statics)).flatMap(card => {
    const rec = statics.get(card.instanceId);
    const instances = Math.max(rec?.prowessInstances || 0, rec?.grantedKeywords?.includes('prowess') ? 1 : 0);
    return Array.from({ length: instances }, (_, index) =>
      Array.from({ length: Math.max(0, copies(state, card, side, event, statics)) }, () => makeItem(card, side, event, grantedProwessAbility(card, index)))).flat();
  });
};

export const grantedMobilizeTriggersFor = (state, event, makeItem) => {
  if (event.type !== 'attack' || !event.subject || isEliminated(state, event.controller)) return [];
  const statics = computeStatics(state), card = event.subject, rec = statics.get(card.instanceId);
  if (!rec?.mobilizeValues?.length || !isCreature(card, statics)) return [];
  return rec.mobilizeValues.flatMap((value, index) => {
    const amount = value === 'power' ? Math.max(0, getStats(card, rec).power) : value;
    return Array.from({ length: Math.max(0, copies(state, card, event.controller, event, statics)) }, () =>
      makeItem(card, event.controller, event, grantedMobilizeAbility(card, amount, index)));
  });
};
