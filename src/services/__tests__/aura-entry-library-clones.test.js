import {describe,it,expect} from 'vitest';
import {completeLibraryEntry,shouldDeferLibraryEntry} from '../../engine/libraryEntry';
import {applyMutations,completeAsEntersChoice} from '../../engine/mutations';
import {resolveScriptedItem} from '../../engine/resolution';
import {preconCard as card,podState,seats} from '../../engine/__tests__/precon-helpers';
import extras from '../../engine/__tests__/fixtures/aura-entry-extras.json';

const json=value=>JSON.parse(JSON.stringify(value));
const setup=(controller,human=false)=>{
 const state=podState();state.seats[controller].kind=human?'human':'ai';state.entryOrdinal=10;
 const opponent=seats.find(side=>side!==controller);
 const copy={...extras.cards[0],instanceId:controller+'_copy',owner:controller};
 const host=card('Bosh, Iron Golem',opponent,{enteredAt:2});
 const source=card('Endless Evil',opponent,{attachedTo:host.instanceId,enteredAt:3});
 state[opponent+'Battlefield']=[host,source];
 const rest=card('Swamp',controller),tail=card('Forest',controller);
 state[controller+'Library']=[copy,rest,tail];
 // The shared search parser serves this exact enchantment-search clause.
 // This fixture isolates entry; it does not claim additional card riders.
 const spell={instanceId:controller+'_search',owner:controller,name:'Enchantment search clause',typeLine:'Sorcery',
  rulesText:'Search your library for an enchantment card, put it onto the battlefield, then shuffle.'};
 const item={instanceId:spell.instanceId+'_item',card:spell,controller};state.stack=[item];
 const data={controller,assignments:{battlefield:[copy]},newLibrary:[tail,rest],
  request:{card:spell,newStack:[],slotConfig:[{id:'battlefield',tapped:false}]}};
 return {state,controller,copy,source,host,rest,tail,spell,item,data};
};
const chooseCopy=(state,source)=>{
 const request=state.pendingCardPick;
 expect(request?.action).toBe('enterAsCopy');
 return applyMutations({...state,pendingCardPick:null},[{type:'ENTER_AS_COPY',...request.rider,copyOfId:source.instanceId}],request.controller);
};

describe('library selections that become Auras after a clone choice',()=>{
 it('the shared route includes recognized non-Aura clones without intercepting ordinary entries',()=>{
  expect(shouldDeferLibraryEntry(extras.cards[0])).toBe(true);
  expect(shouldDeferLibraryEntry(card('Endless Evil'))).toBe(true);
  expect(shouldDeferLibraryEntry(card('Forest'))).toBe(false);
  expect(shouldDeferLibraryEntry({...extras.cards[0],rulesText:'You may have this enchantment enter as a copy of any non-Aura enchantment on the battlefield.'})).toBe(false);
 });

 for(const succeeds of [false,true])it.each(seats)(`%s human clone choice preserves the library and final disposition (entry ${succeeds?'succeeds':'fails'})`,controller=>{
  const {state,copy,source,rest,tail,spell,data}=setup(controller,true);
  if(succeeds)state[controller+'Battlefield']=[card('Burnished Hart',controller,{enteredAt:4})];
  const pending=completeLibraryEntry(state,data);
  expect(pending[controller+'Library']).toEqual(state[controller+'Library']);
  expect(pending.stack).toEqual(state.stack);expect(pending[controller+'Graveyard']).toEqual([]);
  let done=chooseCopy(json(pending),source);
  if(succeeds){
   expect(done.pendingAsEntersChoice?.kind).toBe('auraAttachment');
   expect(done[controller+'Library']).toEqual(state[controller+'Library']);
   expect(done[controller+'Graveyard']).toEqual([]);
   done=completeAsEntersChoice(json(done),done.pendingAsEntersChoice.options[0]);
   expect(done[controller+'Battlefield'].find(c=>c.instanceId===copy.instanceId)).toMatchObject({name:'Endless Evil',attachedTo:controller+'_Burnished Hart'});
   expect(done[controller+'Library']).toEqual([tail,rest]);
   expect(done.entryOrdinal).toBe(11);
  }else{
   expect(done[controller+'Library'].map(c=>c.instanceId).sort()).toEqual([copy,tail,rest].map(c=>c.instanceId).sort());
   expect(done[controller+'Battlefield']).toEqual([]);expect(done.entryOrdinal).toBe(10);
  }
  expect(done[controller+'Graveyard'].map(c=>c.instanceId)).toEqual([spell.instanceId]);
  expect(done.pendingCardPick).toBeFalsy();expect(done.pendingAsEntersChoice).toBeFalsy();expect(done.stack).toEqual([]);
 });

 it.each(seats)('%s automatic search keeps a refused Aura copy in the shuffled library',controller=>{
  const {state,copy,rest,tail,spell,item}=setup(controller);
  const result=resolveScriptedItem(state,item);
  expect(result.handled).toBe(true);
  const done=result.state;
  expect(done[controller+'Library'].map(c=>c.instanceId).sort()).toEqual([copy,rest,tail].map(c=>c.instanceId).sort());
  expect(done[controller+'Battlefield']).toEqual([]);expect(done.entryOrdinal).toBe(10);
  expect(done[controller+'Graveyard'].map(c=>c.instanceId)).toEqual([spell.instanceId]);expect(done.stack).toEqual([]);
 });

 it.each(seats)('%s automatic look-pick keeps a refused copy in place and bottoms only the remaining looked card',controller=>{
  const {state,copy,rest,tail}=setup(controller);
  const original={instanceId:controller+'_look_source',owner:controller,name:'Enchantment Look Clause',typeLine:'Creature — Human',
   rulesText:'When Enchantment Look Clause enters, look at the top two cards of your library. You may put an enchantment card from among them onto the battlefield. Put the rest on the bottom of your library in a random order.'};
  const item={instanceId:controller+'_look_item',controller,card:{...original,isTrigger:true,originalCard:original,typeLine:'Triggered Ability'},triggerContext:{eventType:'etb'}};
  state.stack=[item];
  const result=resolveScriptedItem(state,item);
  expect(result.handled).toBe(true);
  expect(result.state[controller+'Library']).toEqual([copy,tail,rest]);
  expect(result.state[controller+'Battlefield']).toEqual([]);expect(result.state[controller+'Graveyard']).toEqual([]);
  expect(result.state.entryOrdinal).toBe(10);expect(result.state.stack).toEqual([]);
 });
});
