// A card for the practice table that is what a printed target asks for.
//
// The table (practiceBoard.js) holds one of every ordinary thing. A target
// can ask for more than that: "creature with defender", "snow permanent",
// "creature that dealt damage to you this turn". Whether the engine reads the
// card must not hang on whether such a thing happens to lie there, so one is
// made from the printed words, by the same tests the target is held to
// (triggerReading.js), and laid on both sides. Nothing is taken on trust: the
// caller asks the target's own reader whether the card fits.

import { readTargetPhrase } from './triggerReading';
import { DEFAULT_ORDER } from './seats';

const HUES = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const TYPES = ['Artifact', 'Enchantment', 'Land', 'Planeswalker', 'Creature'];
const capital = word => String(word).replace(/(^|[-\s])([a-z])/g, (m, gap, letter) => gap + letter.toUpperCase());
const other = seat => DEFAULT_ORDER.find(s => s !== seat);

// What each test asks of the card (`c`), of the ability's source (`c.source`)
// and of what the turn has seen (`c.table`).
const ASKS = {
  type: (t, c) => { c.types.add(capital(t.v)); },
  sub: (t, c) => { c.subs.add(capital(t.v)); if (/^(?:aura)$/.test(t.v)) c.types.add('Enchantment'); if (/^(?:equipment|vehicle)$/.test(t.v)) c.types.add('Artifact'); },
  super: (t, c) => { c.supers.add(capital(t.v)); },
  color: (t, c) => { c.colors = t.v === 'colorless' ? [] : t.v === 'multicolored' ? ['W', 'B'] : [HUES[t.v] || 'G']; },
  token: (t, c) => { c.more.isToken = true; },
  commander: (t, c) => { c.more.isCommander = true; },
  keyword: (t, c) => { c.keywords.push(capital(t.v)); },
  counter: (t, c) => { c.more.counters = { ...c.more.counters, [t.v || '+1/+1']: t.min || 1 }; },
  attacking: (t, c) => { c.more.attacking = true; c.more.attackTarget = other(c.seat); },
  blocking: (t, c) => { c.more.blocking = `trial_${other(c.seat)}_giant`; },
  blocked: (t, c) => { ASKS.attacking(t, c); c.more.blockedBy = [`trial_${other(c.seat)}_guard`]; },
  blockingSelf: (t, c) => { c.more.blocking = c.of.instanceId; c.source.attacking = true; c.source.attackTarget = c.seat; c.source.blocking = undefined; c.source.blockedBy = [c.id]; },
  tapped: (t, c) => { c.more.tapped = true; },
  untapped: (t, c) => { c.more.tapped = false; },
  'face-down': (t, c) => { c.more.faceDown = true; c.more.faceDownFront = { name: 'Trial Stranger', typeLine: 'Creature — Beast' }; },
  blockedBySelf: (t, c) => { ASKS.attacking(t, c); c.more.blockedBy = [c.of.instanceId]; c.source.attacking = undefined; c.source.blocking = c.id; },
  enteredThisTurn: (t, c) => { c.more.enteredTurn = c.turn; },
  dealtDamage: (t, c) => { c.more.damageMarked = 1; },
  damageDealer: (t, c) => { c.table.push({ sourceId: c.id, sourceEnteredAt: 1, seat: 'player', targetId: 'player' }); },
  tapAbility: (t, c) => { c.rules.push('{T}: Draw a card.'); },
  host: (t, c) => { c.more.attachedTo = `trial_${c.seat}_${t.alts?.[0]?.some(x => x.v === 'land') ? 'land0' : 'bear'}`; },
  chosenType: (t, c) => { c.source.chosenType = 'Bear'; c.subs.add('Bear'); },
  chosenColor: (t, c) => { c.source.chosenColor = 'green'; c.colors = ['G']; },
  size: (t, c) => { c.more.power = String(t.power); c.more.toughness = String(t.toughness); },
  number: (t, c) => { const n = t.min ?? t.max ?? t.among?.[0] ?? 2; if (t.stat === 'mana value') c.more.cmc = n; else c.more[t.stat] = String(n); },
  besideSelfPower: (t, c) => { c.more[t.stat] = t.v === 'less' ? '0' : '40'; c.source.power ??= String(Math.max(1, Number(c.of.power) || 0)); },
  besideLife: (t, c) => { c.more[t.stat] = t.v === 'less' ? '1' : '40'; },
  withinCounters: (t, c) => { c.source.counters = { ...(typeof c.of.counters === 'object' ? c.of.counters : {}), [t.v]: 3 }; },
  anyOf: (t, c) => { ASKS[t.of[0]?.t]?.(t.of[0], c); }
};

const build = (tests, seat, source, turn, n) => {
  const c = { seat, of: source, turn, id: `trial_${seat}_fit${n}`, types: new Set(), subs: new Set(), supers: new Set(), colors: null, keywords: [], rules: [], more: {}, source: {}, table: [] };
  tests.filter(t => !t.not).forEach(t => ASKS[t.t]?.(t, c));
  if (!c.types.size) c.types.add('Creature');
  const barred = tests.filter(t => t.not && t.t === 'color').map(t => HUES[t.v]);
  const colors = c.colors || [Object.values(HUES).find(hue => !barred.includes(hue))], creature = c.types.has('Creature');
  if (creature && !c.subs.size) c.subs.add('Beast');
  const line = [...c.supers, ...TYPES.filter(type => c.types.has(type))].join(' ');
  return { source: c.source, table: c.table, card: {
    instanceId: c.id, name: 'Trial Stranger', typeLine: c.subs.size ? `${line} — ${[...c.subs].join(' ')}` : line, owner: seat, controller: seat, tapped: false, enteredAt: 1,
    manaCost: colors.length ? `{1}${colors.map(hue => `{${hue}}`).join('')}` : '{2}', cmc: 2, colors, color: colors.join(''), counters: {},
    rulesText: [...c.keywords, ...c.rules].join('\n'), ...(c.keywords.length ? { keywords: c.keywords } : {}), ...(creature ? { power: '2', toughness: '2' } : {}), ...c.more } };
};

/**
 * What the practice table lacks for the target these words ask for: cards for
 * each seat's battlefield or graveyard, what the source must be for it, and
 * the damage the turn has seen. Null when the words are not understood.
 */
export const strangersFor = (words, source, turn, from = 0) => {
  const said = String(words || '').replace(/ in (?:your|a) graveyard$/i, '').trim(), held = said.replace(/ blocked by this creature$/i, '');
  const reading = readTargetPhrase(held) || readTargetPhrase(held.replace(/\bcards?$/i, 'permanent'));
  if (!reading) return null;
  const alts = held === said ? reading.alts : reading.alts.map(tests => [...tests, { t: 'blockedBySelf' }]);
  const made = alts.flatMap((tests, i) => DEFAULT_ORDER.map((seat, j) => ({ seat, ...build(tests, seat, source || {}, turn, from + i * 2 + j) })));
  return { cards: made.map(({ seat, card }) => ({ seat, card })), source: Object.assign({}, ...made.map(m => m.source)), damage: made.flatMap(m => m.table) };
};
