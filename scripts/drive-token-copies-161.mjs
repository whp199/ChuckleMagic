// scripts/drive-token-copies-161.mjs — EDHREC cluster 161 (token copies)
// through the REAL table.
// (1) The Scarab God: the human exiles AI's Llanowar Elves from its graveyard
//     and gets a 4/4 black Zombie copy of it.
// (2) Homunculus Horde: the human's Divination is their second card drawn
//     this turn — the Horde copies itself.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/token-copies-161.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-token-copies-161')])
 storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget&&s.stack.length)window.__chuckle.do.pass();return false;`,timeout,label);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');

 // 1. The Scarab God copies a graveyard creature.
 await load({battlefield:['The Scarab God','Island','Island','Swamp','Swamp'],life:40},{ai:{...base.ai,graveyard:['Llanowar Elves'],life:40}});
 await cdp.evaluate("window.__chuckle.do.activate('The Scarab God');");
 await progress("p?.kind==='zoneTarget'||p?.kind==='targeting'||!!window.__chuckleFlags?.targeting",'the graveyard target');
 const p=await cdp.evaluate('return window.__chuckle.do.prompt();');
 if(p?.kind==='zoneTarget')await cdp.evaluate("window.__chuckle.do.zoneTarget('Llanowar Elves');");else await cdp.evaluate("window.__chuckle.do.target('Llanowar Elves','ai');");
 await progress("!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken)",'the copy is made',30000);
 let s=await raw();
 const zombie=s.playerBattlefield.find(c=>c.isToken);
 assert.equal(zombie.name,'Llanowar Elves');
 assert.equal(zombie.typeLine,'Token Creature — Zombie');
 assert.deepEqual([Number(zombie.power),Number(zombie.toughness)],[4,4]);
 assert.ok(s.aiExile.some(c=>c.name==='Llanowar Elves'),'the card was exiled');
 noFallback(s);
 console.log(`PASS: The Scarab God — "${zombie.name}" is a ${zombie.power}/${zombie.toughness} ${zombie.typeLine}.`);

 // 2. Homunculus Horde on the second draw.
 await load({battlefield:['Homunculus Horde','Island','Island','Island'],hand:['Divination'],life:40});
 await cdp.evaluate("window.__chuckle.do.cast('Divination');");
 await progress("!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Divination')&&s.playerBattlefield.filter(c=>c.name==='Homunculus Horde').length>=2",'the Horde copies itself',30000);
 s=await raw();
 assert.equal(s.playerBattlefield.filter(c=>c.name==='Homunculus Horde'&&c.isToken).length,1,'one token copy');
 noFallback(s);
 console.log(`PASS: Homunculus Horde — the second card drawn made ${s.playerBattlefield.filter(c=>c.name==='Homunculus Horde').length} Hordes.`);
}finally{await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(()=>{});cdp.close();await sleep(10);}
