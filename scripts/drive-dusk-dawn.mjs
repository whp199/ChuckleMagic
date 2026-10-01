// scripts/drive-dusk-dawn.mjs — Dusk // Dawn's aftermath half (EDHREC cluster
// 113) through the REAL table. The human casts the card from hand: it is Dusk,
// for {2}{W}{W} (four Plains, not the nine mana of both halves joined), the
// creatures with power 3 or greater die, and the card that reaches the
// graveyard is the whole Dusk // Dawn. Then the human casts Dawn from the
// graveyard for {3}{W}{W}: the small creature cards return to hand and the card
// is exiled. Then an engine seat casts its own Dawn from its graveyard by the
// aftermath option the model is offered.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/dusk-dawn.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-dusk-dawn')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,timeout,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingZoneTarget','resolved stack');
const names=cards=>(cards||[]).map(c=>c.name).sort();
const many=(name,n)=>Array(n).fill(name);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Dusk from hand: four Plains pay it, the big creatures die, the whole card reaches the graveyard.
 await load({battlefield:[...many('Plains',4),'Grizzly Bears','Serra Angel'],hand:['Dusk // Dawn']},{ai:{battlefield:['Craterhoof Behemoth','Llanowar Elves'],library:base.ai.library}});
 await cdp.evaluate("window.__chuckle.do.cast('Dusk // Dawn');");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Dusk');",5000,'Dusk on the stack as Dusk');
 let s=await raw();
 assert.equal(s.stack[0].card.manaCost,'{2}{W}{W}','the face on the stack carries its own cost');
 assert.equal(s.playerBattlefield.filter(c=>/Plains/.test(c.name)&&c.tapped).length,4,'four Plains paid for Dusk');
 assert.ok(s.logHistory.some(l=>/PLAYER casts "Dusk" onto the Stack\./.test(l)),'the cast names the face');
 await finish();
 s=await raw();
 assert.deepEqual(names(s.playerBattlefield.filter(c=>/creature/i.test(c.typeLine))),['Grizzly Bears'],'the Angel died');
 assert.deepEqual(names(s.aiBattlefield),['Llanowar Elves'],'Craterhoof died');
 const filed=s.playerGraveyard.find(c=>c.name==='Dusk // Dawn');
 assert.ok(filed&&filed.layout==='split'&&filed.cardFaces?.length===2,'the graveyard holds the whole split card');
 assert.ok(!s.playerGraveyard.some(c=>c.name==='Dusk'),'no half is filed on its own');
 noFallback(s);
 console.log('PASS: Dusk from hand — cast as its own face for four mana, the whole card reaches the graveyard.');

 // 2. Dawn from the graveyard: the card is offered as castable, costs {3}{W}{W}, returns the small creature cards to hand and is exiled.
 await load({battlefield:many('Plains',5),graveyard:['Dusk // Dawn','Grizzly Bears','Llanowar Elves','Serra Angel','Sol Ring']});
 s=await raw();
 assert.ok(s.playerGraveyard.some(c=>c.name==='Dusk // Dawn'),'the card is in the graveyard');
 await cdp.evaluate("window.__chuckle.do.cast('Dusk // Dawn');");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Dawn');",5000,'Dawn on the stack');
 s=await raw();
 assert.equal(s.stack[0].card.manaCost,'{3}{W}{W}');
 assert.ok(s.stack[0].exileOnResolve,'an aftermath cast is exiled afterwards');
 assert.equal(s.playerBattlefield.filter(c=>c.tapped).length,5,'five Plains paid for Dawn');
 assert.ok(!s.playerGraveyard.some(c=>c.name==='Dusk // Dawn'),'the card left the graveyard');
 await finish();
 s=await raw();
 assert.deepEqual(names(s.playerHand),['Grizzly Bears','Llanowar Elves'],'the creature cards with power 2 or less came back');
 assert.deepEqual(names(s.playerGraveyard),['Serra Angel','Sol Ring'],'the Angel and the artifact stayed');
 assert.ok(s.playerExile.some(c=>c.name==='Dusk // Dawn'&&c.cardFaces?.length===2),'the whole card is exiled');
 assert.ok(s.logHistory.some(l=>/"Dawn": PLAYER returns "Grizzly Bears", "Llanowar Elves" from their graveyard to their hand\./.test(l)),'the return is logged');
 assert.ok(s.logHistory.some(l=>/"Dawn" resolves and is exiled by its casting permission\./.test(l)),'the exile is logged');
 noFallback(s);
 console.log('PASS: Dawn from the graveyard — cast for its own cost, the small creatures return to hand, the whole card is exiled.');

 // 3. An engine seat casts its own Dawn from its graveyard by the aftermath option.
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');
 await load({battlefield:['Plains']},{activePlayer:'ai',priority:'ai',ai:{battlefield:many('Plains',2),mana:{W:2,C:3},graveyard:['Dusk // Dawn','Llanowar Elves','Serra Angel'],library:base.ai.library}});
 s=await raw();
 const dd=s.aiGraveyard.find(c=>c.name==='Dusk // Dawn');
 await cdp.evaluate(`return window.__chuckle.do.aiActions('ai',[{type:'CAST_SPELL',cardId:${JSON.stringify(dd.instanceId)},graveyardMode:'printed-aftermath'}]);`);
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Dawn'&&i.controller==='ai');",5000,"the AI's Dawn on the stack");
 await finish();
 s=await raw();
 assert.deepEqual(names(s.aiHand),['Llanowar Elves'],'the AI got its Elves back');
 assert.deepEqual(names(s.aiGraveyard),['Serra Angel']);
 assert.ok(s.aiExile.some(c=>c.name==='Dusk // Dawn'),'and its card is exiled');
 noFallback(s);
 console.log("PASS: an engine seat's Dawn — cast from its graveyard by the aftermath option, exiled afterwards.");
}finally{await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(()=>{});cdp.close();}
