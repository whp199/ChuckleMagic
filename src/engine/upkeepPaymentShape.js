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
  // EDHREC cluster 554 — "{W} or {U}" is one hybrid pip a payment; "—Pay {B}
  // and 1 life" both at once; and an action ("—Add {R}", "—Sacrifice a
  // creature", "—An opponent gains 1 life" …) is done once per age counter
  // (engine/cumulativeUpkeep.js). Any other action keeps refusing.
  const hybrid = /^Cumulative upkeep \{([WUBRG])\} or \{([WUBRG])\}\.?$/i.exec(line);
  if (hybrid) return { kind:'mana', manaCost: `{${hybrid[1]}/${hybrid[2]}}`.toUpperCase() };
  const both = /^Cumulative upkeep\s*[—–-]\s*Pay ((?:\{[WUBRGC]\})+) and (\d+) life\.?$/i.exec(line);
  if (both) return { kind:'manaLife', manaCost: both[1].toUpperCase(), amount: Number(both[2]) };
  const dash = /^Cumulative upkeep\s*[—–-]\s*(.+?)\.?$/i.exec(line);
  return dash ? cumulativeUpkeepAction(dash[1]) : null;
};

const TOKEN_COLORS = { white:'W', blue:'U', black:'B', red:'R', green:'G' };
const ACTIONS = [
  [/^Add \{([WUBRGC])\}$/i, m => ({ action:'addMana', color: m[1].toUpperCase() })],
  [/^Sacrifice an? (creature|land)$/i, m => ({ action:'sacrifice', cardType: m[1].toLowerCase() })],
  [/^Discard a card$/i, () => ({ action:'discard' })],
  [/^Draw a card$/i, () => ({ action:'draw' })],
  [/^Flip a coin$/i, () => ({ action:'flip' })],
  [/^Put a -1\/-1 counter on this creature$/i, () => ({ action:'selfCounter', counterType:'-1/-1' })],
  [/^An opponent gains (\d+) life$/i, m => ({ action:'opponentLife', amount: Number(m[1]) })],
  [/^Put a \+1\/\+1 counter on a creature an opponent controls$/i, () => ({ action:'opponentCounter', counterType:'+1/+1' })],
  [/^Have an opponent create a (\d+)\/(\d+) (white|blue|black|red|green) ([A-Z][a-z]+) creature token$/, m => ({ action:'opponentToken',
    token: { power: Number(m[1]), toughness: Number(m[2]), color: m[3], colors: [TOKEN_COLORS[m[3]]], subtype: m[4] } })],
];
/** The action an action cost names — `{kind:'action', action, printed, …}` — or null. */
export const cumulativeUpkeepAction = text => {
  const printed = String(text||'').trim();
  for (const [re, read] of ACTIONS) { const m = re.exec(printed); if (m) return { kind:'action', printed, ...read(m) }; }
  return null;
};
const timesWord = n => n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`;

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
  : cost?.kind==='manaLife'
  ? { manaCost: multiplyManaCost(cost.manaCost, age), lifeCost: cost.amount * age, costLabel: `${multiplyManaCost(cost.manaCost, age)} and ${cost.amount * age} life` }
  : cost?.kind==='action'
  ? { manaCost:null, lifeCost:null, costLabel: `"${cost.printed}" ${timesWord(age)}` }
  : { manaCost: multiplyManaCost(cost?.manaCost, age), lifeCost:null, costLabel: multiplyManaCost(cost?.manaCost, age) };

