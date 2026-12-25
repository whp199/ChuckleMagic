// What a card may cost instead of its mana cost (CR 118.9): the condition
// under which the other price is offered, and the price itself. The parsers
// answer null for a condition or a payment outside their vocabulary, and the
// line then counts as unread. Payments are cast-cost atoms, as an additional
// cost's are; conditions are asked of the table and of this turn's ledgers.
import { opponentsOf, seatsOf, zoneKey, asSeat, labelFor } from './seats';
import { computeStatics } from './statics';
import { matchesFilter } from './abilityCosts';
import { cardColors } from './colors';
import { cantGainLife } from './lifeGain';

const WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
const countOf = word => WORDS[String(word || '').toLowerCase()] ?? (/^\d+$/.test(word || '') ? Number(word) : null);
const COLOR = '(?:white|blue|black|red|green)';
const TYPE = '(?:creature|artifact|enchantment|land|permanent|Plains|Island|Swamp|Mountain|Forest)';
/** The things these lines speak of: a colour, a card or basic land type, and flying. */
const THING = new RegExp(`^(?:nontoken )?(?:${COLOR} )?${TYPE}(?: with flying)?$`, 'i');
const SPELL = new RegExp(`^(?:${COLOR} ?)?(?:(?:instant|sorcery|creature|artifact|enchantment|instant or sorcery) ?)?$`, 'i');
const singular = text => String(text || '').trim().replace(/\b(creature|artifact|enchantment|land|permanent|Island|Swamp|Mountain|Forest)s\b/i, '$1');
const thing = text => { const t = singular(text); return THING.test(t) ? t.toLowerCase() : null; };

const CONDITIONS = [
  [/^it['’]s your turn$/i, () => ({ is: 'yourTurn' })],
  [/^you attacked this turn$/i, () => ({ is: 'attacked' })],
  [/^you have no land cards in hand$/i, () => ({ is: 'noLandInHand' })],
  [/^(you|an opponent) controls? an? (.+)$/i, m => thing(m[2]) && { is: 'controls', who: /^you$/i.test(m[1]) ? 'you' : 'opponent', filter: thing(m[2]) }],
  [/^an opponent searched their library this turn$/i, () => ({ is: 'searched' })],
  [/^a creature spell you cast this turn was countered by a spell or ability an opponent controlled$/i, () => ({ is: 'countered' })],
  [/^an opponent gained life this turn$/i, () => ({ is: 'gainedLife' })],
  [/^an opponent drew (\w+) or more cards this turn$/i, m => countOf(m[1]) && { is: 'drew', min: countOf(m[1]) }],
  [/^an opponent cast an? (.*?)\s?spell this turn$/i, m => SPELL.test(m[1]) && { is: 'cast', who: 'opponent', spell: m[1].toLowerCase() }],
  [/^you['’]ve cast another (.*?)\s?spell this turn$/i, m => SPELL.test(m[1]) && { is: 'cast', who: 'you', spell: m[1].toLowerCase() }],
  [/^an opponent had (?:(\w+) or more|an?) (.+?) enter(?: the battlefield)? under their control this turn$/i, m =>
    thing(m[2]) && (!m[1] || countOf(m[1])) && { is: 'entered', min: m[1] ? countOf(m[1]) : 1, filter: thing(m[2]) }],
  [/^an opponent had (\w+) or more cards put into their graveyard from anywhere this turn$/i, m => countOf(m[1]) && { is: 'buried', min: countOf(m[1]) }],
  [/^you['’]ve been dealt damage by (\w+) or more creatures this turn$/i, m => countOf(m[1]) && { is: 'damagedBy', min: countOf(m[1]) }],
  [/^(?:(an?)|(\w+) or more|exactly (\w+)) (.+?) (?:is|are) attacking$/i, m => {
    const count = countOf(m[1] || m[2] || m[3]);
    return count && thing(m[4]) && { is: 'attacking', min: count, ...(m[3] ? { exactly: true } : {}), filter: thing(m[4]) };
  }]
];

/** "an opponent controls a Forest and you control an Island" -> { kind: 'altCost', all: [...] }, or null. */
export const parseAltCostCondition = (text) => {
  const all = String(text || '').trim().split(/\s+and\s+(?=(?:you|an opponent)\s)/i).map(part => {
    for (const [re, build] of CONDITIONS) { const m = part.match(re); if (m) return build(m) || null; }
    return null;
  });
  return all.length && all.every(Boolean) ? { kind: 'altCost', all } : null;
};

const fits = (typeLine, colors, words) => words.split(/\s+/).filter(Boolean).every(word => /^(?:white|blue|black|red|green)$/.test(word) ? colors.has(word)
  : new RegExp(`\\b${word}\\b`, 'i').test(typeLine));
const castFits = (record, spell) => {
  const [first, rest] = spell.split(/ or /);
  const colors = cardColors(record);
  if (!rest) return fits(record.typeLine || '', colors, first);
  const lead = first.split(' ').slice(0, -1).join(' ');
  return fits(record.typeLine || '', colors, first) || fits(record.typeLine || '', colors, `${lead} ${rest}`);
};

const partHolds = (state, part, seat, live) => {
  const foes = () => opponentsOf(state, seat);
  const board = side => (state[zoneKey(side, 'Battlefield')] || []).filter(c => c && !c.phasedOut);
  switch (part.is) {
    case 'yourTurn': return state.activePlayer === seat;
    case 'attacked': return Number(state.attackedWithThisTurn?.[seat]) > 0;
    case 'noLandInHand': return !(state[zoneKey(seat, 'Hand')] || []).some(c => /\bland\b/i.test(c.typeLine || ''));
    case 'controls': return (part.who === 'you' ? [seat] : foes()).some(side => board(side).some(c => matchesFilter(c, part.filter, null, live())));
    case 'searched': return foes().some(side => !!state.librariesSearchedThisTurn?.[side]);
    case 'countered': return !!state.creatureSpellCounteredThisTurn?.[seat];
    case 'gainedLife': return foes().some(side => Number(state.lifeGainedThisTurn?.[side]) > 0);
    case 'drew': return foes().some(side => (Number(state.drawsThisTurn?.[side]) || 0) >= part.min);
    // The spell asking is still in its owner's hand, so any on record is another.
    case 'cast': return (part.who === 'you' ? [seat] : foes()).some(side => (state.spellsCastThisTurn?.[side]?.cards || []).some(c => castFits(c, part.spell)));
    case 'entered': return foes().some(side => (state.entriesThisTurn?.[side] || []).filter(e => fits(e.typeLine || '', new Set(e.colors || []), part.filter)).length >= part.min);
    case 'buried': return foes().some(side => (state.cardsBuriedThisTurn?.[side]?.length || 0) >= part.min);
    case 'damagedBy': return new Set((state.creatureDamageThisTurn || []).filter(r => r.seat === seat && r.creature).map(r => r.sourceId)).size >= part.min;
    case 'attacking': {
      const n = seatsOf(state).flatMap(board).filter(c => c.attacking && matchesFilter(c, part.filter, null, live())).length;
      return part.exactly ? n === part.min : n >= part.min;
    }
    default: return false;
  }
};

/** Does the condition hold for `controller` now? The table's statics are worked out once, and only when asked for. */
export const altCostConditionHolds = (state, condition, controller) => {
  if (!state || condition?.kind !== 'altCost') return false;
  let statics = null;
  const live = () => (statics ||= computeStatics(state));
  const seat = asSeat(controller, 'ai');
  return condition.all.every(part => partHolds(state, part, seat, live));
};

const PAYMENTS = [
  [/^sacrifice (\w+) (.+)$/i, m => {
    const count = countOf(m[1]), nontoken = /^nontoken /i.test(m[2]), what = m[2].replace(/^nontoken /i, '');
    // "four Eldrazi Spawn": a creature type of two words, the same in the plural.
    const filter = thing(what) || (/^Eldrazi Spawn$/.test(what) ? 'eldrazi spawn' : null);
    return count && filter && { kind: 'sacrifice', count, filter, ...(nontoken ? { nontoken: true } : {}) };
  }],
  [/^return (\w+) (basic land|.+?)(?: you control)? to (?:its|their) owner['’]s hand$/i, m => {
    const count = countOf(m[1]), filter = /^basic land$/i.test(m[2]) ? 'basic land' : thing(m[2]);
    return count && filter && { kind: 'sacrifice', returnToHand: true, altCost: true, count, filter };
  }],
  [/^tap (\w+) untapped (.+?) you control( with flying)?$/i, m => {
    const count = countOf(m[1]), filter = thing(`${m[2]}${m[3] || ''}`) || (/^Dwarves$/.test(m[2]) ? 'dwarf' : null);
    return count && filter && { kind: 'tapOther', altCost: true, count, filter };
  }],
  [/^discard an? (.+?) card( and another card)?$/i, m => {
    const filter = thing(m[1]);
    return filter && (m[2] ? { kind: 'discard', amount: 2, including: filter } : { kind: 'discard', amount: 1, filter });
  }],
  [/^exile (\w+) (.+?) cards? from your graveyard$/i, m => countOf(m[1]) && thing(m[2]) && { kind: 'exile', count: countOf(m[1]), filter: `${thing(m[2])} card` }],
  [new RegExp(`^exile the top (\\w+) (${COLOR}) cards of your graveyard$`, 'i'), m => countOf(m[1]) && { kind: 'exile', count: countOf(m[1]), filter: `${m[2].toLowerCase()} card`, top: true }],
  [/^reveal your hand$/i, () => ({ kind: 'revealHand' })],
  [/^have an opponent gain (\d+) life$/i, m => ({ kind: 'opponentGainsLife', amount: Number(m[1]) })],
  [/^have each other player gain (\d+) life$/i, m => ({ kind: 'othersGainLife', amount: Number(m[1]) })]
];

/** One payment of an alternative cost beyond mana, life and cards of a colour from the hand, or null. */
export const parseAltCostPayment = (part) => {
  for (const [re, build] of PAYMENTS) { const m = String(part || '').trim().match(re); if (m) return build(m) || null; }
  return null;
};

/** In words, for the choice, the log and the model's prompt; null for an atom this file did not write. */
export const altCostPaymentWords = (atom) => {
  const many = (n, noun) => {
    const name = String(noun).replace(/\b(plains|island|swamp|mountain|forest|eldrazi spawn|dwarf)\b/g, w => w.replace(/\b[a-z]/g, l => l.toUpperCase()));
    if (n === 1) return `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name}`;
    return `${n} ${name.replace(/\b(creature|artifact|enchantment|land|permanent|Island|Swamp|Mountain|Forest)\b/, '$1s').replace('Dwarf', 'Dwarves')}`;
  };
  if (atom.kind === 'sacrifice' && atom.returnToHand) return `return ${many(atom.count, atom.filter)} you control to ${atom.count === 1 ? 'its' : 'their'} owner's hand`;
  if (atom.kind === 'sacrifice' && !atom.color) return `sacrifice ${many(atom.count, atom.filter)}`;
  if (atom.kind === 'tapOther') return `tap ${many(atom.count, `untapped ${atom.filter}`)} you control`;
  if (atom.kind === 'discard') return atom.including ? `discard ${many(1, atom.including)} card and another card` : `discard ${many(1, atom.filter)} card`;
  if (atom.kind === 'exile') return atom.top ? `exile the top ${atom.count} ${atom.filter}s of your graveyard` : `exile ${many(atom.count, atom.filter)} from your graveyard`;
  if (atom.kind === 'revealHand') return 'reveal your hand';
  if (atom.kind === 'opponentGainsLife') return `have an opponent gain ${atom.amount} life`;
  if (atom.kind === 'othersGainLife') return `have each other player gain ${atom.amount} life`;
  return null;
};

/** "have an opponent gain 3 life": the payer says which one, so it is a choice with a branch for each; the atoms. */
export const opponentGainChoice = (state, controller, atom) => {
  const foes = opponentsOf(state || {}, asSeat(controller, 'ai'));
  const life = seat => Number(state?.[zoneKey(seat, 'Life')]) || 0;
  const strongest = foes.reduce((best, seat, i) => life(seat) > life(foes[best]) ? i : best, 0);
  const options = foes.map(seat => [{ kind: 'seatGainsLife', seat, amount: atom.amount }]);
  return options.length === 1 ? options[0] : [{ kind: 'choice', declined: strongest, options, labels: foes.map(seat => `${labelFor(seat)} gains ${atom.amount} life`) }];
};

const gainers = (state, controller, atom) => atom.kind === 'seatGainsLife' ? [atom.seat] : opponentsOf(state, asSeat(controller, 'ai'));

/** Why a life gift can't be made (CR 119.7: a cost that has a player gain life can't be paid while that player can't), or null. */
export const lifeGiftProblem = (state, controller, costs) => {
  for (const atom of costs) if (atom.kind === 'seatGainsLife' || atom.kind === 'othersGainLife') {
    const seat = gainers(state, controller, atom).find(s => cantGainLife(state, s));
    if (seat) return `${labelFor(seat)} can't gain life, so this cost can't be paid.`;
  }
  return null;
};

/** The payments only an alternative cost makes: what the applier does, and the lines of the log. */
export const altCostPaid = (state, controller, costs) => {
  const seat = asSeat(controller, 'ai'), mutations = [], lines = [];
  for (const atom of costs) {
    if (atom.kind === 'seatGainsLife' || atom.kind === 'othersGainLife') for (const who of gainers(state, controller, atom)) {
      mutations.push({ type: 'CHANGE_LIFE', target: who, amount: atom.amount });
      lines.push(`[Cost] ${labelFor(who)} gains ${atom.amount} life.`);
    }
    if (atom.kind === 'revealHand') {
      const hand = state[zoneKey(seat, 'Hand')] || [];
      lines.push(`[Cost] ${labelFor(seat)} reveals their hand: ${hand.length ? hand.map(c => `"${c.name}"`).join(', ') : 'no cards'}.`);
    }
  }
  return { mutations, lines };
};
