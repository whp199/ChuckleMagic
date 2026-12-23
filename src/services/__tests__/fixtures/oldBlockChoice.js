// The block choice as it was before 0.101 (services/combat.js at 0.100.2),
// kept word for word so ai-block-survival.test.js can play the same boards
// both ways. Test material only: nothing in the app imports it.
import { blockPairError, minBlockersFor, maxBlockersFor } from '../../combat';
import { getStats } from '../../rules';
import { staticsFor } from '../../../engine/statics';
import { aloneRestrictionsOf } from '../../../engine/combatLimitShape';

export const oldAssignAiBlocks = (args = {}) => {
  const { attackers = [], blockers = [], defenderLife = undefined, aiLife = 40, staticsMap = null, defendingField = null, maxBlockers = Infinity } = args;
  // 0.7.1 Q6 — the AI's blocker assignment reads the same legality answer the
  // player's declaration does, and now sees the same evasion. This call site is
  // the one the live report came from: it chose a 3/3 to block a 1/1 with skulk.
  //
  // 2C — the life read is the DEFENDING seat's (`defenderLife`), whichever
  // seat that is; `aiLife` stays as the name the h5 family and the two-seat
  // caller pass. No logic change: the chump/trade thresholds read one number.
  const life = Number.isFinite(defenderLife) ? defenderLife : aiLife;
  const assignments = {};
  const logs = [];
  let available = [...blockers];

  const eligibleFor = (attacker) =>
    available.filter(b => !blockPairError(attacker, b, staticsMap, { defendingField: defendingField || blockers }));

  // EDHREC cluster 132 — a block budget (Silent Arbiter, Mirri's attack).
  let used = 0;
  const take = (blocker) => {
    available = available.filter(b => b.instanceId !== blocker.instanceId);
    used += 1;
  };

  // Menace first: it needs two, so it must claim them before the one-blocker
  // pass spends them. `hasKeywordWithStatics` rather than a substring, so a
  // granted menace counts and a card that merely says "menacing" does not.
  // EDHREC cluster 132 — "can't be blocked except by three or more
  // creatures" (Pathrazer of Ulamog) joins it: the weakest N team up only
  // when together they kill it, or the life total is low.
  const isMenace = (a) => minBlockersFor(a, staticsMap) >= 2;

  attackers.filter(isMenace).forEach(attacker => {
    const min = minBlockersFor(attacker, staticsMap);
    const eligible = eligibleFor(attacker);
    // EDHREC cluster 330 — a team the cap forbids is no block at all.
    if (eligible.length < min || used + min > maxBlockers || min > maxBlockersFor(attacker, staticsMap)) return;
    const sorted = [...eligible].sort((a, b) => getStats(a).power - getStats(b).power);
    const team = sorted.slice(0, min);
    if (min > 2) {
      const { toughness } = getStats(attacker, staticsMap?.get?.(attacker.instanceId));
      const power = team.reduce((n, b) => n + getStats(b, staticsMap?.get?.(b.instanceId)).power, 0);
      if (power < toughness && !aLifeIsLow(life, 15)) return;
    }
    assignments[attacker.instanceId] = team.map(b => b.instanceId);
    team.forEach(take);
    logs.push(min === 2
      ? `AI: "${team[0].name}" and "${team[1].name}" team up to block menace attacker "${attacker.name}".`
      : `AI: ${team.map(b => `"${b.name}"`).join(', ')} team up to block "${attacker.name}".`);
  });

  // Under a block budget the biggest threats are answered first.
  const singles = attackers.filter(a => !isMenace(a));
  if (Number.isFinite(maxBlockers)) singles.sort((a, b) =>
    getStats(b, staticsMap?.get?.(b.instanceId)).power - getStats(a, staticsMap?.get?.(a.instanceId)).power);
  singles.forEach(attacker => {
    const eligible = eligibleFor(attacker);
    if (eligible.length === 0 || used >= maxBlockers) return;
    const { power: aPower, toughness: aToughness } = getStats(attacker, staticsMap?.get?.(attacker.instanceId));

    let best = null;
    let kind = null;
    const better = (rank) => !best || !RANK_ORDER.slice(0, rank).includes(kind);

    eligible.forEach(blocker => {
      const { power: bPower, toughness: bToughness } = getStats(blocker, staticsMap?.get?.(blocker.instanceId));
      if (bToughness > aPower && bPower >= aToughness) {
        if (better(1)) { best = blocker; kind = 'survival_kill'; }
      } else if (bToughness > aPower && bPower < aToughness) {
        if (better(2)) { best = blocker; kind = 'survival_stall'; }
      } else if (bToughness <= aPower && bPower >= aToughness) {
        if (better(3) && (aPower >= 3 || aLifeIsLow(life, 20))) { best = blocker; kind = 'trade'; }
      } else if (!best && aLifeIsLow(life, 15) && aPower >= 3) {
        best = blocker; kind = 'chump';
      }
    });

    if (!best) return;
    assignments[attacker.instanceId] = [best.instanceId];
    take(best);
    logs.push(`AI: "${best.name}" blocks "${attacker.name}" (${kind.replace('_', ' ')}).`);
  });

  // EDHREC cluster 535 — "This creature can't block alone." (Mogg Flunkies,
  // Craven Hulk): a plan whose only blocker is such a creature is made again
  // without it (CR 506.5).
  {
    const used = Object.values(assignments).flat();
    const lone = used.length === 1 ? blockers.find(b => b.instanceId === used[0]) : null;
    if (lone && !staticsFor(staticsMap, lone).losesAbilities && aloneRestrictionsOf(lone).some(r => r.block))
      return oldAssignAiBlocks({ ...args, blockers: blockers.filter(b => b.instanceId !== lone.instanceId) });
  }
  if (Object.keys(assignments).length === 0) {
    logs.push('AI: Decided not to block any attackers (no legal or favorable blocks available).');
  }
  return { assignments, logs };
};

const RANK_ORDER = ['survival_kill', 'survival_stall', 'trade', 'chump'];
const aLifeIsLow = (life, threshold) => life <= threshold;
