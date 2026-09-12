import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-color-interaction.json';
import {fourSeatState,SEATS,spellItem} from './deckd.fixture';
import {compileAbilities,soleModalClause,modalTargetSpecs,compiledSpellEffects} from '../abilities';
import {modalTargetLegal,modalSelectionLegal,stampModalTargets} from '../modalTargets';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {toScenario,loadScenario} from '../../services/scenario';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,...over});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const act=(s,side,action)=>fromView(applyAiAction(viewFor(s,side),swapAction(action,side,'ai')).state,side);
const spell=(name,side,mode,target,state)=>spellItem(card(name,side),side,{chosenModes:[mode],targetCardIds:[target],modeTargets:stampModalTargets(state,[{mode,targetId:target}])});
describe('color restrictions and resolution-only color conditions',()=>{
 it.each(['Red Elemental Blast','Pyroblast'])('compiles both %s modes into executable effects',name=>{
  const c=card(name),modal=soleModalClause(c);expect(modal).toBeTruthy();expect(modal.confidence).toBe('parsed');
  expect(modal.modes.map(m=>m.effects[0].kind)).toEqual(['counterSpell','destroy']);expect(modalTargetSpecs(c).map(s=>s.zone)).toEqual(['stack','battlefield']);
 });
 it('allows Pyroblast to target any spell or permanent; Red Elemental Blast requires blue',()=>{
  const blue=card('Talrand, Sky Summoner','ai3'),green=card('Grizzly Bears','ai3'),artifact=card('Sol Ring','ai3'),blueSpell=spellItem(card('Opt','ai3'),'ai3'),redSpell=spellItem(card('Lightning Bolt','ai3'),'ai3');
  const s=fourSeatState({ai3Battlefield:[blue,green,artifact],stack:[blueSpell,redSpell]});
  for(const name of ['Red Elemental Blast','Pyroblast']){
   const source=card(name),specs=modalTargetSpecs(source),pyro=name==='Pyroblast';
   for(const [id,mode,expected] of [[blue.instanceId,1,true],[green.instanceId,1,pyro],[artifact.instanceId,1,pyro],[blueSpell.instanceId,0,true],[redSpell.instanceId,0,pyro]]){
    expect(modalTargetLegal(s,specs[mode],source,'ai2',id),name+' '+id).toBe(expected);
    expect(modalSelectionLegal(s,source,'ai2',[mode],[id])).toBe(expected);
   }
   const ability={...blueSpell,instanceId:'ability',card:{...blueSpell.card,isAbility:true}};
   expect(modalTargetLegal({...s,stack:[ability]},specs[0],source,'ai2',ability.instanceId)).toBe(false);
  }
 });
 for(const name of ['Red Elemental Blast','Pyroblast'])it.each(SEATS)(`${name}: %s pays real mana and counters a blue spell`,side=>{
  const opponent=side==='ai3'?'ai2':'ai3',opt=spellItem(card('Opt',opponent),opponent),c=card(name,side);
  let s=fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Hand']:[c],[side+'ManaPool']:{R:1},stack:[opt]});
  s=act(s,side,{type:'CAST_SPELL',cardId:c.instanceId,chosenModes:[0],targetCardIds:[opt.instanceId]});
  expect(s.stack).toHaveLength(2);expect(s[side+'ManaPool'].R).toBe(0);s=resolve(s);
  expect(s.stack).toHaveLength(0);expect(s[opponent+'Graveyard'].map(c=>c.name)).toEqual(['Opt']);expect(s[side+'Graveyard'].map(c=>c.name)).toEqual([name]);
 });
 it.each(['Red Elemental Blast','Pyroblast'])('%s rechecks a spell’s changed color at resolution',name=>{
  const target=spellItem(card('Opt','ai3',{tempColors:['G']}),'ai3');let s=fourSeatState({stack:[target]});const blast=spell(name,'ai2',0,target.instanceId,s);s.stack.push(blast);s=resolve(s);
  expect(s.stack.map(i=>i.card.name)).toEqual(['Opt']);expect(s.ai2Graveyard.map(c=>c.name)).toEqual([name]);
 });
 it.each(['Red Elemental Blast','Pyroblast'])('%s destroys a blue permanent and honors protection and object identity',name=>{
  for(const extra of [{},{tempColors:['G']},{hexproof:true},{indestructible:true},{enteredAt:2}]){
   const target=card('Talrand, Sky Summoner','ai3',{enteredAt:1}),s=fourSeatState({ai3Battlefield:[target]});const blast=spell(name,'ai2',1,target.instanceId,s);
   const after=resolve({...s,ai3Battlefield:[{...target,...extra}],stack:[blast]});
   expect(after.ai3Battlefield.length,JSON.stringify(extra)).toBe(Object.keys(extra).length?1:0);
  }
 });
 it.each(['Red Elemental Blast','Pyroblast'])('%s sees the color set by a transformation Aura',name=>{
  const target=card('Talrand, Sky Summoner','ai3'),aura={...card('Sol Ring','player'),name:'Transformation fixture',typeLine:'Enchantment — Aura',
   attachedTo:target.instanceId,rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.'};
  const s=fourSeatState({ai3Battlefield:[target],playerBattlefield:[aura]}),blast=spell(name,'ai2',1,target.instanceId,s);
  expect(modalTargetLegal(s,modalTargetSpecs(card(name))[1],card(name),'ai2',target.instanceId)).toBe(name==='Pyroblast');
  expect(resolve({...s,stack:[blast]}).ai3Battlefield).toHaveLength(1);
 });
 it('Pyroblast’s legal nonblue target does nothing, and can become blue before resolution',()=>{
  const target=card('Sol Ring','ai3'),s=fourSeatState({ai3Battlefield:[target]}),blast=spell('Pyroblast','ai2',1,target.instanceId,s);
  expect(resolve({...s,stack:[blast]}).ai3Battlefield).toHaveLength(1);
  expect(resolve({...s,ai3Battlefield:[{...target,tempColors:['U']}],stack:[blast]}).ai3Battlefield).toHaveLength(0);
  const bolt=spellItem(card('Lightning Bolt','ai3'),'ai3'),b=spell('Pyroblast','ai2',0,bolt.instanceId,s);
  expect(resolve({...s,stack:[bolt,b]}).stack).toHaveLength(1);
  expect(resolve({...s,stack:[{...bolt,card:{...bolt.card,tempColors:['U']}},b]}).stack).toHaveLength(0);
 });
 it('saves the selected mode and target without changing the resolution condition',async()=>{
  const target=card('Sol Ring','ai3'),s=fourSeatState({ai3Battlefield:[target]});s.stack=[spell('Pyroblast','ai2',1,target.instanceId,s)];
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);
  for(const side of SEATS)expect(fromView(viewFor(loaded.state,side),side)).toEqual(loaded.state);
  expect(resolve(loaded.state).ai3Battlefield.map(c=>c.name)).toEqual(['Sol Ring']);
 });
 it('unknown conditional colors and additional riders remain unsupported',()=>{
  for(const rulesText of ["Counter target spell if it's purple.","Counter target blue spell if you are lucky.","Destroy target permanent if it's purple."]){
   const c={...card('Pyroblast'),rulesText};expect(compiledSpellEffects(c)).toEqual([]);expect(compileAbilities(c)[0].confidence).toBe('unparsed');
  }
 });
});
