import {useState} from 'react';
import {Swords,Check} from 'lucide-react';
import {defaultDamageAssignments,validDamageAssignments} from '../engine/combatDistribution';
import CardHover from './CardHover';
import ChoiceOverlay from './ChoiceOverlay';

// Kept at the old component path for existing imports. Damage is allocated
// by amount; a blocker order is no longer a rules decision.
export default function DamageOrderModal({assignments=[],onComplete}){
 const [answers,setAnswers]=useState(()=>defaultDamageAssignments(assignments));
 const valid=validDamageAssignments(assignments,answers);
 const setAmount=(cardId,targetId,value)=>setAnswers(prev=>prev.map(a=>a.cardId!==cardId?a:
  targetId===null?{...a,defenderDamage:value}:{...a,blockers:a.blockers.map(b=>b.cardId===targetId?{...b,amount:value}:b)}));
 return <ChoiceOverlay label="Combat damage" marks={{candidates:assignments.flatMap(r=>[r.attacker.instanceId,...r.blockers.map(b=>b.card.instanceId)]),picked:[]}}
  role="dialog" aria-modal="true" aria-labelledby="damage-assignment-title" style={{position:'fixed',inset:0,zIndex:2500,
  padding:24,background:'rgba(7,5,12,.97)',color:'var(--text-heading)',overflowY:'auto',fontFamily:'Outfit, Inter, sans-serif'}}>
  <div style={{maxWidth:900,margin:'0 auto'}}>
   <h2 id="damage-assignment-title" style={{display:'flex',gap:12,alignItems:'center'}}><Swords/>Assign combat damage</h2>
   <p style={{color:'var(--text-soft)'}}>Divide each creature’s damage among its blockers. You may assign zero damage to any blocker.</p>
   {assignments.map(row=>{
    const answer=answers.find(a=>a.cardId===row.attacker.instanceId);
    const total=answer.defenderDamage+answer.blockers.reduce((n,b)=>n+b.amount,0);
    const canTrample=answer.blockers.every(b=>b.amount>=row.blockers.find(x=>x.card.instanceId===b.cardId).lethal);
    return <section key={row.attacker.instanceId} style={{padding:20,margin:'20px 0',border:'1px solid #475569',borderRadius:12,background:'#15121e'}}>
     <h3 style={{marginTop:0}}><CardHover card={row.attacker} className="cm-hover-name" /> <span style={{color:total===row.power?'#86efac':'#fca5a5'}}>{total} / {row.power} assigned</span></h3>
     {row.note&&<p style={{marginTop:-6,color:'#c4b5fd',fontSize:14}}>{row.note}</p>}
     {row.blockers.map(({card,lethal})=><label key={card.instanceId} style={rowStyle}>
      <span><CardHover card={card} className="cm-hover-name" /><small style={{display:'block',color:'var(--text-secondary)'}}>{lethal} damage would be lethal for assignment</small></span>
      <input aria-label={`Damage from ${row.attacker.name} to ${card.name}`} data-damage-source={row.attacker.instanceId} data-damage-target={card.instanceId}
       type="number" min={0} max={row.power} step={1} value={answer.blockers.find(b=>b.cardId===card.instanceId).amount}
       onChange={e=>setAmount(row.attacker.instanceId,card.instanceId,Number(e.target.value))} style={inputStyle}/>
     </label>)}
     {row.trample&&<>
      <label style={rowStyle}><span>{row.defenderName}<small style={{display:'block',color:'var(--text-secondary)'}}>Trample damage</small></span>
       <input aria-label={`Damage from ${row.attacker.name} to ${row.defenderName}`} data-damage-source={row.attacker.instanceId} data-damage-target="defender"
        type="number" min={0} max={row.power} step={1} value={answer.defenderDamage}
        onChange={e=>setAmount(row.attacker.instanceId,null,Number(e.target.value))} style={inputStyle}/>
      </label>
      <p style={{color:answer.defenderDamage>0&&!canTrample?'#fca5a5':'var(--text-secondary)',fontSize:14}}>Assign lethal damage to every blocker before assigning trample damage. You can also assign all damage to the blockers.</p>
     </>}
    </section>;
   })}
   <div style={{display:'flex',gap:16,alignItems:'center',position:'sticky',bottom:0,background:'#100d18',padding:'16px 0'}}>
    <button id="btn-damage-confirm" disabled={!valid} onClick={()=>onComplete(answers)} style={{padding:'12px 24px',borderRadius:8,border:0,
     background:valid?'#b91c1c':'#334155',color:'white',fontWeight:700,display:'flex',gap:8,cursor:valid?'pointer':'not-allowed'}}><Check size={18}/>Assign damage</button>
    {!valid&&<span role="status">Assign exactly each creature’s power and meet any trample requirement.</span>}
   </div>
  </div>
 </ChoiceOverlay>;
}
const rowStyle={display:'flex',alignItems:'center',justifyContent:'space-between',gap:16,padding:'12px 0',borderTop:'1px solid #334155'};
const inputStyle={width:86,padding:10,fontSize:18,color:'var(--text-heading)',background:'var(--bg-dark)',border:'1px solid #64748b',borderRadius:6};
