// Color totals remain the public pool shape. Lots track the subset with
// spending restrictions or a different expiration, including after its source leaves.
const COLORS=['W','U','B','R','G','C'];

/** Apply new mana taps and consume previously floated source markers. */
export const applyManaTapPlan = (cards,tapPlan) => {
  const entries=new Map((tapPlan||[]).map(entry=>[entry.instanceId,entry]));
  return (cards||[]).map(card=>{
    const entry=entries.get(card.instanceId);
    if(!entry)return card;
    // Mana already paid for remains in the pool even if an effect untapped
    // its source afterward. Spending it does not activate or tap that source.
    return {...card,...(entry.preFloated?{}:{tapped:true}),floatingFrom:undefined};
  });
};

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

/**
 * EDHREC — did a payment move any mana? True when a source was tapped for
 * mana or the pool paid; false for a free cast (an alternative cost waives
 * the mana, and life paid for a Phyrexian pip is not mana); null when there
 * was no payment to read (sandbox mode), which the listeners treat as
 * unknown. A convoke tap is not mana either (CR 702.51a) — those entries
 * carry `convoke` (engine/convoke.js) and are left out.
 */
export const manaSpentFor = (payment, free = false) => {
  if (free) return false;
  if (!payment) return null;
  const tapped = (payment.tapPlan || []).some(t => !t.convoke&&!t.improvise);
  const pool = COLORS.some(color => (payment.poolSpend?.[color] || 0) > 0) ||
    Object.values(payment.lotSpend || {}).some(lot => COLORS.some(color => (lot?.[color] || 0) > 0));
  return tapped || pool;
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
