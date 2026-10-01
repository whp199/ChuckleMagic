// scripts/drive-toxic.mjs — toxic and the poison family (EDHREC cluster 123)
// through the REAL table. (1) The human attacks with Blightbelly Rat (toxic 1)
// through the Confirm Attackers control; unblocked, the defending player takes
// 2 damage AND gets a poison counter, and the nameplate shows it. (2) The
// human casts Infectious Inquiry: they draw two and lose 2 life, and each
// opponent gets a poison counter. (3) The human casts Vraska's Fall: each
// opponent sacrifices a creature or planeswalker of their choice (the engine
// seats by policy) and gets a poison counter.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/toxic.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-toxic')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(extra)=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra})});`);
const poison=(s,seat)=>s.playerCounters?.[seat]?.poison||0;
const runUntil=(condition,label,timeout=30000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;
 if(!p&&s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,timeout,label);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
const swamps=n=>Array.from({length:n},()=>'Swamp');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Blightbelly Rat attacks, unblocked.
 await load({player:{...base.player,battlefield:['Blightbelly Rat']}});
 await cdp.evaluate("window.__chuckle.do.mark('Blightbelly Rat','ai');");
 await cdp.until("return !!document.getElementById('btn-confirm-attackers');",8000,'Confirm Attackers');
 await cdp.evaluate("document.getElementById('btn-confirm-attackers').click();");
 await cdp.until("return window.__chuckle.state.playerBattlefield.some(c=>c.attacking);",8000,'the declaration');
 await cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.combatDamageComplete)return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`,30000,'combat damage');
 let s=await raw();
 assert.equal(s.aiLife,38,'the damage is dealt');
 assert.equal(poison(s,'ai'),1,'and the poison beside it');
 assert.ok(s.logHistory.some(l=>/AI gets 1 poison counter\(s\) from toxic \("Blightbelly Rat" 1; 1 total\)/.test(l)),'the log names the toxic');
 const plate=await cdp.evaluate("return document.body.innerText;");
 assert.match(plate,/1 poison/i,'the table shows the poison');
 noFallback(s);
 console.log('PASS: Blightbelly Rat — 2 damage and 1 poison counter to the defending player, shown on the table.');

 // 2. Infectious Inquiry.
 await load({phase:'main1',player:{...base.player,battlefield:swamps(3),hand:['Infectious Inquiry']}});
 await cdp.evaluate("window.__chuckle.do.cast('Infectious Inquiry');");
 await runUntil("s.logHistory.some(l=>/resolves|Stack Resolve/.test(l))&&!s.stack.length&&['ai','ai2','ai3'].every(x=>(s.playerCounters?.[x]?.poison||0)===1)",'Infectious Inquiry resolves');
 s=await raw();
 assert.equal(s.playerLife,38,'you lose 2 life');
 assert.equal(s.playerHand.length,2,'you draw two');
 assert.equal(poison(s,'player'),0);
 noFallback(s);
 console.log('PASS: Infectious Inquiry — the human draws two and loses 2; each opponent gets a poison counter.');

 // 3. Vraska's Fall.
 await load({phase:'main1',player:{...base.player,battlefield:swamps(3),hand:["Vraska's Fall"]},
  ai:{...base.ai,battlefield:['Grizzly Bears']},ai2:{...base.ai2,battlefield:['Serra Angel','Grizzly Bears']},ai3:{...base.ai3}});
 await cdp.evaluate("window.__chuckle.do.cast(\"Vraska's Fall\");");
 await runUntil("!s.stack.length&&['ai','ai2','ai3'].every(x=>(s.playerCounters?.[x]?.poison||0)===1)",'Vraska\'s Fall resolves');
 s=await raw();
 assert.equal(s.aiBattlefield.length,0,'the AI sacrificed its creature');
 assert.equal(s.ai2Battlefield.length,1,'AI2 sacrificed one of two');
 assert.equal(s.ai2Battlefield[0].name,'Serra Angel','and kept the better one');
 assert.ok(s.logHistory.some(l=>/AI3 controls 0 creature or planeswalker\(s\) — nothing is sacrificed\./.test(l)),'AI3 had nothing to give');
 noFallback(s);
 console.log('PASS: Vraska\'s Fall — each opponent sacrifices a creature or planeswalker of their choice and gets a poison counter.');
}finally{cdp.close();}
