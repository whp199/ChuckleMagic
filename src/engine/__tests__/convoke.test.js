import additionalCards from './fixtures/convoke.json';
import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {parseManaCost,solveManaPayment} from '../../services/rules';
import {computeStatics} from '../statics';
import {hasConvoke,convokeCandidates,convokePaymentProblem} from '../convoke';
import {castCostUnderPermission,compileAbilities,compiledSpellEffects,matchesSearchFilter,soleSearchSpec} from '../abilities';
import {buildSelectableCheck} from '../../components/librarySearchFilter';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {captureState,loadStateCapture} from '../../services/stateCapture';
import {generateDummyActions} from '../../services/dummyAi';
import {effectiveCost} from '../statics';
import {applyManaTapPlan,payManaPool} from '../manaPool';
const body=(id,color='W',extra={})=>creature(id,{owner:'ai2',colors:color?[color]:[],...extra});
const spell=(manaCost='{4}{W}{W}{W}')=>({...card('Hour of Reckoning'),manaCost});
const solve=(field,cost='{4}{W}{W}{W}',pool={},extra={})=>solveManaPayment(parseManaCost(cost),pool,field,0,{spell:spell(cost),battlefield:field,...extra});
const whiteArmy=()=>Array.from({length:7},(_,i)=>body('w'+i));
const total=pool=>['W','U','B','R','G','C'].reduce((n,c)=>n+(pool[c]||0),0);
describe('Convoke cost payment',()=>{
 it('recognizes the printed keyword with reminder text',()=>expect(hasConvoke(card('Hour of Reckoning'))).toBe(true));
 it('rejects a large army missing the required color without searching every subset',()=>{
  const f=Array.from({length:80},(_,i)=>body('g'+i,'G'));expect(solve(f,'{7}{W}{W}{W}').ok).toBe(false);
 });
 it('does not double-count a multicolored creature for two mandatory pips',()=>{
  const f=Array.from({length:40},(_,i)=>body('g'+i,'G'));f.push(body('multi','W',{colors:['W','U']}));expect(solve(f,'{W}{U}').ok).toBe(false);
 });
 it('keeps the explicit Phyrexian choice attached to its original symbol after another is convoked',()=>{
  const p=solve([body('w')],'{W/P}{G/P}',{}, {convokeIds:['w'],phyrexianChoices:['mana','life'],life:10});expect(p.ok).toBe(true);expect(p.lifePaid).toBe(2);
 });
 it('chooses a nonlethal convoke assignment before a different assignment that pays life',()=>{
  const p=solve([body('w')],'{1}{W/P}',{C:1},{convokeIds:['w'],life:10});expect(p.ok).toBe(true);expect(p.lifePaid).toBe(0);expect(p.convoke[0].color).toBe('W');
 });
 it('can pay all seven mana with creatures and produces no mana',()=>{
  const p=solve(whiteArmy());expect(p.ok).toBe(true);expect(p.convoke).toHaveLength(7);expect(p.convoke.filter(c=>c.color==='W')).toHaveLength(3);
  expect(total(p.poolSpend)).toBe(0);expect(total(p.leftover)).toBe(0);expect(applyManaTapPlan(whiteArmy(),p.tapPlan).every(c=>c.tapped)).toBe(true);
 });
 it('combines the required colors with creatures of other colors for generic costs',()=>{
  const field=[body('w1'),body('w2'),body('w3'),body('u','U'),body('g','G'),body('b','B'),body('colorless','')];
  expect(solve(field).ok).toBe(true);expect(solve(field).convoke).toHaveLength(7);
 });
 it('rejects seven bodies that cannot cover the three white pips',()=>expect(solve(Array.from({length:7},(_,i)=>body('g'+i,'G'))).ok).toBe(false));
 it('uses a white mana source with nonwhite convokers',()=>{
  const field=[body('g','G'),card('Plains')],p=solve(field,'{1}{W}');expect(p.ok).toBe(true);expect(p.convoke).toHaveLength(1);expect(p.tapPlan).toHaveLength(2);
 });
 it('does not use a green creature as a source of colorless mana',()=>{
  expect(solve([body('g','G')],'{C}').ok).toBe(false);expect(solve([body('g','')],'{C}').ok).toBe(false);
 });
 it('accepts summoning-sick, attacking-with-vigilance and ability-locked creatures',()=>{
  for(const extra of [{summoningSickness:true},{attacking:true},{activationLocked:true},{rulesText:'This creature can’t attack or block.'}])expect(solve([body('b','W',extra)],'{W}').ok).toBe(true);
 });
 it.each(['tapped','phasedOut'])('refuses a %s creature',flag=>expect(solve([body('b','W',{[flag]:true})],'{W}').ok).toBe(false));
 it('requires effective creature type and uses current colors',()=>{
  const s=podState();s.ai2Battlefield=[body('b','W',{setColors:['G']})];expect(solve(s.ai2Battlefield,'{W}').ok).toBe(false);
  expect(solve(s.ai2Battlefield,'{G}').ok).toBe(true);expect(convokeCandidates([body('a','W',{typeLine:'Artifact'})])).toEqual([]);
 });
 it('cannot tap a creature both for mana and convoke',()=>{
  const dork=body('dork','G',{rulesText:'{T}: Add {G}.'});expect(solve([dork],'{G}{G}').ok).toBe(false);
 });
 it('can spend a creature’s already-floated mana and tap it now to convoke',()=>{
  const dork=body('dork','G',{rulesText:'{T}: Add {G}.',floatingFrom:{G:1}}),p=solve([dork],'{G}{G}',{G:1});
  expect(p.ok).toBe(true);expect(p.tapPlan).toHaveLength(1);expect(p.tapPlan[0].convoke).toBe(true);
  expect(applyManaTapPlan([dork],p.tapPlan)[0]).toMatchObject({tapped:true,floatingFrom:undefined});expect(total(payManaPool({G:1},p))).toBe(0);
 });
 it('never uses convoke to fund a Signet activation',()=>{
  const field=[body('body','G'),card('Gruul Signet')];expect(solve(field,'{G}{R}').ok).toBe(false);
 });
 it('can pay generic cost plus activate a Signet with actual floating mana',()=>{
  const field=[body('body','W'),card('Gruul Signet')],p=solve(field,'{1}{G}{R}',{C:1});expect(p.ok).toBe(true);expect(p.convoke).toHaveLength(1);expect(total(payManaPool({C:1},p))).toBe(0);
 });
 it('lets the human choose no convoke even when creatures could pay',()=>{
  expect(solve(whiteArmy(),'{W}',{}, {convokeIds:[]}).ok).toBe(false);expect(solve(whiteArmy(),'{W}',{W:1},{convokeIds:[]}).convoke).toEqual([]);
 });
 it('uses exactly the selected creatures and cannot overpay by tapping extras',()=>{
  const field=[body('first'),body('second')];expect(solve(field,'{W}',{}, {convokeIds:['second']}).convoke[0].instanceId).toBe('second');
  expect(solve(field,'{W}',{}, {convokeIds:['first','second']}).ok).toBe(false);
 });
 it.each([['missing'],['a','a']])('refuses invalid convoke ids %s',ids=>expect(solve([body('a')],'{W}',{}, {convokeIds:ids}).ok).toBe(false));
 it('does not reuse a creature tapped for an additional cost',()=>expect(solve([body('a')],'{W}',{}, {reservedTapIds:['a']}).ok).toBe(false));
 it('permits convoking with a creature that will then be sacrificed as another cost',()=>expect(solve([body('a')],'{W}',{}, {reservedSacrificeIds:['a']}).ok).toBe(true));
 it('a multicolored creature pays only one pip and can be reassigned by backtracking',()=>{
  const field=[body('multi','W',{colors:['W','G']}),body('white')];expect(solve(field,'{W}{G}').ok).toBe(true);expect(solve(field.slice(0,1),'{W}{G}').ok).toBe(false);
 });
 it('pays a hybrid pip with either of its colors',()=>{
  expect(solve([body('green','G')],'{G/W}').ok).toBe(true);expect(solve([body('blue','U')],'{G/W}').ok).toBe(false);
 });
 it('can pay the mana half of a Phyrexian pip, while an explicit life choice stays life',()=>{
  const f=[body('w')];expect(solve(f,'{W/P}',{}, {convokeIds:['w'],life:10}).lifePaid).toBe(0);
  expect(solve(f,'{W/P}',{}, {convokeIds:['w'],phyrexianChoices:['life'],life:10}).ok).toBe(false);
  expect(solve(f,'{W/P}',{}, {convokeIds:[],phyrexianChoices:['life'],life:10}).lifePaid).toBe(2);
 });
 it('prefers a convoke payment over automatic Phyrexian life payment',()=>{
  const p=solve([body('w')],'{W/P}',{}, {life:10});expect(p.lifePaid).toBe(0);expect(p.convoke).toHaveLength(1);
 });
 it('counts the chosen X as generic cost',()=>{
  const f=whiteArmy(),c=spell('{X}{W}'),p=solveManaPayment(parseManaCost(c.manaCost),{},f,3,{spell:c,battlefield:f});expect(p.ok).toBe(true);expect(p.convoke).toHaveLength(4);
 });
 it('does not apply mana multipliers or pain riders to convoke',()=>{
  const f=[body('w','W',{rulesText:'{T}: Add {W}. This creature deals 1 damage to you.',summoningSickness:true})],map=new Map([['w',{manaMultiplier:3}]]),p=solve(f,'{W}',{}, {staticsMap:map});
  expect(p.ok).toBe(true);expect(p.tapPlan[0].pain).toBeUndefined();expect(total(p.leftover)).toBe(0);
 });
 it('rejects a stale battlefield incarnation or color at payment commit',()=>{
  const f=[body('w','W',{enteredAt:2})],p=solve(f,'{W}');expect(convokePaymentProblem(spell(),f,p)).toBeNull();
  expect(convokePaymentProblem(spell(),[{...f[0],enteredAt:3}],p)).toBeTruthy();expect(convokePaymentProblem(spell(),[{...f[0],colors:['G']}],p)).toBeTruthy();
 });
 it.each([false,true])('any-color spending permission does not let wrong-color creatures convoke colored costs: anyType=%s',anyType=>{
  const s=podState(),c={...spell('{W}'),castPermission:{by:'ai2',anyColor:true,anyType}};s.ai2Exile=[c];s.ai2Battlefield=[body('g','G')];
  const cost=castCostUnderPermission(c,s,'ai2',parseManaCost(c.manaCost)),ctx={spell:c,battlefield:s.ai2Battlefield,staticsMap:computeStatics(s)};
  expect(solveManaPayment(cost,{},s.ai2Battlefield,0,ctx).ok).toBe(false);expect(solveManaPayment(cost,{G:1},s.ai2Battlefield,0,ctx).ok).toBe(true);
 });
});

const cast=(s,side=s.activePlayer,extra={})=>fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:s[side+'Hand'][0].instanceId,...extra},side,'ai')).state,side);
const game=(side='ai2')=>{const s=podState();s.activePlayer=side;s.priorityPlayer=side;s[side+'Hand']=[card('Hour of Reckoning',side)];s[side+'Battlefield']=whiteArmy().map(c=>({...c,owner:side,summoningSickness:true,isToken:true}));return s;};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
describe('Hour of Reckoning actual casts and wipe',()=>{
 it('compiles its nontoken wipe through the existing mass-destruction effect',()=>{
  const a=compiledSpellEffects(card('Hour of Reckoning'));expect(a.flatMap(a=>a.effects).some(e=>e.kind==='wipe'&&e.nontoken)).toBe(true);
 });
 it.each(seats)('%s pays entirely by convoke, then destroys nontoken creatures in every seat',side=>{
  let s=game(side);for(const who of seats)s[who+'Battlefield'].push(creature(who+'_victim',{owner:who}));s=cast(s,side,{convokeIds:whiteArmy().map(c=>c.instanceId)});
  expect(s.stack).toHaveLength(1);expect(s.stack[0].card.convokedBy).toHaveLength(7);expect(s[side+'Battlefield'].slice(0,7).every(c=>c.tapped)).toBe(true);
  s=resolve(s);for(const who of seats){expect(s[who+'Graveyard'].some(c=>c.instanceId===who+'_victim')).toBe(true);expect(s[who+'Battlefield'].every(c=>c.isToken)).toBe(true);}
  expect(s[side+'Battlefield']).toHaveLength(7);expect(total(s[side+'ManaPool'])).toBe(0);
 });
 it('Practice can propose a spell it can afford only by convoke',()=>{
  // EDHREC cluster 139 — the practice seat casts a sweep only when it costs the
  // table more than itself, so the board gives the wipe an opponent's victim.
  const s=game();s.playerBattlefield.push(creature('player_victim',{owner:'player'}));
  const view=viewFor(s,'ai2');expect(generateDummyActions(view).actions.some(a=>a.type==='CAST_SPELL'&&a.cardId===view.aiHand[0].instanceId)).toBe(true);
 });
 it('a countered Hour retains its paid taps and destroys no creatures',()=>{
  let s=cast(game());s={...s,stack:s.stack.map(i=>({...i,countered:true}))};s=resolve(s);
  expect(s.ai2Battlefield).toHaveLength(7);expect(s.ai2Battlefield.every(c=>c.tapped)).toBe(true);expect(s.ai2Graveyard[0].name).toBe('Hour of Reckoning');
 });
 it('insufficient white convoke leaves the hand, battlefield and pool unchanged',()=>{
  const s=game();s.ai2Battlefield=s.ai2Battlefield.map(c=>({...c,colors:['G']}));const next=cast(s);
  expect(next.stack).toEqual([]);expect(next.ai2Hand).toEqual(s.ai2Hand);expect(next.ai2Battlefield).toEqual(s.ai2Battlefield);expect(next.ai2ManaPool).toEqual(s.ai2ManaPool);
 });
 it.each(['indestructible','regeneration','phased out','noncreature'])('respects %s during the nontoken wipe',kind=>{
  let s=game();s.aiBattlefield=[creature('protected',{owner:'ai',...(kind==='indestructible'?{rulesText:'Indestructible'}:kind==='regeneration'?{regenerationShields:1}:kind==='phased out'?{phasedOut:true}:{typeLine:'Artifact'})})];
  s=resolve(cast(s));expect(s.aiBattlefield[0].instanceId).toBe('protected');if(kind==='regeneration'){expect(s.aiBattlefield[0].regenerationShields||0).toBe(0);expect(s.aiBattlefield[0].tapped).toBe(true);}
 });
 it('sends a controlled nontoken creature to its owner’s graveyard',()=>{
  let s=game();s.aiBattlefield=[creature('borrowed',{owner:'ai3'})];s=resolve(cast(s));expect(s.ai3Graveyard[0].instanceId).toBe('borrowed');expect(s.aiGraveyard).toEqual([]);
 });
 it('removes a token-copy permanent only when the permanent is actually nontoken',()=>{
  let s=game();s.aiBattlefield=[creature('card-copy',{owner:'ai',isToken:false,name:'Soldier Token',typeLine:'Token Creature — Soldier'}),creature('real-token',{owner:'ai',isToken:true})];s=resolve(cast(s));
  expect(s.aiBattlefield.map(c=>c.instanceId)).toEqual(['real-token']);expect(s.aiGraveyard[0].instanceId).toBe('card-copy');
 });
 it('captures a paid spell without losing its convokers or paying twice',()=>{
  let s=cast(game());expect(s.stack[0].card.convokedBy).toHaveLength(7);s=loadStateCapture(captureState(s)).state;expect(fromView(viewFor(s,'ai3'),'ai3')).toEqual(s);
  s=resolve(s);expect(s.ai2Battlefield.every(c=>c.tapped)).toBe(true);expect(s.ai2Graveyard[0].name).toBe('Hour of Reckoning');
 });
 it('stacks Haunted One’s granted tap trigger above the spell after its entire cost is paid',()=>{
  let s=game();s.ai2Battlefield[0].isCommander=true;s.ai2Battlefield.push(card('Haunted One'));s=cast(s);
  expect(s.stack).toHaveLength(2);expect(s.stack[0].card.name).toBe('Hour of Reckoning');expect(s.ai2Hand).toEqual([]);
  s=resolve(s);expect(s.ai2Battlefield[0].tempPower).toBe(2);expect(s.stack).toHaveLength(1);
 });
 it('applies cost reductions before choosing convokers',()=>{
  const s=game();s.ai2Battlefield=[...whiteArmy().slice(0,6),{name:'Reducer',instanceId:'reduce',typeLine:'Artifact',rulesText:'Spells you cast cost {1} less to cast.'}];
  const cost=effectiveCost(s.ai2Hand[0],parseManaCost(s.ai2Hand[0].manaCost),s,'ai2');expect(cost.generic).toBe(3);expect(cast(s).stack).toHaveLength(1);
 });
 it('does not mistake Convoke for a mana ability on the creature itself',()=>{
  expect(compileAbilities({...body('c'),rulesText:'Convoke',keywords:['Convoke']}).some(a=>a.kind==='mana')).toBe(false);
 });
});

describe('Native convoke commander casting',()=>{
 it.each(seats)('%s convokes Kasla including two additional generic commander mana',side=>{
  let s=podState();s.activePlayer=side;s.priorityPlayer=side;const c={...additionalCards.cards[0],instanceId:side+'_kasla',owner:side,isCommander:true};
  s[side+'CommandZone']={commander:c,inZone:true,taxCount:1};s[side+'Battlefield']=Array.from({length:8},(_,i)=>body(side+'_helper'+i,i===0?'U':i===1?'R':'W',{owner:side,summoningSickness:true}));
  s=fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:c.instanceId},side,'ai')).state,side);
  expect(s.stack).toHaveLength(1);expect(s.stack[0].card.convokedBy).toHaveLength(8);expect(s[side+'CommandZone'].taxCount).toBe(2);expect(s[side+'CommandZone'].inZone).toBe(false);
  expect(s[side+'Battlefield'].every(c=>c.tapped)).toBe(true);
 });
});

const chord=(side='ai2')=>({...additionalCards.cards.find(c=>c.name==='Chord of Calling'),instanceId:side+'_chord',owner:side});
const chordGame=(side='ai2')=>{const s=game(side);s[side+'Hand']=[chord(side)];s[side+'Battlefield']=s[side+'Battlefield'].slice(0,6).map(c=>({...c,colors:['G']}));
 s[side+'Library']=[card('Burnished Hart',side),card('Sun Titan',side),card('Forest',side)];return s;};
describe('Chord of Calling through the shared convoke and tutor paths',()=>{
 it.each(seats)('%s convokes X=3 and finds only a creature at or below that value',side=>{
  let s=cast(chordGame(side),side,{xValue:3});expect(s.stack[0].card.xValue).toBe(3);expect(s.stack[0].card.convokedBy).toHaveLength(6);s=resolve(s);
  expect(s[side+'Battlefield'].some(c=>c.name==='Burnished Hart')).toBe(true);expect(s[side+'Library'].map(c=>c.name)).toEqual(expect.arrayContaining(['Sun Titan','Forest']));
 });
 it('X=0 still pays the three green pips and can find no matching card',()=>{
  let s=cast(chordGame(),'ai2',{xValue:0});expect(s.stack[0].card.convokedBy).toHaveLength(3);s=resolve(s);expect(s.ai2Library).toHaveLength(3);expect(s.ai2Battlefield).toHaveLength(6);
 });
 it('the human’s search request retains the X bound and creature restriction',()=>{
  let s=chordGame('player');s.seats.player.kind='human';s=cast(s,'player',{xValue:3});const r=resolveScriptedItem(s,s.stack[0]);
  expect(r.handled).toBe(true);expect(r.requests[0].cardFilter).toMatchObject({types:['creature'],mvMax:3});
  const selectable=buildSelectableCheck(r.requests[0]);
  for(const check of [selectable,c=>matchesSearchFilter(c,r.requests[0].cardFilter)]){
   expect(check(card('Burnished Hart'))).toBe(true);expect(check(card('Sun Titan'))).toBe(false);expect(check(card('Forest'))).toBe(false);
  }
 });
 it('an unbound symbolic limit cannot silently match every creature',()=>{
  const filter=soleSearchSpec(compiledSpellEffects(chord())).filter;
  expect(matchesSearchFilter(card('Sun Titan'),filter)).toBe(false);expect(buildSelectableCheck({cardFilter:filter})(card('Sun Titan'))).toBe(false);
 });
 it('preserves numeric mana-value limits through the same search reader',()=>{
  const c={...chord(),rulesText:chord().rulesText.replace('value X','value 3')},filter=soleSearchSpec(compiledSpellEffects(c)).filter;
  expect(matchesSearchFilter(card('Burnished Hart'),filter)).toBe(true);expect(matchesSearchFilter(card('Sun Titan'),filter)).toBe(false);
 });
 it('refuses a mana-value qualifier the search reader cannot express',()=>{
  const c={...chord(),rulesText:chord().rulesText.replace('X or less','exactly X')};expect(soleSearchSpec(compiledSpellEffects(c))).toBeNull();
 });
});
