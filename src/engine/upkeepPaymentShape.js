export const UPKEEP_PAYMENT_COST = /^(?:\{(?:\d+|[WUBRGC])\})+$/;
export const upkeepPaymentCost = text => /^At the beginning of your next upkeep, pay ((?:\{(?:\d+|[WUBRGC])\})+)\. If you don't, you lose the game\.?$/i.exec(String(text||'').trim())?.[1]?.toUpperCase() || null;
export const echoCost = text => /^Echo ((?:\{(?:\d+|[WUBRGC])\})+)\.?$/i.exec(String(text||'').replace(/\([^)]*\)/g,'').trim())?.[1]?.toUpperCase() || null;
export const upkeepPaymentLabels = (cost,kind) => [`Pay ${cost}`, kind==='echo'||kind==='cumulativeUpkeep'?'Do not pay — sacrifice it':'Do not pay — lose the game'];

// EDHREC cluster 104 — cumulative upkeep (Mystic Remora, rank 93; Glacial
// Chasm's life form). The keyword line, reminder text stripped: a mana cost
// ("Cumulative upkeep {1}") or a life payment ("Cumulative upkeep—Pay 2
// life"). Any other cost (Phyrexian Soulgorger's "Sacrifice a creature")
// is NOT read: a sacrifice-per-age-counter needs its own picker, and a
// line this module cannot serve must stay unparsed rather than be priced
// as free. Reported from a four-seat game: Elspeth's Remora was never
// asked to pay, because nothing read this line at all.
export const cumulativeUpkeepCost = text => {
  const line = String(text||'').replace(/\([^)]*\)/g,'').trim();
  const mana = /^Cumulative upkeep ((?:\{(?:\d+|[WUBRGC])\})+)\.?$/i.exec(line);
  if (mana) return { kind:'mana', manaCost: mana[1].toUpperCase() };
  const life = /^Cumulative upkeep\s*[—–-]\s*Pay (\d+) life\.?$/i.exec(line);
  if (life) return { kind:'life', amount: Number(life[1]) };
  return null;
};

/** `{1}` three times is `{3}`; `{W}{U}` twice is `{W}{W}{U}{U}` — the generic pips summed, the coloured ones repeated. */
export const multiplyManaCost = (manaCost, times) => {
  const pips = String(manaCost||'').match(/\{[^}]+\}/g) || [];
  let generic = 0; const coloured = [];
  for (const pip of pips) { const n = /^\{(\d+)\}$/.exec(pip); if (n) generic += Number(n[1]); else coloured.push(pip); }
  const total = generic * times;
  return (total > 0 ? `{${total}}` : '') + coloured.map(pip => pip.repeat(times)).join('');
};

/** What this upkeep asks, once the age counter is on: the cost times the counters, and its label for the choice. */
export const cumulativeUpkeepDue = (cost, age) => cost?.kind==='life'
  ? { manaCost:null, lifeCost: cost.amount * age, costLabel: `${cost.amount * age} life` }
  : { manaCost: multiplyManaCost(cost?.manaCost, age), lifeCost:null, costLabel: multiplyManaCost(cost?.manaCost, age) };

