import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-graveyard-permission.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture.cards)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const empty={library:Array(15).fill('Forest')},scenario={...base,phase:'main1',player:{...empty,battlefield:['Carrion Feeder','Swamp'],graveyard:['Gravecrawler']},ai:empty,ai2:empty,ai3:empty};
const cdp=await connect(),read=()=>cdp.evaluate('return window.__chuckle.state;');
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,label);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(scenario)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 const saved=await cdp.evaluate("return window.__chuckle.do.capture('Gravecrawler permission');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);
 await cdp.evaluate("window.__chuckle.do.cast('Gravecrawler');");await progress("s.stack.some(i=>i.card.name==='Gravecrawler')",'graveyard cast');let s=await read();assert.equal(s.stack.at(-1).castFrom,'graveyard');assert.equal(s.playerGraveyard.length,0);assert.equal(s.playerBattlefield.find(c=>c.name==='Swamp').tapped,true);
 await progress('!s.stack.length&&!p','Gravecrawler entry');s=await read();assert.equal(s.playerBattlefield.some(c=>c.name==='Gravecrawler'),true);
 const unavailable={...scenario,player:{...scenario.player,battlefield:['Swamp']}};assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(unavailable)});`)).ok,true);
 const hidden=await cdp.evaluate("try{window.__chuckle.do.cast('Gravecrawler');return false;}catch(e){return /in hand or castable/.test(e.message);}");assert.equal(hidden,true);assert.equal((await read()).playerGraveyard.length,1);
 console.log('PASS: The restored ghost hand casts Gravecrawler for real black mana with a Zombie, and offers no graveyard cast without one.');
}catch(e){console.error(await cdp.evaluate('return {prompt:window.__chuckle?.do?.prompt(),tail:window.__chuckle?.state?.logHistory?.slice(-12)};'));throw e;}finally{cdp.close();}
