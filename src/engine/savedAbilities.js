// The abilities waiting in a saved match, read again.
//
// An ability on the stack is saved as the version that put it there had
// compiled it. A later version may compile the same words to another shape,
// and an instruction it does not know any more is skipped without a word:
// "you may sacrifice a land. If you do, …" was lost that way. So whatever
// waits is compiled again when a match is loaded, from the printed text of
// its source and from which of its abilities it is. What was already said
// stays: the targets, X, the modes, who is asked, what was paid.
//
// An ability whose words cannot be read any more is not dropped either: it is
// handed to the player as one the engine cannot read, and `lost` names it.

import { compileAbilities, collapsedModeAbility, modeRungAbility, reflexivePayoffAbility } from './abilities';
import { conditionBranchAbility } from './conditionBranches';
import { nthResolutionAbility } from './nthResolution';
import { announceZoneTargets, announcedItemSpec, collapseAnnouncedMode, zoneTargetCandidates } from './zoneTargets';
import { chooseGroupedTargets, groupedTargetSpecs, stampGroupedTargets } from './groupedTargets';
import { openRequestsOf } from './requests';
import { olderControlAurasNoted } from './controlAuras';

const isObject = value => value !== null && typeof value === 'object';
const isCompiled = ability => isObject(ability) && !Array.isArray(ability) && Array.isArray(ability.effects) && typeof ability.raw === 'string';
const plain = text => String(text || '').toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, ' ').replace(/[.\s]+$/, '').trim();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const readWhole = ability => ability?.confidence !== 'unparsed' && !(ability?.effects || []).some(e => e?.kind === 'unparsed') && !ability?.unreadTrigger;

// What the event or the table wrote on the ability after it was compiled
// (events.js, haunt.js). A save made by this version says itself which of
// them there are (`notedStamps`); one from before can only be asked for these.
const STAMPS = ['targetSeat', 'eventManaValue', 'notTargetId', 'belowManaValue', 'hauntedDies', 'grantedKeyword',
  'equipGrant', 'attachmentGrant', 'activationGrant', 'borrowedGrant'];

/** The abilities the source has, and those its text would have as a line of its own. */
const printedOn = (source, text = null) => {
  if (!isObject(source)) return [];
  try { return compileAbilities(text === null ? source : { ...source, rulesText: text }) || []; } catch { return []; }
};

/** Of several abilities with one text: the one heard by the same words, then the one in the same place. */
const pickOf = (list, stored) => {
  const place = String(stored.id ?? '').split('#')[1];
  return list.find(a => plain(a.trigger) === plain(stored.trigger) && String(a.id).split('#')[1] === place) ||
    list.find(a => plain(a.trigger) === plain(stored.trigger)) || list[0] || null;
};
// "{T}: Add {C}. You gain 1 life." went on the stack before it was read as the mana ability it is.
const kindOf = (ability, stored) => (stored.kind === 'activated' && ability.kind === 'mana' ? 'activated' : ability.kind);
const byText = (list, stored) => {
  const found = pickOf(list.filter(a => kindOf(a, stored) === stored.kind && plain(a.raw) === plain(stored.raw)), stored);
  return found && found.kind !== stored.kind ? { ...found, kind: stored.kind } : found;
};
/** One sentence with several events ("Whenever …, or …, or …") may be read as one ability for each: the same event with the same words after it. */
const byEvent = (list, stored) => stored.trigger ? list.find(a => a.kind === stored.kind && plain(a.trigger) === plain(stored.trigger) &&
  plain(a.effectText) && plain(stored.raw).endsWith(plain(a.effectText))) || null : null;

/** The mode a stack item has become, taken from the ability that prints it. */
const modeOf = (list, stored) => {
  const said = plain(stored.modeSlice?.text ?? stored.raw);
  for (const parent of list) {
    const index = (parent.modes || []).findIndex(m => plain(m.text) === said);
    if (index < 0) continue;
    return stored.modeSlice || parent.kind === 'triggered' ? collapsedModeAbility(parent, index) : modeRungAbility(parent, index);
  }
  return null;
};

/** The part of an ability that is printed inside it with these words, and what that part does. */
const partOf = (list, stored) => {
  let found = null;
  const look = node => {
    if (found || !isObject(node)) return;
    const effects = [node.effects, node.then].find(Array.isArray);
    if (effects && typeof node.raw === 'string' && plain(node.raw) === plain(stored.raw)) { found = { effects, node }; return; }
    Object.values(node).forEach(look);
  };
  list.forEach(ability => (ability.effects || []).concat(ability.modes || []).forEach(look));
  return found;
};

/** What "When you do, …" does: it is written inside the ability that made it. */
const payoffOf = (list, stored) => {
  const part = partOf(list, stored);
  if (part) return reflexivePayoffAbility(part.effects, stored.raw, part.node.interveningIf || null);
  const [alone, more] = printedOn({ name: 'Payoff', typeLine: 'Enchantment', instanceId: 'payoff' }, `When this enchantment enters, ${stored.effectText || String(stored.raw).replace(/^when you do, /i, '')}`);
  return alone && !more && readWhole(alone) ? reflexivePayoffAbility(alone.effects, stored.raw, stored.interveningIf || null) : null;
};

/** "When a creature card is exiled this way, …" goes on the stack by itself, with a name of its own. */
const partAlone = (list, stored) => {
  const part = /#reflexive\b/.test(stored.id || '') ? partOf(list, stored) : null;
  return part && { ...stored, effects: part.effects };
};

const compiledAgain = (stored, source) => {
  const list = printedOn(source);
  if (stored.reflexive) return payoffOf(list, stored);
  // A granted or borrowed ability is not printed on its source: its own words are read.
  return byText(list, stored) || byEvent(list, stored) || modeOf(list, stored) || partAlone(list, stored) || byText(printedOn(source || { name: 'Granted ability', typeLine: 'Creature' }, stored.raw), stored);
};

/**
 * `stored` as this version reads it, or `stored` itself when it reads it the
 * same; null when its words are no ability of `source` that it can read.
 */
export const readAgain = (stored, source, stamps = STAMPS) => {
  let fresh = compiledAgain(stored, source);
  if (!fresh || (!readWhole(fresh) && readWhole(stored))) return null;
  // The branch its condition or its count of the turn had already chosen.
  if (stored.conditionBranchesKept) fresh = conditionBranchAbility(fresh, stored.conditionHolds);
  if (stored.nthBranches) fresh = nthResolutionAbility(fresh, stored.nthOrdinal);
  const made = { ...fresh, ...('id' in stored ? { id: stored.id } : {}), ...('source' in stored ? { source: stored.source } : {}),
    ...Object.fromEntries(stamps.filter(key => key in stored).map(key => [key, stored[key]])) };
  return same(made, stored) ? stored : made;
};

/** What the table has written on this ability since it was compiled, for a save to say. */
const stampsOn = (ability, source) => {
  const fresh = compiledAgain(ability, source);
  const own = new Set([...STAMPS, ...Object.keys(fresh || ability)]);
  return Object.keys(ability).filter(key => !own.has(key));
};

const sourceOf = (holder, above) => holder.originalCard || (isObject(holder.sourceCard) ? holder.sourceCard : null) || (typeof holder.rulesText === 'string' && typeof holder.typeLine === 'string' && !holder.isTrigger && !holder.isAbility ? holder : above);

/** Every compiled ability kept in the match, with its source: on the stack, on what copies it, and granted to a card. */
const visit = (value, change, above = null, key = '') => {
  if (!isObject(value)) return value;
  if (Array.isArray(value)) { let next = value; value.forEach((part, i) => { const made = visit(part, change, above); if (made !== part) { if (next === value) next = [...value]; next[i] = made; } }); return next; }
  const source = sourceOf(value, above);
  let next = value;
  for (const [name, part] of Object.entries(value)) {
    if (!isObject(part) || (key === '' && /Library$|^logHistory$/.test(name))) continue;
    const made = name === 'ability' && isCompiled(part) ? change(part, source, value) : name === 'originalCard' ? part : visit(part, change, source, name);
    if (made !== part) next = { ...(next === value ? value : next), [name]: made };
  }
  // A note that versions before 0.102 kept on a card for themselves, which no save could hold whole.
  if ('__removalSpec' in next) { next = { ...next }; delete next.__removalSpec; }
  return next;
};

/** For the save: the stamps this version puts on abilities beyond those every version knows. */
export const notedStamps = state => {
  const names = new Set(STAMPS);
  try { visit({ stack: state?.stack || [] }, (ability, source) => { stampsOn(ability, source).forEach(name => names.add(name)); return ability; }); } catch { /* the save goes without the note */ }
  return names.size > STAMPS.length ? [...names] : null;
};

const unread = (ability) => ({ ...ability, confidence: 'unparsed', effects: [{ kind: 'unparsed', raw: ability.effectText || ability.raw }] });

/**
 * The match with everything that waits in it read again: `{ state, lost }`.
 * `lost` names the sources of abilities whose words this version cannot read;
 * they wait on as abilities the engine cannot read, for the player to work out.
 */
export const readWaitingAgain = (state, stamps = null) => {
  const lost = [];
  const read = visit(state, (ability, source, holder) => {
    // The ring, a counter's own rule and the like have no source that prints them.
    if (!source?.rulesText && !/^granted ability#/i.test(ability.id || '')) return ability;
    const again = readAgain(ability, source, stamps || undefined);
    if (again) return again;
    if (!holder.isTrigger && !holder.isAbility) return ability;
    // Words of its own that no card prints: it does what it did, if this version still knows it.
    if (!plain(source?.rulesText).includes(plain(ability.raw)) && !ability.reflexive) return ability;
    lost.push(source?.name || holder.name);
    return unread(ability);
  });
  if (!lost.length) return { state: read, lost };
  return { state: { ...read, logHistory: [...(read.logHistory || []), ...lost.map(name =>
    `Rules: This version can't read an ability of "${name}" that was waiting in your saved match. Follow the card and do it by hand.`)] }, lost };
};

/**
 * A spell or an activated ability that needs a target and was put on the stack
 * without one: earlier versions chose some of them only as they resolved, and
 * this one would find nothing to do. It is aimed now (CR 601.2c, 602.2b), one
 * target or a number of the same kind as a trigger is, and several of different
 * kinds (Decimate) by the choice a computer seat makes as it casts. "Up to one
 * target" and "any number of targets" may have been cast with none: that was
 * the choice, and it stays.
 */
const OPTIONAL_TARGETS = /\b(?:any number of|up to (?:\w+|that many)) (?:(?:other|additional) )?targets?\b/gi;
const mayHaveNone = text => { const said = text.replace(/\([^)]*\)/g, ' '), rest = said.replace(OPTIONAL_TARGETS, ' '); return rest !== said && !/\btarget\b/i.test(rest); };
const TARGETS = ['targetCardId', 'targetCardIds', 'targetGroups', 'damageTargets', 'modeTargets', 'attachPiece', 'attachedToPlayer', 'targetSeat'];
const aimedAgain = (state, item) => {
  const card = item.card;
  if (!card || card.isTrigger || item.isTrigger || item.countered || item.isCopy || item.zoneTargetAnnounced || item.chosenModes || card.copyInstruction || card.isOverloaded || card.castFaceDown ||
    TARGETS.some(key => (Array.isArray(item[key]) ? item[key].length : item[key])) || /\u2022/.test(card.ability?.raw || card.rulesText || '') || mayHaveNone(card.ability?.raw || card.rulesText || '')) return item;
  if (!card.isAbility && !/\b(?:instant|sorcery)\b/i.test(card.typeLine || '')) return item;
  if (!card.isAbility && groupedTargetSpecs(card)) {
    const groups = chooseGroupedTargets(state, card, item.controller);
    return groups.length ? { ...item, targetGroups: stampGroupedTargets(state, groups), targetCardIds: [...new Set(groups.map(g => g.targetId))], targetCardId: groups[0].targetId } : item;
  }
  const late = { ...item, aimedLate: true }, spec = announcedItemSpec(late);
  return spec && spec.min !== 0 && !spec.optional && zoneTargetCandidates(state, spec, item.controller).length >= (spec.min ?? 1) ? late : item;
};

/**
 * A trigger that now asks for its mode or target as it goes on the stack is
 * asked for it (CR 603.3c, 603.3d); one whose mode was chosen already keeps it.
 */
const announceAgain = state => {
  if (!state?.stack?.length || openRequestsOf(state).length) return state;
  const stack = state.stack.map(item => item.card?.isTrigger && item.card.ability?.collapseModes && item.chosenModes?.length === 1
    ? collapseAnnouncedMode(item, item.chosenModes[0]) : aimedAgain(state, item));
  return stack.some((item, i) => item.card?.isTrigger || item !== state.stack[i]) ? announceZoneTargets({ ...state, stack }) : state;
};

/**
 * Version 0.101.0 left the seat such an effect waits for under another computer
 * seat's name when AI2 or AI3 had made it (mirror.js). The record still says
 * whose it is: an emblem or a shield "until your next turn" its controller's, a
 * card that comes back at that player's end step its owner's. A lock on a
 * card's name says nothing more; it ends with the turn of the seat it names.
 */
const WAITS = [['emblems', 'until', 'controller'], ['combatPreventionEffects', 'until', 'controller'], ['delayedDepartures', 'endOf', 'owner']];
const waitsForItsOwn = state => WAITS.reduce((s, [list, field, whose]) => {
  const wrong = it => !!it?.[field] && !!it[whose] && it[field] !== it[whose];
  return s?.[list]?.some(wrong) ? { ...s, [list]: s[list].map(it => (wrong(it) ? { ...it, [field]: it[whose] } : it)) } : s;
}, state);

/**
 * A match as it was saved, ready for this version to play on. `playable` is
 * the table's own test of the questions left open in it: one that could be
 * asked before and could not any more is left as it was.
 */
export const matchReadAgain = (match, { stamps = null, playable = () => true } = {}) => {
  let saved = match;
  try {
    saved = olderControlAurasNoted(waitsForItsOwn(match));
    const { state } = readWaitingAgain(saved, Array.isArray(stamps) ? stamps : null), ready = announceAgain(state);
    return playable(ready) || !playable(saved) ? ready : saved;
  } catch { return saved; }
};
