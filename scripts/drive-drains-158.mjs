// scripts/drive-drains-158.mjs — EDHREC cluster 158 (drains and compound
// riders) through the REAL table.
// (1) Midnight Reaper: the human Murders their own Bears — Reaper deals
//     1 damage to the human and they draw a card.
// (2) Kambal, Consul of Allocation (ai2's): the human casts Lightning Bolt —
//     the human loses 2 life, ai2 gains 2.
// (3) Sword of Fire and Ice: the human's equipped Bears connect with AI; the
//     human aims the 2 damage at AI's face and draws a card.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/drains-158.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-drains-158')])
 storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget&&s.stack.length)window.__chuckle.do.pass();return false;`,timeout,label);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');

 // 1. Midnight Reaper.
 await load({battlefield:['Midnight Reaper','Grizzly Bears','Swamp','Swamp','Swamp'],hand:['Murder'],library:['Island','Opt','Island'],life:40});
 await cdp.evaluate("window.__chuckle.do.cast('Murder');");
 await progress("p?.kind==='targeting'||!!window.__chuckleFlags?.targeting",'the Murder target');
 await cdp.evaluate("window.__chuckle.do.target('Grizzly Bears','player');");
 await progress("!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Grizzly Bears')",'the Bears die and the Reaper triggers',30000);
 let s=await raw();
 assert.equal(s.playerLife,39,'Reaper dealt 1 to the human');
 assert.equal(s.playerHand.length,1,'and the human drew a card');
 noFallback(s);
 console.log('PASS: Midnight Reaper — the Bears died; the human took 1 and drew a card.');

 // 2. Kambal taxes the human's Lightning Bolt.
 await load({battlefield:['Mountain'],hand:['Lightning Bolt'],life:40},{ai2:{...base.ai2,battlefield:['Kambal, Consul of Allocation'],life:40}});
 await cdp.evaluate("window.__chuckle.do.cast('Lightning Bolt');");
 await progress("p?.kind==='zoneTarget'||p?.kind==='targeting'||!!window.__chuckleFlags?.targeting",'the Bolt target');
 const p=await cdp.evaluate('return window.__chuckle.do.prompt();');
 if(p?.kind==='zoneTarget')await cdp.evaluate("window.__chuckle.do.zoneTarget('AI3');");else await cdp.evaluate("window.__chuckle.do.target('AI3','ai3');");
 await progress("!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Lightning Bolt')",'the Bolt and Kambal resolve',30000);
 s=await raw();
 assert.equal(s.playerLife,38,'the human lost 2 to Kambal');
 assert.equal(s.ai2Life,42,'Kambal\'s controller gained 2');
 noFallback(s);
 console.log(`PASS: Kambal — the human's Bolt cost them 2 life (38) and gave AI2 2 (42); AI3 at ${s.ai3Life}.`);

 // 3. Sword of Fire and Ice: combat damage, the human aims the 2 damage.
 await load({battlefield:[{name:'Grizzly Bears',summoningSickness:false},'Sword of Fire and Ice','Plains','Plains'],library:['Island','Opt'],life:40},
  {ai:{...base.ai,battlefield:['Mountain'],life:40}});
 s=await raw();
 const bears=s.playerBattlefield.find(c=>c.name==='Grizzly Bears').instanceId;
 await cdp.evaluate("window.__chuckle.do.activate('Sword of Fire and Ice');");
 await progress("p?.kind==='targeting'||!!window.__chuckleFlags?.targeting||s.stack.length>0",'the equip target');
 s=await raw();
 if(!s.stack.length)await cdp.evaluate("window.__chuckle.do.target('Grizzly Bears','player');");
 await progress(`!s.stack.length&&!p&&s.playerBattlefield.find(c=>c.name==='Sword of Fire and Ice')?.attachedTo===${JSON.stringify(bears)}`,'the Sword is equipped',30000);
 await cdp.evaluate('window.__chuckle.do.holdAi(false);');
 await cdp.until("const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.currentPhase==='declareAttackers'&&s.priorityPlayer==='player'&&!p)return true;if(s.priorityPlayer==='player'&&!p){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;",25000,'the attack step');
 await cdp.evaluate("window.__chuckle.do.attack('Grizzly Bears','ai');");
 await cdp.until("const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(p&&(p.kind==='zoneTarget'||p.kind==='targeting'))return true;if(s.aiLife<40&&!s.stack.length&&!p)return true;if(s.priorityPlayer==='player'&&!p){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;",60000,'the Sword trigger');
 const q=await cdp.evaluate('return window.__chuckle.do.prompt();');
 if(q?.kind==='zoneTarget')await cdp.evaluate("window.__chuckle.do.zoneTarget('AI');");
 else if(q?.kind==='targeting')await cdp.evaluate("window.__chuckle.do.target('AI','ai');");
 await cdp.until("const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p&&s.aiLife<=36)return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;",30000,'the Sword trigger resolves');
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');
 s=await raw();
 // 4 from the Bears (2/2 + the Sword's +2/+2) and 2 from the Sword.
 assert.equal(s.aiLife,34,'4 combat damage and the Sword\'s 2');
 assert.equal(s.playerHand.length,1,'the human drew a card');
 noFallback(s);
 console.log(`PASS: Sword of Fire and Ice — the Bears hit AI for 4, the Sword dealt 2 more to AI's face (AI at ${s.aiLife}) and the human drew.`);
}finally{await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(()=>{});cdp.close();await sleep(10);}
