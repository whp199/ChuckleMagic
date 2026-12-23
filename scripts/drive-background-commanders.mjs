import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const cards=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8')).cards;
const zellix='Zellix, Sanity Flayer',haunt='Haunted One',captain="Captain N'ghathrod";
const deck=`1 ${zellix}\n1 ${haunt}\n1 ${captain}\n97 Island`,enemy=`1 ${captain}\n99 Island`;
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),pod_size:'2',sandbox_mode:'false',
 last_player_deck_name_v2:"Zellix and Haunted One",last_ai_deck_name_v2:captain,last_seat3_deck_name_v2:"Zellix and Haunted One",last_seat4_deck_name_v2:"Zellix and Haunted One",
 last_player_deck_v2:deck,last_ai_deck_v2:enemy,last_seat3_deck_v2:deck,last_seat4_deck_v2:deck,last_opponent_id:'jace',last_seat3_persona:'liliana',last_seat4_persona:'nissa',pod_roll_first:'0'};
for(const card of cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),empty={library:Array(20).fill('Island')};
const raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const entries=(s,side='player')=>[s[side+'CommandZone'],...(s[side+'CommandZone'].additional||[])];
const entry=(s,name,side='player')=>entries(s,side).find(e=>e.commander.name===name);
const total=s=>['W','U','B','R','G','C'].reduce((n,c)=>n+(s.playerManaPool[c]||0),0);
const select=async(label,value)=>{await cdp.until(`return !!document.querySelector('select[aria-label="'+${JSON.stringify(label)}+'"]');`,10000,label);await cdp.evaluate(`const el=document.querySelector('select[aria-label="'+${JSON.stringify(label)}+'"]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(el,${JSON.stringify(value)});el.dispatchEvent(new Event('change',{bubbles:true}));`);};
const shot=async name=>{await mkdir('tmp/background-commanders',{recursive:true});const s=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile('tmp/background-commanders/'+name+'.png',Buffer.from(s.result.data,'base64'));};
const start=async()=>{await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Start match/.test(b.textContent)&&!b.disabled);",10000,'ready Start match');await cdp.evaluate("window.confirm=()=>true;[...document.querySelectorAll('button')].find(b=>/Start match/.test(b.textContent)).click();");await cdp.until('return !!window.__chuckle?.state;',10000,'started game');};
const load=()=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({name:'background-casting-controls',phase:'main1',priority:'player',player:{...empty,commander:zellix,background:haunt,mana:{U:20,B:20,G:20,W:20,C:20},hand:['Return to Nature','Return to Nature','Swords to Plowshares'],battlefield:['Aboleth Spawn']},ai:empty})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingResolutionChoice&&!s.pendingZoneTarget&&!window.__chuckleFlags.commanderChoice)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingResolutionChoice&&!s.pendingZoneTarget','resolved stack');
const castCommander=async name=>{await cdp.evaluate(`const z=window.__chuckle.state.playerCommandZone,e=[z,...(z.additional||[])].find(e=>e.commander.name===${JSON.stringify(name)});const b=document.getElementById('commander-'+e.commander.instanceId);if(!b||b.disabled)throw Error('Commander control unavailable');b.click();`);await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(name)});`,5000,'commander spell');};
const capture=async()=>{const s=await cdp.evaluate("return window.__chuckle.do.capture('background-commanders-choice');");assert.ok(s.state);assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(s)});`)).ok,true);assert.deepEqual(await raw(),s.state);};
const resume=async condition=>{await cdp.until(`const {loadMatch}=await import('/src/services/matchPersistence.js');const s=await loadMatch();return s&&(${condition});`,10000,'autosaved state');await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/i.test(b.textContent));",10000,'Resume match');await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/i.test(b.textContent)).click();");await cdp.until('return !!window.__chuckle?.state;',10000,'restored table');};
const destroyBackground=async()=>{await cdp.evaluate("window.__chuckle.do.cast('Return to Nature');");await cdp.until("return window.__chuckle.do.prompt()?.kind==='castModalChoice';",5000,'destruction mode');await cdp.evaluate('window.__chuckle.do.chooseModes(1);');await cdp.until("return window.__chuckle.do.prompt()?.kind==='targeting';",5000,'Background target');await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(haunt)},'player');`);await progress('!!window.__chuckleFlags.commanderChoice','Background recovery');};
const recover=async()=>{await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Return to Command Zone/i.test(b.textContent)).click();");await cdp.until('return !window.__chuckleFlags.commanderChoice;',5000,'recovery confirmed');await finish();};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await select('player commander',zellix);await select('player Background',haunt);
 await select('player commander',captain);assert.equal(await cdp.evaluate("return !!document.querySelector('select[aria-label=\"player Background\"]');"),false);
 await select('player commander',zellix);assert.equal(await cdp.evaluate("return document.querySelector('select[aria-label=\"player Background\"]').value;"),'');await select('player Background',haunt);await shot('setup');await start();
 let s=await raw();assert.equal(entries(s).length,2);assert.equal(s.playerHand.length+s.playerLibrary.length,98);assert.equal(s.playerCommandZone.commander.name,zellix);assert.equal(s.playerCommandZone.additional[0].commander.name,haunt);
 console.log('PASS: Human two-seat setup selects a legal Background, clears an incompatible pairing, and starts with two commanders plus 98 library cards.');

 await load();await castCommander(haunt);s=await raw();assert.equal(entry(s,haunt).taxCount,1);assert.equal(entry(s,zellix).taxCount,0);await capture();await finish();await castCommander(zellix);await finish();
 s=await raw();assert.equal(s.playerBattlefield.filter(c=>c.isCommander).length,2);assert.equal(entries(s).every(e=>!e.inZone&&e.taxCount===1),true);
 console.log('PASS: Separate human command-zone controls cast both cards, preserve the paid Background spell in an exact capture, and increment only the chosen commander’s tax.');

 await destroyBackground();await recover();s=await raw();assert.equal(entry(s,haunt).inZone,true);assert.equal(entry(s,zellix).inZone,false);const before=total(s);await castCommander(haunt);s=await raw();assert.equal(before-total(s),5);assert.equal(entry(s,haunt).taxCount,2);assert.equal(entry(s,zellix).taxCount,1);
 await resume("s.stack.some(i=>i.card.name==='Haunted One')&&s.playerCommandZone.additional[0].taxCount===2");await finish();
 s=await raw();assert.equal(s.playerBattlefield.filter(c=>c.name===haunt).length,1);assert.equal(entry(s,zellix).taxCount,1);
 console.log('PASS: Destroying and recovering the Background leaves Zellix in play; its five-mana recast and independent tax survive ordinary Resume match.');

 await destroyBackground();await capture();await cdp.until('return !!window.__chuckleFlags.commanderChoice;',5000,'captured recovery');await resume("s.playerGraveyard.some(c=>c.name==='Haunted One')");await cdp.until('return !!window.__chuckleFlags.commanderChoice;',5000,'restored recovery');
 await cdp.evaluate("const b=[...document.querySelectorAll('button')].find(b=>/Leave It/i.test(b.textContent));if(!b)throw Error('Leave button absent');b.click();");await cdp.until('return !window.__chuckleFlags.commanderChoice;',5000,'Background left in graveyard');await finish();s=await raw();assert.equal(s.playerGraveyard.some(c=>c.name===haunt),true);assert.equal(entry(s,haunt).inZone,false);
 console.log('PASS: Resume match reopens the Background’s graveyard recovery choice and lets the human leave it there.');

 await cdp.evaluate("window.__chuckle.do.cast('Swords to Plowshares');");await cdp.until("return window.__chuckle.do.prompt()?.kind==='targeting';",5000,'Zellix exile target');await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(zellix)},'player');`);await progress('!!window.__chuckleFlags.commanderChoice','primary recovery');await recover();s=await raw();assert.equal(entry(s,zellix).inZone,true);assert.equal(entry(s,haunt).inZone,false);assert.equal(s.playerGraveyard.some(c=>c.name===haunt),true);await shot('independent-zones');
 assert.equal(await cdp.evaluate("return [...document.querySelectorAll('button')].some(b=>/Recover\\s*commander/i.test(b.textContent));"),false);
 assert.equal(await cdp.evaluate("const piles=document.querySelector('[data-cm-zone-piles=player]'),r=piles.getBoundingClientRect();return [...piles.children].every(el=>{const b=el.getBoundingClientRect();return b.left>=r.left&&b.right<=r.right;});"),true);
 console.log('PASS: Recovering the primary commander leaves the declined Background in the graveyard, offers no late recovery, and keeps every zone control inside the lane.');

 await load();await castCommander(haunt);await finish();await castCommander(zellix);await finish();const untapped=await cdp.evaluate("return window.__chuckle.do.capture('commander-activation-fixture');");untapped.state.playerBattlefield.find(c=>c.name===zellix).summoningSickness=false;await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(untapped)});`);
 await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(zellix)});`);await cdp.until("return window.__chuckle.do.prompt()?.kind==='zoneTarget';",5000,'mill target');await cdp.evaluate("const p=window.__chuckle.do.prompt();window.__chuckle.do.zoneTarget(p.candidates[0]);");await progress("s.stack.some(i=>i.card.grantedTap?.kind==='hauntedOne')",'Background-granted tap trigger');await finish();s=await raw();assert.equal(s.playerBattlefield.find(c=>c.name===zellix).undying,true);assert.equal(s.playerBattlefield.find(c=>c.name==='Aboleth Spawn').undying,true);
 console.log('PASS: Haunted One cast as a second commander grants its printed tap ability to Zellix and protects the matching Horror on resolution.');

 await openApp(cdp,{...storage,pod_size:'4'});for(const side of ['player','ai2','ai3']){await select(side+' commander',zellix);await select(side+' Background',haunt);}await shot('pod-setup');await start();s=await raw();for(const side of ['player','ai2','ai3']){assert.equal(entries(s,side).length,2);assert.equal(s[side+'Hand'].length+s[side+'Library'].length,98);}
 console.log('PASS: The human four-seat setup keeps each selected Background with the correct owner and removes both commanders from each library.');

 await openApp(cdp,{...storage,pod_size:'2'});await cdp.evaluate(`return await window.__chuckleSeatPod(${JSON.stringify({seats:[{id:'player',decklist:deck,commanderName:zellix,backgroundName:haunt},{id:'ai',decklist:enemy},{id:'ai2',personaId:'liliana',decklist:deck,commanderName:zellix,backgroundName:haunt}]})});`);await cdp.until('return !!window.__chuckle?.state;',10000,'programmatic pod');s=await raw();assert.equal(entries(s,'ai2')[1].commander.name,haunt);assert.equal(entries(s)[1].commander.name,haunt);
 console.log('PASS: Programmatic pod setup honors explicit commander and Background selections for human and AI seats.');
}finally{cdp.close();}
