import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-self-sacrifice.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture.cards)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const empty={library:Array(15).fill('Forest')},scenario={...base,phase:'main2',player:{...empty,battlefield:['Underworld Breach']},ai:empty,ai2:empty,ai3:empty};
const cdp=await connect();
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(scenario)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await cdp.evaluate('window.__chuckle.do.nextStep();');await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.originalCard?.name==='Underworld Breach');",10000,'end-step trigger');
 assert.equal(await cdp.evaluate('return window.__chuckle.state.playerBattlefield.length;'),1);
 const saved=await cdp.evaluate("return window.__chuckle.do.capture('Breach end step');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);
 await cdp.until("const s=window.__chuckle.state;if(!s.stack.length)return true;if(s.priorityPlayer==='player'&&!window.__chuckle.do.prompt())window.__chuckle.do.pass();return false;",15000,'sacrifice resolves');
 const s=await cdp.evaluate('return window.__chuckle.state;');assert.equal(s.playerBattlefield.length,0);assert.equal(s.playerGraveyard[0].name,'Underworld Breach');
 console.log('PASS: Underworld Breach keeps a response window at end step, survives capture on the stack, then sacrifices itself without an enactor.');
}catch(e){console.error(await cdp.evaluate('return {prompt:window.__chuckle?.do?.prompt(),tail:window.__chuckle?.state?.logHistory?.slice(-12)};'));throw e;}finally{cdp.close();}
