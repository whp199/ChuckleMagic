import {useState} from 'react';
import {ALLOCATION_COLORS,validManaAllocation} from '../engine/manaAllocation';
import ChoiceOverlay from './ChoiceOverlay';

const COLORS={W:['White','#f8e6b1'],U:['Blue','#60a5fa'],B:['Black','#c4b5fd'],R:['Red','#fb7185'],G:['Green','#4ade80'],C:['Colorless','#d1d5db']};

export default function ManaAllocationModal({request,onConfirm,onCancel}) {
  const [mana,setMana]=useState({});
  const chosen=Object.values(mana).reduce((n,v)=>n+v,0);
  const counterPayment=request.kind==='counterMana';
  const colors=request.allowedColors||ALLOCATION_COLORS;
  const valid=validManaAllocation(counterPayment?chosen:request.amount,mana,colors)&&chosen<=request.amount;
  return <ChoiceOverlay label={request.sourceCardName} style={{position:'fixed',inset:0,background:'var(--panel-bg)',backdropFilter:'blur(14px)',zIndex:2450,display:'grid',placeItems:'center',color:'var(--text-heading)'}}>
    <section role="dialog" aria-modal="true" aria-labelledby="mana-allocation-title" style={{width:'min(580px,90vw)',padding:28,background:'var(--bg-card)',border:'1px solid var(--ui-border-strong)',borderRadius:14}}>
      <h2 id="mana-allocation-title" style={{margin:'0 0 10px'}}>{counterPayment?'Spend storage counters':`Choose ${request.amount} mana`}</h2>
      <p style={{margin:'0 0 8px'}}>{request.sourceCardName}</p>
      {request.manaMultiplier>1&&<p>Each mana you choose produces {request.manaMultiplier} mana of that color.</p>}
      {request.restriction?.spellOnly&&<p style={{color:'var(--text-soft)',fontSize:14}}>Spend this mana only to cast spells. It stays in your pool until end of turn.</p>}
      {counterPayment&&<p>Choose up to {request.amount} mana. Remove one {request.counterType} counter for each mana chosen, and {request.activationCost?`pay ${request.activationCost}`:'tap this permanent'}.</p>}
      {request.restriction?.dragonSpellsOrAbilities&&<p style={{color:'var(--text-soft)',fontSize:14}}>Spend this mana only to cast Dragon spells or activate abilities of Dragons on the battlefield.</p>}
      <div style={{display:'grid',gridTemplateColumns:'repeat(5,1fr)',gap:10,margin:'24px 0'}}>
        {colors.map(color=><label key={color} style={{display:'grid',gap:10,color:COLORS[color][1]}}>
          {COLORS[color][0]}
          <input type="number" aria-label={`${COLORS[color][0]} mana`} min="0" max={request.amount} value={mana[color]||0}
            onChange={e=>setMana({...mana,[color]:Math.max(0,Math.min(request.amount,Math.floor(Number(e.target.value)||0)))})}
            style={{minWidth:0,width:'100%',boxSizing:'border-box',padding:8,borderRadius:6,border:'1px solid var(--ui-border-strong)',background:'var(--input-bg)',color:'var(--text-primary)'}} />
          <button className="btn-secondary" onClick={()=>setMana({[color]:request.amount})} aria-label={`All ${COLORS[color][0].toLowerCase()}`}>All</button>
        </label>)}
      </div>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
        <span aria-live="polite">{chosen} / {request.amount} chosen</span>
        {counterPayment&&<button className="btn-secondary" onClick={onCancel}>Cancel</button>}
        <button className="btn-premium" disabled={!valid} onClick={()=>onConfirm(mana)}>{counterPayment?'Remove counters and add mana':'Add mana'}</button>
      </div>
    </section>
  </ChoiceOverlay>;
}
