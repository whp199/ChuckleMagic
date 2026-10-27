// Faceoff 2026-09-14 — mana taps that pay for nothing are dropped before the
// list runs (engine/tapPlan.js): Qwen's two Forests tapped for a refused
// three-drop, Glimmer's Command Tower tapped for a refused sorcery.
import {describe,it,expect} from 'vitest';
import {fourSeatState} from './deckd.fixture';
import {pruneUnspentTaps,responseDryRun} from '../tapPlan';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
const forest=(id)=>({instanceId:id,owner:'ai',name:'Forest',typeLine:'Basic Land — Forest',rulesText:'({T}: Add {G}.)',manaCost:'',cmc:0,counters:{},tapped:false,summoningSickness:false,enteredAt:1,keywords:[],colors:[]});
const creature=(id,name,manaCost,cmc)=>({instanceId:id,owner:'ai',name,typeLine:'Creature — Bear',rulesText:'',manaCost,cmc,power:'2',toughness:'2',counters:{},keywords:[],colors:['G']});
const setup=()=>fourSeatState({activePlayer:'ai',priorityPlayer:'ai',currentPhase:'main1',landsPlayedThisTurn:{},
 aiBattlefield:[forest('ai_f1'),forest('ai_f2')],aiHand:[creature('ai_bears','Grizzly Bears','{1}{G}',2),creature('ai_elder','Dungrove Elder','{2}{G}',3),forest('ai_f3')],aiManaPool:{}});
const tap=(id)=>({type:'TAP_CARD',cardId:id,addMana:'G'});

describe('taps that pay for nothing',()=>{
 it('are dropped when the cast they were tapped for is refused for mana',()=>{
  const s=setup();
  const {actions,dropped}=pruneUnspentTaps(s,[tap('ai_f1'),tap('ai_f2'),{type:'CAST_SPELL',cardId:'ai_elder',payMana:{G:2}},{type:'PASS_PHASE'}]);
  expect(actions.map(a=>a.type)).toEqual(['CAST_SPELL','PASS_PHASE']);
  expect(dropped).toEqual(['Forest','Forest']);
  // The seat's real lands are untouched: nothing was applied.
  expect(s.aiBattlefield.every(c=>!c.tapped)).toBe(true);
 });
 it('stay when the cast goes through',()=>{
  const s=setup();
  const list=[tap('ai_f1'),tap('ai_f2'),{type:'CAST_SPELL',cardId:'ai_bears',payMana:{G:2}},{type:'PASS_PHASE'}];
  const {actions,dropped}=pruneUnspentTaps(s,list);
  expect(actions).toBe(list);expect(dropped).toEqual([]);
 });
 it('are dropped when nothing in the list spends mana at all',()=>{
  const s=setup();
  const {actions,dropped}=pruneUnspentTaps(s,[tap('ai_f1'),{type:'PASS_PHASE'}]);
  expect(actions.map(a=>a.type)).toEqual(['PASS_PHASE']);expect(dropped).toEqual(['Forest']);
 });
 it('leaves a list without mana taps alone, and a tap of a permanent for no mana alone',()=>{
  const s=setup();
  const list=[{type:'CAST_SPELL',cardId:'ai_elder',payMana:{G:3}},{type:'PASS_PHASE'}];
  expect(pruneUnspentTaps(s,list).actions).toBe(list);
  const noMana=[{type:'TAP_CARD',cardId:'ai_f1'},{type:'PASS_PHASE'}];
  expect(pruneUnspentTaps(s,noMana).actions).toBe(noMana);
 });
 it('the tap of a land still in hand is refused with the way forward',()=>{
  const s=setup();
  const v=validateAiAction(s,tap('ai_f3'));
  expect(v.ok).toBe(false);expect(v.reason).toMatch(/"Forest" is in your HAND/);expect(v.reason).toMatch(/PLAY_LAND/);
  const bears=validateAiAction(s,{type:'TAP_CARD',cardId:'ai_bears'});
  expect(bears.ok).toBe(false);expect(bears.reason).toMatch(/Cast it first/);
 });
});

// Play report 2026-10-27 — PLAY_LAND X, TAP_CARD X, CAST_SPELL, five times in
// one game: the dry run skipped the land, refused its tap, found every cast
// one source short and dropped all the taps (the new land named by its raw
// id); each spell was cast all the same by autopay, from the solver's sources.
const land=(id,name,typeLine,rulesText)=>({...forest(id),name,typeLine,rulesText});
const swamp=(id)=>land(id,'Swamp','Basic Land — Swamp','({T}: Add {B}.)');
const island=(id)=>land(id,'Island','Basic Land — Island','({T}: Add {U}.)');
const temple=(id)=>land(id,'Temple of Mystery','Land','This land enters tapped.\nWhen this land enters, scry 1. (Look at the top card of your library. You may put that card on the bottom.)\n{T}: Add {G} or {U}.');
const karoo=(id)=>land(id,'Simic Growth Chamber','Land',"This land enters tapped.\nWhen this land enters, return a land you control to its owner's hand.\n{T}: Add {G}{U}.");
const solRing=(id)=>({...land(id,'Sol Ring','Artifact','{T}: Add {C}{C}.'),manaCost:'{1}',cmc:1});
const withText=(card,typeLine,rulesText,power,toughness)=>({...card,typeLine,rulesText,power,toughness,summoningSickness:false,enteredAt:1});
const gladehart=(id)=>withText(creature(id,'Grazing Gladehart','{2}{G}',3),'Creature — Antelope','Landfall — Whenever a land you control enters, you may gain 2 life.','2','2');
const cobra=(id)=>withText(creature(id,'Lotus Cobra','{1}{G}',2),'Creature — Snake','Landfall — Whenever a land you control enters, add one mana of any color.','2','1');
const elves=(id)=>withText(creature(id,'Llanowar Elves','{G}',1),'Creature — Elf Druid','{T}: Add {G}.','1','1');
const elder=()=>creature('ai_elder','Dungrove Elder','{2}{G}',3);
const bears=()=>creature('ai_bears','Grizzly Bears','{1}{G}',2);
// A land not yet played this turn: `setup()`'s `{}` is no count at all.
const landTurn=(field,hand)=>({...setup(),landsPlayedThisTurn:0,aiBattlefield:field,aiHand:hand});
const play=(id)=>({type:'PLAY_LAND',cardId:id});
const cast=(id)=>({type:'CAST_SPELL',cardId:id});
// The table's own steps, in order: validator, then applier (no stack here to wait out).
const runAsTable=(s0,list)=>list.reduce((s,a)=>{
 if(a.type==='PASS_PHASE')return s;
 const v=validateAiAction(s,a);
 return v.ok?applyAiAction(s,v.action,{}).state:s;
},s0);

describe('a land played earlier in the same list',()=>{
 it('keeps the taps — the old lands and the new one — when the cast needs the new land',()=>{
  const s=landTurn([forest('ai_f1'),forest('ai_f2')],[bears(),elder(),forest('ai_f3')]);
  const list=[play('ai_f3'),tap('ai_f1'),tap('ai_f2'),tap('ai_f3'),{type:'CAST_SPELL',cardId:'ai_elder',payMana:{G:3}},{type:'PASS_PHASE'}];
  const {actions,dropped}=pruneUnspentTaps(s,list);
  expect(actions).toBe(list);expect(dropped).toEqual([]);
  // The land was played on the copy only.
  expect(s.aiHand.some(c=>c.instanceId==='ai_f3')).toBe(true);
  expect(s.aiBattlefield).toHaveLength(2);expect(s.landsPlayedThisTurn).toBe(0);
 });
 it('turn one: a land played and tapped for a one-drop',()=>{
  const s=landTurn([],[forest('ai_f3'),elves('ai_elves')]);
  const list=[play('ai_f3'),tap('ai_f3'),cast('ai_elves'),{type:'PASS_PHASE'}];
  const {actions,dropped}=pruneUnspentTaps(s,list);
  expect(actions).toBe(list);expect(dropped).toEqual([]);
 });
 it("the seat's own sources are the ones tapped: Sol Ring and the new Forest, the Swamp kept",()=>{
  // ai3's {2}{G} in the capture: autopay tapped the Swamp too and floated {C}.
  const s=landTurn([swamp('ai_sw'),solRing('ai_sr')],[elder(),forest('ai_fo')]);
  const list=[play('ai_fo'),{type:'TAP_CARD',cardId:'ai_sr',addMana:'C'},tap('ai_fo'),cast('ai_elder'),{type:'PASS_PHASE'}];
  const {actions,dropped}=pruneUnspentTaps(s,list);
  expect(actions).toBe(list);expect(dropped).toEqual([]);
  const after=runAsTable(s,actions);
  expect(after.aiBattlefield.find(c=>c.instanceId==='ai_sw').tapped).toBe(false);
  expect(after.aiBattlefield.filter(c=>c.tapped).map(c=>c.name).sort()).toEqual(['Forest','Sol Ring']);
  expect(after.aiManaPool.C||0).toBe(0);
  expect(after.stack.map(i=>i.card?.name)).toEqual(['Dungrove Elder']);
 });
 it('still drops the taps when the spell is unpayable even with the new land — naming it',()=>{
  const s=landTurn([forest('ai_f1')],[elder(),forest('ai_f3')]);
  const {actions,dropped}=pruneUnspentTaps(s,[play('ai_f3'),tap('ai_f1'),tap('ai_f3'),cast('ai_elder'),{type:'PASS_PHASE'}]);
  expect(actions.map(a=>a.type)).toEqual(['PLAY_LAND','CAST_SPELL','PASS_PHASE']);
  expect(dropped).toEqual(['Forest','Forest']);
 });
 it('a land play that fails leaves the copy as it was: a second land this turn, named from the hand',()=>{
  const s={...landTurn([forest('ai_f1'),forest('ai_f2')],[elder(),forest('ai_f3')]),landsPlayedThisTurn:1,hasPlayedLandThisTurn:true};
  const {actions,dropped}=pruneUnspentTaps(s,[play('ai_f3'),tap('ai_f1'),tap('ai_f2'),tap('ai_f3'),cast('ai_elder'),{type:'PASS_PHASE'}]);
  expect(actions.map(a=>a.type)).toEqual(['PLAY_LAND','CAST_SPELL','PASS_PHASE']);
  expect(dropped).toEqual(['Forest','Forest','Forest']);
 });
 it('a landfall trigger is set aside, as the real queue waits it out: Grazing Gladehart, the new Forest needed',()=>{
  const s=landTurn([forest('ai_f1'),forest('ai_f2'),gladehart('ai_gg')],[elder(),forest('ai_f3')]);
  const list=[play('ai_f3'),tap('ai_f1'),tap('ai_f2'),tap('ai_f3'),cast('ai_elder'),{type:'PASS_PHASE'}];
  const {actions,dropped}=pruneUnspentTaps(s,list);
  expect(actions).toBe(list);expect(dropped).toEqual([]);
  expect(s.stack).toEqual([]);
 });
 it('…and Lotus Cobra: its trigger set aside, a Bears its two Forests pay for keeps them',()=>{
  const s=landTurn([cobra('ai_lc'),forest('ai_f1'),forest('ai_f2')],[forest('ai_f3'),bears()]);
  const list=[play('ai_f3'),tap('ai_f1'),tap('ai_f2'),cast('ai_bears')];
  const {actions,dropped}=pruneUnspentTaps(s,list);
  expect(actions).toBe(list);expect(dropped).toEqual([]);
 });
 it('Faceoff 2026-09-14 still holds for a Temple: played tapped beside a cast it cannot pay for, the taps drop, named',()=>{
  const s=landTurn([forest('ai_f1'),forest('ai_f2')],[elder(),temple('ai_t')]);
  const {actions,dropped}=pruneUnspentTaps(s,[play('ai_t'),tap('ai_f1'),tap('ai_f2'),tap('ai_t'),cast('ai_elder'),{type:'PASS_PHASE'}]);
  expect(actions.map(a=>a.type)).toEqual(['PLAY_LAND','CAST_SPELL','PASS_PHASE']);
  expect(dropped).toEqual(['Forest','Forest','Temple of Mystery']);
  // Its scry is set aside too: a cast the two Forests do pay for keeps them.
  const payable=landTurn([forest('ai_f1'),forest('ai_f2')],[bears(),temple('ai_t')]);
  const list=[play('ai_t'),tap('ai_f1'),tap('ai_f2'),cast('ai_bears'),{type:'PASS_PHASE'}];
  expect(pruneUnspentTaps(payable,list).actions).toBe(list);
 });
 it('…and for a karoo',()=>{
  const s=landTurn([forest('ai_f1'),island('ai_i1')],[elder(),karoo('ai_k')]);
  const {actions,dropped}=pruneUnspentTaps(s,[play('ai_k'),tap('ai_f1'),{type:'TAP_CARD',cardId:'ai_i1',addMana:'U'},tap('ai_k'),cast('ai_elder'),{type:'PASS_PHASE'}]);
  expect(actions.map(a=>a.type)).toEqual(['PLAY_LAND','CAST_SPELL','PASS_PHASE']);
  expect(dropped).toEqual(['Forest','Island','Simic Growth Chamber']);
 });
 it('an actor list with a land play and its taps, through responseDryRun: it acts, and the board is untouched',()=>{
  const s=landTurn([forest('ai_f1'),forest('ai_f2')],[elder(),forest('ai_f3')]);
  const list=[play('ai_f3'),tap('ai_f1'),tap('ai_f2'),tap('ai_f3'),cast('ai_elder'),{type:'PASS_PHASE'}];
  expect(responseDryRun(s,list)).toEqual({acts:true,notes:[]});
  expect(s.aiHand).toHaveLength(2);expect(s.aiBattlefield.every(c=>!c.tapped)).toBe(true);
 });
});

// Review of the play report 2026-10-27 fix — two more ways the dry run read
// a list wrongly: a land played in the list and cracked for free vouched for
// a cast after it that nothing could pay, and a tap's own trigger (Manabarbs)
// left on the copy's stack refused the sorcery-speed cast the real queue
// makes once that trigger has resolved.
const wilds=(id)=>land(id,'Evolving Wilds','Land','{T}, Sacrifice this land: Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.');
const manabarbs=()=>({instanceId:'ai2_mb',owner:'ai2',name:'Manabarbs',typeLine:'Enchantment',rulesText:'Whenever a player taps a land for mana, Manabarbs deals 1 damage to that player.',manaCost:'{3}{R}',cmc:4,counters:{},tapped:false,keywords:[],colors:['R']});
describe('what counts as the taps paying for something',()=>{
 it('a free crack of the land the list played is not what the taps were for: the unpayable cast after it still drops them',()=>{
  const s={...landTurn([forest('ai_f1'),forest('ai_f2')],[elder(),wilds('ai_w')]),aiLibrary:[forest('ai_lib1')]};
  const {actions,dropped}=pruneUnspentTaps(s,[play('ai_w'),{type:'ACTIVATE_ABILITY',cardId:'ai_w',abilityIndex:0},tap('ai_f1'),tap('ai_f2'),cast('ai_elder'),{type:'PASS_PHASE'}]);
  expect(actions.map(a=>a.type)).toEqual(['PLAY_LAND','ACTIVATE_ABILITY','CAST_SPELL','PASS_PHASE']);
  expect(dropped).toEqual(['Forest','Forest']);
 });
 it('Manabarbs on the table: its damage trigger is set aside after each tap, and the Bears the taps pay for keeps them',()=>{
  const s={...setup(),ai2Battlefield:[manabarbs()]};
  const list=[tap('ai_f1'),tap('ai_f2'),{type:'CAST_SPELL',cardId:'ai_bears',payMana:{G:2}},{type:'PASS_PHASE'}];
  const {actions,dropped}=pruneUnspentTaps(s,list);
  expect(actions).toBe(list);expect(dropped).toEqual([]);
 });
});
