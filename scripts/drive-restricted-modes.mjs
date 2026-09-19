import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-restricted-modes.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture.cards)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const empty={library:Array(15).fill('Forest')},scenario={...base,phase:'main1',player:{...empty,battlefield:['Monument to Endurance',...Array(4).fill('Mountain')],hand:['Faithless Looting','Forest']},ai:empty,ai2:empty,ai3:empty};
const cdp=await connect(),read=()=>cdp.evaluate('return window.__chuckle.state;');
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,label);
const mode=async label=>{
 await cdp.evaluate(`const c=[...document.querySelectorAll('[role=dialog] [role=button]')].find(c=>c.getAttribute('aria-label')===${JSON.stringify(label)});if(!c)throw Error('No mode '+${JSON.stringify(label)});c.click();`);
 await cdp.until("return !document.querySelector('#btn-cost-confirm')?.disabled;",10000,'Selected mode');await cdp.evaluate("document.querySelector('#btn-cost-confirm').click();");
};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(scenario)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');await cdp.evaluate("window.__chuckle.do.cast('Faithless Looting');");
 await progress('!!s.pendingDiscardRequest','Looting discard');await cdp.evaluate("window.__chuckle.do.discard('Forest','Forest');");await cdp.until('return !!window.__chuckle.state.pendingZoneTarget;',10000,'Monument announcement');await mode('Draw a card.');await cdp.until('return window.__chuckle.state.chosenTriggerModes?.length===1;',10000,'First mode spent');
 let saved=await cdp.evaluate("return window.__chuckle.do.capture('Monument with draw spent and another trigger waiting');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);
 let prompt=await cdp.evaluate('return window.__chuckle.do.prompt();');assert.deepEqual(prompt.candidates,['Create a Treasure token.','Each opponent loses 3 life.']);await mode('Create a Treasure token.');await progress('!s.stack.length&&!p','First two modes resolved');
 let s=await read();assert.equal(s.playerBattlefield.filter(c=>c.isToken&&/Treasure/.test(c.typeLine)).length,1);assert.equal(s.aiLife,40);
 await cdp.evaluate("window.__chuckle.do.cast('Faithless Looting');");await progress('!!s.pendingDiscardRequest','Flashback discard');await cdp.evaluate("window.__chuckle.do.discard('Forest','Forest');");await cdp.until('return !!window.__chuckle.state.pendingZoneTarget;',10000,'Last available mode');prompt=await cdp.evaluate('return window.__chuckle.do.prompt();');assert.deepEqual(prompt.candidates,['Each opponent loses 3 life.']);await mode('Each opponent loses 3 life.');await progress('!s.stack.length&&!p','Last mode and exhausted trigger');
 s=await read();assert.equal(s.chosenTriggerModes.length,3);for(const side of ['ai','ai2','ai3'])assert.equal(s[side+'Life'],37);
 console.log('PASS: casting and flashing back Faithless Looting produces four Monument triggers, narrows and restores the real picker, resolves all three modes once, and removes the exhausted fourth trigger.');
}catch(e){console.error(await cdp.evaluate('return {prompt:window.__chuckle?.do?.prompt(),tail:window.__chuckle?.state?.logHistory?.slice(-15)};'));throw e;}finally{cdp.close();}
