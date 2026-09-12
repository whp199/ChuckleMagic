import {enterBattlefield,continueEntryInstructions} from './mutations';

// Playing a land is one action. Entry, land-play, and shared-exile observers
// are announced together after entry choices and state actions finish.
export const enterPlayedLand=(state,card,controller,fromExile,ctx={})=>{
 const entryCtx={...ctx,forceStackTriggers:true,deferTriggerAnnouncement:true};
 const entering={...card};delete entering.castPermission;
 const next=enterBattlefield(state,entering,controller,entryCtx,{allAsEntersChoices:true});
 return continueEntryInstructions(next,[{controller,mutations:[{
  type:'FINISH_LAND_PLAY',card,fromExile:!!fromExile,
  previousStackIds:(state.stack||[]).map(item=>item.instanceId)
 }]}],ctx);
};
