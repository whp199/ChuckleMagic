// EDHREC cluster 137 — the live count an ability is sized by, said the same
// way to every seat: the model's prompt ("Now: X = 3 (Gates you control)"),
// the human's card menu, and the practice seat's valuation. The count is the
// one the effect reads as it resolves (resolveXAmount), taken on the board as
// it stands; a note never guesses a count it cannot read.
import { resolveXAmount, LIVE_COUNT_KINDS } from './abilities';

/** Every atom in the ability (nested riders included) sized by a live count. */
export const liveCountAtoms = (ability) => {
  const out = [];
  const walk = (effects) => (effects || []).forEach(e => {
    if (e?.xFrom && LIVE_COUNT_KINDS.has(e.xFrom.kind)) out.push(e);
    if (Array.isArray(e?.then)) walk(e.then);
  });
  walk(ability?.effects);
  return out;
};

const SCOPES = {
  'battlefield:you': 'you control', 'battlefield:opponent': 'your opponents control', 'battlefield:all': 'on the battlefield',
  'graveyard:you': 'in your graveyard', 'graveyard:opponent': "in your opponents' graveyards", 'graveyard:all': 'in all graveyards',
  'hand:you': 'in your hand'
};

/** A short phrase for what the count counts, from the descriptor alone. */
export const describeCount = (xFrom) => {
  switch (xFrom?.kind) {
    case 'count': {
      if (xFrom.metric === 'sum') return xFrom.parts.map(describeCount).join(' and ');
      if (xFrom.metric) return { lifeTotal: 'your life total', devotion: 'your devotion', colorsAmong: 'colors among your permanents',
        tribalMax: 'your largest creature type', sameNameMax: 'your largest set of same-named permanents',
        attachedToCreature: 'your Auras attached to creatures', greatestMv: `the greatest mana value among your ${xFrom.filter || 'permanents'}`,
        attachedToSubject: 'Auras and Equipment attached to it', subjectCounters: 'counters on it', sourceCounters: 'counters on the source',
        sameNameAsSubject: 'others with its name' }[xFrom.metric] || 'the count';
      const noun = [...(xFrom.qualifiers || []).map(q => `${q.neg ? 'non' : ''}${q.word}`),
        Array.isArray(xFrom.filter) ? xFrom.filter.join(' or ') : xFrom.filter || 'cards'].join(' ');
      return `${xFrom.distinctNames ? 'differently named ' : ''}${xFrom.excludeSelf ? 'other ' : ''}${noun} ${SCOPES[`${xFrom.zone}:${xFrom.of}`] || ''}`.trim();
    }
    case 'selfCounters': return `${xFrom.counterType === '*' ? '' : `${xFrom.counterType} `}counters on it`;
    case 'drawsThisTurn': return 'cards you have drawn this turn';
    case 'tokensCreatedThisTurn': return 'tokens you have created this turn';
    case 'greatestStat': return `the greatest ${xFrom.stat} among your creatures`;
    case 'creaturesWithPower': return `your creatures with power ${xFrom.max !== undefined ? `${xFrom.max} or less` : `${xFrom.min} or greater`}`;
    case 'creaturesWithCounter': return `your creatures with a ${xFrom.counterType} counter`;
    case 'selfPower': return 'its power';
    default: return 'the count';
  }
};

/** The ability's first live count, for `seat`, or null. */
export const liveCountOf = (state, ability, card, seat) => {
  const atom = liveCountAtoms(ability)[0];
  if (!atom || !state) return null;
  const n = resolveXAmount(atom.xFrom, { state, controller: seat, sourceCard: card });
  return Number.isFinite(n) ? { n, atom } : null;
};

/** "X = 3 now (Gates you control)", or null. */
export const countNoteFor = (state, ability, card, seat) => {
  const live = liveCountOf(state, ability, card, seat);
  return live ? `X = ${live.n} now (${describeCount(live.atom.xFrom)})` : null;
};
