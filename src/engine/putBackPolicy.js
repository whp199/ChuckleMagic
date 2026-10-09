// Which cards an engine seat puts back from its hand on top of its library:
// Brainstorm's scoring (an extra land once four are out, a duplicate land,
// a spell its lands are far from casting), the lowest first. Shared by
// Brainstorm and EDHREC cluster 464's "Draw N cards, then put M cards from
// your hand on top of your library" (Brainstone, Aminatou's +1).
import { zoneKey } from './seats';

export const putBackScores = (state, seat, hand) => {
  const lands = (state[zoneKey(seat, 'Battlefield')] || []).filter(x => (x.typeLine || '').toLowerCase().includes('land')).length;
  return hand.map(c => {
    let score = 10;
    if ((c.typeLine || '').toLowerCase().includes('land')) {
      if (lands >= 4) score -= 4;
      if (hand.filter(x => x.name === c.name).length > 1) score -= 2;
    } else {
      const cmc = c.cmc || 0;
      if (cmc > 5) score -= 3;
      if (cmc > 7) score -= 2;
      if (lands < cmc - 1) score -= Math.min(3, cmc - lands);
    }
    return { card: c, score };
  });
};

/** The `count` cards of `hand` an engine seat puts back, the one it wants least first. */
export const putBackChoice = (state, seat, hand, count) =>
  [...putBackScores(state, seat, hand)].sort((a, b) => a.score - b.score).slice(0, Math.min(count, hand.length)).map(x => x.card);
