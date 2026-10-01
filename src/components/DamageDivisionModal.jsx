import {useState} from 'react';
import {defaultDamageDivision,validDamageDivision} from '../engine/damageDivision';
import CardHover from './CardHover';
import ChoiceOverlay from './ChoiceOverlay';

// EDHREC cluster 110 — `noun` names the currency ("damage", "+1/+1 counter")
// and `atMost` lets the total fall short of `amount` ("any number of
// counters", Forgotten Ancient); damage keeps its exact total.
export default function DamageDivisionModal({sourceName,targets,amount,onComplete,noun='damage',atMost=false}){
 const [answers,setAnswers]=useState(()=>defaultDamageDivision(targets,amount));
 const total=answers.reduce((sum,a)=>sum+a.amount,0),valid=validDamageDivision(targets,amount,answers,{atMost});
 const counters=noun!=='damage';
 return <ChoiceOverlay label={sourceName} role="dialog" aria-modal="true" aria-labelledby="damage-division-title" style={{position:'fixed',inset:0,zIndex:2500,
  background:'rgba(7,5,12,.96)',color:'var(--text-heading)',display:'grid',placeItems:'center',padding:24,fontFamily:'Outfit, Inter, sans-serif'}}>
  <div style={{width:'min(600px,100%)',background:'#15121e',padding:24,border:'1px solid #475569',borderRadius:12}}>
   <h2 id="damage-division-title">{sourceName} — {counters?`move ${atMost?'up to ':''}${amount} ${noun}${amount===1?'':'s'}`:`divide ${amount} damage`}</h2>
   <p>{counters?`Give at least 1 ${noun} to each chosen creature${atMost?'; the rest stay where they are':''}.`:'Assign at least 1 damage to each chosen target.'} These amounts are fixed before players respond.</p>
   {targets.map(target=><label key={target.targetId} style={{display:'flex',justifyContent:'space-between',gap:16,alignItems:'center',padding:'12px 0',borderTop:'1px solid #334155'}}>
    <span><CardHover card={target.card || null} className={target.card ? 'cm-hover-name' : undefined}>{target.name}</CardHover></span>
    <input type="number" min={1} max={amount} step={1} aria-label={`${counters?'Counters':'Damage'} to ${target.name}`} data-divide-target={target.targetId}
     value={answers.find(a=>a.targetId===target.targetId).amount}
     onChange={e=>setAnswers(prev=>prev.map(a=>a.targetId===target.targetId?{...a,amount:Number(e.target.value)}:a))}
     style={{width:85,padding:10,fontSize:18,color:'var(--text-heading)',background:'var(--bg-dark)',border:'1px solid #64748b',borderRadius:6}}/>
   </label>)}
   <p role="status" style={{color:valid?'#86efac':'#fca5a5'}}>{total} / {amount} {counters?`${noun}s`:'damage'} assigned</p>
   <button id="btn-divide-damage" disabled={!valid} onClick={()=>onComplete(answers)} style={{width:'100%',padding:12,borderRadius:8,border:0,
    background:valid?(counters?'#15803d':'#b91c1c'):'#334155',color:'white',fontWeight:700,cursor:valid?'pointer':'not-allowed'}}>{counters?'Confirm counter movement':'Confirm damage division'}</button>
  </div>
 </ChoiceOverlay>;
}
