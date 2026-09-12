import {describe,it,expect,vi} from 'vitest';
vi.mock('../../services/scryfall',()=>({fetchCardDetails:vi.fn(async name=>fixture.cards.find(c=>c.name===name)),fetchTokenDetails:vi.fn(async()=>null)}));
import fixture from './fixtures/edhrec-modal-lands.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {landFaceForPlay,modalLandFaces} from '../modalFaces';
import {applyMutations,enterBattlefield} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {compileGameStatePrompt} from '../../services/gemini';
import {resolveLandChoice} from '../landEntry';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {enterPlayedLand} from '../landPlay';
import {ghostHandEntries,playableExiledLands} from '../abilities';
import {generateDummyActions} from '../../services/dummyAi';
const NAME='Malakir Rebirth // Malakir Mire';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,enteredAt:1,counters:{},tapped:false,...over});
const setup=(name=NAME,side='ai2',over={})=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Hand']:[card(name,side)],...over});
const action=(s,side,act)=>fromView(applyAiAction(viewFor(s,side),swapAction(act,side,'ai')).state,side);
const play=(s,side=s.activePlayer,index)=>action(s,side,{type:'PLAY_LAND',cardId:s[side+'Hand'][0].instanceId,...(index!==undefined?{faceIndex:index}:{})});
const move=(s,id,to)=>applyMutations(s,[{type:'MOVE_CARD',cardId:id,to}],s.activePlayer,{forceStackTriggers:true});
describe('modal land faces',()=>{
 it.each(SEATS)('%s can play Malakir Mire, respects its land drop, and produces black mana',side=>{
  let s=play(setup(NAME,side));expect(s[side+'Hand']).toEqual([]);expect(s[side+'Battlefield'][0]).toMatchObject({name:'Malakir Mire',typeLine:'Land',cmc:0,tapped:true,rulesText:expect.stringContaining('Add {B}')});
  expect(s.landsPlayedThisTurn).toBe(1);s={...s,[side+'Hand']:[card('Forest',side)]};expect(play(s)[side+'Hand']).toHaveLength(1);
  s[side+'Battlefield'][0].tapped=false;s=action(s,side,{type:'TAP_CARD',cardId:s[side+'Battlefield'][0].instanceId,addMana:'B'});expect(s[side+'ManaPool'].B).toBe(1);
 });
 it.each(fixture.cards.filter(c=>c.layout==='modal_dfc').map(c=>c.name))('%s can play its actual back land face',name=>{
  const s=play(setup(name),'ai2',1),front=card(name),land=s.ai2Battlefield[0];expect(land).toBeTruthy();expect(land.name).toBe(front.cardFaces[1].name);expect(land.rulesText).toBe(front.backRulesText);expect(land.typeLine).toMatch(/Land/);expect(land.cmc).toBe(0);
  expect(s.ai2Life).toBe(/pay 3 life/i.test(front.backRulesText)?37:40);expect(land.tapped).toBe(/enters tapped/i.test(front.backRulesText)&&!/pay 3 life/i.test(front.backRulesText));expect(s.ai2Hand).toEqual([]);
 });
 it('Pathway faces are separate choices with separate mana production',()=>{
  for(const index of [0,1]){let s=play(setup('Clearwater Pathway // Murkwater Pathway'),'ai2',index);const land=s.ai2Battlefield[0];expect(land.name).toBe(index?'Murkwater Pathway':'Clearwater Pathway');expect(land.tapped).toBe(false);
   s=action(s,'ai2',{type:'TAP_CARD',cardId:land.instanceId,addMana:index?'B':'U'});expect(s.ai2ManaPool[index?'B':'U']).toBe(1);expect(s.ai2ManaPool[index?'U':'B']||0).toBe(0);}
 });
 it('invalid faces and nonmodal transforming backs cannot be played',()=>{
  for(const index of [-1,2,'1'])expect(play(setup(),'ai2',index).ai2Battlefield).toEqual([]);
  expect(landFaceForPlay({...card(NAME),layout:'transform'},1)).toBeNull();expect(modalLandFaces({...card(NAME),layout:'transform'})).toEqual([]);
 });
 it('playing a land requires own main-phase priority and an empty stack',()=>{
  for(const over of [{currentPhase:'upkeep'},{activePlayer:'ai3'},{priorityPlayer:'ai3'},{priorityPlayer:null},{stack:[{instanceId:'spell',controller:'ai3',card:card('Lightning Bolt','ai3')}]}]){
   const s=setup(NAME,'ai2',over),a={type:'PLAY_LAND',cardId:s.ai2Hand[0].instanceId};expect(validateAiAction(viewFor(s,'ai2'),swapAction(a,'ai2','ai')).ok).toBe(false);expect(action(s,'ai2',a).ai2Battlefield).toEqual([]);
  }
 });
 it('the human three-life entry choice survives capture and never charges two life',async()=>{
  const face=landFaceForPlay(card('Sink into Stupor // Soporific Springs','player'),1);
  let s=enterPlayedLand(human(fourSeatState({activePlayer:'player',priorityPlayer:'player'}),'player'),face,'player',false);
  expect(s.playerLife).toBe(40);expect(s.playerBattlefield[0].tapped).toBe(true);expect(s.pendingLandRequests[0]).toMatchObject({lifeCost:3});expect(canRestorePendingRequests(s)).toBe(true);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);s=loaded.state;
  s=resolveLandChoice(s,s.pendingLandRequests[0],'pay');expect(s.playerLife).toBe(37);expect(s.playerBattlefield[0].tapped).toBe(false);
 });
 it('declining or being unable to pay keeps the land tapped',()=>{
  const face=landFaceForPlay(card('Sink into Stupor // Soporific Springs','player'),1);
  for(const life of [2,40]){let s=enterPlayedLand(human(fourSeatState({playerLife:life}),'player'),face,'player',false);
   s=resolveLandChoice(s,s.pendingLandRequests[0],life===2?'pay':'tapped');expect(s.playerLife).toBe(life);expect(s.playerBattlefield[0].tapped).toBe(true);}
 });
 it('graveyard, library and exile permissions permit the chosen land face and require an actual play permission',()=>{
  for(const zone of ['Graveyard','Library','Exile']){
   const raw=card(NAME),grant=card(zone==='Graveyard'?'Crucible of Worlds':'Oracle of Mul Daya');
   if(zone==='Exile')raw.castPermission={by:'ai2',includeLands:true};
   const s=fourSeatState({ai2Battlefield:zone==='Exile'?[]:[grant],['ai2'+zone]:[raw]});
   expect(ghostHandEntries(s,'ai2').some(e=>e.card.instanceId===raw.instanceId)).toBe(true);
   const a={type:'PLAY_LAND',cardId:raw.instanceId,faceIndex:1};expect(validateAiAction(viewFor(s,'ai2'),swapAction(a,'ai2','ai')).ok).toBe(true);
   const done=action(s,'ai2',a);expect(done.ai2Battlefield.some(c=>c.name==='Malakir Mire')).toBe(true);expect(done['ai2'+zone]).toEqual([]);
   const denied={...s,ai2Battlefield:[],['ai2'+zone]:[{...raw,castPermission:zone==='Exile'?{by:'ai2'}:undefined}]};
   expect(action(denied,'ai2',a).ai2Battlefield).toEqual([]);if(zone==='Exile')expect(playableExiledLands(denied,'ai2')).toEqual([]);
  }
 });
 it('leaving restores the front characteristics, and blinking an instant-front land cannot return it',()=>{
  for(const zone of ['hand','graveyard','exile','library']){const s=play(setup()),id=s.ai2Battlefield[0].instanceId,done=move(s,id,zone),returned=done['ai2'+zone[0].toUpperCase()+zone.slice(1)][0];
   expect(returned).toMatchObject({name:NAME,typeLine:'Instant',cmc:1});expect(returned.modalFront).toBeUndefined();}
  let s=play(setup()),id=s.ai2Battlefield[0].instanceId;s=move(move(s,id,'exile'),id,'battlefield');expect(s.ai2Battlefield).toEqual([]);expect(s.ai2Exile[0].name).toBe(NAME);
 });
 it('a Pathway blink returns its front face and a bulk bounce restores the spell front',()=>{
  let s=play(setup('Clearwater Pathway // Murkwater Pathway'),'ai2',1),id=s.ai2Battlefield[0].instanceId;s=move(move(s,id,'exile'),id,'battlefield');expect(s.ai2Battlefield[0].rulesText).toContain('Add {U}');expect(s.ai2Battlefield[0].modalFaceIndex).toBeUndefined();
  s=applyMutations(play(setup()),[{type:'BOUNCE_ALL',filter:{side:'both'}}],'ai2');expect(s.ai2Hand[0]).toMatchObject({name:NAME,typeLine:'Instant',cmc:1});
 });
 it('captures and human-readable scenarios preserve the selected face and mirrors',async()=>{
  const s=play(setup(NAME,'ai3'));for(const mode of ['capture','scenario']){
   const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode}))));expect(loaded.warnings).toEqual([]);expect(loaded.state.ai3Battlefield[0]).toMatchObject({name:'Malakir Mire',typeLine:'Land',modalFaceIndex:1});
   for(const side of SEATS)expect(fromView(viewFor(loaded.state,side),side)).toEqual(loaded.state);
   expect(move(loaded.state,loaded.state.ai3Battlefield[0].instanceId,'hand').ai3Hand[0].name).toBe(NAME);
  }
 });
 it('a restored front can be cast normally after its land leaves the battlefield',()=>{
  let s=play(setup()),id=s.ai2Battlefield[0].instanceId;s=move(s,id,'hand');s.ai2Battlefield=[card('Grizzly Bears')];s.ai2ManaPool={B:1};
  s=action(s,'ai2',{type:'CAST_SPELL',cardId:id,targetCardId:s.ai2Battlefield[0].instanceId});expect(s.stack).toHaveLength(1);expect(s.stack[0].card.typeLine).toBe('Instant');
  const r=resolveScriptedItem(s,s.stack[0]);expect(r.handled).toBe(true);expect(r.state.ai2Life).toBe(38);expect(r.state.ai2Battlefield[0].tempTriggeredAbilities).toHaveLength(1);
 });
 it('direct entry cannot put a modal instant front on the battlefield',()=>{
  expect(enterBattlefield(setup(),card(NAME),'ai2').ai2Battlefield).toEqual([]);
 });
 it('a consumed life choice cannot be answered twice, and malformed saved costs are refused',()=>{
  const face=landFaceForPlay(card('Sink into Stupor // Soporific Springs','player'),1);
  let s=enterPlayedLand(human(fourSeatState(),'player'),face,'player',false),request=s.pendingLandRequests[0];
  expect(canRestorePendingRequests({...s,pendingLandRequests:[{...request,lifeCost:2}]})).toBe(false);
  s=resolveLandChoice(s,request,'pay');expect(resolveLandChoice(s,request,'pay').playerLife).toBe(37);
 });
 it('the model prompt names both Pathway choices and the land hidden behind a spell front',()=>{
  const s=setup('Clearwater Pathway // Murkwater Pathway','ai');s.aiHand.push(card(NAME,'ai'));
  const prompt=compileGameStatePrompt(s);expect(prompt).toContain('0: Clearwater Pathway');expect(prompt).toContain('1: Murkwater Pathway');expect(prompt).toContain('1: Malakir Mire');expect(prompt).toContain('faceIndex');
 });
 it('Practice can select a modal land from hand',()=>{
  const s=setup(NAME,'ai');expect(generateDummyActions(s).actions[0]).toMatchObject({type:'PLAY_LAND',cardId:s.aiHand[0].instanceId,faceIndex:1});
 });
});
