// scripts/drive-spell-copies-163.mjs — EDHREC cluster 163 (spell and ability
// copies) through the REAL table.
// (1) Thousand-Year Storm: the human's first Divination is not copied; the
//     second is, once — six cards drawn in all.
// (2) Jin-Gitaxias (AI's): the human's Divination is countered.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/spell-copies-163.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-spell-copies-163')])
 storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget&&s.stack.length)window.__chuckle.do.pass();return false;`,timeout,label);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');

 // 1. Thousand-Year Storm.
 await load({battlefield:['Thousand-Year Storm','Island','Island','Island','Island','Island','Island'],hand:['Divination','Divination'],library:Array(12).fill('Island'),life:40});
 await cdp.evaluate("window.__chuckle.do.cast('Divination');");
 await progress("!s.stack.length&&!p&&s.playerGraveyard.filter(c=>c.name==='Divination').length===1",'the first Divination resolves',30000);
 let s=await raw();
 assert.equal(s.playerHand.filter(c=>c.name!=='Divination').length,2,'two cards from the first');
 await cdp.evaluate("window.__chuckle.do.cast('Divination');");
 await progress("!s.stack.length&&!p&&s.playerGraveyard.filter(c=>c.name==='Divination').length===2",'the second Divination and its copy resolve',30000);
 s=await raw();
 assert.ok(s.logHistory.some(l=>/\[Copy\].*Divination/.test(l)),'the second was copied');
 assert.equal(s.playerHand.length,6,'two, then two and two from the copy');
 noFallback(s);
 console.log(`PASS: Thousand-Year Storm — the second Divination was copied once; the human holds ${s.playerHand.length} cards.`);

 // 2. Jin-Gitaxias counters the human's sorcery.
 await load({battlefield:['Island','Island','Island'],hand:['Divination'],library:Array(12).fill('Island'),life:40},{ai:{...base.ai,battlefield:['Jin-Gitaxias, Progress Tyrant'],life:40}});
 await cdp.evaluate("window.__chuckle.do.cast('Divination');");
 await progress("!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Divination')",'Divination leaves the stack',30000);
 s=await raw();
 assert.equal(s.playerHand.length,0,'countered: nothing drawn');
 assert.ok(s.logHistory.some(l=>/Jin-Gitaxias/.test(l)),'the log names Jin-Gitaxias');
 noFallback(s);
 console.log('PASS: Jin-Gitaxias — the human\'s Divination was countered.');
}finally{await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(()=>{});cdp.close();await sleep(10);}
