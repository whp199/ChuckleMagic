// EDHREC — "gains protection from the color of your choice until end of turn"
// (Mother of Runes' tap, Sejiri Shelter). The target is announced when the
// ability is activated or the spell cast; the colour is the resolution's
// question. This leaf builds the five answers as the option list one
// `chooseOne` request carries (the human picks a label, the table applies
// that option's mutations) and orders them for an AI seat, which takes the
// first: the colour of whatever on the stack is aimed at the creature — the
// reason Mother of Runes is tapped in response — else the colour most present
// among the opponents' creatures, then their other permanents, and the
// printed colour order when nothing distinguishes them.
import { cardColors, COLOR_WORDS } from './colors';
import { zoneKey, seatsOf } from './seats';

const label = (color) => color[0].toUpperCase() + color.slice(1);

// EDHREC cluster 486 — `ids`: the creatures a mass grant reaches (Akroma's
// Blessing), each of them weighed as an aimed-at target.
export const protectionColorOptions = (state, controller, target, shape, { resolvingId = null, ids = null } = {}) => {
  const recipients = ids || [target?.instanceId];
  const score = Object.fromEntries(COLOR_WORDS.map(c => [c, 0]));
  for (const item of state?.stack || []) {
    if (!item || item.instanceId === resolvingId || item.controller === controller) continue;
    const aimed = [item.targetCardId, ...(item.targetCardIds || [])].some(id => id && recipients.includes(id));
    if (!aimed) continue;
    for (const c of cardColors(item.card?.originalCard || item.card)) score[c] += 100;
  }
  for (const seat of seatsOf(state)) {
    if (seat === controller) continue;
    for (const c of state?.[zoneKey(seat, 'Battlefield')] || []) {
      if (!c || c.phasedOut) continue;
      const weight = /\bcreature\b/i.test(String(c.typeLine || '')) ? 3 : 1;
      for (const color of cardColors(c)) score[color] += weight;
    }
  }
  // EDHREC cluster 266 — Giver of Runes may answer "colorless" too: scored
  // by the colorless sources aimed at the creature and on the opponents' boards.
  const pool = shape?.colorless ? [...COLOR_WORDS, 'colorless'] : [...COLOR_WORDS];
  if (shape?.colorless) {
    score.colorless = 0;
    for (const item of state?.stack || []) {
      if (!item || item.instanceId === resolvingId || item.controller === controller) continue;
      if ([item.targetCardId, ...(item.targetCardIds || [])].some(id => id && recipients.includes(id)) && cardColors(item.card?.originalCard || item.card).size === 0) score.colorless += 100;
    }
    for (const seat of seatsOf(state)) {
      if (seat === controller) continue;
      for (const c of state?.[zoneKey(seat, 'Battlefield')] || [])
        if (c && !c.phasedOut && cardColors(c).size === 0 && !/\bland\b/i.test(String(c.typeLine || ''))) score.colorless += /\bcreature\b/i.test(String(c.typeLine || '')) ? 3 : 1;
    }
  }
  const order = [...pool].sort((a, b) => score[b] - score[a] || pool.indexOf(a) - pool.indexOf(b));
  // EDHREC cluster 558 — Skrelv, Defector Mite's answer: hexproof from the
  // colour (not protection), its toxic, and no blocker of that colour.
  const grant = color => shape?.hexproofOnly
    ? { hexproofColors: [color], ...(shape.toxic > 0 ? { toxic: shape.toxic } : {}), ...(shape.unblockableByColor ? { unblockableByColors: [color] } : {}) }
    : { protection: [color] };
  return order.map(color => ({
    color, label: label(color),
    mutations: recipients.length ? [{ type: 'GRANT_TEMP', cardIds: recipients, flags: shape?.keywords || [], ...grant(color) }] : []
  }));
};
