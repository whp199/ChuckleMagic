// EDHREC cluster 131 — which creature an engine seat makes its Ring-bearer,
// and the candidates a human is offered (the same list, best first).
import { zoneKey } from './seats';
import { staticsFor } from './statics';
import { getStats, hasKeywordWithStatics } from '../services/rules';
import { effectiveTypeLine } from './replacements';
import { isRingBearer } from './theRing';

const isLegendaryLine = line => /\blegendary\b/i.test(String(line || ''));

/**
 * The seat's creatures that may become its Ring-bearer, best first: never one
 * the legend rule would take (a bearer is legendary — a second creature with
 * the name of a legendary permanent the seat controls would die), a creature
 * whose own text names itself as the Ring-bearer, not one whose payoff needs
 * another creature chosen ("other than Gandalf"), one able to attack, then
 * evasion, then power and toughness; on a tie the current bearer, then a
 * nontoken.
 */
export const ringBearerCandidates = (state, seat, statics) => {
  const field = (state?.[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut);
  const creatures = field.filter(c => /\bcreature\b/i.test(effectiveTypeLine(c, statics)));
  const legendNames = new Set(field.filter(c => isLegendaryLine(effectiveTypeLine(c, statics))).map(c => c.name));
  const score = c => {
    const text = String(c.rulesText || '');
    const stats = getStats(c, statics ? staticsFor(statics, c) : undefined);
    const has = k => hasKeywordWithStatics(c, k, statics);
    return [
      legendNames.has(c.name) && !isLegendaryLine(effectiveTypeLine(c, statics)) ? 0 : 1,
      /\bis your ring-bearer\b/i.test(text) ? 1 : 0,
      // Gandalf, Galadriel, Faramir: choosing one forfeits its own payoff.
      /\bif you chose a creature other than .+? as your ring-bearer\b/i.test(text) ? 0 : 1,
      has('defender') || /\bcan't attack\b/i.test(text) ? 0 : 1,
      has('flying') || has('menace') || /\bcan't be blocked\b/i.test(text) ? 1 : 0,
      Number(stats.power) || 0,
      Number(stats.toughness) || 0,
      isRingBearer(c, seat) ? 1 : 0,
      c.isToken ? 0 : 1
    ];
  };
  return creatures.map(c => ({ c, s: score(c) }))
    .sort((a, b) => { for (let i = 0; i < a.s.length; i++) if (a.s[i] !== b.s[i]) return b.s[i] - a.s[i]; return 0; })
    .map(x => x.c);
};
