// Color totals remain the public pool shape. Lots track the subset with
// spending restrictions or a different expiration, including after its source leaves.
const COLORS=['W','U','B','R','G','C'];

export const payManaPool = (pool,payment) => {
  const next={...pool};
  for(const color of COLORS) next[color]=Math.max(0,(pool?.[color]||0)-(payment.poolSpend?.[color]||0))+(payment.leftover?.[color]||0);
  if(pool?.lots){
    next.lots=pool.lots.map(lot=>({...lot,mana:Object.fromEntries(COLORS.map(color=>[
      color,Math.max(0,(lot.mana[color]||0)-(payment.lotSpend?.[lot.id]?.[color]||0))
    ]))})).filter(lot=>COLORS.some(color=>lot.mana[color]>0));
    if(!next.lots.length)delete next.lots;
  }
  return next;
};

export const emptyManaAtBoundary = (pool,nextTurn) => {
  const next=Object.fromEntries(COLORS.map(c=>[c,0]));
  const lots=(pool?.lots||[]).filter(lot=>Number.isFinite(lot.retainThroughTurn)&&lot.retainThroughTurn>=nextTurn);
  if(lots.length){
    next.lots=lots;
    for(const lot of lots)for(const color of COLORS)next[color]+=lot.mana[color]||0;
  }
  return next;
};
