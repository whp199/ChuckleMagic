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
    return {...card,...(entry.preFloated||entry.noTap?{}:{tapped:true}),floatingFrom:undefined};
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
  // EDHREC cluster 242 — nor a creature tapped for harmonize.
  const tapped = (payment.tapPlan || []).some(t => !t.convoke&&!t.improvise&&!t.harmonize);
  const pool = COLORS.some(color => (payment.poolSpend?.[color] || 0) > 0) ||
    Object.values(payment.lotSpend || {}).some(lot => COLORS.some(color => (lot?.[color] || 0) > 0));
  return tapped || pool;
};

// EDHREC cluster 217 — the steps a combat's own mana ("this mana lasts until
// end of combat", firebending) survives into: the rest of the same combat.
const LATER_COMBAT_STEPS = ['declareBlockers', 'combatDamage', 'endCombat'];

export const emptyManaAtBoundary = (pool,nextTurn,retention=null,nextStep=null) => {
  const next=Object.fromEntries(COLORS.map(c=>[c,0]));
  const lots=[];
  for(const lot of pool?.lots||[]){
    if(Number.isFinite(lot.retainThroughTurn)&&lot.retainThroughTurn>=nextTurn){lots.push(lot);continue;}
    if(lot.untilEndOfCombat&&LATER_COMBAT_STEPS.includes(nextStep)){lots.push(lot);continue;}
    if(!retention)continue;
    // EDHREC cluster 146 (review) — a retention keeps a restricted lot's
    // mana of a kept colour, restriction and all; under Kruphix the rest of
    // it becomes colorless, still restricted.
    const mana=Object.fromEntries(COLORS.map(c=>[c,0]));
    for(const color of COLORS){
      const n=lot.mana?.[color]||0;
      if(!n)continue;
      if(retention.all||retention.colors?.has(color))mana[color]+=n;
      else if(retention.colorless)mana.C+=n;
    }
    if(COLORS.some(c=>mana[c]>0))lots.push({...lot,mana});
  }
  if(lots.length){
    next.lots=lots;
    for(const lot of lots)for(const color of COLORS)next[color]+=lot.mana[color]||0;
  }
  // EDHREC cluster 146 — a seat's retention (engine/manaRetention.js): the
  // pool's own mana of a kept colour stays, or all of it (Upwelling), or the
  // rest becomes colorless (Kruphix). Lot mana was settled above.
  if(retention){
    for(const color of COLORS){
      const plain=Math.max(0,(pool?.[color]||0)-(pool?.lots||[]).reduce((n,lot)=>n+(lot.mana?.[color]||0),0));
      if(!plain)continue;
      if(retention.all||retention.colors?.has(color))next[color]+=plain;
      else if(retention.colorless)next.C+=plain;
    }
  }
  return next;
};

// A rider follows the specific mana spent, even if its source has left.
export const spentHasteMana = (payment, spell) => /\bcreature\b/i.test(spell?.typeLine || '') && payment?.spellHastePaid === true;
