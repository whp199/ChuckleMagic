// scripts/drive-prevention.mjs — the prevention family (EDHREC cluster 118)
// through the REAL table and its combat controls. (1) An engine seat's Shivan
// Dragon attacks the human, who blocks with Fog Bank and confirms: Fog Bank
// prevents the combat damage dealt to it and by it. (2) A Dragon attacks the
// human, who blocks with nothing and, in the response window after blocks,
// casts Riot Control: a life per opposing creature, and the Dragon's damage to
// the human is prevented.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/prevention.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-prevention')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(extra)=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,timeout,label);
// In combat the human holds priority with an empty stack too: pass until the damage step is done.
const toDamage=()=>cdp.until("const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.combatDamageComplete)return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;",25000,'combat damage');
const confirmBlocks=async()=>{
 await cdp.until("return [...document.querySelectorAll('button')].some(b=>b.innerText==='Confirm Blocks'&&!b.disabled);",5000,'Confirm Blocks');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>b.innerText==='Confirm Blocks').click();");
};
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Fog Bank blocks the Dragon.
 await load({player:{...base.player,battlefield:['Fog Bank']},ai:{...base.ai,battlefield:[{name:'Shivan Dragon',attacking:'player',tapped:true}]}});
 await cdp.evaluate("window.__chuckle.do.block('Fog Bank','Shivan Dragon');");
 await confirmBlocks();
 await toDamage();
 let s=await raw();
 assert.equal(s.playerBattlefield.find(c=>c.name==='Fog Bank')?.damageMarked||0,0,'Fog Bank took no damage');
 assert.equal(s.aiBattlefield.find(c=>c.name==='Shivan Dragon')?.damageMarked||0,0,'the Dragon took none either');
 assert.equal(s.playerLife,40);
 assert.ok(s.logHistory.some(l=>/\[Replacement\] "Fog Bank": 5 damage becomes 0/.test(l)),'the prevention is logged');
 noFallback(s);
 console.log('PASS: Fog Bank — blocked by the human, it prevents the combat damage dealt to it and by it.');

 // 2. Riot Control after blocks.
 await load({player:{...base.player,battlefield:['Plains','Plains','Plains'],hand:['Riot Control']},ai:{...base.ai,battlefield:[{name:'Shivan Dragon',attacking:'player',tapped:true},'Grizzly Bears']},ai2:{...base.ai2,battlefield:['Grizzly Bears']}});
 await confirmBlocks();
 await progress("s.blocksDeclaredBy?.player&&s.priorityPlayer==='player'&&!s.combatDamageComplete",'the response window after blocks');
 await cdp.evaluate("window.__chuckle.do.cast('Riot Control');");
 await progress('(s.combatPreventionEffects||[]).length>0&&!s.stack.length','Riot Control resolves');
 s=await raw();
 assert.equal(s.playerLife,43,'three opposing creatures, three life');
 await toDamage();
 s=await raw();
 assert.equal(s.playerLife,43,'the Dragon\'s damage to the human is prevented');
 noFallback(s);
 console.log('PASS: Riot Control — cast after blocks, it gains a life per opposing creature and prevents the damage to its caster.');
}finally{cdp.close();}
