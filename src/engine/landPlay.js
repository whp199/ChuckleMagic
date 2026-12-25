import {enterBattlefield,continueEntryInstructions} from './mutations';
import {seatsOf,zoneKey} from './seats';

/** Where a land is before it is played, for "when this land enters from a graveyard" and "enters … without being played". */
export const landPlayedFrom=(state,cardId)=>{
 for(const zone of ['Hand','Graveyard','Exile','Library'])for(const seat of seatsOf(state))
  if((state[zoneKey(seat,zone)]||[]).some(c=>c.instanceId===cardId))return {zone,seat,cardId,played:true};
 return null;
};

// Playing a land is one action. Entry, land-play, and shared-exile observers
// are announced together after entry choices and state actions finish.
export const enterPlayedLand=(state,card,controller,fromExile,ctx={})=>{
 const entryCtx={...ctx,forceStackTriggers:true,deferTriggerAnnouncement:true};
 const entering={...card};delete entering.castPermission;
 const next=enterBattlefield(state,entering,controller,entryCtx,{allAsEntersChoices:true});
 return continueEntryInstructions(next,[{controller,mutations:[{
  type:'FINISH_LAND_PLAY',card,fromExile:!!fromExile,...(ctx.enteredFrom?{from:{zone:ctx.enteredFrom.zone,seat:ctx.enteredFrom.seat??null}}:{}),
  previousStackIds:(state.stack||[]).map(item=>item.instanceId)
 }]}],ctx);
};
