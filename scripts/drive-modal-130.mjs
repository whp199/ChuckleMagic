// scripts/drive-modal-130.mjs — the modal leftovers (EDHREC cluster 130)
// through the REAL table. (1) The human casts Cryptic Command choosing "tap all
// creatures your opponents control" and "draw a card": every opponent's
// creatures tap, the human's do not, a card is drawn. (2) The human casts
// Divination and an engine seat answers with Cryptic Command: its counter mode
// and a second mode, and Divination is countered. (3) Fiery Confluence takes
// "2 damage to each opponent" three times: the chooser offers each printed
// mode three times, and each opponent loses 6. (4) Crux of Fate's first mode
// destroys the Dragon and spares the Bears. (5) Sheoldred's Edict's token mode
// takes the token. (6) Savage Beating is refused in a main phase.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/modal-130.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-modal-130')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,timeout,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingZoneTarget','resolved stack');
const names=cards=>(cards||[]).map(c=>c.name).sort();
const many=(name,n)=>Array(n).fill(name);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
const lib=(n)=>Array(n).fill('Island');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Cryptic Command: tap all their creatures, draw a card.
 await load({battlefield:[...many('Island',4),'Grizzly Bears'],hand:['Cryptic Command'],library:lib(6)},
  {ai:{battlefield:['Hill Giant'],library:lib(4)},ai2:{battlefield:['Serra Angel'],library:lib(4)},ai3:{battlefield:['Llanowar Elves'],library:lib(4)}});
 await cdp.evaluate("window.__chuckle.do.cast('Cryptic Command');");
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='castModalChoice';",5000,'the mode chooser');
 await cdp.evaluate("window.__chuckle.do.chooseModes(2,3);");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Cryptic Command');",5000,'Cryptic on the stack');
 await finish();
 let s=await raw();
 assert.ok([...s.aiBattlefield,...s.ai2Battlefield,...s.ai3Battlefield].every(c=>c.tapped),"every opponent's creature is tapped");
 assert.equal(s.playerBattlefield.find(c=>c.name==='Grizzly Bears').tapped,false,"the human's creature is not");
 assert.equal(s.playerHand.length,1,'a card drawn');
 noFallback(s);
 console.log("PASS: Cryptic Command — tap all creatures your opponents control and draw: three seats' creatures tap, the caster's stay, one card drawn.");

 // 2. An engine seat answers the human's Divination with Cryptic Command.
 await load({battlefield:[...many('Island',3),'Shivan Dragon'],hand:['Divination'],library:lib(6)},
  {ai:{battlefield:many('Island',4),hand:['Cryptic Command'],library:lib(6)}});
 await cdp.evaluate("window.__chuckle.do.cast('Divination');");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Divination');",5000,'Divination on the stack');
 await progress("s.stack.some(i=>i.card.name==='Cryptic Command')||!s.stack.length",'the engine seat answers');
 s=await raw();
 const cryptic=s.stack.find(i=>i.card.name==='Cryptic Command');
 assert.ok(cryptic,'the engine seat cast Cryptic Command');
 assert.equal(cryptic.chosenModes.length,2,'two modes');
 assert.ok(cryptic.chosenModes.includes(0),'one of them the counter');
 await finish();
 s=await raw();
 assert.ok(s.playerGraveyard.some(c=>c.name==='Divination'),'Divination was countered');
 // The second mode is the seat's pick: the bounce sends the Dragon home.
 if(cryptic.chosenModes.includes(1))assert.deepEqual(names(s.playerHand),['Shivan Dragon'],'the bounce mode returned the Dragon');
 else assert.equal(s.playerHand.length,0,'nothing was drawn by the human');
 noFallback(s);
 console.log(`PASS: an engine seat's Cryptic Command — modes ${JSON.stringify(cryptic.chosenModes)}, the human's Divination countered.`);

 // 3. Fiery Confluence: the same mode three times.
 await load({battlefield:many('Mountain',4),hand:['Fiery Confluence'],library:lib(6)});
 await cdp.evaluate("window.__chuckle.do.cast('Fiery Confluence');");
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='castModalChoice';",5000,'the mode chooser');
 const text=await cdp.evaluate("return document.body.innerText;");
 assert.match(text,/deals 2 damage to each opponent\.? \(third time\)/,'each printed mode is offered three times');
 const lives=await cdp.evaluate("const s=window.__chuckle.state;return [s.aiLife,s.ai2Life,s.ai3Life];");
 await cdp.evaluate("window.__chuckle.do.chooseModes(3,4,5);");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Fiery Confluence');",5000,'on the stack');
 await finish();
 s=await raw();
 assert.deepEqual([s.aiLife,s.ai2Life,s.ai3Life],lives.map(l=>l-6),'each opponent lost 6');
 noFallback(s);
 console.log('PASS: Fiery Confluence — "2 damage to each opponent" chosen three times: each opponent loses 6.');

 // 4. Crux of Fate: the Dragons.
 await load({battlefield:many('Swamp',5),hand:['Crux of Fate'],library:lib(6)},{ai:{battlefield:['Shivan Dragon','Grizzly Bears'],library:lib(4)}});
 await cdp.evaluate("window.__chuckle.do.cast('Crux of Fate');");
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='castModalChoice';",5000,'the mode chooser');
 await cdp.evaluate("window.__chuckle.do.chooseModes(0);");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Crux of Fate');",5000,'on the stack');
 await finish();
 s=await raw();
 assert.deepEqual(names(s.aiBattlefield),['Grizzly Bears'],'only the Dragon died');
 noFallback(s);
 console.log('PASS: Crux of Fate — "Destroy all Dragon creatures": the Shivan Dragon dies, the Bears stay.');

 // 5. Sheoldred's Edict: a creature token.
 await load({battlefield:many('Swamp',2),hand:["Sheoldred's Edict"],library:lib(6)},{ai:{battlefield:['Grizzly Bears',{name:'Llanowar Elves',isToken:true}],library:lib(4)}});
 await cdp.evaluate("window.__chuckle.do.cast(\"Sheoldred's Edict\");");
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='castModalChoice';",5000,'the mode chooser');
 await cdp.evaluate("window.__chuckle.do.chooseModes(1);");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name===\"Sheoldred's Edict\");",5000,'on the stack');
 await finish();
 s=await raw();
 assert.deepEqual(names(s.aiBattlefield),['Grizzly Bears'],'the token was sacrificed, the nontoken creature stayed');
 noFallback(s);
 console.log("PASS: Sheoldred's Edict — the creature-token mode takes the token and leaves the Bears.");

 // 6. Savage Beating outside combat.
 await load({battlefield:many('Mountain',4),hand:['Savage Beating'],library:lib(6)});
 await cdp.evaluate("window.__chuckle.do.cast('Savage Beating');");
 await cdp.evaluate('await new Promise(r=>setTimeout(r,400));');
 s=await raw();
 assert.equal(s.stack.length,0,'not cast');
 assert.ok(s.logHistory.some(l=>/only during combat on your turn/.test(l))||!!(await cdp.evaluate("return /only during combat/.test(document.body.innerText);")),'the refusal says why');
 console.log('PASS: Savage Beating — refused in a main phase: only during combat on your turn.');
}finally{await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(()=>{});cdp.close();}
