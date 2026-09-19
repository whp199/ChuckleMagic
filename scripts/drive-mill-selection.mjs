import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-graveyard-grants.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture.cards)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const empty={library:Array(15).fill('Forest')},scenario={...base,phase:'declareAttackers',player:{battlefield:['Six'],graveyard:['Forest'],library:['Grizzly Bears','Forest','Mountain','Six','Forest']},ai:empty,ai2:empty,ai3:empty};
const cdp=await connect(),read=()=>cdp.evaluate('return window.__chuckle.state;');
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,label);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(scenario)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await cdp.evaluate("window.__chuckle.do.attack('Six','ai2');");await cdp.evaluate('window.__chuckle.do.confirmAttackers();');await progress("s.pendingResolutionChoice?.resumeKey==='millSelection'",'milled land choice');
 let s=await read();assert.equal(s.playerLibrary.length,2);assert.equal(s.playerGraveyard.length,4);assert.deepEqual(s.pendingResolutionChoice.cards.map(c=>c.name),['Forest','Mountain']);
 const saved=await cdp.evaluate("return window.__chuckle.do.capture('Six milled lands');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);
 await cdp.until("return !!document.querySelector('[role=dialog] [role=button][aria-label=Mountain]');",10000,'restored picker');await cdp.evaluate("document.querySelector('[role=dialog] [role=button][aria-label=Mountain]').click();");await cdp.until("return document.querySelector('[role=dialog] [aria-label=Mountain]').getAttribute('aria-pressed')==='true';",5000,'land selected');await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");await progress('!s.pendingResolutionChoice&&!s.stack.length','Six finishes');s=await read();assert.equal(s.playerLibrary.length,2);assert.equal(s.playerHand[0].name,'Mountain');assert.equal(s.playerGraveyard.length,3);
 console.log('PASS: Six mills before the human chooses, restores the exact pending choice, recovers the selected land and does not mill twice.');
}catch(e){console.error(await cdp.evaluate('return {prompt:window.__chuckle?.do?.prompt(),tail:window.__chuckle?.state?.logHistory?.slice(-12)};'));throw e;}finally{cdp.close();}
