import {describe,it,expect} from 'vitest';
import {preconCard as card,creature,podState,seats} from './precon-helpers';
import {compileAbilities} from '../abilities';
import {computeStatics,effectiveStats,parseCountPhrase,evaluateCount} from '../statics';
import {emitEvent} from '../events';
import {applyMutations,applyCloneOnto} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {chooseZoneTriggerTarget,zoneTargetCandidates,announcedTriggerSpec} from '../zoneTargets';
import {viewFor,fromView} from '../mirror';
import {passPriority} from '../priority';
import {normalizeCounters} from '../../services/rules';

const name='Uchuulon';
const setup=(side='ai2')=>{const s=podState();s.activePlayer=side;s[side+'Battlefield']=[card(name,side)];s.ai3Graveyard=[card('Anger','ai3')];return s;};
const end=(s,side=s.activePlayer)=>emitEvent(s,{type:'endStep',controller:side}).state;
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const power=(s,side='ai2')=>effectiveStats(s,s[side+'Battlefield'].find(c=>c.name===name)).power;
const human=()=>{const s=setup('player');s.seats.player.kind='human';return s;};
const move=(s,id,to,controller='ai3')=>applyMutations(s,[{type:'MOVE_CARD',cardId:id,to}],controller);

describe('Uchuulon’s creature-type union and self-copy trigger',()=>{
 it('reads both printed abilities without creating a separate conditional trigger',()=>{
  const a=compileAbilities(card(name));expect(a).toHaveLength(2);expect(a[0].confidence).not.toBe('unparsed');expect(a[1].effects).toMatchObject([{kind:'exileGraveyardCopySelf'}]);
 });
 it('counts each Crab, Ooze, or Horror permanent once, including itself',()=>{
  const s=setup();expect(power(s)).toBe(1);
  const expanded={...s,ai2Battlefield:[...s.ai2Battlefield,creature('crab',{typeLine:'Creature — Crab'}),creature('ooze',{typeLine:'Creature — Ooze'}),
   creature('multi',{typeLine:'Creature — Crab Ooze Horror'}),creature('bear'),creature('phased',{typeLine:'Creature — Horror',phasedOut:true})],
   playerBattlefield:[creature('other',{typeLine:'Creature — Horror'})]};
  expect(effectiveStats(expanded,expanded.ai2Battlefield[0])).toEqual({power:4,toughness:4});
 });
 it('includes changelings and a noncreature permanent with a matching creature subtype',()=>{
  const s=setup();s.ai2Battlefield=[...s.ai2Battlefield,creature('shifter',{typeLine:'Creature — Shapeshifter',keywords:['Changeling']}),
   {instanceId:'kindred',name:'Kindred permanent',typeLine:'Kindred Enchantment — Horror',rulesText:''}];expect(power(s)).toBe(3);
 });
 it('updates immediately for control changes and phased-out creatures',()=>{
  const s=setup(),h=card('Sludge Monster','ai3');s.ai3Battlefield=[h];expect(power(s)).toBe(1);
  const controlled=applyMutations(s,[{type:'GAIN_CONTROL',cardId:h.instanceId,controller:'ai2'}],'ai2');expect(power(controlled)).toBe(2);
  const phased={...controlled,ai2Battlefield:controlled.ai2Battlefield.map(c=>c.instanceId===h.instanceId?{...c,phasedOut:true}:c)};expect(power(phased)).toBe(1);
 });
 it('uses current types, and losing Uchuulon’s abilities disables its characteristic definition',()=>{
  const s=setup();s.ai2Battlefield.push(card('Sludge Monster'));expect(power(s)).toBe(2);
  const song={instanceId:'song',name:'Song of the Dryads',typeLine:'Enchantment — Aura',rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.',attachedTo:'ai2_Sludge Monster'};
  const changed={...s,playerBattlefield:[song]};expect(power(changed)).toBe(1);
  const silent={...s,playerBattlefield:[{...song,attachedTo:'ai2_Uchuulon'}]};expect(computeStatics(silent).get('ai2_Uchuulon').losesAbilities).toBe(true);expect(power(silent)).toBe(0);
 });
 it('applies counters and bonuses after defining power, while toughness stays four',()=>{
  const s=setup();s.ai2Battlefield[0]={...s.ai2Battlefield[0],counters:{'+1/+1':2},tempPower:3};expect(effectiveStats(s,s.ai2Battlefield[0])).toEqual({power:6,toughness:6});
 });
 it('the characteristic definition also works in hand, graveyard, exile, library, and on the stack',()=>{
  const s=setup();s.ai2Battlefield=[card('Sludge Monster')];
  for(const zone of ['Hand','Graveyard','Exile','Library']){
   const c=card(name,'ai2',{instanceId:'zone_'+zone}),next={...s,['ai2'+zone]:[c]};expect(effectiveStats(next,c)).toEqual({power:1,toughness:4});
  }
  const c=card(name,'ai2');s.ai3Battlefield=[card('Sludge Monster','ai3'),card('Spellskite','ai3')];s.stack=[{instanceId:'spell',controller:'ai3',card:c}];expect(effectiveStats(s,c)).toEqual({power:2,toughness:4});
 });
 it.each(seats)('%s announces an opposing graveyard target and creates a growing copy after exile',side=>{
  const s=setup(side),other=seats.find(w=>w!==side);s.ai3Graveyard=[];s[other+'Graveyard']=[card('Anger',other)];
  const waiting=end(s);expect(waiting.stack).toHaveLength(1);expect(waiting.stack[0].targetCardId).toBe(other+'_Anger');expect(waiting[other+'Exile']).toEqual([]);
  const done=resolve(JSON.parse(JSON.stringify(waiting)));expect(done[other+'Exile'][0].name).toBe('Anger');expect(done[side+'Battlefield']).toHaveLength(2);
  expect(done[side+'Battlefield'].map(c=>effectiveStats(done,c).power)).toEqual([2,2]);expect(done[side+'Battlefield'][1]).toMatchObject({name,isToken:true,owner:side,tapped:false,manaCost:'{3}{B}'});
  expect(fromView(viewFor(done,'ai3'),'ai3')).toEqual(done);
 });
 it.each([false,true])('the human may choose no target or an opposing creature (%s)',choose=>{
  let s=end(human());expect(s.pendingZoneTarget).toMatchObject({controller:'player'});expect(passPriority(s).action).toBe('NONE');
  s=chooseZoneTriggerTarget(s,choose?['ai3_Anger']:[]);s=resolve(s);expect(s.playerBattlefield).toHaveLength(choose?2:1);expect(s.ai3Exile).toHaveLength(choose?1:0);
 });
 it('never offers its own graveyard, noncreatures, or an eliminated seat',()=>{
  const s=human();s.playerGraveyard=[card('Sun Titan','player')];s.ai3Graveyard.push(card('Sol Ring','ai3'));s.seats.ai2.eliminated=true;s.ai2Graveyard=[card('Sludge Monster','ai2')];
  const waiting=end(s);expect(zoneTargetCandidates(waiting,announcedTriggerSpec(waiting.stack[0]),'player').map(c=>c.name)).toEqual(['Anger']);
 });
 it('zero eligible targets creates no token and requires no human picker',()=>{
  const s=human();s.ai3Graveyard=[];const waiting=end(s);expect(waiting.pendingZoneTarget).toBeFalsy();expect(resolve(waiting).playerBattlefield).toHaveLength(1);
 });
 it.each(['countered','target left','target returned'])('does not copy when %s',reason=>{
  let s=end(setup());
  if(reason==='countered')s.stack=[{...s.stack[0],countered:true}];
  else{s=move(s,'ai3_Anger','hand');if(reason==='target returned')s=move(s,'ai3_Anger','graveyard');}
  const done=resolve(s);expect(done.ai2Battlefield).toHaveLength(1);expect(done.ai3Exile).toEqual([]);
 });
 it('copies the source’s last known characteristics after it leaves',()=>{
  let s=end(setup());s=move(s,'ai2_Uchuulon','exile','ai2');s=resolve(s);expect(s.ai2Battlefield).toHaveLength(1);expect(s.ai2Battlefield[0]).toMatchObject({name,isToken:true});expect(power(s)).toBe(1);
 });
 it('uses a source’s current copy effect, without copying its counters or temporary pumps',()=>{
  let s=end(setup());s.playerBattlefield=[card('Steel Hellkite','player')];
  s=applyMutations(s,[{type:'BECOME_COPY',cardId:'ai2_Uchuulon',sourceId:'player_Steel Hellkite'}],'ai2');
  s={...s,ai2Battlefield:s.ai2Battlefield.map(c=>({...c,counters:{'+1/+1':4},tempPower:3}))};s=resolve(s);
  const token=s.ai2Battlefield.find(c=>c.isToken);expect(token).toMatchObject({name:'Steel Hellkite',power:'5',toughness:'5'});expect(normalizeCounters(token)).toEqual({});
 });
 it('a returned source is a new object and cannot replace the departed source’s copy values',()=>{
  let s=end(setup());s=move(s,'ai2_Uchuulon','exile','ai2');s=move(s,'ai2_Uchuulon','battlefield','ai2');s.playerBattlefield=[card('Steel Hellkite','player')];
  s=applyMutations(s,[{type:'BECOME_COPY',cardId:'ai2_Uchuulon',sourceId:'player_Steel Hellkite'}],'ai2');s=resolve(s);expect(s.ai2Battlefield.find(c=>c.isToken).name).toBe(name);
 });
 it('copies cannot reuse one exiled card for two end-step triggers',()=>{
  const s=setup();s.ai2Battlefield.push({...card(name),instanceId:'ai2_copy',isToken:true});
  let pending=end(s);expect(pending.stack).toHaveLength(2);expect(new Set(pending.stack.map(i=>i.targetGraveyardObjectId)).size).toBe(1);
  pending=resolve(pending);pending=resolve(pending);expect(pending.ai2Battlefield).toHaveLength(3);expect(pending.ai3Exile).toHaveLength(1);
 });
 it('Endless Evil removes the copied power definition and future self-copies remain 1/1',()=>{
  const s=setup();s.ai2Battlefield.push(card('Endless Evil','ai2',{attachedTo:'ai2_Uchuulon'}));
  let next=resolve(emitEvent(s,{type:'upkeep',controller:'ai2'}).state);const token=next.ai2Battlefield.find(c=>c.isToken);
  expect(token.rulesText).not.toContain('power is equal');expect(effectiveStats(next,token)).toEqual({power:1,toughness:1});
  next=end(next);next=resolve(next);next=resolve(next);expect(next.ai2Battlefield.filter(c=>c.isToken).map(c=>effectiveStats(next,c))).toEqual([{power:1,toughness:1},{power:1,toughness:1}]);
 });
 it('does not fire on another player’s end step',()=>{expect(end(setup(),'ai3').stack).toEqual([]);});
 it('counts a union, rejects a bare conjunction, and keeps copied characteristics independent of the original definition',()=>{
  const s=setup();const count=parseCountPhrase('Crabs, Oozes, and/or Horrors you control');expect(evaluateCount(count,s,'ai2')).toBe(1);
  // EDHREC cluster 366 — a list of creature types joined by ", and" is the same
  // union (Valley Rotcaller prints "Squirrels, Bats, Lizards, and Rats").
  expect(evaluateCount(parseCountPhrase('Crabs, Oozes, and Horrors you control'),s,'ai2')).toBe(1);
  const copy=applyCloneOnto(card('Steel Hellkite'),card(name),{});expect(copy.power).toBe('*');expect(copy.rulesText).toContain('power is equal');
 });
});
