// scripts/drive-instead-of-graveyard.mjs — instead of the graveyard (EDHREC
// cluster 127) through the REAL table. (1) With Rest in Peace out, the human's
// Lightning Bolt kills an engine seat's Grizzly Bears: the Bears and the Bolt
// are both exiled, nothing reaches a graveyard. (2) The human's Dauthi
// Voidwalker is out: the bolted Bears is exiled with a void counter; Dauthi's
// ability, pressed in the card menu, asks the human to choose it, and the
// human casts it free from exile. (3) Faithless Looting discards Blightsteel
// Colossus — shuffled into the library instead — and Kozilek, Butcher of
// Truth, whose trigger shuffles the graveyard into the library. (4) An engine
// seat's The Darkness Crystal: the human bolts their own creature, which is
// exiled instead of dying, and the Crystal's controller gains 2 life.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/instead-of-graveyard.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-instead-of-graveyard')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(extra)=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra})});`);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
const settle=(label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p)return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,label);
const bolt=async(name,side)=>{
 await cdp.evaluate("window.__chuckle.do.cast('Lightning Bolt');");
 await cdp.until("return ['targeting','zoneTarget'].includes(window.__chuckle.do.prompt()?.kind);",8000,'the Bolt target');
 const p=await cdp.evaluate('return window.__chuckle.do.prompt();');
 if(p.kind==='zoneTarget')await cdp.evaluate(`window.__chuckle.do.zoneTarget(${JSON.stringify(name)},${JSON.stringify(side)});`);
 else await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(name)},${JSON.stringify(side)});`);
 await settle('the Bolt resolves');
};
const names=zone=>(zone||[]).map(c=>c.name);
const mana={library:['Mountain','Mountain','Mountain','Mountain','Mountain','Mountain']};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Rest in Peace.
 await load({player:{...mana,battlefield:['Mountain','Rest in Peace'],hand:['Lightning Bolt']},ai2:{...base.ai2,battlefield:['Grizzly Bears']}});
 await bolt('Grizzly Bears','ai2');
 let s=await raw();
 assert.deepEqual(names(s.ai2Exile),['Grizzly Bears'],'the Bears is exiled');
 assert.deepEqual(names(s.playerExile),['Lightning Bolt'],'the resolved Bolt is exiled too');
 assert.equal(s.ai2Graveyard.length+s.playerGraveyard.length,0,'no graveyard receives a card');
 noFallback(s);
 console.log('PASS: Rest in Peace — the bolted Bears and the Bolt itself are exiled; no graveyard receives a card.');

 // 2. Dauthi Voidwalker.
 await load({player:{...mana,battlefield:['Mountain','Mountain','Dauthi Voidwalker'],hand:['Lightning Bolt']},ai2:{...base.ai2,battlefield:['Grizzly Bears']}});
 await bolt('Grizzly Bears','ai2');
 s=await raw();
 assert.deepEqual(s.ai2Exile.map(c=>[c.name,c.counters?.void]),[['Grizzly Bears',1]],'exiled with a void counter');
 const dauthi=s.playerBattlefield.find(c=>c.name==='Dauthi Voidwalker').instanceId;
 await cdp.evaluate(`document.querySelector('[data-cm-card=${JSON.stringify(dauthi)}] .mtg-card-container').click();`);
 await cdp.until(`return !!document.getElementById(${JSON.stringify('btn-activate-'+dauthi)});`,5000,"Dauthi's menu item");
 await sleep(300);
 const itemText=await cdp.evaluate(`const b=document.getElementById(${JSON.stringify('btn-activate-'+dauthi)});const t=b.innerText;b.click();return t;`);
 assert.match(itemText,/Sacrifice this/,'the menu names the cost');
 await cdp.until("const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.pendingResolutionChoice?.resumeKey==='voidPlay')return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;",20000,'the void-counter choice');
 s=await raw();
 assert.deepEqual(s.pendingResolutionChoice.cards.map(c=>c.name),['Grizzly Bears']);
 await cdp.evaluate(`window.__chuckle.do.resolutionChoice([${JSON.stringify(s.ai2Exile[0].instanceId)}]);`);
 await cdp.until("return !!window.__chuckle.state.ai2Exile.find(c=>c.name==='Grizzly Bears')?.castPermission;",5000,'the play permission');
 await cdp.evaluate("window.__chuckle.do.cast('Grizzly Bears');");
 await cdp.until("const s=window.__chuckle.state;return s.stack.some(i=>i.card?.name==='Grizzly Bears')||s.playerBattlefield.some(c=>c.name==='Grizzly Bears');",8000,'the free cast');
 await settle('the Bears resolves');
 s=await raw();
 assert.ok(s.playerBattlefield.some(c=>c.name==='Grizzly Bears'),'the human cast the exiled Bears for free');
 assert.ok(!s.playerBattlefield.some(c=>c.name==='Dauthi Voidwalker'),'Dauthi was sacrificed');
 noFallback(s);
 console.log("PASS: Dauthi Voidwalker — the bolted Bears is exiled with a void counter; the ability pressed in the card menu lets the human choose it and cast it free.");

 // 3. Faithless Looting discards Blightsteel Colossus and Kozilek.
 await load({player:{library:['Island','Island','Island','Island'],battlefield:['Mountain'],hand:['Faithless Looting','Blightsteel Colossus','Kozilek, Butcher of Truth'],graveyard:['Grizzly Bears']}});
 await cdp.evaluate("window.__chuckle.do.cast('Faithless Looting');");
 await cdp.until("const s=window.__chuckle.state;return s.stack.length>0||!!s.pendingDiscardRequest;",8000,'the Looting cast');
 await cdp.until("const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.pendingDiscardRequest)return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;",20000,'the discard');
 await cdp.evaluate("window.__chuckle.do.discard('Blightsteel Colossus','Kozilek, Butcher of Truth');");
 await cdp.until("const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.pendingDiscardRequest&&!s.stack.length&&!p&&!s.playerGraveyard.length)return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;",20000,"Kozilek's trigger resolves");
 s=await raw();
 assert.equal(s.playerGraveyard.length,0,'the graveyard was shuffled away');
 for(const n of ['Blightsteel Colossus','Kozilek, Butcher of Truth','Faithless Looting','Grizzly Bears'])assert.ok(names(s.playerLibrary).includes(n),`${n} is in the library`);
 assert.ok(s.logHistory.some(l=>/reveals "Blightsteel Colossus" and shuffles it into their library instead/.test(l)));
 noFallback(s);
 console.log('PASS: Faithless Looting — Blightsteel Colossus is shuffled into the library instead; Kozilek\'s trigger shuffles the graveyard into the library.');

 // 4. An engine seat's The Darkness Crystal.
 await load({player:{...mana,battlefield:['Mountain','Grizzly Bears'],hand:['Lightning Bolt']},ai2:{...base.ai2,battlefield:['The Darkness Crystal']}});
 await bolt('Grizzly Bears','player');
 s=await raw();
 assert.deepEqual(names(s.playerExile),['Grizzly Bears'],'exiled instead of dying');
 assert.equal(s.ai2Life,42,"the Crystal's controller gains 2 life");
 noFallback(s);
 console.log("PASS: The Darkness Crystal — the human's bolted Bears is exiled instead of dying, and the Crystal's controller gains 2 life.");
}finally{cdp.close();}
