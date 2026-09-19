import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-riot.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture.cards)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const empty={library:Array(15).fill('Forest')},scenario={...base,phase:'main1',player:{...empty,battlefield:['Rhythm of the Wild','Forest','Mountain'],hand:['Zhur-Taa Goblin']},ai:empty,ai2:empty,ai3:empty};
const cdp=await connect(),read=()=>cdp.evaluate('return window.__chuckle.state;');
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,label);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(scenario)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 for(const [label,counters,haste] of [['Add 1 +1/+1 counter and gain haste',1,true],['Add 2 +1/+1 counters',2,false]]){
  assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`)).ok,true);await cdp.evaluate("window.__chuckle.do.cast('Zhur-Taa Goblin');");await progress("s.pendingAsEntersChoice?.kind==='riot'",'Riot before entry');let s=await read();assert.equal(s.playerBattlefield.some(c=>c.name==='Zhur-Taa Goblin'),false);assert.equal(s.playerBattlefield.filter(c=>c.tapped).length,2);assert.equal(s.pendingAsEntersChoice.options.length,3);
  const saved=await cdp.evaluate("return window.__chuckle.do.capture('Riot before entry');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);
  await cdp.evaluate(`const b=[...document.querySelectorAll('button[aria-pressed]')].find(b=>b.textContent.includes(${JSON.stringify(label)}));if(!b)throw Error('Missing riot choice');b.click();`);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/^Resolve/.test(b.textContent)&&!b.disabled);",10000,'Riot answer selected');await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/^Resolve/.test(b.textContent)).click();");await progress("!s.pendingAsEntersChoice&&!s.stack.length&&s.playerBattlefield.some(c=>c.name==='Zhur-Taa Goblin')",'Riot entry completes');s=await read();const c=s.playerBattlefield.find(c=>c.name==='Zhur-Taa Goblin');assert.equal(c.counters['+1/+1'],counters);assert.equal(!!c.riotHaste,haste);
  console.log(`PASS: paid Goblin waits outside the battlefield, exact restore retains all three riot choices, and the visible choice gives ${counters} counter(s)${haste?' and haste':''}.`);
 }
}catch(e){console.error(await cdp.evaluate('return {prompt:window.__chuckle?.do?.prompt(),tail:window.__chuckle?.state?.logHistory?.slice(-15)};'));throw e;}finally{cdp.close();}
