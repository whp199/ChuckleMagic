import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-life-ward.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture.cards)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const empty={library:Array(20).fill('Forest')},scenario={...base,phase:'main1',player:{...empty,hand:['Terminate'],mana:{B:1,R:1}},ai:empty,ai2:empty,ai3:{...empty,battlefield:['Hexing Squelcher','Grizzly Bears']}};
const cdp=await connect(),read=()=>cdp.evaluate('return window.__chuckle.state;');
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,label);
const choose=async label=>{
 await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(!b)throw Error('Missing ward choice');b.click();`);
 await cdp.evaluate("const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Resolve (1 / 1)');if(!b||b.disabled)throw Error('Cannot confirm ward');b.click();");
};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(scenario)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await cdp.evaluate("window.__chuckle.do.cast('Terminate');");await progress("p?.kind==='targeting'",'removal target');await cdp.evaluate("window.__chuckle.do.target('Grizzly Bears','ai3');");
 await progress("s.pendingResolutionChoice?.resumeKey==='wardPayment'",'granted life ward');let s=await read();assert.equal(s.playerLife,40);assert.equal(s.playerManaPool.R,0);assert.equal(s.playerManaPool.B,0);
 const saved=await cdp.evaluate("return window.__chuckle.do.capture('Life ward choice');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);
 await choose('Pay 2 life');await progress('!s.stack.length&&!p','ward and removal');s=await read();assert.equal(s.playerLife,38);assert.equal(s.ai3Graveyard.some(c=>c.name==='Grizzly Bears'),true);assert.equal(s.ai3Battlefield.some(c=>c.name==='Hexing Squelcher'),true);
 console.log('PASS: Targeting another creature triggers granted life ward; capture preserves the payment choice, and paying two life lets the paid spell resolve.');
 assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);await choose('Do not pay');await progress('!s.stack.length&&!p','ward declined');s=await read();assert.equal(s.playerLife,40);assert.equal(s.ai3Battlefield.some(c=>c.name==='Grizzly Bears'),true);assert.equal(s.playerGraveyard.some(c=>c.name==='Terminate'),true);
 console.log('PASS: Declining life ward counters the original spell while preserving life and the targeted creature.');
}catch(e){console.error(await cdp.evaluate('return {prompt:window.__chuckle?.do?.prompt(),tail:window.__chuckle?.state?.logHistory?.slice(-12)};'));throw e;}finally{cdp.close();}
