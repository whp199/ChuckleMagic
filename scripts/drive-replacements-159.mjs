// scripts/drive-replacements-159.mjs — EDHREC cluster 159 (counter, token and
// entry-counter replacements) through the REAL table.
// (1) Chatterfang: the human casts Raise the Alarm — two Soldiers and two
//     Squirrels.
// (2) Renata and Winding Constrictor: the human casts Grizzly Bears — Renata's
//     entry counter, one more from the Constrictor: two +1/+1 counters.
// (3) Vorinclex (ai's): the human casts Liliana of the Veil — her three
//     starting loyalty is halved to one.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/replacements-159.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-replacements-159')])
 storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget&&s.stack.length)window.__chuckle.do.pass();return false;`,timeout,label);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');

 // 1. Chatterfang.
 await load({battlefield:['Chatterfang, Squirrel General','Plains','Plains'],hand:['Raise the Alarm'],life:40});
 await cdp.evaluate("window.__chuckle.do.cast('Raise the Alarm');");
 await progress("!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Raise the Alarm')",'Raise the Alarm resolves',30000);
 let s=await raw();
 const tokens=s.playerBattlefield.filter(c=>c.isToken).map(c=>c.name).sort();
 assert.deepEqual(tokens,['Soldier Token','Soldier Token','Squirrel Token','Squirrel Token'],'two Soldiers and two Squirrels');
 noFallback(s);
 console.log(`PASS: Chatterfang — Raise the Alarm made ${tokens.join(', ')}.`);

 // 2. Renata and Winding Constrictor.
 await load({battlefield:['Renata, Called to the Hunt','Winding Constrictor','Forest','Forest'],hand:['Grizzly Bears'],life:40});
 await cdp.evaluate("window.__chuckle.do.cast('Grizzly Bears');");
 await progress("!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Grizzly Bears')",'the Bears resolve',30000);
 s=await raw();
 const bears=s.playerBattlefield.find(c=>c.name==='Grizzly Bears');
 assert.equal(bears.counters?.['+1/+1'],2,'Renata\'s counter and the Constrictor\'s one more');
 noFallback(s);
 console.log(`PASS: Renata + Winding Constrictor — the Bears entered with ${bears.counters['+1/+1']} +1/+1 counters.`);

 // 3. Vorinclex halves the human's Liliana.
 await load({battlefield:['Swamp','Swamp','Swamp'],hand:['Liliana of the Veil'],life:40},{ai:{...base.ai,battlefield:['Vorinclex, Monstrous Raider'],life:40}});
 await cdp.evaluate("window.__chuckle.do.cast('Liliana of the Veil');");
 await progress("!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Liliana of the Veil')",'Liliana resolves',30000);
 s=await raw();
 const lili=s.playerBattlefield.find(c=>c.name==='Liliana of the Veil');
 assert.equal(lili.counters?.loyalty,1,'three starting loyalty, halved and rounded down');
 assert.ok(s.logHistory.some(l=>/Vorinclex/.test(l)),'the log names Vorinclex');
 noFallback(s);
 console.log(`PASS: Vorinclex — the human's Liliana of the Veil entered with ${lili.counters.loyalty} loyalty.`);
}finally{await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(()=>{});cdp.close();await sleep(10);}
