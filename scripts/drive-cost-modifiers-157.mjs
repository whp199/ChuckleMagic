// scripts/drive-cost-modifiers-157.mjs — EDHREC cluster 157 (cost modifiers)
// through the REAL table.
// (1) An opponent's God-Pharaoh's Statue taxes the human's Grizzly Bears by
//     {2}: with three Forests it cannot be cast; with four it is, and all four
//     are tapped for it.
// (2) Training Grounds: Ulvenwald Tracker's "{1}{G}, {T}: fight" costs {G},
//     paid with the human's only Forest.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/cost-modifiers-157.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-cost-modifiers-157')])
 storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget&&s.stack.length)window.__chuckle.do.pass();return false;`,timeout,label);
const many=(name,n)=>Array(n).fill(name);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');

 // 1. God-Pharaoh's Statue: three Forests are not enough; four are.
 await load({battlefield:many('Forest',3),hand:['Grizzly Bears']},{ai:{...base.ai,battlefield:["God-Pharaoh's Statue"]}});
 await cdp.evaluate("window.__chuckle.do.cast('Grizzly Bears');");
 await sleep(600);
 let s=await raw();
 assert.ok(s.playerHand.some(c=>c.name==='Grizzly Bears')&&!s.stack.length,'three Forests cannot pay {3}{G}');
 await cdp.evaluate("const b=[...document.querySelectorAll('button')].find(b=>/^Cancel$/i.test(b.textContent.trim()));if(b)b.click();");
 await load({battlefield:many('Forest',4),hand:['Grizzly Bears']},{ai:{...base.ai,battlefield:["God-Pharaoh's Statue"]}});
 await cdp.evaluate("window.__chuckle.do.cast('Grizzly Bears');");
 await progress("!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Grizzly Bears')",'the Bears resolve');
 s=await raw();
 assert.equal(s.playerBattlefield.filter(c=>c.name==='Forest'&&c.tapped).length,4,'all four Forests paid');
 noFallback(s);
 console.log("PASS: God-Pharaoh's Statue — the Bears cost {3}{G}: three Forests could not cast them, four did.");

 // 2. Training Grounds: the Tracker's fight for {G}.
 await load({battlefield:['Ulvenwald Tracker','Training Grounds','Forest','Grizzly Bears']},{ai:{...base.ai,battlefield:['Llanowar Elves']}});
 await cdp.evaluate("window.__chuckle.do.activate('Ulvenwald Tracker');");
 await progress("p?.kind==='targeting'||!!window.__chuckleFlags?.targeting||s.stack.length>0",'the fight targets');
 s=await raw();
 if(!s.stack.length){
  await cdp.evaluate("window.__chuckle.do.target('Grizzly Bears','player');");
  await sleep(300);
  await cdp.evaluate("window.__chuckle.do.target('Llanowar Elves','ai');");
 }
 await progress("!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Llanowar Elves')",'the fight resolves',30000);
 s=await raw();
 assert.ok(s.playerBattlefield.find(c=>c.name==='Forest').tapped,'the Forest paid {G}');
 assert.ok(s.aiGraveyard.some(c=>c.name==='Llanowar Elves'));
 noFallback(s);
 console.log("PASS: Training Grounds — Ulvenwald Tracker's {1}{G} fight cost {G}; the Bears killed the Elves.");
}finally{await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(()=>{});cdp.close();await sleep(10);}
