// EDHREC cluster 148 — statics that hold "as long as" something is true:
// "This creature has haste as long as an opponent has 10 or less life."
// (Bloodghast), "As long as you have 30 or more life, this creature gets
// +5/+5 and has flying." (Serra Ascendant), "Saprolings you control get +2/+2
// as long as you have the city's blessing." (Tendershoot Dryad), and the rest
// of the family. The condition is read here and asked each time the statics
// map is built (statics.js activeGrantSentences); the static sentence behind
// it is the anthem path's, or the self static below.
import { zoneKey, opponentsOf, isEliminated, seatsOf } from './seats';
import { normalizeCounters } from '../services/rules';
import { distinctCardTypes, cardTypeLinesOf } from './cardTypes';
import { hasMaxSpeed } from './speed';
import { turnOrdinal } from './phases';
import { selfNamesOf } from './cardNames';
import { canTellStory } from './storied';

const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const num = w => (/^\d+$/.test(w) ? Number(w) : WORDS[String(w).toLowerCase()] ?? null);
const N = '(one|two|three|four|five|six|seven|eight|nine|ten|\\d+)';
// One pattern per type word, built once: the conditions are asked every time
// the statics map is built, over every permanent and graveyard card.
const TYPE_RES = new Map();
const typeRe = type => {
  if (!TYPE_RES.has(type)) TYPE_RES.set(type, new RegExp(`\\b${type}\\b`, 'i'));
  return TYPE_RES.get(type);
};

const CONDITIONS = [
  [new RegExp(`^you have ${N} or more life$`, 'i'), m => ({ kind: 'lifeAtLeast', n: num(m[1]) })],
  [new RegExp(`^an opponent has ${N} or less life$`, 'i'), m => ({ kind: 'opponentLifeAtMost', n: num(m[1]) })],
  [/^you have the city['’]s blessing$/i, () => ({ kind: 'cityBlessing' })],
  // EDHREC cluster 553 — storied's designation (engine/storied.js).
  [/^you have an enduring story$/i, () => ({ kind: 'enduringStory' })],
  // EDHREC cluster 555 — a dungeon completed (engine/venture.js) and the
  // initiative (engine/initiative.js).
  [/^you['’]ve completed a dungeon$/i, () => ({ kind: 'completedDungeon' })],
  [/^you have the initiative$/i, () => ({ kind: 'hasInitiative' })],
  [new RegExp(`^there are ${N} or more card types among cards in your graveyard$`, 'i'), m => ({ kind: 'graveyardCardTypes', min: num(m[1]) })],
  [new RegExp(`^there are ${N} or more (land|creature|instant|sorcery|artifact|enchantment) cards in your graveyard$`, 'i'),
    m => ({ kind: 'graveyardTypeCount', min: num(m[1]), type: m[2].toLowerCase() })],
  // EDHREC cluster 380 — threshold: "there are seven or more cards in your
  // graveyard" (Theorix Metamage, Void Extrapolator; Werebear), and the older
  // "seven or more cards are in your graveyard".
  [new RegExp(`^(?:there are ${N} or more cards in your graveyard|${N} or more cards are in your graveyard)$`, 'i'), m => ({ kind: 'graveyardCount', min: num(m[1] || m[2]) })],
  [new RegExp(`^you have at least ${N} life more than your starting life total$`, 'i'), m => ({ kind: 'lifeOverStarting', n: num(m[1]) })],
  [/^it['’]s untapped$/i, () => ({ kind: 'selfUntapped' })],
  // EDHREC cluster 215 — "As long as this creature is monstrous, it has trample".
  [/^(?:this creature|it) is monstrous$/i, () => ({ kind: 'selfMonstrous' })],
  // EDHREC cluster 245 — "This creature has hexproof as long as it entered this turn." (Drownyard Behemoth).
  [/^(?:this creature|it) entered this turn$/i, () => ({ kind: 'selfEnteredThisTurn' })],
  // EDHREC cluster 252 — "As long as this creature is renowned, it has menace."
  [/^(?:this creature|it) is renowned$/i, () => ({ kind: 'selfRenowned' })],
  // EDHREC cluster 358 — and "this creature has four or more …" (Voice of the Blessed).
  // EDHREC cluster 372 — of any kind (Armored Scrapgorger's oil counters).
  [new RegExp(`^(?:it|this creature) has ${N} or more ([\\w+/-]+) counters on it$`, 'i'), m => ({ kind: 'selfCounters', counterType: m[2].toLowerCase(), min: num(m[1]) })],
  // EDHREC cluster 372 — Svyelun's "at least two other Merfolk", Agent Frank
  // Horrigan's "it attacked this turn", Lyse Hext's noncreature spells, and
  // K-9's "K-9 is untapped" (its own name, as a static's subject is read).
  [new RegExp(`^you control at least ${N} other ([A-Z][a-z]+)$`), m => ({ kind: 'controlOtherTypeAtLeast', min: num(m[1]), type: m[2] })],
  [/^(?:it|this creature) attacked this turn$/i, () => ({ kind: 'selfAttackedThisTurn' })],
  [new RegExp(`^you['’]ve cast ${N} or more noncreature spells this turn$`, 'i'), m => ({ kind: 'noncreatureSpellsAtLeast', min: num(m[1]) })],
  [/^(?:this (?:creature|artifact|permanent)|[A-Z][\w'’-]*(?: [A-Z][\w'’-]*)*) is untapped$/, () => ({ kind: 'selfUntapped' })],
  // EDHREC cluster 253 — "as long as it has a +1/+1 counter on it" (Chaos Imps).
  [/^it has an? \+1\/\+1 counter on it$/i, () => ({ kind: 'selfCounters', counterType: '+1/+1', min: 1 })],
  [new RegExp(`^you control ${N} or more (artifacts|creatures|enchantments|lands)$`, 'i'), m => ({ kind: 'controlCount', min: num(m[1]), type: m[2].toLowerCase().slice(0, -1) })],
  [/^you control your commander$/i, () => ({ kind: 'controlsCommander' })],
  // EDHREC cluster 358 — Essence Channeler, Elenda, Saint of Dusk, Toby, Beastie
  // Befriender, Ozai, the Phoenix King.
  [/^you['’]ve lost life this turn$/i, () => ({ kind: 'lostLifeThisTurn' })],
  [/^your life total is greater than your starting life total$/i, () => ({ kind: 'lifeOverStarting', n: 1 })],
  [new RegExp(`^your life total is at least ${N} greater than your starting life total$`, 'i'), m => ({ kind: 'lifeOverStarting', n: num(m[1]) })],
  [new RegExp(`^you control ${N} or more creature tokens$`, 'i'), m => ({ kind: 'creatureTokensAtLeast', min: num(m[1]) })],
  [new RegExp(`^you have ${N} or more unspent mana$`, 'i'), m => ({ kind: 'unspentManaAtLeast', n: num(m[1]) })],
  [/^an opponent controls an? (planeswalker|creature|artifact|enchantment)$/i, m => ({ kind: 'opponentControls', type: m[1].toLowerCase() })],
  // EDHREC cluster 282 — "As long as it's your turn, …" (and "During your turn, …", staticConditionOf).
  [/^it['’]s your turn$/i, () => ({ kind: 'yourTurn' })],
  // EDHREC cluster 305 — Merry, Esquire of Rohan: "as long as it's equipped".
  [/^it['’]s equipped$/i, () => ({ kind: 'selfEquipped' })],
  // EDHREC cluster 471 — Elturel Survivors: "As long as this creature is attacking, …".
  [/^(?:this creature|it) is attacking$/i, () => ({ kind: 'selfAttacking' })],
  // EDHREC cluster 558 — corrupted: "As long as an opponent has three or more
  // poison counters, this creature has double strike" (Apostle of Invasion,
  // Bonepicker Skirge), and "as long as an opponent is poisoned" (Viridian
  // Betrayers: one or more poison counters).
  [new RegExp(`^an opponent has ${N} or more poison counters$`, 'i'), m => ({ kind: 'opponentPoisonAtLeast', min: num(m[1]) })],
  [/^an opponent is poisoned$/i, () => ({ kind: 'opponentPoisonAtLeast', min: 1 })]
];

/** A condition clause read, or null. */
export const readStaticCondition = (text) => {
  const t = String(text || '').trim().replace(/\.$/, '');
  for (const [re, build] of CONDITIONS) {
    const m = t.match(re);
    if (m) { const c = build(m); return Object.values(c).every(v => v !== null) ? c : null; }
  }
  return null;
};

/**
 * "As long as C, S" or "S as long as C": `{ sentence, condition }`, or null
 * when either half is not read. "… also get …" (Jetmir) is the anthem's own
 * sentence ("also" only says it adds to the line above it).
 */
export const staticConditionOf = (text) => {
  // EDHREC cluster 282 — "During your turn, Cid has flying." is the same
  // condition as "As long as it's your turn".
  const during = String(text || '').replace(/\s*\([^)]*\)/g, '').trim().replace(/\.$/, '').match(/^during your turn, (.+)$/i);
  if (during && !/^(?:you|your opponents|each opponent|players)\b/i.test(during[1])) return { sentence: during[1], condition: { kind: 'yourTurn' } };
  if (!/\bas long as\b/i.test(text || '')) return null;
  const t = String(text || '').replace(/\s*\([^)]*\)/g, '').trim().replace(/\.$/, '');
  const leading = t.match(/^as long as (.+?), (.+)$/i);
  const trailing = !leading && t.match(/^(.+?) as long as (.+)$/i);
  const [sentence, clause] = leading ? [leading[2], leading[1]] : trailing ? [trailing[1], trailing[2]] : [null, null];
  const condition = clause && readStaticCondition(clause);
  if (!condition) return null;
  // EDHREC cluster 215 — "As long as this creature is monstrous, it has …": "it" is this creature.
  const own = condition.kind === 'selfMonstrous' || condition.kind === 'selfUntapped' || condition.kind === 'selfCounters' || condition.kind === 'selfEnteredThisTurn' || condition.kind === 'selfRenowned' || condition.kind === 'selfEquipped' || condition.kind === 'selfAttackedThisTurn' || condition.kind === 'selfAttacking';
  return { sentence: (own ? sentence.replace(/^it\b/i, 'this creature') : sentence).replace(/\byou control also (get|have)\b/i, 'you control $1'), condition };
};

const lifeOf = (state, seat) => Number(state?.[zoneKey(seat, 'Life')]) || 0;
const fieldOf = (state, seat) => (state?.[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut);

/** Does the condition hold for `side`, the controller of `source`, now? */
export const staticConditionHolds = (condition, state, side, source) => {
  if (!condition || !state) return false;
  switch (condition.kind) {
    // EDHREC cluster 232 — "Max speed — …" (engine/speed.js).
    case 'maxSpeed': return hasMaxSpeed(state, side);
    case 'lifeAtLeast': return lifeOf(state, side) >= condition.n;
    case 'opponentLifeAtMost': return opponentsOf(state, side).some(s => !isEliminated(state, s) && lifeOf(state, s) <= condition.n);
    case 'opponentPoisonAtLeast': return opponentsOf(state, side).some(s => !isEliminated(state, s) && (Number(state.playerCounters?.[s]?.poison) || 0) >= condition.min);
    // The stamped designation (ascend.js keeps it); a board of ten with an
    // ascend source counts before the stamp lands. Read without the statics
    // map, which is the one being built.
    case 'cityBlessing': return !!state.cityBlessing?.[side] ||
      (fieldOf(state, side).length >= 10 && fieldOf(state, side).some(c => /(?:^|\n)ascend\b/i.test(c.rulesText || '')));
    // EDHREC cluster 553 — the stamp, or the count met before it lands.
    case 'enduringStory': return !!state.enduringStory?.[side] || canTellStory(state, side);
    // EDHREC cluster 555 — the seat's completed dungeons, and who has the initiative.
    case 'completedDungeon': return (state.dungeons?.[side]?.completed || []).length > 0;
    case 'hasInitiative': return !!side && state.initiative === side;
    // A split card counts both halves' types (CR 709.4).
    case 'graveyardCardTypes': return distinctCardTypes((state[zoneKey(side, 'Graveyard')] || []).flatMap(cardTypeLinesOf)).length >= condition.min;
    case 'graveyardCount': return (state[zoneKey(side, 'Graveyard')] || []).length >= condition.min;
    case 'graveyardTypeCount': return (state[zoneKey(side, 'Graveyard')] || [])
      .filter(c => cardTypeLinesOf(c).some(line => typeRe(condition.type).test(line))).length >= condition.min;
    case 'lifeOverStarting': {
      const start = state.startingLife?.[side];
      return lifeOf(state, side) >= (Number.isFinite(start) ? start : 40) + condition.n;
    }
    case 'yourTurn': return state.activePlayer === side;
    case 'selfUntapped': return !!source && !source.tapped;
    case 'selfMonstrous': return !!source?.monstrous;
    case 'selfAttacking': return !!source?.attacking;
    case 'selfEnteredThisTurn': return !!source && source.enteredTurn === turnOrdinal(state);
    case 'selfRenowned': return !!source?.renowned;
    case 'selfEquipped': return !!source && seatsOf(state).some(s => fieldOf(state, s).some(c => c.attachedTo === source.instanceId && /\bequipment\b/i.test(c.typeLine || '')));
    case 'selfCounters': return (normalizeCounters(source || {})[condition.counterType] || 0) >= condition.min;
    case 'controlCount': return fieldOf(state, side).filter(c => typeRe(condition.type).test(c.typeLine || '')).length >= condition.min;
    // A changeling is every creature type; the printed keyword is read, as
    // the statics map is the one being built.
    case 'controlOtherTypeAtLeast': return fieldOf(state, side).filter(c => c.instanceId !== source?.instanceId &&
      /\bcreature\b/i.test(c.typeLine || '') && (typeRe(condition.type).test(c.typeLine || '') ||
        (c.keywords || []).some(k => /^changeling$/i.test(k)))).length >= condition.min;
    case 'selfAttackedLastTurn': return !!source?.attackedLastTurn;
    case 'opponentCreatures': return opponentsOf(state, side).some(s => fieldOf(state, s).filter(c => typeRe('creature').test(c.typeLine || '')).length >= condition.min);
    case 'selfAttackedThisTurn': return (Number(source?.attacksThisTurn) || 0) > 0;
    case 'noncreatureSpellsAtLeast': return (Number(state.spellsCastThisTurn?.[side]?.noncreature) || 0) >= condition.min;
    case 'controlsCommander': return fieldOf(state, side).some(c => c.isCommander && (c.owner ?? side) === side);
    case 'lostLifeThisTurn': return (Number(state.lifeLostThisTurn?.[side]) || 0) > 0;
    case 'creatureTokensAtLeast': return fieldOf(state, side).filter(c => c.isToken && /\bcreature\b/i.test(c.typeLine || '')).length >= condition.min;
    case 'unspentManaAtLeast': return ['W', 'U', 'B', 'R', 'G', 'C'].reduce((n, k) => n + (Number(state[zoneKey(side, 'ManaPool')]?.[k]) || 0), 0) >= condition.n;
    case 'opponentControls': return seatsOf(state).some(s => s !== side && !isEliminated(state, s) &&
      fieldOf(state, s).some(c => typeRe(condition.type).test(c.typeLine || '')));
    default: return false;
  }
};

/**
 * A static about the source itself: "this creature gets +5/+5 and has
 * flying", "Syr Ginger has trample, hexproof, and haste", "this creature gets
 * +2/+2, has flying, and attacks each combat if able". Returns `{ power,
 * toughness, keywordText, mustAttack }` (the keyword text is parsed by the
 * statics' own keyword reader), or null. Read once per (name, sentence):
 * the anthem loop asks every sentence of every source each time the map is
 * built, and the records are read, never written.
 */
const SELF_STATICS = new Map();
export const selfStaticOf = (sentence, source) => {
  const key = `${source?.name || ''}\u0001${sentence || ''}`;
  if (SELF_STATICS.has(key)) return SELF_STATICS.get(key);
  if (SELF_STATICS.size > 5000) SELF_STATICS.clear();
  const read = readSelfStatic(sentence, source);
  SELF_STATICS.set(key, read);
  return read;
};

const readSelfStatic = (sentence, source) => {
  const t = String(sentence || '').trim().replace(/\.$/, '');
  // EDHREC cluster 372 — every name the card calls itself (cardNames.js), a
  // legendary's first name too ("Svyelun" of Svyelun of Sea and Sky).
  const names = selfNamesOf(source).sort((a, b) => b.length - a.length).map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const subject = t.match(new RegExp(`^(?:this creature|~${names.length ? `|${names.join('|')}` : ''}) (.+)$`, 'i'));
  if (!subject) return null;
  // A sentence with a condition of its own is not a self static: "has
  // hexproof unless it's attacking" (Tromokratis), "has flying and trample if
  // it devoured a creature" (Hellkite Hatchling). "… if able" is the
  // requirement's own wording, not a condition.
  if (/\b(?:unless|while|except|during)\b|\bif\b(?! able\b)/i.test(subject[1])) return null;
  let rest = subject[1], power = 0, toughness = 0, mustAttack = false, keywordText = '';
  // EDHREC cluster 358 — "Elenda gets an additional +5/+5" adds to the line above it.
  const pt = rest.match(/^gets (?:an additional )?([+-]\d+)\/([+-]\d+)(.*)$/i);
  if (pt) { power = Number(pt[1]); toughness = Number(pt[2]); rest = pt[3]; }
  rest = rest.replace(/^,?\s*(?:and\s+)?/i, '');
  const attack = /,?\s*(?:and\s+)?attacks each combat if able$/i;
  if (attack.test(rest)) { mustAttack = true; rest = rest.replace(attack, '').trim(); }
  if (rest) {
    const has = rest.match(/^has (.+)$/i);
    if (!has) return null;
    keywordText = has[1];
  }
  return pt || keywordText || mustAttack ? { power, toughness, keywordText, mustAttack } : null;
};

/** "this creature gets +2/+2 and other creatures you control get +2/+2 and
 * have trample" (Thunderfoot Baloth): the self part and the lord part. */
export const splitSelfAndOthers = (sentence) => {
  const t = String(sentence || '').trim().replace(/\.$/, '');
  const m = t.match(/^(this creature gets [+-]\d+\/[+-]\d+) and (other creatures you control get .+)$/i);
  if (m) return [m[1], m[2]];
  // EDHREC cluster 358 — "this creature gets +2/+2 and creatures you control
  // have vigilance" (Angelic Field Marshal); "Dion and other Knights you
  // control have flying", "Yuna and enchantment creatures you control have
  // trample, …": the named card's own grant and the others'.
  const have = t.match(/^(this creature gets [+-]\d+\/[+-]\d+) and ((?:other )?creatures you control have .+)$/i);
  if (have) return [have[1], have[2]];
  const both = t.match(/^(this creature|[A-Z][\w'’-]*(?: [A-Z][\w'’-]*)*) and ((?:other )?[\w ]+? you control) have (.+)$/);
  return both ? [`${both[1]} has ${both[3]}`, `${both[2]} have ${both[3]}`] : null;
};
