import {parseManaCost, addCosts} from '../services/rules';

export const STRIVE_LINE = /^(?:Strive — )?(?:This spell|[^.]+) costs ((?:\{[^}]+\})+) more to cast for each target beyond the first\.?$/i;
export const LAUNCH_LINE = /^Until end of turn, any number of target creatures each gain ["“]Whenever this creature attacks, create a 1\/1 white Soldier creature token that's tapped and attacking\.["”]$/i;
export const striveCost = card => String(card?.rulesText || '').replace(/\([^)]*\)/g,'').split('\n')
  .map(line => line.trim().match(STRIVE_LINE)?.[1]).find(Boolean) || null;
export const addStriveCost = (card, cost, ids = []) => {
  const printed = striveCost(card), n = Math.max(0, (Array.isArray(ids) ? ids.length : 0) - 1);
  if (!printed || !n) return cost;
  let total = cost;
  for (let i = 0; i < n; i++) total = addCosts(total, parseManaCost(printed));
  return total;
};
