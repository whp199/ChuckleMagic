import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-counter-anthems.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture.cards)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const empty={library:Array(15).fill('Forest')},scenario={...base,phase:'main1',player:{...empty,battlefield:['Elvish Mystic','Mirror Entity',...Array(5).fill('Forest')],hand:['Banner of Kinship']},ai:empty,ai2:empty,ai3:empty};
const cdp=await connect(),read=()=>cdp.evaluate('return window.__chuckle.state;');
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,label);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(scenario)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');await cdp.evaluate("window.__chuckle.do.cast('Banner of Kinship');");
 await progress("s.pendingAsEntersChoice?.kind==='creatureType'",'Banner type choice');assert.equal((await read()).playerBattlefield.some(c=>c.name==='Banner of Kinship'),false);
 const saved=await cdp.evaluate("return window.__chuckle.do.capture('Banner before entry counters');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);
 await cdp.evaluate("const b=[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='Elf');if(!b)throw Error('No Elf choice');b.click();");await cdp.evaluate("const b=[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Resolve (1 / 1)'));if(!b||b.disabled)throw Error('Cannot confirm type');b.click();");await progress("s.playerBattlefield.some(c=>c.name==='Banner of Kinship')&&!p",'Banner entry');let s=await read();const banner=s.playerBattlefield.find(c=>c.name==='Banner of Kinship');assert.equal(banner.chosenType,'Elf');assert.equal(banner.counters.fellowship,2);
 const final=await cdp.evaluate("return window.__chuckle.do.capture('Banner with fellowship counters');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(final)});`)).ok,true);s=await read();assert.equal(s.playerBattlefield.find(c=>c.name==='Banner of Kinship').counters.fellowship,2);
 console.log('PASS: Banner waits outside the battlefield for the restored type choice, counts Elf plus changeling, and preserves its two fellowship counters.');
}catch(e){console.error(await cdp.evaluate('return {prompt:window.__chuckle?.do?.prompt(),tail:window.__chuckle?.state?.logHistory?.slice(-12)};'));throw e;}finally{cdp.close();}
