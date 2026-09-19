import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-counter-grants.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture.cards)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const empty={library:Array(15).fill('Forest')},scenario={...base,phase:'main1',player:{...empty,battlefield:['Felidar Retreat','Grizzly Bears'],hand:['Forest']},ai:empty,ai2:empty,ai3:empty};
const cdp=await connect(),read=()=>cdp.evaluate('return window.__chuckle.state;');
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,label);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(scenario)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');await cdp.evaluate("window.__chuckle.do.playLand('Forest');");
 await cdp.until('return !!window.__chuckle.state.pendingZoneTarget;',10000,'Landfall announcement');
 let saved=await cdp.evaluate("return window.__chuckle.do.capture('Felidar before choosing a mode');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);
 await cdp.evaluate("const c=[...document.querySelectorAll('[role=dialog] [role=button]')].find(c=>c.getAttribute('aria-label')?.startsWith('Put a +1/+1 counter'));if(!c)throw Error('No counter mode');c.click();");
 await cdp.until("return !document.querySelector('#btn-cost-confirm')?.disabled;",10000,'Selected mode');await cdp.evaluate("document.querySelector('#btn-cost-confirm').click();");await cdp.until('return !window.__chuckle.state.pendingZoneTarget;',10000,'Announced counter mode');
 let s=await read();assert.deepEqual(s.stack.at(-1).chosenModes,[1]);assert.equal(s.playerBattlefield.find(c=>c.name==='Grizzly Bears').counters?.['+1/+1']||0,0);
 saved=await cdp.evaluate("return window.__chuckle.do.capture('Felidar announced before response');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);
 await progress("!s.stack.length&&!p",'Counter mode resolution');s=await read();assert.equal(s.playerBattlefield.find(c=>c.name==='Grizzly Bears').counters['+1/+1'],1);assert.equal(s.playerBattlefield.filter(c=>c.isToken).length,0);
 console.log('PASS: a real land play announces Felidar Retreat’s counter mode before responses, restores both announcement stages, and resolves the chosen effect without reprompting.');
}catch(e){console.error(await cdp.evaluate('return {prompt:window.__chuckle?.do?.prompt(),tail:window.__chuckle?.state?.logHistory?.slice(-12)};'));throw e;}finally{cdp.close();}
