// What a permanent adds to or takes off the price of spells (CR 601.2f): "Dragon spells you cast cost {2} less to
// cast", "Blue spells and red spells you cast …", "During your turn, …", "… for each +1/+1 counter on this
// creature". A line is read whole or not at all: half a sentence makes the wrong spells cheap.
import { normalizeCounters } from '../services/rules';
import { normalizeCardName } from './cardNames';
import { cardColors } from './colors';
import { commanderEntries } from './commandZone';
import { kindOf, kindHolds } from './manaSpend';
import { countForEach } from './perEachDiscounts';
import { playerCountersOf } from './playerCounters';
import { rememberText } from './rememberedReads';
import { zoneKey, opponentsOf } from './seats';

const COLORS = ['white', 'blue', 'black', 'red', 'green'];
const LIST = /\s*,\s*(?:(?:and\/or|and|or)\s+)?|\s+(?:and\/or|and|or)\s+/i;
/** "Black creature", "Colorless Eldrazi", "Historic": what one spell must be, or null when a word is not known. */
const spellKind = phrase => {
  const out = { colors: [] }, rest = [];
  for (const word of phrase.replace(/ spells?$/i, '').toLowerCase().split(/\s+/).filter(Boolean)) {
    if (COLORS.includes(word)) out.colors.push(word);
    else if (word === 'historic' || word === 'arcane' || word === 'face-down') out[word] = true;
    else rest.push(word);
  }
  const kind = kindOf(rest.join(' '));
  return kind && { ...out, ...kind };
};

const WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const number = value => Number(value) || 0;
const nameOf = card => normalizeCardName(String(card?.name || '').split(' // ')[0]);
// What is counted besides the phrases a spell's own discount uses. `source` is the permanent, `spell` the spell.
const EACH = [
  [/^([\w+/-]+) counters? on (?:this \w+|[A-Z][\w',. -]*)$/, (v, m) => number(normalizeCounters(v.source)[m[1]])],
  [/^(experience|energy|poison|rad|ticket) counter you have$/, (v, m) => number(playerCountersOf(v.state, v.seat)[m[1]])],
  [/^1 life your opponents have lost this turn$/, v => opponentsOf(v.state, v.seat).reduce((n, seat) => n + Math.max(0, number(v.state.lifeLostThisTurn?.[seat])), 0)],
  [/^card your opponents have drawn this turn$/, v => opponentsOf(v.state, v.seat).reduce((n, seat) => n + number(v.state.drawsThisTurn?.[seat]), 0)],
  [/^time you['’]ve cast a commander from the command zone this game$/, v => commanderEntries(v.state[zoneKey(v.seat, 'CommandZone')]).reduce((n, entry) => n + number(entry.taxCount), 0)],
  // The spell itself has left the graveyard when its price is worked out (CR 601.2a).
  [/^card with the same name as that spell in your graveyard$/, v => (v.state[zoneKey(v.seat, 'Graveyard')] || [])
    .filter(c => c.instanceId !== v.spell.instanceId && nameOf(c) && nameOf(c) === nameOf(v.spell)).length],
  [/^creature token you control$/, v => (v.state[zoneKey(v.seat, 'Battlefield')] || [])
    .filter(c => !c.phasedOut && c.isToken && kindHolds({ types: ['creature'] }, c, v.lineOf(c), null, { staticsMap: v.statics })).length],
  [/^(artifact|creature|enchantment|land|planeswalker) you control$/, (v, m) => (v.state[zoneKey(v.seat, 'Battlefield')] || [])
    .filter(c => !c.phasedOut && kindHolds({ types: [m[1]] }, c, v.lineOf(c), null, { staticsMap: v.statics })).length],
  [/^([A-Z]\w+) you control$/, (v, m) => { const kind = kindOf(m[1]);
    return (v.state[zoneKey(v.seat, 'Battlefield')] || []).filter(c => !c.phasedOut && kindHolds(kind, c, v.lineOf(c), null, { staticsMap: v.statics })).length; }, m => !!kindOf(m[1])]
];
const eachOf = rememberText(phrase => {
  for (const [re, count, known] of EACH) { const m = re.exec(phrase); if (m && (!known || known(m))) return v => count(v, m); }
  return countForEach(phrase);
});
const WHEN = [
  [/^this creature is tapped$/i, v => !!v.source.tapped],
  [new RegExp(`^there are (${WORDS.join('|')}) or more ([A-Z]\\w+) cards in your graveyard$`), (v, m) => (v.state[zoneKey(v.seat, 'Graveyard')] || [])
    .filter(c => kindHolds(kindOf(m[2]), c, String(c.typeLine || ''), null, {})).length > WORDS.indexOf(m[1]), m => !!kindOf(m[2])]
];
const whenOf = rememberText(phrase => {
  for (const [re, holds, known] of WHEN) { const m = re.exec(phrase); if (m && (!known || known(m))) return v => holds(v, m); }
  return null;
});

const PRICE = /^(?:(.+?) )?spells?(?: (you|your opponents) cast)?( of the chosen type)? cost \{(\d+)\} (less|more) to cast(?: for each (.+?))?(?: as long as (.+))?$/i;
/**
 * `{ who, kinds, amount, sign, … }` for the line, or null. Plain data: a clause may be kept in the match.
 * `who` is whose spells ('you' | 'opponents' | 'all'), `kinds` the kinds of spell, any one of which will do
 * (a spell that is two of them is still made cheaper once), null for every spell.
 */
export const spellPriceOf = rememberText(line => {
  let text = String(line || '').replace(/\s*\([^)]*\)/g, '').trim().replace(/\.$/, '');
  const out = {};
  // Eminence works from the command zone as well (CR 207.2c is only the word; the sentence says where).
  const eminence = text.match(/^Eminence — As long as .+? is in the command zone or on the battlefield, other (.+)$/i);
  if (eminence) { text = eminence[1]; out.fromCommandZone = true; }
  // An ability word means nothing of itself (CR 207.2c); a chapter number and a bullet do.
  else if (!/^[IVX]+(?:, [IVX]+)* —/.test(text)) text = text.replace(/^[A-Z][\w' ]*? — (?=[A-Z])/, '');
  const turn = text.match(/^During (your turn|turns other than yours), (.+)$/i);
  if (turn) { text = turn[2]; out.turn = /^your/i.test(turn[1]) ? 'own' : 'others'; }
  const first = text.match(/^As long as ([^,]+), (.+)$/i);
  if (first) text = first[2];
  // "Creature spells you cast have affinity for artifacts": each of them costs {1} less for each artifact you control (CR 702.41a).
  const affinity = text.match(/^((?:.+ )?spells you cast) have affinity for (\w+)s$/i);
  if (affinity) text = `${affinity[1]} cost {1} less to cast for each ${affinity[2]} you control`;
  const m = text.match(PRICE);
  if (!m || (first && m[7])) return null;
  const kinds = m[1] ? m[1].split(LIST).map(spellKind) : null;
  if (kinds && (!kinds.length || kinds.some(kind => !kind))) return null;
  const when = first ? first[1] : m[7];
  if ((m[6] && !eachOf(m[6])) || (when && !whenOf(when))) return null;
  return { ...out, types: [], zones: null, who: !m[2] ? 'all' : /^you$/i.test(m[2]) ? 'you' : 'opponents', kinds, amount: Number(m[4]), sign: /^less$/i.test(m[5]) ? -1 : 1,
    ...(m[3] ? { chosenType: true } : {}), ...(m[6] ? { each: m[6] } : {}), ...(when ? { when } : {}) };
});

/** Is the spell one of the clause's kinds? `v`: `{ state, seat, source, spell, statics, lineOf }`, `line` the spell's type line. */
export const spellPriceReaches = (clause, v, line) => {
  if (clause.turn && (v.state?.activePlayer === v.seat) !== (clause.turn === 'own')) return false;
  if (clause.when && !whenOf(clause.when)(v)) return false;
  const ctx = { staticsMap: v.statics };
  // A permanent that has no type chosen makes nothing cheaper (CR 614.12).
  if (clause.chosenType && !kindHolds({ chosenType: true }, v.spell, line, v.source, ctx)) return false;
  return !clause.kinds || clause.kinds.some(kind => kindHolds(kind, v.spell, line, v.source, ctx) &&
    (!kind.colors.length || kind.colors.every(color => cardColors(v.spell, v.statics).has(color))) &&
    (!kind.historic || /\b(?:artifact|legendary|saga)\b/i.test(line)) && (!kind.arcane || /\barcane\b/i.test(line)) &&
    (!kind['face-down'] || !!v.spell.castFaceDown));
};
/** The generic mana the clause adds (positive) or takes off (negative). */
export const spellPriceDelta = (clause, v) => clause.sign * clause.amount * (clause.each ? eachOf(clause.each)(v) : 1);
