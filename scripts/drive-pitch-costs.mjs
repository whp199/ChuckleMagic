// scripts/drive-pitch-costs.mjs — the pitch costs (EDHREC cluster 120)
// through the REAL table. (1) An engine seat's Shivan Dragon is on the stack;
// the human, lands tapped, casts Force of Will, picks "Pay alternative cost"
// in the choice, exiles Brainstorm in the cost picker, pays 1 life and no mana,
// and the Dragon is countered. (2) On the human's turn, Solitude is evoked by
// exiling Swords to Plowshares; its entry exiles an opposing Shivan Dragon,
// whose controller gains 5 life, and the evoked Solitude is sacrificed.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/pitch-costs.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-pitch-costs')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(extra)=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra})});`);
const prompt=()=>cdp.evaluate('return window.__chuckle.do.prompt();');
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,timeout,label);
const clickButton=async(re,label)=>{
 await cdp.until(`return [...document.querySelectorAll('button')].some(b=>${re}.test(b.innerText.trim()));`,8000,label);
 await cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>${re}.test(b.innerText.trim())).click();`);
};
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Force of Will, pitched, against the engine seat's Dragon.
 await load({player:{...base.player,battlefield:[{name:'Island',tapped:true},{name:'Island',tapped:true}],hand:['Force of Will','Brainstorm','Lightning Bolt']},stack:[{card:'Shivan Dragon',controller:'ai'}]});
 await cdp.evaluate("window.__chuckle.do.cast('Force of Will');");
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='evokeChoice';",8000,'the alternative-cost choice');
 let p=await prompt();
 assert.equal(p.keyword,'pitch');
 const text=await cdp.evaluate("return document.body.innerText;");
 assert.match(text,/pay its alternative cost: pay 1 life and exile a blue card from your hand/,'the choice names the payment');
 await clickButton('/^Pay alternative cost$/','Pay alternative cost');
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='castCost';",8000,'the card to exile');
 p=await prompt();
 assert.equal(p.mode,'pitch');
 await cdp.evaluate("window.__chuckle.do.payCost('Brainstorm');");
 await progress("s.stack.some(i=>i.card.name==='Force of Will')",'Force of Will on the stack');
 let s=await raw();
 assert.equal(s.playerLife,39,'1 life');
 assert.deepEqual(s.playerExile.map(c=>c.name),['Brainstorm'],'Brainstorm exiled, not discarded');
 assert.ok(!s.playerGraveyard.some(c=>c.name==='Brainstorm'));
 assert.ok(s.logHistory.some(l=>/PLAYER casts "Force of Will" onto the Stack \[Alternative cost\]/.test(l)),'the cast is logged');
 await progress("!s.stack.length",'the stack resolves');
 s=await raw();
 assert.ok(s.aiGraveyard.some(c=>c.name==='Shivan Dragon'),'the Dragon was countered');
 assert.ok(!s.aiBattlefield.some(c=>c.name==='Shivan Dragon'));
 noFallback(s);
 console.log('PASS: Force of Will — pitched from the choice, Brainstorm exiled in the picker, 1 life, the Dragon countered.');

 // 2. Solitude evoked by exiling Swords to Plowshares.
 await load({activePlayer:'player',priority:'player',player:{...base.player,hand:['Solitude','Swords to Plowshares']},ai2:{...base.ai2,battlefield:['Shivan Dragon']}});
 await cdp.evaluate("window.__chuckle.do.cast('Solitude');");
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='evokeChoice';",8000,'the evoke choice');
 const evokeText=await cdp.evaluate("return document.body.innerText;");
 assert.match(evokeText,/evoke<?\/?.*exile a white card from your hand|evoke: exile a white card from your hand/i,'the evoke choice names the pitch');
 await clickButton('/^Evoke \\(exile a card\\)$/','Evoke (exile a card)');
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='castCost';",8000,'the card to exile');
 await cdp.evaluate("window.__chuckle.do.payCost('Swords to Plowshares');");
 await cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();
  if(s.ai2Exile?.some(c=>c.name==='Shivan Dragon'))return true;
  if(p&&(p.kind==='targeting'||p.kind==='zoneTarget')){try{if(p.kind==='zoneTarget')window.__chuckle.do.zoneTarget('Shivan Dragon');else window.__chuckle.do.target('Shivan Dragon','ai2');}catch(e){}return false;}
  if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,30000,'Solitude\'s entry exiles the Dragon');
 await progress('!s.stack.length','the stack resolves');
 s=await raw();
 assert.deepEqual(s.playerExile.map(c=>c.name),['Swords to Plowshares']);
 assert.equal(s.ai2Life,45,'the Dragon\'s controller gains its power');
 assert.ok(s.playerGraveyard.some(c=>c.name==='Solitude'),'the evoked Solitude is sacrificed');
 noFallback(s);
 console.log('PASS: Solitude — evoked by exiling Swords to Plowshares; its entry exiles the Dragon and its controller gains 5.');
}finally{cdp.close();}
