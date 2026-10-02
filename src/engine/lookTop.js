import {zoneKey,labelFor} from './seats';
import {ownerOf} from './ownership';
import {turnOrdinal} from './phases';

// Keep the looked-at cards in their library until every pile is chosen and
// ordered. Only the deciding player sees these private cards.
export const lookData=(state,controller,mode,amount,sourceName)=>({controller,mode:mode==='surveil'?'surveil':'scry',
 sourceName,lookedIds:(state[zoneKey(controller,'Library')]||[]).slice(0,amount).map(c=>c.instanceId),
 stage:'choose',movedIds:[],topOrder:[],movedOrder:[],continuations:[],previousStack:state.stack||[]});

export const lookChoice=(state,data)=>{
 const ids=data.stage==='choose'?data.lookedIds:data.stage==='top'?data.lookedIds.filter(id=>!data.movedIds.includes(id)):data.movedIds;
 const library=state[zoneKey(data.controller,'Library')]||[],destination=data.mode==='surveil'?'graveyard':'bottom';
 return {...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',controller:data.controller,who:data.controller,
  audience:data.controller,sourceCardName:data.sourceName,cards:ids.map(id=>library.find(c=>c.instanceId===id)),
  min:data.stage==='choose'?0:ids.length,max:ids.length,orderCards:data.stage!=='choose',
  orderTitle:`${data.sourceName} — Order the ${data.stage==='top'?'Top':destination==='graveyard'?'Graveyard':'Bottom'}`,
  ...(data.label?{choiceLabel:data.label}:{}),
  orderInstruction:data.stage==='moved'&&data.mode==='surveil'?'into your graveyard — your FIRST pick goes deepest in the graveyard':
   `on the ${data.stage==='top'?'top':'bottom'} of your library — your FIRST pick will be drawn first`,
  // EDHREC cluster 249 — explore's choice for its revealed nonland card is a surveil 1 under its own name.
  prompt:data.label==='Explore'?`Explore: choose "${library.find(c=>c.instanceId===ids[0])?.name||'the card'}" to put it into your graveyard, or nothing to leave it on top.`
   :`${data.mode==='surveil'?'Surveil':'Scry'} ${data.lookedIds.length}: choose any cards for the ${destination}. The others stay on top.`,
  resumeKey:'lookOrder',remainingSeats:[],answers:[],payload:data}};
};

export const aiLookOrder=(state,data)=>{
 const cards=(state[zoneKey(data.controller,'Library')]||[]).slice(0,data.lookedIds.length);
 const short=(state[zoneKey(data.controller,'Battlefield')]||[]).filter(c=>!c.phasedOut&&/\bland\b/i.test(c.typeLine)).length<4;
 // Preserve the existing Practice policy while examining the entire group.
 const moved=cards.filter(c=>data.mode==='surveil'||!(short&&/\bland\b/i.test(c.typeLine))).map(c=>c.instanceId);
 return {...data,movedIds:moved,movedOrder:moved,topOrder:data.lookedIds.filter(id=>!moved.includes(id))};
};

export const commitLookOrder=(state,data)=>{
 const key=zoneKey(data.controller,'Library'),library=state[key]||[],byId=new Map(library.map(c=>[c.instanceId,c]));
 const ordered=[...data.topOrder,...data.movedOrder];
 if(!data.lookedIds.every((id,i)=>library[i]?.instanceId===id)||ordered.length!==data.lookedIds.length||
  new Set(ordered).size!==ordered.length||!ordered.every(id=>data.lookedIds.includes(id)))return state;
 const moved=data.movedOrder.map(id=>byId.get(id));
 let next={...state,[key]:[...data.topOrder.map(id=>byId.get(id)),...library.slice(data.lookedIds.length),...(data.mode==='scry'?moved:[])]};
 if(data.mode==='surveil')for(const c of moved){
  const graveyard=zoneKey(ownerOf(c,data.controller),'Graveyard');
  next={...next,[graveyard]:[...(next[graveyard]||[]),{...c,milledTurn:turnOrdinal(state)}]};
 }
  if(data.label==='Explore')return {...next,logHistory:[...next.logHistory,`[Explore] ${labelFor(data.controller)} ${moved.length?`puts "${moved[0]?.name}" into their graveyard`:'leaves the card on top of their library'}.`]};
 return {...next,logHistory:[...next.logHistory,`[${data.mode==='surveil'?'Surveil':'Scry'}] ${labelFor(data.controller)} looks at ${data.lookedIds.length} card(s), keeps ${data.topOrder.length} on top, and puts ${moved.length} ${data.mode==='surveil'?'into the graveyard':'on the bottom'}.`]};
};
