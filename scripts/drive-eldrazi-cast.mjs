// scripts/drive-eldrazi-cast.mjs — the Eldrazi (EDHREC cluster 128) through
// the REAL table. (1) The human casts Ulamog, the Ceaseless Hunger: its cast
// trigger asks for two targets, the human clicks two opponents' permanents,
// and both are exiled before Ulamog resolves. (2) Kozilek, the Great
// Distortion's cast trigger draws the hand up to seven. (3) Hydroid Krasis cast
// for X=4 gains 2 life and draws 2 cards, and enters with four counters. (4)
// Ulamog, the Defiler's cast trigger asks for an opponent, exiles the top half
// of that library (rounded up), and Ulamog enters with +1/+1 counters equal to
// the greatest mana value among cards in exile.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/eldrazi-cast.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-eldrazi-cast')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(extra)=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra})});`);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
const settle=(label,until='true')=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p&&(${until}))return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`,25000,label);
const prompt=()=>cdp.evaluate('return window.__chuckle.do.prompt();');
const lib=n=>Array(n).fill('Island');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Ulamog, the Ceaseless Hunger.
 await load({player:{library:lib(6),hand:['Ulamog, the Ceaseless Hunger'],mana:{C:10}},ai2:{...base.ai2,battlefield:['Shivan Dragon']},ai3:{...base.ai3,battlefield:['Sol Ring']}});
 await cdp.evaluate("window.__chuckle.do.cast('Ulamog, the Ceaseless Hunger');");
 await cdp.until("const p=window.__chuckle.do.prompt();return p&&['targeting','zoneTarget'].includes(p.kind);",10000,'the cast trigger asks for its targets');
 assert.deepEqual((await prompt()).candidates.sort(),['Shivan Dragon','Sol Ring'],'any two permanents are offered');
 await cdp.evaluate("window.__chuckle.do.zoneTargets('Shivan Dragon','Sol Ring');");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card?.isTrigger&&i.targetCardIds?.length===2);",10000,'the trigger on the stack with two targets');
 await settle('Ulamog and its trigger resolve',"s.playerBattlefield.some(c=>c.name==='Ulamog, the Ceaseless Hunger')");
 let s=await raw();
 assert.deepEqual(s.ai2Exile.map(c=>c.name),['Shivan Dragon']);
 assert.deepEqual(s.ai3Exile.map(c=>c.name),['Sol Ring']);
 noFallback(s);
 console.log('PASS: Ulamog, the Ceaseless Hunger — its cast trigger takes the two targets picked in its target session and exiles both before Ulamog resolves.');

 // 2. Kozilek, the Great Distortion.
 await load({player:{library:lib(12),hand:['Kozilek, the Great Distortion','Island'],mana:{C:10}}});
 await cdp.evaluate("window.__chuckle.do.cast('Kozilek, the Great Distortion');");
 await cdp.until("return window.__chuckle.state.stack.length>0;",10000,'Kozilek cast');
 await settle('Kozilek resolves',"s.playerBattlefield.some(c=>c.name==='Kozilek, the Great Distortion')");
 s=await raw();
 assert.equal(s.playerHand.length,7,'the hand drew up to seven');
 noFallback(s);
 console.log('PASS: Kozilek, the Great Distortion — the cast trigger draws the hand up to seven.');

 // 3. Hydroid Krasis for X=4.
 await load({player:{library:lib(8),hand:['Hydroid Krasis'],mana:{G:1,U:1,C:4}}});
 await cdp.evaluate("window.__chuckle.do.cast('Hydroid Krasis');");
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='manaPayment';",10000,'the payment, where X is chosen');
 await cdp.evaluate("window.__chuckle.do.payX(4);");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card?.name==='Hydroid Krasis');",10000,'Krasis on the stack');
 await settle('Krasis resolves',"s.playerBattlefield.some(c=>c.name==='Hydroid Krasis')");
 s=await raw();
 assert.equal(s.playerLife,42,'gained half X');
 assert.equal(s.playerHand.length,2,'drew half X');
 assert.equal(s.playerBattlefield.find(c=>c.name==='Hydroid Krasis').counters['+1/+1'],4);
 noFallback(s);
 console.log('PASS: Hydroid Krasis — cast for X=4, the trigger gains 2 life and draws 2; it enters with four counters.');

 // 4. Ulamog, the Defiler.
 await load({player:{library:lib(6),hand:['Ulamog, the Defiler'],mana:{C:10}},ai2:{...base.ai2,library:lib(9)},ai:{...base.ai,exile:['Shivan Dragon']}});
 await cdp.evaluate("window.__chuckle.do.cast('Ulamog, the Defiler');");
 await cdp.until("const p=window.__chuckle.do.prompt();return !!p;",10000,'the opponent question');
 const p=await prompt();
 if(p.kind==='choosePlayer')await cdp.evaluate("window.__chuckle.do.choosePlayer('ai2');");
 else if(p.kind==='zoneTarget'){
  assert.ok(!p.candidates.includes('PLAYER'),'only opponents are offered');
  await cdp.evaluate("window.__chuckle.do.zoneTarget('AI2','ai2');");
 }
 else await cdp.evaluate("window.__chuckle.do.target('ai2','ai2');");
 await settle('Ulamog resolves',"s.playerBattlefield.some(c=>c.name==='Ulamog, the Defiler')");
 s=await raw();
 assert.equal(s.ai2Exile.length,5,'the top half, rounded up');
 assert.equal(s.ai2Library.length,4);
 assert.equal(s.playerBattlefield.find(c=>c.name==='Ulamog, the Defiler').counters['+1/+1'],6,'greatest mana value in exile');
 noFallback(s);
 console.log('PASS: Ulamog, the Defiler — the chosen opponent exiles the top half of their library; Ulamog enters with six counters.');
}finally{cdp.close();}
