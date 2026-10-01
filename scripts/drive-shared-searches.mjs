// scripts/drive-shared-searches.mjs — the shared searches (EDHREC cluster
// 107) through the REAL table. The human activates Field of Ruin at an
// opponent's nonbasic land (every other seat fetches a basic by policy as a
// pre-atom of the human's own search, which then opens); activates The World
// Tree (any number of God cards, both taken); activates Wishclaw Talisman
// (the opponent who takes it is the human's choice before the search, the
// tutored card reaches the hand, the Talisman changes control); and casts
// Finale of Devastation at X=10 (the graveyard is offered beside the
// library, the pick comes from the graveyard, and every creature gets
// +10/+10 and haste, the fetched one included).
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/shared-searches.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-shared-searches')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,player:{...base.player,...player},...extra})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.isSearchingLibrary)window.__chuckle.do.pass();return false;`,timeout,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.isSearchingLibrary','resolved stack');
const prompt=kind=>progress(`p?.kind===${JSON.stringify(kind)}`,kind+' prompt');
const pickAbility=async(name,re)=>{await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
 await cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>${re}.test(b.textContent));if(!b)throw Error('ability button missing');b.click();return true;}return window.__chuckle.state.stack.length>0||(p&&p.kind!=='abilityPicker');`,10000,'the ability picker');};
const searchOpen=async()=>{await progress('s.isSearchingLibrary','the search opens');await cdp.until('return document.querySelectorAll("[data-search-card]").length>0;',15000,'the search picker');};
const offered=()=>cdp.evaluate('return [...document.querySelectorAll("[data-search-card]")].map(c=>c.dataset.searchCard);');
const pick=async name=>{await cdp.evaluate(`document.querySelector('[data-search-card="${name}"]').click();`);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Confirm Selection/.test(b.textContent)&&!b.disabled);",5000,'the pick registered');};
const confirm=()=>cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Confirm Selection/.test(b.textContent)).click();");
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Field of Ruin: the human's activation; the three engine seats fetch by policy before the human's own picker opens.
 await load({battlefield:['Field of Ruin'],mana:{C:2},library:['Grizzly Bears','Plains','Forest']},{ai:{battlefield:['Reliquary Tower'],library:['Island','Island']}});
 await pickAbility('Field of Ruin',/Destroy target nonbasic land/);
 await prompt('targeting');await cdp.evaluate("window.__chuckle.do.target('Reliquary Tower','ai');");
 await progress("s.stack.some(i=>/Field of Ruin/.test(i.card.name))",'Field of Ruin on the stack');
 await searchOpen();
 let s=await raw();
 assert.ok(s.aiGraveyard.some(c=>c.name==='Reliquary Tower'),'the Tower died before the picker opened');
 assert.deepEqual([s.aiBattlefield.map(c=>c.name),s.ai2Battlefield.map(c=>c.name),s.ai3Battlefield.map(c=>c.name)],[['Island'],['Plains'],['Forest']],'every engine seat fetched a basic by policy');
 assert.deepEqual((await offered()).sort(),['Forest','Plains'],'the human sees the basics (the picker hides invalid cards by default)');
 await pick('Plains');await confirm();await finish();
 s=await raw();
 assert.deepEqual(s.playerBattlefield.map(c=>c.name),['Plains'],'the human fetched a Plains (Field of Ruin was sacrificed)');
 assert.equal(s.playerBattlefield[0].tapped,false,'untapped, as printed');
 assert.equal(s.playerLibrary.length,2);
 noFallback(s);
 console.log('PASS: Field of Ruin — the land dies, the three engine seats fetch a basic by policy, then the human picks its own through the search picker.');

 // 2. The World Tree: any number of God cards.
 await load({battlefield:[{name:'The World Tree',tapped:false}],mana:{W:2,U:2,B:2,R:2,G:2},library:['Grizzly Bears','Erebos, God of the Dead','Heliod, Sun-Crowned']});
 await pickAbility('The World Tree',/Search your library for any number of God cards/);
 await progress("s.stack.some(i=>/World Tree/.test(i.card.name))",'The World Tree on the stack');
 await searchOpen();
 const valid=await cdp.evaluate('return [...document.querySelectorAll("[data-search-card]")].filter(el=>el.style.cursor==="pointer").map(el=>el.dataset.searchCard);');
 assert.deepEqual(valid.sort(),['Erebos, God of the Dead','Heliod, Sun-Crowned'],'only the Gods are valid');
 await pick('Erebos, God of the Dead');await pick('Heliod, Sun-Crowned');await confirm();await finish();
 s=await raw();
 assert.deepEqual(s.playerBattlefield.map(c=>c.name).sort(),['Erebos, God of the Dead','Heliod, Sun-Crowned'],'both Gods entered; the Tree was sacrificed');
 assert.deepEqual(s.playerLibrary.map(c=>c.name),['Grizzly Bears']);
 noFallback(s);
 console.log('PASS: The World Tree — the human takes both God cards through one picker sized to the library.');

 // 3. Wishclaw Talisman: the opponent is chosen before the search; the tutor reaches the hand; the Talisman changes control.
 await load({battlefield:[{name:'Wishclaw Talisman',counters:{wish:3}}],mana:{C:1},library:['Forest','Craterhoof Behemoth']});
 await cdp.evaluate("window.__chuckle.do.activate('Wishclaw Talisman');");
 await progress("s.stack.some(i=>/Wishclaw/.test(i.card.name))",'Wishclaw on the stack');
 await progress('!!s.pendingPlayerChoice','the opponent question');
 s=await raw();
 assert.equal(s.pendingPlayerChoice.purpose,'passControl');assert.deepEqual(s.pendingPlayerChoice.among,['ai','ai2','ai3']);
 await cdp.evaluate("window.__chuckle.do.choosePlayer('ai2');");
 await searchOpen();
 await pick('Craterhoof Behemoth');await confirm();await finish();
 s=await raw();
 assert.deepEqual(s.playerHand.map(c=>c.name),['Craterhoof Behemoth'],'the tutored card is in hand');
 assert.equal(s.playerBattlefield.length,0,'the Talisman left the human');
 const talisman=s.ai2Battlefield.find(c=>c.name==='Wishclaw Talisman');
 assert.ok(talisman,'AI2 has it');assert.equal(talisman.counters.wish,2,'one wish counter was paid');
 assert.ok(s.logHistory.some(l=>/"Wishclaw Talisman": AI2 gains control of it\./.test(l)));
 noFallback(s);
 console.log('PASS: Wishclaw Talisman — the human chooses the opponent, tutors its card, and hands the Talisman over.');

 // 4. Finale of Devastation at X=10: the graveyard beside the library; the pick comes from the graveyard; everything gets +10/+10 and haste.
 await load({battlefield:['Grizzly Bears'],hand:['Finale of Devastation'],mana:{G:12},library:['Forest','Llanowar Elves'],graveyard:['Trained Armodon','Craterhoof Behemoth']});
 await cdp.evaluate("window.__chuckle.do.cast('Finale of Devastation');");
 await prompt('manaPayment');await cdp.evaluate('window.__chuckle.do.payX(10);');
 await progress("s.stack.some(i=>i.card.name==='Finale of Devastation')",'Finale on the stack');
 await searchOpen();
 const grave=await cdp.evaluate('return [...document.querySelectorAll("[data-search-zone=graveyard]")].map(el=>el.parentElement.dataset.searchCard);');
 assert.deepEqual(grave.sort(),['Craterhoof Behemoth','Trained Armodon'],'the graveyard cards are offered and badged');
 await pick('Craterhoof Behemoth');await confirm();await finish();
 s=await raw();
 assert.deepEqual(s.playerBattlefield.map(c=>c.name).sort(),['Craterhoof Behemoth','Grizzly Bears']);
 assert.deepEqual(s.playerGraveyard.map(c=>c.name).sort(),['Finale of Devastation','Trained Armodon'],'the Behemoth left the graveyard');
 // Finale's +10/+10 and haste, then the Behemoth's own entry trigger (+2/+2 for two creatures, and trample) on top.
 for(const name of ['Craterhoof Behemoth','Grizzly Bears']){const c=s.playerBattlefield.find(c=>c.name===name);assert.equal(c.tempPower,12,name+' +10 from Finale and +2 from the Behemoth');assert.ok((c.tempGrants||[]).includes('haste'),name+' haste');assert.ok((c.tempGrants||[]).includes('trample'),name+' trample');}
 assert.ok(s.logHistory.some(l=>/PLAYER takes "Craterhoof Behemoth" from their graveyard\./.test(l)),'the graveyard pick is logged');
 assert.equal(s.playerLibrary.length,2,'the library was left as it was, shuffled');
 noFallback(s);
 console.log('PASS: Finale of Devastation — the graveyard is offered beside the library, the pick leaves it, and X=10 pumps the board with haste.');
}finally{cdp.close();}
