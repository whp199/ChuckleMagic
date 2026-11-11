// An Aura put onto the battlefield chooses an attachment, not a target.
// This planner changes no zones and generates no identities or events.
import {isAura,canEnchant,canEnchantPlayer,enchantSpec} from './auras';
import {computeStatics,staticsFor} from './statics';
import {getStats} from '../services/rules';
import {liveSeats,zoneKey,findPermanent,labelFor} from './seats';

const own=(value,key)=>Object.prototype.hasOwnProperty.call(value||{},key);
const permanentRef=card=>({kind:'permanent',cardId:card.instanceId,enteredAt:card.enteredAt??null});

export const sameAuraAttachment=(a,b)=>!!a&&!!b&&a.kind===b.kind&&(a.kind==='player'
  ? a.controller===b.controller
  : a.kind==='permanent'&&a.cardId===b.cardId&&(a.enteredAt??null)===(b.enteredAt??null));

/** Freeze identities before a simultaneous batch begins. No co-arrival can
 * subsequently become a host; each original incarnation is still rechecked. */
export const auraEntryHostRefs=state=>liveSeats(state).flatMap(controller=>[
  {kind:'player',controller},
  ...(state[zoneKey(controller,'Battlefield')]||[]).filter(card=>!card.phasedOut).map(permanentRef)
]);

/** Read only an effect/spell's explicit fields, never a returning Aura's
 * attachment residue. Explicit invalid fields do not request a new choice. */
export const auraAttachmentFromFields=(value,state)=>{
  const hasPermanent=own(value,'attachedTo'),hasPlayer=own(value,'attachedToPlayer');
  if(!hasPermanent&&!hasPlayer)return undefined;
  if(hasPermanent&&hasPlayer)return null;
  if(hasPlayer)return typeof value.attachedToPlayer==='string'?{kind:'player',controller:value.attachedToPlayer}:null;
  if(typeof value.attachedTo!=='string')return null;
  const found=findPermanent(state,value.attachedTo);
  return {kind:'permanent',cardId:value.attachedTo,enteredAt:value.attachedToEnteredAt??found?.card.enteredAt??null};
};

const cleanAttachment=card=>{
  const next={...card};
  for(const key of ['attachedTo','attachedToName','attachedToPlayer','attachedToEnteredAt','attachRefused'])delete next[key];
  return next;
};

export const auraEntryPlan=(state,aura,auraController,{attachment=undefined,eligibleHosts=null,mode='effect'}={})=>{
  if(!isAura(aura))return {status:'ready',attachment:null,card:aura};
  const supplied=attachment!==undefined||mode==='spell';
  const blocked=()=>({status:'blocked',reason:supplied?'illegalSpecifiedHost':'noLegalHost'});
  if(!liveSeats(state).includes(auraController)||!enchantSpec(aura))return blocked();
  const statics=computeStatics(state);
  const domain=eligibleHosts??auraEntryHostRefs(state);
  const options=domain.filter(ref=>{
    if(ref?.kind==='player')return canEnchantPlayer(aura,ref.controller,state,auraController,statics);
    if(ref?.kind!=='permanent')return false;
    const found=findPermanent(state,ref.cardId);
    return !!found&&liveSeats(state).includes(found.seat)&&!found.card.phasedOut&&
      sameAuraAttachment(ref,permanentRef(found.card))&&
      canEnchant(aura,found.card,statics,{state,auraController,hostController:found.seat});
  });
  if(!supplied)return options.length?{status:'choice',options}:{status:'blocked',reason:'noLegalHost'};
  const selected=options.find(ref=>sameAuraAttachment(ref,attachment));
  if(!selected)return blocked();
  const card=cleanAttachment(aura);
  if(selected.kind==='player')return {status:'ready',attachment:selected,
    card:{...card,attachedToPlayer:selected.controller,attachedToName:labelFor(selected.controller)}};
  const host=findPermanent(state,selected.cardId).card;
  return {status:'ready',attachment:selected,
    card:{...card,attachedTo:host.instanceId,attachedToName:host.name,attachedToEnteredAt:host.enteredAt??null}};
};

// Policy only: rank public legal objects. Harmful text/goad prefers opponents;
// gifts prefer friendly hosts. Printed restrictions always take precedence.
// EDHREC cluster 540 — also asked by the effects that move an Aura
// (engine/attachMoveShape.js): an engine seat keeps such an Aura off its own.
export const harmfulAura=aura=>/gain(?:s)? control|can't attack|can't block|doesn't untap|loses all (?:other )?abilities|enchanted creature gets -|is a .{0,24}\bland\b|\bgoaded\b/i.test(aura?.rulesText||'');
export const defaultAuraAttachment=(state,aura,controller,options)=>{
  const harmful=harmfulAura(aura);
  // Statics can inspect hands/libraries for card counts. The attachment policy
  // receives a public projection, so no hidden opposing card data is read.
  const publicState={};
  for(const key of Object.keys(state)){
    const hidden=key.match(/^(player|ai\d*)(Hand|Library)$/);
    publicState[key]=hidden&&hidden[1]!==controller?[]:state[key];
  }
  const statics=computeStatics(publicState);
  const rank=ref=>{
    if(ref.kind==='player')return ref.controller!==controller?100:0;
    const found=findPermanent(state,ref.cardId);
    if(!found)return -Infinity;
    const stats=getStats(found.card,staticsFor(statics,found.card));
    const sidePreferred=harmful?found.seat!==controller:found.seat===controller;
    return (sidePreferred?100000:0)+(Number(stats.power)||0)*100+(Number(found.card.cmc)||0);
  };
  return [...(options||[])].sort((a,b)=>rank(b)-rank(a))[0]??null;
};
