// "Destroy target nonland permanent and all other permanents with the same
// name as that permanent" (Maelstrom Pulse): the spell aims at the one, and
// what shares its name goes with it as the spell resolves (CR 201.2a, 608.2b).
import { seatsOf, zoneKey, asSeat, opponentsOf, findPermanent, allOf } from './seats';
import { effectiveTypeLine } from './replacements';
import { computeStatics, currentNames } from './statics';

const TAIL = /^(.+?) and all (?:other )?(nonland )?(permanent|land|artifact|enchantment|creature|token)s( that player controls| its controller controls| your opponents control)? with the same name as that \w+$/i;

// "… and all Equipment attached to that creature" (Eaten by Spiders): what it wears goes with it.
const WORN = /^(.+?) and all (Equipment|Auras) attached to (?:it|that (?:creature|permanent))$/i;

/** A destroy, exile or bounce atom whose target is followed by its namesakes: the target alone, and who goes with it. */
export const withNamesakes = atom => {
  const m = TAIL.exec(atom.target || '');
  if (m) return { ...atom, target: m[1], namesakes: { type: m[3].toLowerCase(), ...(m[2] ? { nonland: true } : {}), ...(m[4] ? { of: /opponents/i.test(m[4]) ? 'opponents' : 'controller' } : {}) } };
  const worn = WORN.exec(atom.target || '');
  if (worn) return { ...atom, target: worn[1], namesakes: { attached: worn[2].toLowerCase().replace(/s$/, '') } };
  // Anything further the target's words were read over: a condition, a second instruction.
  return /\bwith the same name as (?!this creature$)|\band all\b|\bif\b|\bunless\b|\band this creature\b/i.test(atom.target || '') ? { kind: 'unparsed' } : atom;
};

/** The other permanents that go with the target now. A face-down permanent has no name (CR 708.2a). */
export const namesakesOf = (state, spec, targetId, controller) => {
  const target = spec && state ? findPermanent(state, targetId) : null;
  if (target && spec.attached) return allOf(state, 'Battlefield').filter(c => c.attachedTo === targetId && !c.phasedOut && new RegExp(`\\b${spec.attached}\\b`, 'i').test(c.typeLine || '')).map(c => c.instanceId);
  if (!target || target.card.faceDown || target.card.isFaceDown) return [];
  const names = currentNames(state), statics = computeStatics(state), front = c => String(names(c) || '').split(' // ')[0].toLowerCase(), wanted = front(target.card);
  const seats = spec.of === 'controller' ? [target.seat] : spec.of === 'opponents' ? opponentsOf(state, asSeat(controller, 'ai')) : seatsOf(state);
  const fits = c => { const line = effectiveTypeLine(c, statics).toLowerCase(); return (spec.type === 'token' ? !!c.isToken : spec.type === 'permanent' || line.includes(spec.type)) && !(spec.nonland && /\bland\b/.test(line)); };
  return seats.flatMap(seat => state[zoneKey(seat, 'Battlefield')] || [])
    .filter(c => c.instanceId !== targetId && !c.phasedOut && !c.faceDown && !c.isFaceDown && front(c) === wanted && fits(c)).map(c => c.instanceId);
};
