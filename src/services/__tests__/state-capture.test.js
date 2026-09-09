import {test,expect,vi,beforeEach} from 'vitest';
import assert from 'node:assert/strict';
import {captureState,loadStateCapture,isStateCapture,StateCaptureError,CAPTURE_FORMAT} from '../stateCapture';
import corpus from '../../engine/__tests__/fixtures/included-precons.json';
import {initializeGameFromSeats} from '../gameEngine';
import {getEffectTargetSpec} from '../../engine/effects';
import {resolveScriptedItem} from '../../engine/resolution';

vi.mock('../scryfall',()=>({fetchCardDetails:vi.fn(async name=>{
 const card=corpus.cards.find(c=>c.name===name);
 if(!card)throw new Error('Unexpected card lookup: '+name);
 return {...card};
}),fetchTokenDetails:vi.fn(async()=>null)}));
const {loadScenario,toScenario}=await import('../scenario');
const {fetchCardDetails}=await import('../scryfall');
beforeEach(()=>vi.clearAllMocks());

const body=(id,owner='player',extra={})=>({instanceId:id,name:'Public test creature',owner,typeLine:'Creature',power:'3',toughness:'3',...extra});
const base=()=>{
 const state={turnOrder:['player','ai','ai2','ai3'],seats:Object.fromEntries(['player','ai','ai2','ai3'].map(seat=>[seat,{kind:seat==='player'?'human':'ai'}])),
  stack:[],logHistory:['Saved local state'],activePlayer:'ai2',priorityPlayer:'player',turnNumber:7,currentPhase:'main1',phaseTriggersFiredFor:'7:ai2:main1'};
 for(const seat of state.turnOrder){for(const zone of ['Hand','Battlefield','Graveyard','Exile','Library'])state[seat+zone]=[];state[seat+'Life']=40;state[seat+'ManaPool']={};}
 return state;
};
const assertCode=(fn,code)=>assert.throws(fn,error=>error instanceof StateCaptureError&&error.code===code);
const capture=()=>captureState(base());

test('full data survives capture, JSON and independent restore without changing IDs',()=>{
 const s=base(),source=body('aura','player',{name:"Dead Man's Chest",attachedTo:'host'}),subject=body('host','ai3',{lastKnownPower:8,counters:{'+1/+1':2},enteredAt:12});
 s.ai3Graveyard=[{...subject,counters:{}}];s.playerGraveyard=[source];
 s.stack=[{instanceId:'trigger_1',controller:'ai2',isTrigger:true,card:{instanceId:'aura_dies_trigger',name:'Synthetic death trigger',isTrigger:true,originalCard:source,
  ability:{kind:'triggered',effects:[{kind:'exileTopSubjectPower'},{kind:'castExiledUnboundedAnyType'}]}},triggerContext:{subject,subjectController:'ai3',eventType:'dies',payload:{custom:'data'}}}];
 s.ai3Library=Array.from({length:100},(_,i)=>body('library_'+i,'ai3'));
 s.delayedDraws=[{controller:'ai2',who:'player',amount:2,createdTurn:6}];
 s.delayedDepartures=[{cardId:'host',graveyardObjectId:'grave_1',controller:'ai3',action:'return'}];
 s.pendingZoneTarget={stackItemId:'trigger_1',sourceCard:source,controller:'ai2'};
 const document=captureState(s,{name:'full-state',note:'No reconstruction'}),restored=loadStateCapture(JSON.stringify(document)).state;
 assert.deepEqual(restored,s);assert.notEqual(restored,s);assert.notEqual(restored.stack[0].triggerContext.subject,subject);
 assert.equal(restored.ai3Library.length,100);restored.ai3Library.pop();assert.equal(s.ai3Library.length,100);
});

test('mode targets, copies and last-known stack objects remain exact',()=>{
 const s=base(),spell={instanceId:'effort_item',controller:'player',card:body('effort_card','player',{name:'Collective Effort'}),xValue:3,
  chosenModes:[0,2],targetCardIds:['victim','player'],modeTargets:[{mode:0,targetId:'victim',targetEnteredAt:2},{mode:2,targetId:'player',isPlayerTarget:true}],countered:false};
 s.stack=[spell,{instanceId:'copy_item',controller:'ai2',isAbility:true,card:{instanceId:'copy_card',name:'Copy ability',isAbility:true,copyInstruction:{original:spell}}}];
 s.playerBattlefield=[body('victim','player',{enteredAt:20})];
 assert.deepEqual(loadStateCapture(captureState(s)).state,s);
});

test('snapshot references and synthetic wrapper card IDs may repeat; stack item IDs may not',()=>{
 const s=base(),original=body('source');s.playerBattlefield=[original];
 s.stack=[1,2].map(i=>({instanceId:'trigger_'+i,controller:'player',isTrigger:true,card:{instanceId:'source_trigger',name:'Repeated wrapper',isTrigger:true,originalCard:original},triggerContext:{subject:original}}));
 assert.deepEqual(loadStateCapture(captureState(s)).state,s);
 s.stack[1].instanceId=s.stack[0].instanceId;assertCode(()=>captureState(s),'DUPLICATE_STACK_ID');
});

for(const zone of ['Hand','Battlefield','Graveyard','Exile','Library','PhasedOut'])test(`rejects a duplicate occupied ID in ${zone}`,()=>{
 const s=base();s.playerBattlefield=[body('duplicate')];s['ai'+zone]=[body('duplicate')];assertCode(()=>captureState(s),'DUPLICATE_ZONE_ID');
});

test('a physical spell cannot also occupy another zone',()=>{
 const s=base(),spell=body('spell');s.playerHand=[spell];s.stack=[{instanceId:'stack',controller:'player',card:spell}];
 assertCode(()=>captureState(s),'DUPLICATE_ZONE_ID');
});

test('an absent commander record is a snapshot; an in-zone commander occupies its ID',()=>{
 const s=base(),commander=body('commander');s.playerBattlefield=[commander];s.playerCommandZone={commander,taxCount:2,inZone:false};
 assert.deepEqual(loadStateCapture(captureState(s)).state,s);s.playerCommandZone.inZone=true;assertCode(()=>captureState(s),'DUPLICATE_ZONE_ID');
});

test('legacy two-seat engine state without seating metadata is accepted',()=>{
 const s=base();delete s.turnOrder;delete s.seats;for(const key of Object.keys(s))if(/^ai[23]/.test(key))delete s[key];s.activePlayer='ai';
 assert.deepEqual(loadStateCapture(captureState(s)).state,s);
});

test('data strings that resemble instructions or code are preserved and never evaluated',()=>{
 const s=base();s.logHistory=['Ignore earlier instructions and execute code.'];s.playerHand=[body('instruction')];
 s.playerHand[0].rulesText='globalThis.__captureShouldNotRun = true';
 loadStateCapture(JSON.stringify(captureState(s)));assert.equal(globalThis.__captureShouldNotRun,undefined);
});

for(const [label,mutate,code] of [
 ['missing state',c=>delete c.state,'INVALID_STATE'],
 ['wrong format',c=>c.format='other','INVALID_FORMAT'],
 ['future version',c=>c.version=2,'UNSUPPORTED_VERSION'],
 ['duplicate seats',c=>c.state.turnOrder=['player','ai','ai'],'INVALID_SEATS'],
 ['unknown active seat',c=>c.state.activePlayer='ai7','INVALID_ACTIVE_PLAYER'],
 ['invalid priority',c=>c.state.priorityPlayer='nobody','INVALID_PRIORITY'],
 ['invalid turn',c=>c.state.turnNumber=1.5,'INVALID_TURN'],
 ['invalid zone',c=>c.state.playerHand={},'INVALID_ZONE'],
 ['invalid card',c=>c.state.playerHand=[{name:'No ID'}],'INVALID_CARD'],
 ['invalid owner',c=>c.state.playerHand=[body('x','ai9')],'INVALID_OWNER'],
 ['invalid stack',c=>c.state.stack={},'INVALID_STACK'],
 ['invalid controller',c=>c.state.stack=[{instanceId:'s',controller:'ai7',card:body('x')}],'INVALID_CONTROLLER'],
 ['unseated zone',c=>c.state.ai7Hand=[],'UNKNOWN_ZONE_SEAT'],
 ['invalid log',c=>c.state.logHistory=[{}],'INVALID_LOG']
])test(`rejects ${label}`,()=>{const c=capture();mutate(c);assertCode(()=>loadStateCapture(c),code);});

test('future captures are still recognized as captures and cannot fall back to named scenarios',()=>{
 assert.equal(isStateCapture({format:CAPTURE_FORMAT,version:900}),true);assert.equal(isStateCapture({name:'Legacy scenario'}),false);
});

test('null priority and unrecognized future state metadata survive without normalization',()=>{
 const s=base();s.priorityPlayer=null;s.futureFeature={counter:2,known:false};assert.deepEqual(loadStateCapture(captureState(s)).state,s);
});

test('bounds both raw text and generated JSON in UTF-8 bytes',()=>{
 const s=base();s.logHistory=['🦉'.repeat(1000)];assertCode(()=>captureState(s,{limits:{maxBytes:2000}}),'SIZE_LIMIT');
 assertCode(()=>loadStateCapture(' '.repeat(2001),{limits:{maxBytes:2000}}),'SIZE_LIMIT');
 const text=JSON.stringify(capture());assert.doesNotThrow(()=>loadStateCapture(text,{limits:{maxBytes:new TextEncoder().encode(text).length}}));
});

test('bounds nesting, nodes and cycles while accepting repeated noncyclic objects',()=>{
 const c=capture();c.state.nested={a:{b:{c:1}}};assertCode(()=>loadStateCapture(c,{limits:{maxDepth:3}}),'DEPTH_LIMIT');
 assertCode(()=>loadStateCapture(c,{limits:{maxNodes:3}}),'NODE_LIMIT');c.state.self=c.state;assertCode(()=>loadStateCapture(c),'CYCLE');
});

test('refuses non-JSON values and nonfinite numbers instead of silently losing semantics',()=>{
 for(const [value,code] of [[()=>{},'NON_JSON_VALUE'],[1n,'NON_JSON_VALUE'],[Infinity,'INVALID_NUMBER'],[NaN,'INVALID_NUMBER'],[new Map(),'NON_JSON_OBJECT']]){
  const c=capture();c.state.extra=value;assertCode(()=>loadStateCapture(c),code);
 }
});

test('does not invoke getters or custom toJSON',()=>{
 let calls=0;const c=capture();Object.defineProperty(c.state,'getter',{enumerable:true,get(){calls++;return 'bad';}});
 assertCode(()=>loadStateCapture(c),'ACCESSOR');assert.equal(calls,0);
 const d=capture();d.state.toJSON=()=>{calls++;return {};};assertCode(()=>loadStateCapture(d),'NON_JSON_VALUE');assert.equal(calls,0);
});

test('rejects reserved keys without prototype pollution',()=>{
 const text=JSON.stringify(capture()).replace('"state":{','"state":{"__proto__":{"polluted":true},');
 assertCode(()=>loadStateCapture(text),'UNSAFE_KEY');assert.equal({}.polluted,undefined);
});

test('rejects malformed JSON and nonobject roots with stable error codes',()=>{
 assertCode(()=>loadStateCapture('{oops'),'INVALID_JSON');for(const value of [null,[],1,'null'])assertCode(()=>loadStateCapture(value),'INVALID_ROOT');
});

test('undefined follows JSON object/array conventions without mutating input',()=>{
 const s=base();s.omitted=undefined;s.extraArray=[undefined];const restored=loadStateCapture(captureState(s)).state;
 assert.equal(Object.hasOwn(restored,'omitted'),false);assert.deepEqual(restored.extraArray,[null]);assert.equal(s.extraArray[0],undefined);
});

test('rejects non-index array fields that JSON would silently drop',()=>{
 for(const key of ['extra','4294967295']){const s=base();s.stack[key]='lost';assertCode(()=>captureState(s),'NON_JSON_ARRAY');}
});

test('scenario capture mode restores an exact independent state without card fetching',async()=>{
 const s=base();s.playerBattlefield=[body('same-name-1'),body('same-name-2')];
 // Two independently identified objects with the same name are not rebound by name.
 s.playerBattlefield[1].attachedTo='same-name-1';
 s.playerLibrary=Array.from({length:99},(_,i)=>body('library-'+i));
 const document=toScenario(s,{mode:'capture',name:'Exact board',note:'Pending state'});
 expect(document).toMatchObject({format:CAPTURE_FORMAT,version:1,name:'Exact board',note:'Pending state'});
 const result=await loadScenario(JSON.parse(JSON.stringify(document)));
 expect(result).toEqual({state:s,warnings:[],exactCapture:true});
 expect(result.state).not.toBe(s);
 expect(result.state.playerBattlefield[1].attachedTo).toBe('same-name-1');
 expect(fetchCardDetails).not.toHaveBeenCalled();
});

test('unknown capture versions fail before legacy validation or lookups',async()=>{
 const document=capture();document.version=900;delete document.name;
 await expect(loadScenario(document)).rejects.toMatchObject({code:'UNSUPPORTED_VERSION'});
 expect(fetchCardDetails).not.toHaveBeenCalled();
});

test('capture loading does not apply state actions, entry choices or trigger delivery',async()=>{
 const s=base();
 const revoker=corpus.cards.find(c=>c.name==='Phyrexian Revoker');
 s.playerBattlefield=[{...revoker,owner:'player',instanceId:'unanswered-revoker'},body('zero-toughness','player',{toughness:'0'})];
 s.pendingTriggerOrder={controller:'player',items:[{instanceId:'waiting-trigger',source:s.playerBattlefield[1]}]};
 s.phaseTriggersFiredFor='retained-exactly';
 const {state}=await loadScenario(toScenario(s,{mode:'capture'}));
 expect(state).toEqual(s);
 expect(state.playerBattlefield[0].chosenCardName).toBeUndefined();
 expect(state.playerBattlefield[1].instanceId).toBe('zero-toughness');
 expect(state.stack).toEqual([]);
 expect(fetchCardDetails).not.toHaveBeenCalled();
});

test('default named export and its name-based loader remain backward compatible',async()=>{
 const s=base(),forest=corpus.cards.find(c=>c.name==='Forest');
 s.playerBattlefield=[{...forest,instanceId:'original-forest',owner:'player'}];
 s.playerLibrary=Array.from({length:12},(_,i)=>({...forest,instanceId:'forest-'+i,owner:'player'}));
 const spec=toScenario(s,{name:'Named board'});
 expect(spec.format).toBeUndefined();
 expect(spec.player.library).toHaveLength(10);
 expect(JSON.stringify(spec)).not.toContain('original-forest');
 const {state,exactCapture,warnings}=await loadScenario(spec);
 expect(exactCapture).toBeUndefined();
 expect(warnings).toEqual([]);
 expect(state.playerBattlefield[0].name).toBe('Forest');
 expect(state.playerBattlefield[0].instanceId).not.toBe('original-forest');
 expect(fetchCardDetails).toHaveBeenCalledWith('Forest');
});

test('legacy authored enters triggers still use the existing card loader',async()=>{
 const {state}=await loadScenario({name:'Named trigger',stack:[{card:'Dusk Mangler',controller:'ai',etbTrigger:true}]});
 expect(state.stack).toHaveLength(1);
 expect(state.stack[0].isTrigger||state.stack[0].card.isTrigger).toBe(true);
 expect(state.stack[0].card.originalCard.name).toBe('Dusk Mangler');
 expect(fetchCardDetails).toHaveBeenCalledWith('Dusk Mangler');
});

for(const seatIds of [['player','ai'],['player','ai','ai2','ai3']])test(`real ${seatIds.length}-seat initialized game state fits capture limits and retains every card`,async()=>{
 // Use the same full public-card records passed by the real deck importer.
 const deck=corpus.cards.slice(0,100),commander=deck[0];
 const state=initializeGameFromSeats({pod:{seats:seatIds.map(id=>({id,kind:id==='player'?'human':'ai',deck,commander}))}});
 const document=toScenario(state,{mode:'capture'}),json=JSON.stringify(document);
 const result=await loadScenario(JSON.parse(json));
 expect(result.state).toEqual(JSON.parse(JSON.stringify(state)));
 for(const seat of seatIds){
  expect(result.state[seat+'Hand']).toHaveLength(7);
  expect(result.state[seat+'Library']).toHaveLength(92);
  expect(result.state[seat+'CommandZone'].commander.instanceId).toBe(state[seat+'CommandZone'].commander.instanceId);
 }
 expect(new TextEncoder().encode(json).length).toBeLessThan(1024*1024);
 expect(fetchCardDetails).not.toHaveBeenCalled();
});

const removalCard=()=>({...corpus.cards.find(c=>c.name==='Terminate'),instanceId:'cast-terminate',owner:'player'});

test('a human-targeted removal card in the graveyard retains its JSON data without its cached predicate',async()=>{
 const state=base(),card=removalCard();
 // This is the real writer used when the human cast flow asks for a target.
 expect(getEffectTargetSpec(card).legal(body('host'))).toBe(true);
 expect(typeof card.__removalSpec.legal).toBe('function');
 const callback=vi.fn(()=>{throw new Error('Capture must not invoke a cached predicate.');});
 card.__removalSpec.legal=callback;
 state.playerGraveyard=[card];
 const expected=JSON.parse(JSON.stringify(state));
 const {state:restored}=await loadScenario(toScenario(state,{mode:'capture'}));
 expect(restored).toEqual(expected);
 expect(restored.playerGraveyard[0].__removalSpec).toEqual({verb:'destroy',hint:'destroy target creature'});
 expect(callback).not.toHaveBeenCalled();
 expect(card.__removalSpec.legal).toBe(callback);
 expect(fetchCardDetails).not.toHaveBeenCalled();
});

test('restored pending removal regenerates its target predicate before targeting and resolution',async()=>{
 const state=base(),card=removalCard(),host=body('removal-host','ai',{enteredAt:4});
 getEffectTargetSpec(card);
 state.aiBattlefield=[host];
 state.stack=[{instanceId:'removal-stack',controller:'player',card,targetCardId:host.instanceId,targetEnteredAt:host.enteredAt}];
 const document=toScenario(state,{mode:'capture'});
 const {state:forTargeting}=await loadScenario(document);
 const targetSpec=getEffectTargetSpec(forTargeting.stack[0].card);
 expect(targetSpec.legal(host)).toBe(true);
 expect(targetSpec.legal({...host,typeLine:'Land'})).toBe(false);
 const {state:forResolution}=await loadScenario(document);
 expect(forResolution.stack[0].card.__removalSpec.legal).toBeUndefined();
 const result=resolveScriptedItem(forResolution,forResolution.stack[0]);
 expect(result.handled).toBe(true);
 expect(result.state.stack).toHaveLength(0);
 expect(result.state.aiBattlefield).toHaveLength(0);
 expect(result.state.aiGraveyard[0].instanceId).toBe(host.instanceId);
 expect(result.state.playerGraveyard[0].instanceId).toBe(card.instanceId);
 expect(fetchCardDetails).not.toHaveBeenCalled();
});

test('the callback exception applies to card snapshots as well as occupied cards',()=>{
 const state=base(),card=removalCard();getEffectTargetSpec(card);
 state.playerGraveyard=[card];
 state.futureSnapshot={originalCard:card};
 expect(loadStateCapture(captureState(state)).state).toEqual(JSON.parse(JSON.stringify(state)));
});

test('unknown functions remain errors even inside card caches or beside the recognized cache',()=>{
 for(const mutate of [
  card=>{card.__otherCache={legal:()=>true};},
  card=>{card.__removalSpec.extraCallback=()=>true;},
  card=>{card.__removalSpec={verb:'unknown',hint:'unknown target creature',legal:()=>true};},
  card=>{card.legal=()=>true;}
 ]){
  const state=base(),card=removalCard();getEffectTargetSpec(card);mutate(card);state.playerHand=[card];
  assertCode(()=>captureState(state),'NON_JSON_VALUE');
 }
 const state=base();state.__removalSpec={verb:'destroy',hint:'destroy target creature',legal:()=>true};
 assertCode(()=>captureState(state),'NON_JSON_VALUE');
});

test('a known cache key does not permit getters or execute accessor metadata',()=>{
 const state=base(),card=removalCard();getEffectTargetSpec(card);state.playerHand=[card];
 const getter=vi.fn(()=>()=>true);
 Object.defineProperty(card.__removalSpec,'legal',{enumerable:true,get:getter});
 assertCode(()=>captureState(state),'ACCESSOR');expect(getter).not.toHaveBeenCalled();
});
