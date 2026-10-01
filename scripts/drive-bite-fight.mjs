// scripts/drive-bite-fight.mjs — the bite and the fight trigger (EDHREC
// cluster 125) through the REAL table. (1) The human casts Rabid Bite,
// clicking their Craw Wurm and then an engine seat's Grizzly Bears: the Bears
// die, the Wurm is untouched. (2) The human's Kogla, the Titan Ape enters; its
// fight trigger asks for a target, the human clicks the engine seat's Grizzly
// Bears and Kogla fights it. (3) An engine seat casts Ram Through with its
// trampling Colossal Dreadmaw at the human's Grizzly Bears: 2 to the Bears,
// the rest to the human.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/bite-fight.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-bite-fight')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(extra)=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra})});`);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
const forests=n=>Array.from({length:n},()=>'Forest');
const resolveAll=(label,timeout=30000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p)return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`,timeout,label);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Rabid Bite.
 await load({player:{...base.player,battlefield:['Craw Wurm',...forests(2)],hand:['Rabid Bite']},ai2:{...base.ai2,battlefield:['Grizzly Bears']}});
 await cdp.evaluate("window.__chuckle.do.cast('Rabid Bite');");
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='targeting';",8000,'the first target');
 await cdp.evaluate("window.__chuckle.do.target('Craw Wurm','player');");
 await cdp.until("const p=window.__chuckle.do.prompt();return p?.kind==='targeting';",8000,'the second target');
 await cdp.evaluate("window.__chuckle.do.target('Grizzly Bears','ai2');");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Rabid Bite');",8000,'Rabid Bite on the stack');
 await resolveAll('Rabid Bite resolves');
 let s=await raw();
 assert.ok(!s.ai2Battlefield.some(c=>c.name==='Grizzly Bears'),'the Bears died');
 assert.equal(s.playerBattlefield.find(c=>c.name==='Craw Wurm').damageMarked||0,0,'the Wurm took nothing');
 assert.ok(s.logHistory.some(l=>/"Craw Wurm" deals 6 damage to "Grizzly Bears"/.test(l)));
 noFallback(s);
 console.log('PASS: Rabid Bite — the human clicks the Wurm then the Bears; the Bears die, the Wurm takes nothing.');

 // 2. Kogla's fight trigger.
 await load({player:{...base.player,battlefield:forests(6),hand:['Kogla, the Titan Ape']},ai2:{...base.ai2,battlefield:['Grizzly Bears']}});
 await cdp.evaluate("window.__chuckle.do.cast('Kogla, the Titan Ape');");
 await cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(p?.kind==='targeting')return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'the fight asks for a target');
 await cdp.evaluate("window.__chuckle.do.target('Grizzly Bears','ai2');");
 await resolveAll('the fight resolves');
 s=await raw();
 assert.ok(!s.ai2Battlefield.some(c=>c.name==='Grizzly Bears'),'the Bears died');
 assert.equal(s.playerBattlefield.find(c=>c.name==='Kogla, the Titan Ape').damageMarked,2,'Kogla took 2');
 noFallback(s);
 console.log("PASS: Kogla — its entry fight asks for a target; the human clicks the Bears and Kogla fights them.");

 // 3. An engine seat's Ram Through with a trampler.
 await load({activePlayer:'ai',priority:'ai',player:{...base.player,battlefield:['Grizzly Bears'],hand:[]},
  ai:{...base.ai,battlefield:['Colossal Dreadmaw',...forests(2)],hand:['Ram Through']}});
 await cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.logHistory.some(l=>/tramples over/.test(l))&&!s.stack.length)return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`,60000,'Ram Through resolves');
 s=await raw();
 assert.ok(!s.playerBattlefield.some(c=>c.name==='Grizzly Bears'),'the Bears died');
 assert.equal(s.playerLife,36,'4 trampled over to the human');
 noFallback(s);
 console.log('PASS: Ram Through — the engine seat bites the Bears with its trampling Dreadmaw; 2 to the Bears, 4 to the human.');
}finally{cdp.close();}
