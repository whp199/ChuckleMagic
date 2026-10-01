// scripts/drive-ward-costs.mjs — ward paid other than with mana (EDHREC
// cluster 126) through the REAL table. (1) The human bolts an engine seat's
// Valgavoth, Terror Eater; its ward asks for three nonland permanents, the
// human clicks three in the picker and confirms, and the Bolt resolves. (2)
// The human bolts Vein Ripper and confirms the picker with nothing chosen: the
// Bolt is countered. (3) With the human's Nowhere to Run on the battlefield,
// bolting Vein Ripper triggers no ward at all.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/ward-costs.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-ward-costs')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(extra)=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra})});`);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
const bolt=async(name,side)=>{
 await cdp.evaluate("window.__chuckle.do.cast('Lightning Bolt');");
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='targeting'||window.__chuckle.do.prompt()?.kind==='zoneTarget';",8000,'the Bolt target');
 const p=await cdp.evaluate('return window.__chuckle.do.prompt();');
 if(p.kind==='zoneTarget')await cdp.evaluate(`window.__chuckle.do.zoneTarget(${JSON.stringify(name)},${JSON.stringify(side)});`);
 else await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(name)},${JSON.stringify(side)});`);
};
const untilPicker=()=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(p?.kind==='resolutionChoice'&&p.resumeKey==='wardPick')return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'the ward picker');
const settle=(label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p)return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,label);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Valgavoth's ward, paid.
 await load({player:{...base.player,battlefield:['Mountain','Grizzly Bears','Llanowar Elves','Sol Ring','Shivan Dragon'],hand:['Lightning Bolt']},ai2:{...base.ai2,battlefield:['Valgavoth, Terror Eater']}});
 await bolt('Valgavoth, Terror Eater','ai2');
 await untilPicker();
 const text=await cdp.evaluate("return document.body.innerText;");
 assert.match(text,/Ward — sacrifice 3 nonland permanents to keep "Lightning Bolt" on the stack/i,'the picker says what the ward costs');
 let s=await raw();
 const pick=s.playerBattlefield.filter(c=>['Grizzly Bears','Llanowar Elves','Sol Ring'].includes(c.name)).map(c=>c.instanceId);
 for(const id of pick)await cdp.evaluate(`document.getElementById(${JSON.stringify('cost-pick-'+id)}).click();`);
 await cdp.until("return !document.getElementById('btn-cost-confirm')?.disabled;",5000,'three picked');
 await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
 await settle('the Bolt resolves');
 s=await raw();
 assert.deepEqual(s.playerBattlefield.map(c=>c.name).sort(),['Mountain','Shivan Dragon'],'three nonland permanents sacrificed');
 assert.equal(s.ai2Battlefield.find(c=>c.name==='Valgavoth, Terror Eater').damageMarked,3,'the Bolt hit Valgavoth');
 noFallback(s);
 console.log("PASS: Valgavoth's ward — the human picks three nonland permanents in the picker; the Bolt resolves.");

 // 2. Vein Ripper's ward, declined.
 await load({player:{...base.player,battlefield:['Mountain','Grizzly Bears'],hand:['Lightning Bolt']},ai2:{...base.ai2,battlefield:['Vein Ripper']}});
 await bolt('Vein Ripper','ai2');
 await untilPicker();
 await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
 await settle('the Bolt is countered');
 s=await raw();
 assert.ok(s.playerBattlefield.some(c=>c.name==='Grizzly Bears'),'nothing was sacrificed');
 assert.equal(s.ai2Battlefield.find(c=>c.name==='Vein Ripper').damageMarked||0,0,'the Bolt was countered');
 assert.ok(s.logHistory.some(l=>/\[Ward\] PLAYER does not pay sacrifice 1 creature for "Lightning Bolt"/.test(l)));
 noFallback(s);
 console.log("PASS: Vein Ripper's ward — confirmed with nothing picked, the Bolt is countered.");

 // 3. Nowhere to Run.
 await load({player:{...base.player,battlefield:['Mountain','Nowhere to Run'],hand:['Lightning Bolt']},ai2:{...base.ai2,battlefield:['Vein Ripper']}});
 await bolt('Vein Ripper','ai2');
 await settle('the Bolt resolves');
 s=await raw();
 assert.ok(!s.logHistory.some(l=>/\[Ward\]/.test(l)),'no ward triggered');
 assert.equal(s.ai2Battlefield.find(c=>c.name==='Vein Ripper').damageMarked,3,'the Bolt hit');
 noFallback(s);
 console.log('PASS: Nowhere to Run — Vein Ripper\'s ward does not trigger; the Bolt resolves.');
}finally{cdp.close();}
