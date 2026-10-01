import CardWidget from './CardWidget';
import {commanderEntries} from '../engine/commandZone';

export default function CommandZoneView({zone,mine=false,compact=false,recoverable=false,handlers={}}) {
 const entries=commanderEntries(zone),width=compact?40:54,height=compact?56:76;
 return <div aria-label="Command zone" style={{display:'flex',alignItems:'flex-start',gap:8}}>
  {entries.map(({commander,taxCount,inZone})=><div key={commander.instanceId} style={{width,display:'flex',flexDirection:'column',alignItems:'center',gap:4}}>
   <button id={`commander-${commander.instanceId}`} type="button" disabled={!mine||!inZone}
    onClick={()=>handlers.castCommander?.(commander.instanceId)}
    aria-label={`${inZone&&mine?'Cast ':''}${commander.name}, commander tax +${taxCount*2}${inZone?'':', outside command zone'}`}
    title={`${commander.name} · Commander tax +${taxCount*2}${inZone?'':' · Outside command zone'}`}
    style={{width,height,padding:0,overflow:'hidden',borderRadius:6,border:'1px solid #493956',background:'#110c19',color:'var(--text-secondary)',cursor:mine&&inZone?'pointer':'default',position:'relative'}}>
    {inZone?<div style={{transform:`scale(${width/130})`,transformOrigin:'top left',width:130,height:182}}>
     <CardWidget card={commander} onHover={handlers.hover} canInteract={mine} showActionsMenu={false}/>
    </div>:<span style={{fontSize:compact?'0.48rem':'0.55rem',lineHeight:1.3}}>Outside<br/>zone</span>}
   </button>
   {/* 0.51.0 — the commander tax, said as such (it read "Cmd +2"). */}
   <span style={{fontSize:'0.6rem',color:'#c4b5fd',whiteSpace:'nowrap'}}>Tax +{taxCount*2}</span>
  </div>)}
  {!entries.length&&<span style={{fontSize:'0.62rem',color:'var(--text-muted)'}}>No commander</span>}
  {mine&&recoverable&&<button type="button" onClick={handlers.recoverCommander} style={{fontSize:'0.62rem',color:'#c4b5fd',background:'#21142f',border:'1px dashed #8860aa',borderRadius:6,padding:6}}>Recover<br/>commander</button>}
 </div>;
}
