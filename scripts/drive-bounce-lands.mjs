import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-bounce-lands.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const LAND='Simic Growth Chamber',MIRE='Malakir Rebirth // Malakir Mire';
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=player=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'main1',player:{...empty,...player},ai:empty,ai2:empty,ai3:empty})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,20000,label);
const play=async()=>{await cdp.evaluate(`window.__chuckle.do.playLand(${JSON.stringify(LAND)});`);await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.ability?.effects?.[0]?.kind==='returnControlledLand');",5000,'real return trigger');};
const returnChoice=()=>progress("s.pendingResolutionChoice?.resumeKey==='returnControlledLand'",'return choice');
const pick=async name=>{await cdp.evaluate(`const c=window.__chuckle.state.pendingResolutionChoice.cards.find(c=>c.name===${JSON.stringify(name)});document.getElementById('cost-pick-'+c.instanceId).click();`);await cdp.until("return !document.getElementById('btn-cost-confirm')?.disabled;",5000,'land selected');await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");await progress('!s.pendingResolutionChoice&&!s.stack.length','returned land');};
const save=async()=>{const saved=await cdp.evaluate("return window.__chuckle.do.capture('Bounce-land trigger');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);};
const click=label=>cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(!b||b.disabled)throw Error('Choice unavailable: '+${JSON.stringify(label)});b.click();`);
const clean=s=>assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({hand:[LAND]});await play();let s=await raw();assert.equal(s.playerBattlefield[0].tapped,true);assert.equal(s.playerHand.length,0);await save();await returnChoice();await save();assert.equal(await cdp.evaluate("return document.getElementById('btn-cost-confirm').disabled;"),true);await pick(LAND);s=await raw();assert.equal(s.playerBattlefield.length,0);assert.equal(s.playerHand[0].name,LAND);assert.equal(s.landsPlayedThisTurn,1);clean(s);
 console.log('PASS: A first-land bounce land creates a real trigger, saves both stages, and must return itself without refunding the land drop.');
 await load({hand:[LAND],battlefield:[{name:MIRE,modalFaceIndex:1,owner:'ai3',tapped:true}]});await play();await returnChoice();await pick('Malakir Mire');s=await raw();assert.equal(s.ai3Hand[0].name,MIRE);assert.equal(s.ai3Hand[0].typeLine,'Instant');assert.equal(s.playerHand.length,0);assert.equal(s.playerBattlefield[0].name,LAND);clean(s);
 console.log('PASS: Choosing a borrowed modal land returns its spell front to its owner’s hand.');
 await load({hand:[LAND,'Crop Rotation'],mana:{G:1}});await play();await cdp.evaluate("window.__chuckle.do.cast('Crop Rotation');");await cdp.until("return window.__chuckle.do.prompt()?.kind==='castCost';",5000,'Crop Rotation sacrifice');
 await cdp.evaluate(`const c=window.__chuckle.state.playerBattlefield.find(c=>c.name===${JSON.stringify(LAND)});const b=document.getElementById('cost-pick-'+c.instanceId);if(!b)throw Error('Sacrifice not offered');b.click();`);await cdp.until("return !document.getElementById('btn-cost-confirm')?.disabled;",5000,'sacrifice selected');await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Crop Rotation');",5000,'paid response');s=await raw();assert.equal(s.playerManaPool.G,0);assert.ok(s.playerGraveyard.some(c=>c.name===LAND));
 await progress("p?.kind==='librarySearch'",'land search');await cdp.evaluate("const c=[...document.querySelectorAll('.mtg-card-container')].find(e=>[...e.querySelectorAll('span')].some(n=>n.textContent.trim()==='Forest'));if(!c)throw Error('Forest unavailable');c.click();");await click('Confirm Selection (1 card)');await returnChoice();s=await raw();assert.deepEqual(s.pendingResolutionChoice.cards.map(c=>c.name),['Forest']);await pick('Forest');s=await raw();assert.equal(s.playerBattlefield.length,0);assert.ok(s.playerHand.some(c=>c.name==='Forest'));clean(s);
 console.log('PASS: Crop Rotation can sacrifice the source in response; its surviving return trigger chooses the newly searched land at resolution.');
}finally{cdp.close();}
