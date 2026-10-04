// EDHREC cluster 146 — mana that stays in a pool as steps and phases end
// (CR 500.4): "You don't lose unspent red mana as steps and phases end."
// (Ashling, Flame Dancer, Leyline Tyrant, Electro; Omnath's green), "Players
// don't lose unspent mana as steps and phases end." (Upwelling), and "If you
// would lose unspent mana, that mana becomes colorless instead." (Kruphix,
// Horizon Stone). Read where a pool empties (gameEngine.js, through
// manaPool.js emptyManaAtBoundary).
import { seatsOf, zoneKey } from './seats';
import { computeStatics, hasLostAllAbilities } from './statics';
import { turnOrdinal } from './phases';

const COLOR_LETTER = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };

/** The retention one printed sentence grants, or null. */
export const manaRetentionOf = (sentence) => {
  const s = String(sentence || '').trim();
  const kept = s.match(/^you don['’]t lose unspent (white|blue|black|red|green) mana as steps and phases end\.?$/i);
  if (kept) return { who: 'you', colors: [COLOR_LETTER[kept[1].toLowerCase()]] };
  if (/^players don['’]t lose unspent mana as steps and phases end\.?$/i.test(s)) return { who: 'each', all: true };
  if (/^if you would lose unspent mana, that mana becomes colorless instead\.?$/i.test(s)) return { who: 'you', colorless: true };
  return null;
};

/** What `seat` keeps as its pool empties — `{ colors, all, colorless }` — or null. */
export const manaRetentionFor = (state, seat) => {
  const holders = seatsOf(state).flatMap(side => (state[zoneKey(side, 'Battlefield')] || [])
    .filter(c => !c.phasedOut && /\bunspent\b/i.test(c.rulesText || '')).map(c => [side, c]));
  // EDHREC cluster 320 — a spell's retention for the rest of its turn (The Last Agni Kai).
  const granted = (state?.manaRetentionsEOT || []).filter(r => r.seat === seat && r.turn === turnOrdinal(state));
  if (!holders.length && !granted.length) return null;
  const statics = holders.length ? computeStatics(state) : null;
  const out = { colors: new Set(), all: false, colorless: false };
  for (const r of granted) {
    if (r.all) out.all = true;
    if (r.colorless) out.colorless = true;
    (r.colors || []).forEach(color => out.colors.add(color));
  }
  for (const [side, c] of holders) {
    if (hasLostAllAbilities(statics, c)) continue;
    for (const line of String(c.rulesText || '').split('\n')) {
      const r = manaRetentionOf(line);
      if (!r || (r.who === 'you' && side !== seat)) continue;
      if (r.all) out.all = true;
      if (r.colorless) out.colorless = true;
      (r.colors || []).forEach(color => out.colors.add(color));
    }
  }
  return out.all || out.colorless || out.colors.size ? out : null;
};
