import {describe,it,expect} from 'vitest';
import {applyMutations,completeAsEntersChoice,enterBattlefield} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {viewFor,fromView} from '../mirror';
import {preconCard as card,podState,seats,creature} from './precon-helpers';

const chestName="Dead Man's Chest";
const other=seat=>seats[(seats.indexOf(seat)+1)%seats.length];
const setup=(side='player',human=true)=>{
  const state=podState(),owner=other(side),hostSide=other(owner);
  state.entryOrdinal=10;state.seats[side].kind=human?'human':'ai';
  const aura=card(chestName,owner,{graveyardObjectId:`grave_${owner}_1`});
  const host=creature(`${hostSide}_host`,{owner:side,enteredAt:3});
  state[`${owner}Graveyard`]=[aura];state[`${hostSide}Battlefield`]=[host];
  state[`${side}Library`]=['Forest','Island','Swamp'].map(name=>card(name,side));
  return {state,side,owner,hostSide,aura,host};
};
const attachment=host=>({kind:'permanent',cardId:host.instanceId,enteredAt:host.enteredAt??null});
const move=(aura,side,extra={})=>({type:'MOVE_CARD',cardId:aura.instanceId,to:'battlefield',controller:side,...extra});
const tail=side=>({type:'DRAW_CARDS',controller:side,amount:1});
const finish=(state,answer)=>completeAsEntersChoice(JSON.parse(JSON.stringify(state)),answer);
const on=(state,side,id)=>state[`${side}Battlefield`].find(c=>c.instanceId===id);

describe('Aura effect-entry moves choose before leaving their original zone',()=>{
  it.each(seats)('%s chooses for a foreign-owned Aura without moving it or the remaining effect early',side=>{
    const {state,owner,aura,host}=setup(side);
    const spell={instanceId:`${side}_return`,owner:side,name:'Return and draw fixture',typeLine:'Sorcery'};
    const pending=applyMutations(state,[move(aura,side),tail(side)],other(side),{resolvingCard:spell});
    expect(pending.pendingAsEntersChoice).toMatchObject({kind:'auraAttachment',controller:side,
      deferredMutation:{controller:other(side),origin:{zoneKey:`${owner}Graveyard`,cardId:aura.instanceId,graveyardObjectId:aura.graveyardObjectId}}});
    expect(pending[`${owner}Graveyard`]).toEqual([aura]);expect(pending.entryOrdinal).toBe(10);
    expect(pending[`${side}Library`]).toHaveLength(3);expect(pending.stack).toHaveLength(0);
    const done=finish(pending,attachment(host));
    expect(on(done,side,aura.instanceId)).toMatchObject({owner,attachedTo:host.instanceId,enteredAt:11});
    expect(done[`${owner}Graveyard`].some(c=>c.instanceId===aura.instanceId)).toBe(false);
    expect(done[`${side}Library`]).toHaveLength(2);expect(done[`${side}Graveyard`].filter(c=>c.instanceId===spell.instanceId)).toHaveLength(1);
    expect(done.pendingAsEntersChoice).toBeNull();expect(done.entryOrdinal).toBe(11);
    expect(completeAsEntersChoice(done,attachment(host))).toBe(done);
  });
  it.each(seats)('%s AI uses a legal opponent host and preserves foreign ownership',side=>{
    const {state,owner,aura,host}=setup(side,false);
    state[`${side}Battlefield`]=[creature(`${side}_own`,{power:99,toughness:99})];
    const done=applyMutations(state,[move(aura,side)],side);
    expect(done.pendingAsEntersChoice).toBeFalsy();expect(on(done,side,aura.instanceId)).toMatchObject({owner,attachedTo:host.instanceId});
  });
  it.each(['Hand','Graveyard','Exile','Library'])('no host preserves the complete %s source and produces no entry',zone=>{
    const {state,side,owner,aura,hostSide}=setup();state[`${hostSide}Battlefield`]=[];state[`${owner}Graveyard`]=[];
    const source=[card('Island',owner),aura,card('Forest',owner)];state[`${owner}${zone}`]=source;
    const done=applyMutations(state,[move(aura,side),{type:'CHANGE_LIFE',target:side,amount:1}],side);
    expect(done[`${owner}${zone}`]).toEqual(source);expect(on(done,side,aura.instanceId)).toBeUndefined();
    expect(done.entryOrdinal).toBe(10);expect(done.stack).toEqual([]);expect(done.playerLife).toBe(41);
    expect(done.pendingAsEntersChoice).toBeFalsy();
  });
  it('a specified illegal host refuses instead of choosing a different legal creature',()=>{
    const {state,side,owner,aura}=setup();const own=creature('player_own');state.playerBattlefield=[own];
    const done=applyMutations(state,[move(aura,side,{attachedTo:own.instanceId}),tail(side)],side);
    expect(done.pendingAsEntersChoice).toBeFalsy();expect(done[`${owner}Graveyard`]).toEqual([aura]);
    expect(done.entryOrdinal).toBe(10);expect(done.playerLibrary).toHaveLength(2);
  });
  it.each(['Shroud','Hexproof'])('%s does not prevent an entry attachment or create a ward payment',keyword=>{
    const {state,side,aura,host,hostSide}=setup();state[`${hostSide}Battlefield`]=[{...host,rulesText:`${keyword}\nWard {9}`}];
    const pending=applyMutations(state,[move(aura,side)],side);
    expect(pending.pendingAsEntersChoice.options).toContainEqual(attachment(host));
    const done=finish(pending,attachment(host));expect(on(done,side,aura.instanceId).attachedTo).toBe(host.instanceId);
    expect(done.pendingWardRequests||[]).toEqual([]);expect(done.playerManaPool).toEqual({});
  });
  it.each([{phasedOut:true},{rulesText:'Protection from black'},{typeLine:'Artifact'}])('an illegal host leaves the Aura in its source zone: %j',change=>{
    const {state,side,owner,aura,host,hostSide}=setup();state[`${hostSide}Battlefield`]=[{...host,...change}];
    const done=applyMutations(state,[move(aura,side)],side);expect(done[`${owner}Graveyard`]).toEqual([aura]);expect(done.entryOrdinal).toBe(10);
  });
  it('rejects a stale incarnation then advances a no-host refusal and the later instruction once',()=>{
    const {state,side,owner,aura,host,hostSide}=setup();const pending=applyMutations(state,[move(aura,side),tail(side)],side);
    const stale={...pending,[`${hostSide}Battlefield`]:[{...host,enteredAt:9}]};
    const done=finish(stale,attachment(host));expect(done[`${owner}Graveyard`]).toEqual([aura]);expect(done.playerLibrary).toHaveLength(2);
    expect(done.pendingAsEntersChoice).toBeNull();expect(done.entryOrdinal).toBe(10);
  });
  it('an invalid answer cannot select a same-name different card and stale options are refreshed',()=>{
    const {state,side,aura,host,hostSide}=setup();const second={...host,instanceId:`${hostSide}_second`,enteredAt:4};
    state[`${hostSide}Battlefield`].push(second);const pending=applyMutations(state,[move(aura,side)],side);
    expect(completeAsEntersChoice(pending,{...attachment(host),cardId:'invented'})).toBe(pending);
    const stale={...pending,[`${hostSide}Battlefield`]:[second]};
    const refreshed=completeAsEntersChoice(stale,attachment(host));expect(refreshed.pendingAsEntersChoice.options).toEqual([attachment(second)]);
    expect(on(finish(refreshed,attachment(second)),side,aura.instanceId).attachedTo).toBe(second.instanceId);
  });
  it('does not pull the source back from a different zone after the choice was parked',()=>{
    const {state,side,owner,aura,host}=setup();const pending=applyMutations(state,[move(aura,side),tail(side)],side);
    const moved={...pending,[`${owner}Graveyard`]:[],[`${owner}Exile`]:[aura]};const done=finish(moved,attachment(host));
    expect(done[`${owner}Exile`]).toEqual([aura]);expect(on(done,side,aura.instanceId)).toBeUndefined();expect(done.playerLibrary).toHaveLength(2);
  });
  it('a different graveyard incarnation with the same engine ID is not the deferred source',()=>{
    const {state,side,owner,aura,host}=setup();const pending=applyMutations(state,[move(aura,side),tail(side)],side);
    const replacement={...aura,graveyardObjectId:'new_graveyard_object'};
    const done=finish({...pending,[`${owner}Graveyard`]:[replacement]},attachment(host));
    expect(done[`${owner}Graveyard`]).toEqual([replacement]);expect(on(done,side,aura.instanceId)).toBeUndefined();expect(done.playerLibrary).toHaveLength(2);
  });
  it('a blink chooses anew rather than retaining the old attachment',()=>{
    const {state,side,owner,aura,host,hostSide}=setup();state[`${owner}Graveyard`]=[];
    const second={...host,instanceId:`${hostSide}_second`,enteredAt:4};state[`${hostSide}Battlefield`].push(second);
    state.playerBattlefield=[{...aura,attachedTo:host.instanceId,attachedToName:host.name,enteredAt:8}];
    const pending=applyMutations(state,[{type:'MOVE_CARD',cardId:aura.instanceId,to:'exile'},move(aura,side)],side);
    expect(pending[`${owner}Exile`][0].instanceId).toBe(aura.instanceId);
    const done=finish(pending,attachment(second));expect(on(done,side,aura.instanceId).attachedTo).toBe(second.instanceId);
  });
  it.each(seats)('structured origin/attachment data survives the %s seat view and JSON',seat=>{
    const {state,side,aura,host}=setup();const pending=applyMutations(state,[move(aura,side)],side);
    const view=viewFor(pending,seat);expect(fromView(JSON.parse(JSON.stringify(view)),seat)).toEqual(JSON.parse(JSON.stringify(pending)));
    const answer=view.pendingAsEntersChoice.options.find(option=>option.kind==='permanent');
    const done=fromView(finish(view,answer),seat);expect(on(done,side,aura.instanceId).attachedTo).toBe(host.instanceId);
  });
});

describe('Aura entry mutation routes retain their whole transaction',()=>{
  it.each(['PUT_FROM_HAND','REVEAL_TOP_ROUTE','REVEAL_UNTIL_MV','RETURN_AS_ENCHANTMENT'])('%s waits before removing its selected card',type=>{
    const {state,side,aura,owner,host}=setup();state[`${owner}Graveyard`]=[];
    const zone=type==='PUT_FROM_HAND'?'Hand':type==='RETURN_AS_ENCHANTMENT'?'Graveyard':'Library';
    state[`${side}${zone}`]=[aura,...(zone==='Library'?state.playerLibrary:[])];
    const mutation={type,controller:side,cardId:aura.instanceId,types:['enchantment'],match:'permanent',matchTo:'battlefield',matchType:'enchantment',cmc:aura.cmc};
    const original=state[`${side}${zone}`];const pending=applyMutations(state,[mutation,{type:'CHANGE_LIFE',target:side,amount:1}],side);
    expect(pending.pendingAsEntersChoice.kind).toBe('auraAttachment');expect(pending[`${side}${zone}`]).toEqual(original);expect(pending.playerLife).toBe(40);
    const done=finish(pending,attachment(host));expect(on(done,side,aura.instanceId).attachedTo).toBe(host.instanceId);expect(done.playerLife).toBe(41);
    expect(done[`${side}${zone}`].some(c=>c.instanceId===aura.instanceId)).toBe(false);expect(done.entryOrdinal).toBe(11);
  });
  it('RETURN_ALL_GRAVEYARD gathers all Aura choices before either enters',()=>{
    const {state,side,host}=setup();const first=card(chestName,side),second=card(chestName,side,{instanceId:'player_chest2'});
    state.playerGraveyard=[first,second];const pending=applyMutations(state,[{type:'RETURN_ALL_GRAVEYARD',controller:side,cardType:'enchantment'},tail(side)],side);
    const next=finish(pending,attachment(host));expect(next.playerGraveyard).toEqual([first,second]);expect(next.playerBattlefield).toEqual([]);expect(next.playerLibrary).toHaveLength(3);
    const done=finish(next,attachment(host));expect(done.playerBattlefield.filter(c=>c.name===chestName)).toHaveLength(2);expect(done.playerLibrary).toHaveLength(2);expect(done.entryOrdinal).toBe(12);
  });
  it('a simultaneous Aura/creature return cannot choose that creature, but later sequential entry can',()=>{
    const {state,side,owner,aura,hostSide}=setup();state[`${owner}Graveyard`]=[];state[`${hostSide}Battlefield`]=[];
    const gift=card('Anger',side);const unrestricted={...aura,rulesText:'Enchant creature',owner:side};state.playerGraveyard=[unrestricted,gift];
    // A shared artifact type models the mutation's explicitly simultaneous
    // selected batch; the separate MOVE_CARD instructions remain sequential.
    const marked={...state,playerGraveyard:state.playerGraveyard.map(c=>({...c,typeLine:`Artifact ${c.typeLine}`}))};
    const together=applyMutations(marked,[{type:'RETURN_ALL_GRAVEYARD',controller:side,cardType:'artifact'}],side);
    expect(together.playerGraveyard.map(c=>c.instanceId)).toContain(aura.instanceId);expect(on(together,side,gift.instanceId)).toBeDefined();expect(together.pendingAsEntersChoice).toBeFalsy();
    const sequential=applyMutations(state,[move(gift,side),move(unrestricted,side)],side);
    expect(sequential.pendingAsEntersChoice.options).toContainEqual(attachment(on(sequential,side,gift.instanceId)));
  });
  it('REVEAL_CREATURE_TYPES gathers pre-entry names before changing library order',()=>{
    const {state,side}=setup();const revoker=card('Phyrexian Revoker',side);state.playerLibrary=[card('Forest',side),revoker,card('Island',side)];
    const pending=applyMutations(state,[{type:'REVEAL_CREATURE_TYPES',controller:side,creatureTypes:['Horror'],amount:1,to:'battlefield'},tail(side)],side);
    expect(pending.playerLibrary).toEqual(state.playerLibrary);expect(pending.pendingAsEntersChoice.kind).toBe('cardName');
    const done=finish(pending,'Sol Ring');expect(on(done,side,revoker.instanceId).chosenCardName).toBe('Sol Ring');expect(done.playerLibrary).toHaveLength(1);
  });
  it.each(seats)('%s keeps Sculpting Steel in its graveyard through clone and Aura choices',side=>{
    const {state,owner,aura,host}=setup(side);state[`${owner}Graveyard`]=[];
    // A type-changing effect can make Chest an artifact. Steel can copy it,
    // but that effect is not copiable, so Steel enters as an ordinary Aura.
    const artifactAura={...aura,typeLine:'Artifact Enchantment — Aura',originalTypeLine:aura.typeLine,
      attachedTo:host.instanceId,attachedToName:host.name,enteredAt:7};
    state[`${owner}Battlefield`]=[artifactAura];
    const steel=card('Sculpting Steel',side,{graveyardObjectId:'steel_grave'});state[`${side}Graveyard`]=[steel];
    const pending=applyMutations(state,[move(steel,side),tail(side)],side);
    expect(pending.pendingCardPick.action).toBe('enterAsCopy');expect(pending[`${side}Graveyard`]).toEqual([steel]);expect(pending.entryOrdinal).toBe(10);
    const chooseCopy=applyMutations({...pending,pendingCardPick:null},[{type:'ENTER_AS_COPY',...pending.pendingCardPick.rider,copyOfId:artifactAura.instanceId}],side);
    expect(chooseCopy.pendingAsEntersChoice.kind).toBe('auraAttachment');expect(chooseCopy[`${side}Graveyard`]).toEqual([steel]);expect(chooseCopy[`${side}Library`]).toHaveLength(3);
    const done=finish(chooseCopy,attachment(host));
    expect(on(done,side,steel.instanceId)).toMatchObject({name:chestName,owner:side,attachedTo:host.instanceId});
    expect(done[`${side}Library`]).toHaveLength(2);expect(done.entryOrdinal).toBe(11);expect(done.pendingCardPick).toBeNull();
  });
  it('a batch clone followed by an Aura gathers both attachments before any entry or draw',()=>{
    const {state,side,owner,aura,host}=setup();state[`${owner}Graveyard`]=[];
    const artifactAura={...aura,typeLine:'Artifact Enchantment — Aura',originalTypeLine:aura.typeLine,
      attachedTo:host.instanceId,enteredAt:7};state[`${owner}Battlefield`]=[artifactAura];
    const steel=card('Sculpting Steel',side),returning=card(chestName,side,{typeLine:'Artifact Enchantment — Aura'});
    state.playerGraveyard=[steel,returning];
    let pending=applyMutations(state,[{type:'RETURN_ALL_GRAVEYARD',controller:side,cardType:'artifact'},tail(side)],side);
    pending=applyMutations({...pending,pendingCardPick:null},[{type:'ENTER_AS_COPY',...pending.pendingCardPick.rider,copyOfId:artifactAura.instanceId}],side);
    const second=finish(pending,attachment(host));expect(second.playerGraveyard).toEqual([steel,returning]);expect(second.playerBattlefield).toEqual([]);expect(second.playerLibrary).toHaveLength(3);
    const done=finish(second,attachment(host));expect(done.playerBattlefield).toHaveLength(2);expect(done.playerLibrary).toHaveLength(2);expect(done.entryOrdinal).toBe(12);
  });
  it('a normal Aura spell with a missing target fizzles without an entry choice',()=>{
    const {state,side,aura}=setup();state.stack=[{instanceId:'aura_spell',card:aura,controller:side,targetCardId:'missing'}];
    const result=resolveScriptedItem(state,state.stack[0]);expect(result.handled).toBe(true);expect(result.state.pendingAsEntersChoice).toBeFalsy();expect(result.state.entryOrdinal).toBe(10);
  });
  it('a prepared direct Aura entry still supports a structured answer',()=>{
    const {state,side,aura,host}=setup();const pending=enterBattlefield(state,aura,side);
    expect(on(finish(pending,attachment(host)),side,aura.instanceId).attachedTo).toBe(host.instanceId);
  });
});
