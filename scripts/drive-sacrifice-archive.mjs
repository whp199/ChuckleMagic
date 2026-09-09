import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const cards=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8')).cards;
const counters=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/psionic-ritual.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const bag='Bag of Devouring',victim='Nihilith',empty={library:Array(20).fill('Island')};
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...cards,...counters])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const manaTotal=s=>Object.values(s.playerManaPool).reduce((a,b)=>a+b,0);
const cdp=await connect(),raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingResolutionChoice)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const offer=()=>progress("s.pendingResolutionChoice?.resumeKey==='archiveReturn'",'rolled return choice');
const linked=(name,extra={})=>({name,archiveSource:{seat:'player',index:0,name:bag},...extra});
const load=async({player={},ai={},ai2={},ai3={}}={})=>{
 const result=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'sacrifice-archive-controls',phase:'main1',priority:'player',player:{...empty,battlefield:[bag,victim],hand:['Stifle','Terminate'],mana:{C:10,U:5,B:3,R:3},...player},ai:{...empty,...ai},ai2:{...empty,...ai2},ai3:{...empty,...ai3}})});`);
 assert.equal(result.ok,true);
};
const activate=async(roll=false,food=victim)=>{
 await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(bag)});`);
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='abilityPicker';",5000,'Bag ability menu');
 await cdp.evaluate(`const b=[...document.querySelectorAll('[id^=btn-ability-]')].find(b=>${roll?'/Roll a d10/i':'/Draw a card/i'}.test(b.textContent));if(!b)throw Error('Bag ability missing');b.click();`);
 if(!roll){await cdp.until("return window.__chuckle.do.prompt()?.kind==='abilityCost';",5000,'sacrifice cost');await cdp.evaluate(`window.__chuckle.do.payCost(${JSON.stringify(food)});`);}
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.isAbility);",5000,'paid Bag ability');
};
const cast=async(name,target)=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);if(target){await cdp.until("return window.__chuckle.do.prompt()?.kind==='targeting';",5000,'spell target');await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(target)},'player');`);}await cdp.until(`return window.__chuckle.state.stack.at(-1)?.card.name===${JSON.stringify(name)};`,5000,'spell committed');};
const capture=async()=>{const c=await cdp.evaluate("return window.__chuckle.do.capture('archive-choice');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(c)});`)).ok,true);assert.deepEqual(await raw(),c.state);};
const resume=async()=>{await cdp.until("const {loadMatch}=await import('/src/services/matchPersistence.js');return (await loadMatch())?.pendingResolutionChoice?.resumeKey==='archiveReturn';",10000,'saved roll');await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/.test(b.textContent));",10000,'Resume match');await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/.test(b.textContent)).click();");await cdp.until("return window.__chuckle?.state?.pendingResolutionChoice?.resumeKey==='archiveReturn';",10000,'restored roll');};
const choose=async names=>{await offer();await cdp.evaluate(`const names=${JSON.stringify(names)},s=window.__chuckle.state;window.__chuckle.do.resolutionChoice(s.pendingResolutionChoice.cards.filter(c=>names.includes(c.name)).map(c=>c.instanceId));`);};
const seed=body=>cdp.evaluate(`const c=window.__chuckle.do.capture('archive-fixture');${body}return await window.__chuckle.do.load(c);`);
const shot=async name=>{await mkdir('tmp/bag',{recursive:true});const r=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile(`tmp/bag/${name}.png`,Buffer.from(r.result.data,'base64'));};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load();await activate();let s=await raw();assert.equal(manaTotal(s),19);assert.equal(s.playerBattlefield[0].tapped,true);assert.equal(s.playerGraveyard[0].name,victim);assert.equal(s.stack.at(-1).card.archivedSacrifice.cardName,victim);assert.equal(s.playerHand.length,2);await capture();await finish();s=await raw();assert.equal(s.playerExile[0].name,victim);assert.equal(s.playerHand.length,3);
 console.log('PASS: The human pays two mana, taps Bag and sacrifices a creature before a separate, counterable exile trigger resolves above the draw.');
 await load();await activate();await cast('Stifle');await finish();s=await raw();assert.equal(s.playerGraveyard.some(c=>c.name===victim),true);assert.equal(s.playerExile.length,0);assert.equal(s.playerHand.some(c=>c.name==='Island'),true);
 console.log('PASS: Countering the sacrifice trigger leaves the paid creature in the graveyard while Bag still draws a card.');
 await load();await activate();await progress('s.playerExile.length===1','exile before draw');await cast('Stifle');await finish();s=await raw();assert.equal(s.playerExile[0].name,victim);assert.equal(s.playerHand.some(c=>c.name==='Island'),false);
 console.log('PASS: Countering the draw after the exile trigger resolves preserves the archived card and all activation costs.');
 await load();await activate();await seed("const {applyMutations}=await import('/src/engine/mutations.js');const b=c.state.playerBattlefield.find(c=>c.name==='Bag of Devouring');c.state=applyMutations(c.state,[{type:'MOVE_CARD',cardId:b.instanceId,to:'hand'},{type:'MOVE_CARD',cardId:b.instanceId,to:'battlefield',controller:'player'}],'player');");await finish();await activate(true);await finish();s=await raw();assert.equal(s.playerExile[0].name,victim);assert.equal(s.playerHand.some(c=>c.name===victim),false);
 console.log('PASS: A Bag that leaves and reenters cannot retrieve a card archived by its previous battlefield object.');
 for(const restore of ['capture','resume']){
  await load({player:{battlefield:[bag],exile:[linked(victim)]}});await activate(true);s=await raw();assert.equal(s.playerBattlefield.length,0);assert.equal(manaTotal(s),18);assert.equal(s.playerGraveyard[0].name,bag);await offer();const result=(await raw()).pendingResolutionChoice.payload.item.archiveRoll.result;await shot('rolled-choice');if(restore==='capture')await capture();else await resume();assert.equal((await raw()).pendingResolutionChoice.payload.item.archiveRoll.result,result);
  await cdp.evaluate("const s=window.__chuckle.state;document.getElementById('cost-pick-'+s.pendingResolutionChoice.cards[0].instanceId).click();");await cdp.until("return !document.getElementById('btn-cost-confirm').disabled;",5000,'selected return');await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");await finish();s=await raw();assert.equal(s.playerHand.find(c=>c.name===victim).sacrificeArchive,undefined);assert.equal(s.playerExile.length,0);
  console.log('PASS: '+restore+' preserves the paid, already-rolled return; the real card picker returns a card without rerolling.');
 }
 await load({player:{battlefield:[bag],exile:[linked(victim)]}});await activate(true);await choose([]);await finish();s=await raw();assert.equal(s.playerExile.length,1);assert.equal(s.playerGraveyard[0].name,bag);
 console.log('PASS: The human may choose zero cards after seeing the roll, with Bag remaining sacrificed.');
 await load({player:{battlefield:[bag]},ai3:{exile:[linked(victim)]}});await activate(true);await offer();await shot('other-owner');assert.match(await cdp.evaluate("return document.querySelector('[role=dialog]').innerText;"),/AI3.*exile/i);await choose([victim]);await finish();s=await raw();assert.equal(s.ai3Hand[0].name,victim);assert.equal(s.playerHand.some(c=>c.name===victim),false);
 console.log('PASS: The return picker identifies another owner’s exile and returns the chosen card to that owner’s hand.');
 await load({player:{battlefield:[bag],exile:[linked(victim)]}});await activate(true);await cast('Stifle');await finish();s=await raw();assert.equal(s.playerExile.length,1);assert.equal(s.playerGraveyard.some(c=>c.name===bag),true);assert.equal(s.logHistory.some(l=>/rolls.*d10/i.test(l)),false);
 console.log('PASS: Countering Bag’s return ability consumes its costs but never rolls or returns an archived card.');
 await load({player:{battlefield:[bag,'Solemn Simulacrum']}});await activate(false,'Solemn Simulacrum');await cdp.until("return window.__chuckle.state.pendingResolutionChoice?.resumeKey==='triggerOrder';",5000,'sacrifice and death trigger order');await capture();s=await raw();const archive=s.stack.find(i=>i.card.archivedSacrifice);await cdp.evaluate(`document.getElementById('cost-pick-${archive.instanceId}').click();`);await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");await progress('s.playerExile.length===1','chosen archive first');assert.equal((await raw()).playerHand.length,2);await progress("p?.kind==='mayGate'",'Solemn optional draw');await cdp.evaluate("window.__chuckle.do.chooseModes(0);");await finish();s=await raw();assert.equal(s.playerHand.length,4);
 console.log('PASS: Sacrificing Solemn Simulacrum offers a saved trigger-order choice; Bag can exile it before either draw resolves.');
 await load();await cast('Terminate',victim);await finish();s=await raw();assert.equal(s.playerExile.length,0);assert.equal(s.playerGraveyard.some(c=>c.name===victim),true);
 console.log('PASS: Destroying a creature with a real spell never triggers Bag’s sacrifice ability.');
 await load({player:{battlefield:[bag]}});await activate(true);await finish();s=await raw();assert.equal(s.playerGraveyard[0].name,bag);assert.equal(s.logHistory.some(l=>/roll/i.test(l)&&/d10/i.test(l)),true);
 console.log('PASS: Activating an empty Bag still rolls its die and finishes without an impossible card picker.');
}finally{cdp.close();}
