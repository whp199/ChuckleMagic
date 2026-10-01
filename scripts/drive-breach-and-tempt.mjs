// scripts/drive-breach-and-tempt.mjs — Breach the Multiverse and Tempt with
// Discovery (EDHREC cluster 112) through the REAL table. The human casts
// Breach: every library loses ten, the human is asked one graveyard at a time
// for a creature or planeswalker card (a graveyard with none is skipped), the
// picks land under the human's control and every creature the human controls
// wears the Phyrexian badge. Then Tempt with Discovery: the engine opponents
// answer the offer by policy (behind or level on lands accepts, ahead
// declines) and have already searched when the human's library opens for the
// offer plus one land per acceptance.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/breach-and-tempt.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-breach-and-tempt')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingZoneTarget&&!s.isSearchingLibrary)window.__chuckle.do.pass();return false;`,timeout,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingZoneTarget&&!s.pendingResolutionChoice&&!s.isSearchingLibrary','resolved stack');
const onField=(s,name,side='player')=>(s[side+'Battlefield']||[]).find(c=>c.name===name);
const lands=(s,side)=>(s[side+'Battlefield']||[]).filter(c=>/\bland\b/i.test(c.typeLine)).length;
const many=(name,n)=>Array(n).fill(name);
const pick=async ids=>{for(const id of ids)await cdp.evaluate(`document.getElementById(${JSON.stringify('cost-pick-'+id)}).click();`);await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");};
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
const offered=()=>cdp.evaluate("return [...document.querySelectorAll('[id^=\"cost-pick-\"]')].map(el=>el.id.replace('cost-pick-',''));");
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Breach the Multiverse: ten milled everywhere, one pick per graveyard, Phyrexians afterwards.
 await load({battlefield:many('Swamp',7),hand:['Breach the Multiverse'],library:['Grizzly Bears','Serra Angel',...many('Plains',8)]},
  {ai:{library:['Jace Beleren',...many('Plains',9)]},ai2:{library:many('Forest',10)},ai3:{library:['Llanowar Elves',...many('Forest',9)]}});
 await cdp.evaluate("window.__chuckle.do.cast('Breach the Multiverse');");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Breach the Multiverse');",5000,'Breach cast');
 await progress("p?.resumeKey==='millReanimate'",'the first graveyard');
 let s=await raw();
 assert.equal(s.playerLibrary.length,0,'the human milled ten');assert.equal(s.aiLibrary.length,0);assert.equal(s.ai2Library.length,0);assert.equal(s.ai3Library.length,0);
 // The human is the active seat, so their own graveyard is asked first: Bears or Angel.
 const bears=s.playerGraveyard.find(c=>c.name==='Grizzly Bears'),angel=s.playerGraveyard.find(c=>c.name==='Serra Angel');
 assert.deepEqual((await offered()).sort(),[bears.instanceId,angel.instanceId].sort(),'the human graveyard offers both creatures');
 await pick([bears.instanceId]);
 await progress("p?.resumeKey==='millReanimate'&&p.cards?.[0]?.name==='Jace Beleren'",'the AI graveyard');
 await pick((await offered()));
 // AI2's graveyard holds only lands and is skipped; AI3's Elves come next.
 await progress("p?.resumeKey==='millReanimate'&&p.cards?.[0]?.name==='Llanowar Elves'",'the AI3 graveyard');
 await pick((await offered()));
 await finish();
 s=await raw();
 for(const name of ['Grizzly Bears','Jace Beleren','Llanowar Elves'])assert.ok(onField(s,name),name+' is under the human\'s control');
 assert.ok(s.playerGraveyard.some(c=>c.name==='Serra Angel'),'the Angel stayed in the graveyard');
 assert.ok(s.playerGraveyard.some(c=>c.name==='Breach the Multiverse'),'the spell is filed');
 assert.deepEqual(onField(s,'Grizzly Bears').permanentAddedTypes,['Phyrexian']);assert.deepEqual(onField(s,'Llanowar Elves').permanentAddedTypes,['Phyrexian']);
 assert.equal(onField(s,'Jace Beleren').permanentAddedTypes,undefined,'the planeswalker is no creature');
 const badges=await cdp.evaluate("return [...document.querySelectorAll('[data-added-types=\"Phyrexian\"]')].length;");
 assert.ok(badges>=2,'the table shows the granted type on the creatures');
 assert.ok(s.logHistory.some(l=>/"Breach the Multiverse": PLAYER takes "Grizzly Bears" from PLAYER's graveyard, "Jace Beleren" from AI's graveyard, "Llanowar Elves" from AI3's graveyard under their control\./.test(l)),'the takes are logged');
 assert.ok(s.logHistory.some(l=>/"Breach the Multiverse": "Grizzly Bears", "Llanowar Elves" become Phyrexian in addition to their other types\./.test(l)),'the type addition is logged');
 noFallback(s);
 console.log('PASS: Breach the Multiverse — ten milled everywhere, one pick per graveyard through the modal, the picks under the human\'s control and Phyrexian.');

 // 2. Tempt with Discovery by the human: the engine opponents answer and search first, the human's library opens for three lands.
 await load({battlefield:many('Forest',4),hand:['Tempt with Discovery'],library:[...many('Forest',5),'Serra Angel']},
  {ai:{battlefield:many('Plains',4),library:many('Plains',3)},ai2:{battlefield:many('Forest',2),library:many('Forest',3)},ai3:{battlefield:many('Forest',8),library:many('Forest',2)}});
 await cdp.evaluate("window.__chuckle.do.cast('Tempt with Discovery');");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Tempt with Discovery');",5000,'Tempt cast');
 await progress('s.isSearchingLibrary','the library search');
 s=await raw();
 assert.equal(lands(s,'ai'),5,'AI, level on lands, accepted and searched');assert.equal(lands(s,'ai2'),3,'AI2, behind, accepted and searched');assert.equal(lands(s,'ai3'),8,'AI3, ahead, declined');
 assert.ok(s.logHistory.some(l=>/"Tempt with Discovery": AI accepts the offer; AI2 accepts the offer; AI3 declines the offer\. PLAYER searches for 3 land cards \(the offer and one for each of the 2 opponents who accepted\)\./.test(l)),'the answers are logged');
 await cdp.until("return /\\/ 3 Assigned/.test(document.body.innerText);",5000,'a three-land slot');
 for(let i=0;i<3;i++){await cdp.evaluate("[...document.querySelectorAll('[data-search-card=\"Forest\"]')][0].click();");await cdp.evaluate('await new Promise(r=>setTimeout(r,120));');}
 await cdp.until("return /3 \\/ 3 Assigned/.test(document.body.innerText);",5000,'three lands assigned');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Confirm/i.test(b.textContent)&&!b.disabled).click();");
 await finish();
 s=await raw();
 assert.equal(lands(s,'player'),7,'the human put three lands onto the battlefield');
 assert.equal(s.playerLibrary.length,3,'three left, shuffled');
 assert.ok(s.playerGraveyard.some(c=>c.name==='Tempt with Discovery'),'the spell is filed');
 noFallback(s);
 console.log('PASS: Tempt with Discovery — two engine opponents accept and search, one declines, and the human takes three lands in one search.');

 // 3. An engine seat's Tempt with the human as an opponent: the optional search. Taking a land hands the caster another; declining does not.
 const aiTempt=async()=>{
  await cdp.evaluate('window.__chuckle.do.holdAi(true);');
  await load({battlefield:many('Plains',2),library:['Plains','Grizzly Bears']},
   {activePlayer:'ai',priority:'ai',ai:{battlefield:many('Plains',3),hand:['Tempt with Discovery'],mana:{G:1,C:3},library:many('Plains',4)},ai2:{battlefield:many('Forest',8),library:many('Forest',2)},ai3:{battlefield:many('Forest',8),library:many('Forest',2)}});
  await cdp.evaluate("const s=window.__chuckle.state;return window.__chuckle.do.aiActions('ai',[{type:'CAST_SPELL',cardId:s.aiHand[0].instanceId}]);");
  await progress('s.isSearchingLibrary',"the human's optional search");
  await cdp.until("return /You may search your library/.test(document.body.innerText);",5000,'the may');
  const s=await raw();
  assert.equal(lands(s,'ai'),4,'the caster took the offer before the human was asked');
  assert.ok(s.logHistory.some(l=>/"Tempt with Discovery": AI searches for a land card \(the offer\); AI2 declines the offer; AI3 declines the offer\./.test(l)),'the engine opponents answered');
 };
 await aiTempt();
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Search library').click();");
 await cdp.until("return !!document.querySelector('[data-search-card=\"Plains\"]');",5000,'the library open');
 await cdp.evaluate("document.querySelector('[data-search-card=\"Plains\"]').click();");
 await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Confirm/i.test(b.textContent)&&!b.disabled);",5000,'confirmable');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Confirm/i.test(b.textContent)&&!b.disabled).click();");
 await finish();
 s=await raw();
 assert.equal(lands(s,'player'),3,'the human took a land');
 assert.equal(lands(s,'ai'),5,'and the caster got one more for it');
 assert.ok(s.aiGraveyard.some(c=>c.name==='Tempt with Discovery'),'the spell is filed after the human\'s search');
 noFallback(s);
 await aiTempt();
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Decline search').click();");
 await finish();
 s=await raw();
 assert.equal(lands(s,'player'),2,'the human declined');
 assert.equal(lands(s,'ai'),4,'no extra land for the caster');
 assert.ok(s.logHistory.some(l=>/PLAYER declines to search their library\./.test(l)));
 assert.ok(s.aiGraveyard.some(c=>c.name==='Tempt with Discovery'),'the spell is filed after the decline');
 noFallback(s);
 console.log("PASS: an engine seat's Tempt — the human may search: taking a land hands the caster another, declining does not.");
}finally{await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(()=>{});cdp.close();}
