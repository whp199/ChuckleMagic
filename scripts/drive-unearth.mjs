import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',
 priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
const priestName='Priest of Fell Rites';
const extra=[{name:priestName,typeLine:'Creature — Human Warlock',manaCost:'{W}{B}',cmc:2,power:'2',toughness:'2',
 rulesText:'{T}, Pay 3 life, Sacrifice this creature: Return target creature card from your graveyard to the battlefield. Activate only as a sorcery.\nUnearth {3}{W}{B}'},
 {name:'Stifle',typeLine:'Instant',manaCost:'{U}',cmc:1,rulesText:'Counter target activated or triggered ability. (Mana abilities can’t be targeted.)'},
 {name:'Cloudshift',typeLine:'Instant',manaCost:'{W}',cmc:1,rulesText:'Exile target creature you control, then return that card to the battlefield under your control.'},
 {name:'Unsummon',typeLine:'Instant',manaCost:'{U}',cmc:1,rulesText:"Return target creature to its owner's hand."},
 {name:'Cyclonic Rift',typeLine:'Instant',manaCost:'{1}{U}',cmc:2,rulesText:"Return target nonland permanent you don't control to its owner's hand.\nOverload {6}{U}"}];
for(const card of [...corpus.cards,...extra])storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),empty={library:Array(20).fill('Island')};
const raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const load=async(player,extra={})=>{const r=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,
 name:'unearth',phase:'main1',activePlayer:'player',priority:'player',player:{...empty,graveyard:[priestName,'Anger'],mana:{W:1,B:1,C:3},...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);assert.equal(r.ok,true);};
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingAsEntersChoice)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingAsEntersChoice','resolved stack');
const prompt=kind=>progress(`p?.kind===${JSON.stringify(kind)}`,kind);
const unearth=async()=>{
 await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(priestName)},'graveyard');`);
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.ability?.keyword==='unearth');",5000,'Unearth paid');
};
const restore=async()=>{const saved=await cdp.evaluate('return window.__chuckle.do.capture();');assert.equal(saved.format,'chucklemagic-state');
 const r=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);assert.equal(r.ok,true);};
const resume=async()=>{
 await cdp.until("const {loadMatch}=await import('/src/services/matchPersistence.js');return (await loadMatch())?.stack?.some(i=>i.card.ability?.keyword==='unearth');",10000,'paid activation autosaved');
 await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/.test(b.textContent));",10000,'Resume match');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/.test(b.textContent)).click();");
 await cdp.until("return window.__chuckle?.state?.stack?.some(i=>i.card.ability?.keyword==='unearth');",10000,'paid activation restored');
};
const cast=async name=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);};
const target=async(name,side='player')=>{await prompt('targeting');await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(name)},${JSON.stringify(side)});`);
 await cdp.until("return !window.__chuckle.do.prompt()&&window.__chuckle.state.stack.some(i=>i.targetCardId);",5000,'target committed');};
const end=async()=>{
 // A main2 fixture permits one real phase transition to the next end step.
 await cdp.evaluate('window.__chuckle.do.nextStep();');
 await progress("s.stack.some(i=>i.card.delayedDeparture?.unearthId)",'delayed exile announced');
};
const shot=async name=>{await mkdir('tmp/unearth',{recursive:true});const r=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile('tmp/unearth/'+name+'.png',Buffer.from(r.result.data,'base64'));};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({});await unearth();let s=await raw();assert.equal(Object.values(s.playerManaPool).reduce((a,b)=>a+b,0),0);
 assert.equal(s.playerBattlefield.length,0);assert.equal(s.playerGraveyard.length,2);assert.ok(s.stack.at(-1).sourceGraveyardObjectId);
 await restore();await resume();await shot('paid-activation');await finish();s=await raw();assert.ok(s.playerBattlefield[0].unearthed);assert.equal(s.delayedDepartures.length,1);
 await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(priestName)});`);await prompt('zoneTarget');
 await cdp.evaluate("window.__chuckle.do.zoneTarget('Anger','player');");await cdp.until("return window.__chuckle.state.playerLife===37;",5000,'Priest paid');
 await finish();s=await raw();assert.equal(s.playerBattlefield[0].name,'Anger');assert.equal(s.playerExile[0].name,priestName);
 console.log('PASS: Graveyard Unearth pays five mana, survives capture and ordinary Resume, and grants immediate use of Priest’s tap ability; the sacrifice is exiled.');

 await load({hand:['Stifle'],battlefield:['Island']});await unearth();await cast('Stifle');await finish();s=await raw();
 assert.equal(s.playerBattlefield.some(c=>c.name===priestName),false);assert.ok(s.playerGraveyard.some(c=>c.name===priestName));assert.equal(Object.values(s.playerManaPool).reduce((a,b)=>a+b,0),0);
 console.log('PASS: Stifle counters Unearth; its source remains in the graveyard and the five mana stays spent.');

 await load({hand:['Return to Nature'],battlefield:['Forest','Mountain']});await unearth();await cast('Return to Nature');await prompt('castModalChoice');
 await cdp.evaluate('window.__chuckle.do.chooseModes(2);');await prompt('zoneTarget');await cdp.evaluate(`window.__chuckle.do.zoneTarget(${JSON.stringify(priestName)},'player');`);
 await finish();s=await raw();assert.equal(s.playerBattlefield.some(c=>c.name===priestName),false);assert.equal(s.playerExile[0].name,priestName);assert.equal(s.delayedDepartures?.length||0,0);
 console.log('PASS: Exiling the graveyard source in response makes Unearth fail without returning another card.');

 await load({hand:['Stifle','Unsummon'],battlefield:['Island','Island']},{phase:'main2'});await unearth();await finish();await end();await restore();await shot('delayed-exile');
 await cast('Stifle');await finish();s=await raw();assert.ok(s.playerBattlefield.find(c=>c.name===priestName).unearthed);assert.equal(s.delayedDepartures.length,0);
 await cast('Unsummon');await target(priestName);await finish();s=await raw();assert.equal(s.playerBattlefield.some(c=>c.name===priestName),false);assert.equal(s.playerExile[0].name,priestName);
 console.log('PASS: The next-end-step exile is a saved, counterable trigger; countering it leaves the departure replacement in force.');

 await load({hand:['Cloudshift','Unsummon'],battlefield:['Plains','Island']},{phase:'main2'});await unearth();await finish();await cast('Cloudshift');await target(priestName);await finish();
 s=await raw();assert.equal(s.playerBattlefield.find(c=>c.name===priestName).unearthed,undefined);await end();await finish();s=await raw();assert.equal(s.playerBattlefield.filter(c=>c.name===priestName).length,1);
 await cast('Unsummon');await target(priestName);await finish();s=await raw();assert.ok(s.playerHand.some(c=>c.name===priestName));assert.equal(s.playerExile.length,0);
 console.log('PASS: Cloudshift returns a fresh permanent; the old delayed exile misses it and a later bounce returns it to hand.');

 await load({},{phase:'main2'});await unearth();await finish();await end();await finish();s=await raw();assert.equal(s.playerBattlefield.some(c=>c.name===priestName),false);assert.equal(s.playerExile[0].name,priestName);
 console.log('PASS: An unanswered delayed trigger exiles the returned creature at the next end step.');

 await load({hand:['Cyclonic Rift'],mana:{U:1,C:6}},{ai3:{...empty,battlefield:[
  {name:priestName,unearthed:{id:'prior-unearth',sourceName:priestName}},'Anger','Mountain']}});
 await cast('Cyclonic Rift');await cdp.until("return [...document.querySelectorAll('button')].some(b=>b.textContent.trim().startsWith('Overload {'));",5000,'overload choice');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith('Overload {')).click();");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Cyclonic Rift');",5000,'overload paid');await finish();s=await raw();
 assert.equal(s.ai3Exile[0].name,priestName);assert.equal(s.ai3Hand[0].name,'Anger');assert.equal(s.ai3Battlefield[0].name,'Mountain');
 console.log('PASS: Overloaded Cyclonic Rift exiles an unearthed opponent creature, bounces an ordinary creature and leaves its land alone.');
}finally{cdp.close();}
