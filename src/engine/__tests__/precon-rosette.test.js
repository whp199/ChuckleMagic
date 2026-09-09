import {describe,it,expect,vi} from 'vitest';
import {preconCard as card,creature,podState,seats} from './precon-helpers';
import {compileAbilities} from '../abilities';
import {emitEvent} from '../events';
import {resolveScriptedItem} from '../resolution';
import {applyMutations,completeAsEntersChoice} from '../mutations';
import {computeStatics,hasKeywordWithStatics} from '../statics';
import {viewFor,fromView} from '../mirror';
import {stripUntilEndOfTurn} from '../temporary';
import {attackingDefenders} from '../attackingTokens';
import {tokenCopySpec} from '../tokens';
import {resolveCombatDamageStep} from '../combatDamage';
import {loadScenario,toScenario} from '../../services/scenario';
vi.mock('../../services/scryfall',()=>({fetchCardDetails:vi.fn(async name=>name==='Astartes Warrior Token'?{name}:card(name))}));
const name='Inquisitorial Rosette';
const setup=(side='player',human=true)=>{
 const s=podState();s.activePlayer=side;s.priorityPlayer=side;s.currentPhase='declareAttackers';if(human)s.seats[side].kind='human';
 const other=seats.find(x=>x!==side);
 s[side+'Battlefield']=[creature(side+'_host',{owner:side,attacking:true,attackingPlayer:other,tapped:true}),card(name,side,{attachedTo:side+'_host'})];
 return s;
};
const trigger=(s,side=s.activePlayer)=>emitEvent(s,{type:'attack',controller:side,subject:s[side+'Battlefield'][0]}).state;
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const answer=(s,controller,cardId=null)=>{
 const i=s.pendingAsEntersChoice.defenderOptions.findIndex(d=>d.controller===controller&&d.cardId===cardId);expect(i).toBeGreaterThanOrEqual(0);return completeAsEntersChoice(s,i);
};
const tokens=(s,side='player')=>s[side+'Battlefield'].filter(c=>c.isToken);
const has=(s,c,k)=>hasKeywordWithStatics(c,k,computeStatics(s));

describe('Inquisitorial Rosette attacking token',()=>{
 it('preserves an attacking token’s planeswalker defender through scenario reload and combat damage',async()=>{
  let s=setup();s.ai3Battlefield=[card('Daretti, Scrap Savant','ai3',{counters:{loyalty:5}})];
  s=answer(resolve(trigger(s)),'ai3','ai3_Daretti, Scrap Savant');s.playerBattlefield=s.playerBattlefield.map(c=>c.isToken?c:{...c,attacking:false});
  // Synthetic host is omitted from the scenario fixture; it no longer participates.
  s.playerBattlefield=s.playerBattlefield.filter(c=>c.isToken);s.currentPhase='declareBlockers';s.blocksDeclared=true;s.combatDeclarations={blockersComplete:true};
  const restored=(await loadScenario(toScenario(s))).state;const token=tokens(restored)[0];expect(token.attackingWalkerId).toBe(restored.ai3Battlefield[0].instanceId);
  const done=resolveCombatDamageStep({...restored,blocksDeclared:true,combatDeclarations:{blockersComplete:true}});
  expect(done.ai3Life).toBe(40);expect(done.ai3Battlefield[0].counters.loyalty).toBe(3);
 });
 it('does not redirect an attacking token to the player when its planeswalker left before saving',async()=>{
  let s=setup();s.ai3Battlefield=[card('Daretti, Scrap Savant','ai3')];s=answer(resolve(trigger(s)),'ai3','ai3_Daretti, Scrap Savant');
  s.playerBattlefield=s.playerBattlefield.filter(c=>c.isToken);s.ai3Battlefield=[];s.currentPhase='declareBlockers';
  const restored=(await loadScenario(toScenario(s))).state;expect(tokens(restored)[0].attackingWalkerId).toBeTruthy();
  const done=resolveCombatDamageStep({...restored,blocksDeclared:true,combatDeclarations:{blockersComplete:true}});expect(done.ai3Life).toBe(40);
 });
 it('attacking token choices compose with a separate player choice before entry',()=>{
  let s=setup();s.ai3Graveyard=[card('Forest','ai3'),card('Island','ai3')];
  s=applyMutations(s,[{...tokenCopySpec(card('Sewer Nemesis'),{controller:'player',amount:1}),attacking:true},{type:'GRANT_ATTACKING',flags:['menace']}],'player');
  expect(s.pendingAsEntersChoice.kind).toBe('player');s=completeAsEntersChoice(s,'ai3');
  expect(tokens(s)).toEqual([]);s=answer(s,'ai2');
  expect(tokens(s)[0]).toMatchObject({chosenPlayer:'ai3',attackingPlayer:'ai2'});expect(has(s,tokens(s)[0],'menace')).toBe(true);
 });
 it('a noncreature token enters without an attack choice or combat state',()=>{
  const s=applyMutations(setup(),[{type:'CREATE_TOKEN',name:'Treasure',typeLine:'Token Artifact — Treasure',attacking:true}],'player');
  expect(s.pendingAsEntersChoice).toBeFalsy();expect(tokens(s)[0].attacking).toBeUndefined();
 });
 it('compiles the whole attack instruction and the printed equip ability',()=>{
  const a=compileAbilities(card(name));expect(a.find(a=>a.kind==='triggered').effects.map(e=>e.kind)).toEqual(['token','grantAttacking']);expect(a.every(a=>a.confidence!=='unparsed')).toBe(true);
 });
 it.each(seats)('%s chooses a different defender before token entry and the menace grant',side=>{
  const others=seats.filter(s=>s!==side);let s=trigger(setup(side));expect(s.stack).toHaveLength(1);expect(tokens(s,side)).toHaveLength(0);
  s=resolve(s);expect(s.pendingAsEntersChoice.kind).toBe('attackingDefender');expect(tokens(s,side)).toHaveLength(0);expect(has(s,s[side+'Battlefield'][0],'menace')).toBe(false);
  s=answer(s,others[1]);expect(s.pendingAsEntersChoice).toBeNull();const token=tokens(s,side)[0];
  expect(token).toMatchObject({power:2,toughness:2,color:'white',attacking:true,attackingPlayer:others[1],tapped:false,summoningSickness:true,typeLine:'Token Creature — Astartes Warrior'});
  expect(has(s,token,'vigilance')).toBe(true);expect(has(s,token,'menace')).toBe(true);expect(has(s,s[side+'Battlefield'][0],'menace')).toBe(true);
 });
 it('offers any live opponent and its unphased planeswalkers without targeting restrictions',()=>{
  let s=setup();s.ai3Battlefield=[card('Daretti, Scrap Savant','ai3',{hexproof:true,shroud:true})];s.ai2Battlefield=[card('Daretti, Scrap Savant','ai2',{phasedOut:true})];
  s=resolve(trigger(s));expect(s.pendingAsEntersChoice.defenderOptions.map(d=>d.cardId||d.controller)).toEqual(['ai','ai2','ai3','ai3_Daretti, Scrap Savant']);
  s=answer(s,'ai3','ai3_Daretti, Scrap Savant');expect(tokens(s)[0]).toMatchObject({attackingPlayer:'ai3',attackingWalkerId:'ai3_Daretti, Scrap Savant'});
 });
 it.each(['equipment','host','both'])('resolves after the %s leaves in response',what=>{
  let s=trigger(setup());s.playerBattlefield=s.playerBattlefield.filter(c=>what==='both'?false:what==='equipment'?c.name!==name:c.name===name);
  s=answer(resolve(s),'ai2');expect(tokens(s)).toHaveLength(1);expect(has(s,tokens(s)[0],'menace')).toBe(true);
 });
 it('a countered attack trigger makes no token and grants no menace',()=>{
  let s=trigger(setup());s.stack[0].countered=true;s=resolve(s);expect(tokens(s)).toEqual([]);expect(has(s,s.playerBattlefield[0],'menace')).toBe(false);
 });
 it('a token is attacking without declaring an attack or triggering attack observers',()=>{
  const s=setup();s.playerBattlefield.push(card('Karazikar, the Eye Tyrant','player'));
  const pending=trigger(s);pending.stack=pending.stack.filter(i=>i.card.originalCard?.name===name);
  const done=answer(resolve(pending),'ai3');expect(done.stack).toHaveLength(0);expect(tokens(done)[0].attacking).toBe(true);
 });
 it('grants menace only to creatures attacking at resolution, including newly created tokens',()=>{
  const s=setup();s.playerBattlefield.push(creature('idle',{owner:'player'}),creature('phased',{owner:'player',attacking:true,phasedOut:true}));
  const done=answer(resolve(trigger(s)),'ai');expect(has(done,done.playerBattlefield.find(c=>c.name==='idle'),'menace')).toBe(false);expect(has(done,done.playerBattlefield.find(c=>c.name==='phased'),'menace')).toBe(false);
  const cleaned=stripUntilEndOfTurn(tokens(done)[0]);expect(hasKeywordWithStatics(cleaned,'menace',{})).toBe(false);expect(hasKeywordWithStatics(cleaned,'vigilance',{})).toBe(true);
 });
 it('an Equipment controlled by a nonattacking player creates a nonattacking token and grants menace to the attackers',()=>{
  let s=setup('ai2',false);const equipment=s.ai2Battlefield.pop();s.ai3Battlefield=[{...equipment,owner:'ai3'}];s=resolve(trigger(s));
  expect(tokens(s,'ai3')).toHaveLength(1);expect(tokens(s,'ai3')[0].attacking).toBeUndefined();expect(has(s,s.ai2Battlefield[0],'menace')).toBe(true);expect(has(s,tokens(s,'ai3')[0],'menace')).toBe(false);
 });
 it('doubled tokens make separate defender choices, then enter together',()=>{
  let s=setup();s.playerBattlefield.push({name:'Synthetic token doubler',instanceId:'doubler',typeLine:'Enchantment',rulesText:'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.'});
  s=resolve(trigger(s));s=answer(s,'ai');expect(tokens(s)).toHaveLength(0);expect(s.pendingAsEntersChoice.kind).toBe('attackingDefender');
  s=answer(s,'ai2');expect(tokens(s)).toHaveLength(2);expect(tokens(s).map(c=>c.attackingPlayer)).toEqual(['ai','ai2']);expect(tokens(s).every(c=>has(s,c,'menace'))).toBe(true);
 });
 it.each(seats)('%s AI chooses a legal defender without waiting for a human',side=>{
  const s=resolve(trigger(setup(side,false)));expect(s.pendingAsEntersChoice).toBeFalsy();expect(tokens(s,side)).toHaveLength(1);expect(tokens(s,side)[0].attackingPlayer).not.toBe(side);
 });
 it('pending choices and completed combat state survive JSON and all seat transpositions',()=>{
  const s=resolve(trigger(setup()));for(const seat of seats){const restored=fromView(viewFor(JSON.parse(JSON.stringify(s)),seat),seat);expect(restored).toEqual(s);expect(tokens(answer(restored,'ai3'))[0].attackingPlayer).toBe('ai3');}
 });
 it('rejects invalid or stale defender choices without putting a token on the battlefield',()=>{
  const s=resolve(trigger(setup()));expect(completeAsEntersChoice(s,-1)).toBe(s);expect(completeAsEntersChoice(s,99)).toBe(s);
  const gone={...s,seats:{...s.seats,ai:{...s.seats.ai,eliminated:true}}};expect(attackingDefenders(gone,'player').some(d=>d.controller==='ai')).toBe(false);expect(completeAsEntersChoice(gone,0)).toBe(gone);
 });
 it('a delayed copy resolving outside combat creates the token without attacking or a defender choice',()=>{
  let s=trigger(setup());s.currentPhase='main2';s.playerBattlefield=s.playerBattlefield.map(c=>({...c,attacking:false}));s=resolve(s);expect(s.pendingAsEntersChoice).toBeFalsy();expect(tokens(s)[0].attacking).toBeUndefined();expect(has(s,tokens(s)[0],'menace')).toBe(false);
 });
 it('shared token entry can put a tapped token into combat and delays following instructions',()=>{
  const s=setup();let next=applyMutations(s,[{type:'CREATE_TOKEN',name:'Soldier',typeLine:'Token Creature — Soldier',power:1,toughness:1,attacking:true,tapped:true,custom:true},{type:'CHANGE_LIFE',target:'player',amount:2}],'player');
  expect(next.playerLife).toBe(40);next=answer(next,'ai2');expect(next.playerLife).toBe(42);expect(tokens(next)[0]).toMatchObject({tapped:true,attacking:true,attackingPlayer:'ai2'});
 });
});
