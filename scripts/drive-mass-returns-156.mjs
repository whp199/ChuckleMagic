// scripts/drive-mass-returns-156.mjs — EDHREC cluster 156 (mass returns and
// qualified wipes) through the REAL table.
// (1) Damning Verdict: the human's creature with a +1/+1 counter survives;
//     every creature without one is destroyed.
// (2) Brilliant Restoration: every artifact and enchantment card in the
//     human's graveyard returns; the creature card stays.
// (3) Nevinyrral's Disk: artifacts, creatures and enchantments destroyed —
//     the Disk itself too — the lands spared.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/mass-returns-156.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-mass-returns-156')])
 storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget&&s.stack.length)window.__chuckle.do.pass();return false;`,timeout,label);
const many=(name,n)=>Array(n).fill(name);
const names=cards=>(cards||[]).map(c=>c.name).sort();
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');

 // 1. Damning Verdict.
 await load({battlefield:[...many('Plains',7),{name:'Grizzly Bears',counters:{'+1/+1':1}},'Serra Angel'],hand:['Damning Verdict']},
  {ai:{...base.ai,battlefield:['Colossal Dreadmaw']}});
 await cdp.evaluate("window.__chuckle.do.cast('Damning Verdict');");
 await progress("!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Damning Verdict')",'Damning Verdict resolves');
 let s=await raw();
 assert.ok(s.playerBattlefield.some(c=>c.name==='Grizzly Bears'),'the Bears with a counter survive');
 assert.ok(!s.playerBattlefield.some(c=>c.name==='Serra Angel'),'the Angel is destroyed');
 assert.deepEqual(names(s.aiBattlefield),[]);
 noFallback(s);
 console.log('PASS: Damning Verdict — the Bears with a +1/+1 counter survived; the Angel and the Dreadmaw were destroyed.');

 // 2. Brilliant Restoration.
 await load({battlefield:many('Plains',7),hand:['Brilliant Restoration'],graveyard:['Sol Ring','Rhystic Study','Grizzly Bears','Mox Amber']});
 await cdp.evaluate("window.__chuckle.do.cast('Brilliant Restoration');");
 await progress("!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Brilliant Restoration')",'Brilliant Restoration resolves');
 s=await raw();
 assert.deepEqual(names(s.playerBattlefield.filter(c=>c.name!=='Plains')),['Mox Amber','Rhystic Study','Sol Ring']);
 assert.deepEqual(names(s.playerGraveyard),['Brilliant Restoration','Grizzly Bears']);
 noFallback(s);
 console.log('PASS: Brilliant Restoration — Sol Ring, Mox Amber and Rhystic Study returned; the Bears stayed in the graveyard.');

 // 3. Nevinyrral's Disk.
 await load({battlefield:["Nevinyrral's Disk",'Plains','Grizzly Bears','Rhystic Study']},{ai:{...base.ai,battlefield:['Sol Ring','Colossal Dreadmaw','Mountain']}});
 await cdp.evaluate("window.__chuckle.do.activate(\"Nevinyrral's Disk\");");
 await progress("!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name===\"Nevinyrral's Disk\")",'the Disk resolves');
 s=await raw();
 assert.deepEqual(names(s.playerBattlefield),['Plains']);
 assert.deepEqual(names(s.aiBattlefield),['Mountain']);
 noFallback(s);
 console.log("PASS: Nevinyrral's Disk — every artifact, creature and enchantment destroyed, the Disk too; the lands stayed.");
}finally{await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(()=>{});cdp.close();await sleep(10);}
