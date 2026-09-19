export const UPKEEP_PAYMENT_COST = /^(?:\{(?:\d+|[WUBRGC])\})+$/;
export const upkeepPaymentCost = text => /^At the beginning of your next upkeep, pay ((?:\{(?:\d+|[WUBRGC])\})+)\. If you don't, you lose the game\.?$/i.exec(String(text||'').trim())?.[1]?.toUpperCase() || null;
export const echoCost = text => /^Echo ((?:\{(?:\d+|[WUBRGC])\})+)\.?$/i.exec(String(text||'').replace(/\([^)]*\)/g,'').trim())?.[1]?.toUpperCase() || null;
export const upkeepPaymentLabels = (cost,kind) => [`Pay ${cost}`, kind==='echo'?'Do not pay — sacrifice it':'Do not pay — lose the game'];
