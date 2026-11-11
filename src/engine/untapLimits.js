// EDHREC cluster 542 — the untap step's limits: "Players can't untap more
// than one nonbasic land during their untap steps." (Winter Moon), "As long
// as this artifact is untapped, players can't untap more than one land during
// their untap steps." (Winter Orb), and the same sentence over creatures,
// artifacts or permanents and a count of two (Static Orb, Smoke).
//
// The active player determines which permanents untap, then untaps them all
// at once (CR 502.3). A limit is read as the step begins — Winter Orb's "as
// long as this artifact is untapped" against the board before anything
// untaps, so an Orb that is tapped then limits nothing — and binds only the
// player whose untap step it is: what another player untaps during the step
// (Seedborn Muse) is not theirs. Of the permanents a limit covers that would
// untap, the player keeps its number: an engine seat the ones worth most, by
// `untapWorth`; a human is asked, and only when there is a choice to make.
// With several limits the narrowest class is settled first, and a wider one
// is then read over what is still to untap.
//
// A leaf: seats, the resumer registry and the untap primitives only.
import { seatsOf, zoneKey, findPermanent, isEliminated, seatIsHuman, labelFor } from './seats';
import { registerResumer } from './resumers';
import { attemptUntap, collectUntapTriggers, noteUntapStepUntaps } from './untap';
import { beginUntapChoices } from './tappedHolds';

const COUNT = { one: 1, two: 2, three: 3 };
const CLASSES = ['nonbasic land', 'land', 'creature', 'artifact', 'permanent'];
const LIMIT_RE = /^(?:as long as (this (?:artifact|creature|enchantment|permanent)|[A-Z][^,]*?) is untapped, )?players can['’]?t untap more than (one|two|three) (nonbasic lands?|lands?|creatures?|artifacts?|permanents?) during their untap steps\.?$/i;

/** The limit a line states — `{ max, cls, whileUntapped }` — or null. `card` checks a self name ("As long as Winter Orb is untapped"). */
export const untapLimitOf = (line, card) => {
  const m = String(line || '').replace(/\([^)]*\)/g, '').trim().match(LIMIT_RE);
  if (!m) return null;
  if (m[1] && !/^this /i.test(m[1]) && card && String(card.name || '').split(',')[0].trim().toLowerCase() !== m[1].trim().toLowerCase() &&
    String(card.name || '').toLowerCase() !== m[1].trim().toLowerCase()) return null;
  return { max: COUNT[m[2].toLowerCase()], cls: m[3].toLowerCase().replace(/s$/, ''), whileUntapped: !!m[1] };
};
export const untapLimitServed = (sentence, card) => !!untapLimitOf(sentence, card);

/** The limits in force as an untap step begins, narrowest class first: `[{ max, cls, sourceName }]`. */
export const untapLimitsInForce = (state, hasAbilities = () => true) => seatsOf(state)
  .flatMap(seat => isEliminated(state, seat) ? [] : (state[zoneKey(seat, 'Battlefield')] || []))
  .filter(c => !c.phasedOut && hasAbilities(c))
  .flatMap(c => String(c.rulesText || '').split('\n').map(line => untapLimitOf(line, c))
    .filter(limit => limit && !(limit.whileUntapped && c.tapped))
    .map(limit => ({ max: limit.max, cls: limit.cls, sourceName: c.name })))
  .sort((a, b) => CLASSES.indexOf(a.cls) - CLASSES.indexOf(b.cls) || a.max - b.max);

/** Is a permanent with this type line of the limit's class? */
export const inUntapLimitClass = (cls, typeLine) => cls === 'permanent' ? true
  : cls === 'nonbasic land' ? /\bland\b/i.test(typeLine) && !/\bbasic\b/i.test(typeLine)
    : new RegExp(`\\b${cls}\\b`, 'i').test(typeLine);

// What a permanent is worth untapped, for an engine seat's choice: a land by
// the most mana one of its abilities adds (any colour above a fixed one, a
// nonbasic above a basic), anything else by its power, toughness and mana value.
const untapWorth = (card) => {
  if (/\bland\b/i.test(card.typeLine || '')) {
    const adds = [...String(card.rulesText || '').matchAll(/\badd ([^.\n]*)/gi)].map(m => m[1]);
    const most = Math.max(1, ...adds.map(text => (text.match(/\{[^}]+\}/g) || []).length || (/\b(?:two|three) mana\b/i.test(text) ? 2 : 1)));
    return most * 10 + (adds.some(text => /\bany (?:one )?colou?r\b|\bany type\b/i.test(text)) ? 2 : 0) + (/\bbasic\b/i.test(card.typeLine || '') ? 0 : 1);
  }
  return (Number(card.power) || 0) + (Number(card.toughness) || 0) + (Number(card.cmc) || 0);
};

const nounOf = (limit) => `${limit.cls}${limit.max > 1 ? 's' : ''}`;
const ruleOf = (limit) => `"${limit.sourceName}": players can't untap more than ${limit.max === 1 ? 'one' : limit.max === 2 ? 'two' : 'three'} ${nounOf(limit)} during their untap steps.`;

/**
 * Settle the limits over `pool` — the ids of `seat`'s permanents that would
 * untap and that some limit covers, still tapped — and untap what is left of
 * it. An engine seat's choices are made here; a human's park the step on a
 * question (`untapLimit`), which resumes this walk. `typeLines` are the
 * pool's type lines as the step read them; `after` are the ids cluster 535's
 * "may choose not to untap" question still owes the human.
 */
export const settleUntapLimits = (state, seat, limits, pool, typeLines, after = []) => {
  const typeLineOf = c => typeLines?.[c.instanceId] ?? (c.typeLine || '');
  let next = state, rest = [...pool];
  const logs = [];
  const live = () => rest.map(id => findPermanent(next, id)).filter(found => found?.seat === seat && found.card.tapped && !found.card.phasedOut).map(found => found.card);
  for (let i = 0; i < limits.length; i += 1) {
    const limit = limits[i];
    const members = live().filter(c => inUntapLimitClass(limit.cls, typeLineOf(c)));
    if (members.length <= limit.max) continue;
    if (seatIsHuman(next, seat) && !next.pendingResolutionChoice) {
      return { ...next, logHistory: [...(next.logHistory || []), ...logs], pendingResolutionChoice: { type: 'resolutionChoice', kind: 'cards', controller: seat, who: seat, audience: seat,
        sourceCardName: limit.sourceName, resumeKey: 'untapLimit', choiceLabel: 'untap step', cards: members, min: limit.max, max: limit.max,
        prompt: `Choose ${limit.max === 1 ? `the ${nounOf(limit)}` : `${limit.max} ${nounOf(limit)}`} to untap.`, choiceNote: ruleOf(limit),
        remainingSeats: [], answers: [], payload: { limits: limits.slice(i), pool: rest, memberIds: members.map(c => c.instanceId), typeLines: typeLines || {}, after } } };
    }
    const kept = [...members].sort((a, b) => untapWorth(b) - untapWorth(a)).slice(0, limit.max).map(c => c.instanceId);
    const held = members.filter(c => !kept.includes(c.instanceId));
    rest = rest.filter(id => !held.some(c => c.instanceId === id));
    logs.push(`[Untap] ${labelFor(seat)} untaps ${members.filter(c => kept.includes(c.instanceId)).map(c => `"${c.name}"`).join(', ')} — ${held.map(c => `"${c.name}"`).join(', ')} stay${held.length === 1 ? 's' : ''} tapped (${limit.sourceName}).`);
  }
  const key = zoneKey(seat, 'Battlefield');
  const ids = new Set(live().map(c => c.instanceId));
  const before = next;
  if (ids.size) next = { ...next, [key]: (next[key] || []).map(c => (ids.has(c.instanceId) ? attemptUntap(c, logs) : c)) };
  const untapped = (next[key] || []).filter(c => ids.has(c.instanceId) && !c.tapped).length;
  next = { ...next, logHistory: [...(next.logHistory || []), ...logs] };
  return { state: next, before, untapped, after };
};

/** The untap step's entry: the settled state, or the state parked on the human's question. */
export const applyUntapLimits = (state, seat, limits, pool, typeLines, after = []) => {
  const settled = settleUntapLimits(state, seat, limits, pool, typeLines, after);
  return settled.state ? settled.state : settled;
};

// The human's answer: the permanents not chosen leave the pool, and the walk
// goes on to the next limit; what it untaps here was untapped by the step
// (the "becomes untapped" observers wait for upkeep, CR 502.4).
registerResumer('untapLimit', req => ({ decide: () => null, settle: (state, answers) => {
  const { limits, pool, memberIds, typeLines, after } = req.payload, seat = req.controller, chosen = answers.at(-1)?.answer || [];
  const dropped = memberIds.filter(id => !chosen.includes(id));
  const names = ids => ids.map(id => findPermanent(state, id)?.card.name).filter(Boolean).map(n => `"${n}"`).join(', ');
  const said = { ...state, logHistory: [...(state.logHistory || []), `[Untap] ${labelFor(seat)} untaps ${names(chosen)} — ${names(dropped)} stay${dropped.length === 1 ? 's' : ''} tapped (${limits[0].sourceName}).`] };
  const settled = settleUntapLimits(said, seat, limits.slice(1), pool.filter(id => !dropped.includes(id)), typeLines, after);
  if (!settled.state) return settled;
  let next = settled.state;
  const triggers = collectUntapTriggers(settled.before, next, () => true);
  if (triggers.length) next = { ...next, pendingUntapTriggers: [...(next.pendingUntapTriggers || []), ...triggers] };
  next = noteUntapStepUntaps(next, seat, settled.untapped);
  return beginUntapChoices(next, seat, settled.after || []);
} }));
