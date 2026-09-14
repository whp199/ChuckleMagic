// Faceoff 2026-09-14 — mana taps that pay for nothing are dropped before the
// list runs (engine/tapPlan.js): Qwen's two Forests tapped for a refused
// three-drop, Glimmer's Command Tower tapped for a refused sorcery.
import {describe,it,expect} from 'vitest';
import {fourSeatState} from './deckd.fixture';
import {pruneUnspentTaps} from '../tapPlan';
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
