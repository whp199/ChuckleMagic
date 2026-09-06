import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { enterBattlefield, applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { resumeRequest } from '../requests';
import { purificationCandidates } from '../purification';
import { viewFor, fromView } from '../mirror';

const setup=(controller='ai2')=>{
 let s=podState();s.activePlayer='ai';
 for(const side of seats)s[side+'Battlefield']=[card('Sol Ring',side)];
 return enterBattlefield(s,card('Druid of Purification',controller),controller);
};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{});expect(r.handled).toBe(true);return r;};

describe('Druid of Purification',()=>{
 it.each(seats)('%s begins the choice order, protects its own permanents, then destroys all chosen cards',controller=>{
  const s=setup(controller);expect(s.stack).toHaveLength(1);expect(s[controller+'Battlefield']).toHaveLength(2);
  const done=resolve(s).state;
  for(const side of seats)expect(done[side+'Battlefield'].some(c=>c.name==='Sol Ring')).toBe(side===controller);
  const order=[...seats.slice(seats.indexOf(controller)),...seats.slice(0,seats.indexOf(controller))];
  expect(done.logHistory.filter(l=>l.startsWith('[Choice]')).map(l=>l.split(' ')[1].toLowerCase())).toEqual(order);
  expect(done.activePlayer).toBe('ai');
 });
 it('waits for every player before destroying anything, and preserves controller-first order through resumes',()=>{
  let s=setup();for(const side of seats)s.seats[side].kind='human';
  let result=resolve(s);const order=[];
  for(let i=0;i<4;i++){
   const req=JSON.parse(JSON.stringify(result.requests?.[0]||result.request));order.push(req.audience);
   expect(req.startingSeat).toBe('ai2');
   for(const side of seats)expect(s[side+'Battlefield'].some(c=>c.name==='Sol Ring')).toBe(true);
   expect(fromView(viewFor({...s,pendingChooseOne:req},'ai3'),'ai3')).toEqual({...s,pendingChooseOne:req});
   result=resumeRequest(s,req,i===0?req.payload.ids.indexOf('player_Sol Ring'):req.payload.ids.length,{});s=result.state;
  }
  expect(order).toEqual(['ai2','ai3','player','ai']);
  expect(s.playerGraveyard[0].name).toBe('Sol Ring');expect(s.aiGraveyard).toHaveLength(0);expect(s.ai3Graveyard).toHaveLength(0);
 });
 it('later players see earlier choices and may choose the same permanent',()=>{
  let s=setup();for(const side of seats)s.seats[side].kind='human';
  s.ai3Battlefield=[card('Triplicate Titan','ai3',{regenerationShields:1})];
  let result=resolve(s);
  for(let i=0;i<4;i++){
   const req=result.requests?.[0]||result.request;const index=req.payload.ids.indexOf('ai3_Triplicate Titan');
   if(i>0)expect(req.labels[index]).toMatch(/already chosen/);
   result=resumeRequest(s,req,index,{});s=result.state;
  }
  // Chosen four times, destroyed only once: one shield is sufficient.
  expect(s.ai3Battlefield[0]).toMatchObject({name:'Triplicate Titan',regenerationShields:0,tapped:true});
 });
 it('the human may choose nothing while the other players make their choices',()=>{
  const s=setup('player');s.seats.player.kind='human';const req=resolve(s).requests[0];
  const done=resumeRequest(s,req,req.payload.ids.length,{}).state;
  expect(done.playerBattlefield.some(c=>c.name==='Sol Ring')).toBe(true);expect(done.stack).toHaveLength(0);
 });
 it('choices are not targets: shroud is allowed, but phased-out or controller-owned battlefields are excluded',()=>{
  const s=setup();s.ai3Battlefield[0].shroud=true;s.aiBattlefield[0].phasedOut=true;
  const ids=purificationCandidates(s,'ai2').map(c=>c.instanceId);expect(ids).toContain('ai3_Sol Ring');
  expect(ids).not.toContain('ai_Sol Ring');expect(ids).not.toContain('ai2_Sol Ring');
  const done=resolve(s).state;expect(done.ai3Graveyard[0].name).toBe('Sol Ring');expect(done.aiBattlefield[0].phasedOut).toBe(true);
 });
 it('uses control rather than ownership and moves a stolen chosen card to its owner’s graveyard',()=>{
  const s=setup();s.ai3Battlefield=[card('Sol Ring','ai2',{instanceId:'ai2_stolen'})];
  const done=resolve(s).state;expect(done.ai2Graveyard.some(c=>c.instanceId==='ai2_stolen')).toBe(true);
  expect(done.ai2Battlefield.some(c=>c.name==='Sol Ring')).toBe(true);
 });
 it('a countered trigger does nothing; a trigger whose Druid left still resolves',()=>{
  const s=setup();s.stack[0].countered=true;expect(resolve(s).state.ai3Battlefield).toHaveLength(1);
  let t=setup();t=applyMutations(t,[{type:'MOVE_CARD',cardId:'ai2_Druid of Purification',to:'graveyard'}],'ai2');
  expect(resolve(t).state.ai3Battlefield).toHaveLength(0);
 });
 it('can choose indestructible permanents without destroying them',()=>{
  const s=setup();s.ai3Battlefield[0].indestructible=true;const done=resolve(s).state;
  expect(done.ai3Battlefield[0].name).toBe('Sol Ring');expect(done.playerBattlefield).toHaveLength(0);
 });
 it('no eligible permanent means no unnecessary choice and no destruction',()=>{
  const s=setup('player');s.seats.player.kind='human';for(const side of ['ai','ai2','ai3'])s[side+'Battlefield']=[];
  const r=resolve(s);expect(r.requests).toBeUndefined();expect(r.state.playerBattlefield).toHaveLength(2);
 });
});
