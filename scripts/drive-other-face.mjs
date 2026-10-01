// scripts/drive-other-face.mjs — the other face (EDHREC cluster 129) through
// the REAL table. (1) The human casts Murderous Rider: the table asks which
// face; Swift End is chosen, kills the Shivan Dragon and costs 2 life, and the
// card goes on an adventure — in exile, not the graveyard; cast again from
// exile it is only the creature (no question) and enters. (2) Birgi, God of
// Storytelling cast as Harnfel, Horn of Bounty enters as Harnfel. (3) A Town
// on an adventure (Midgar, City of Mako) is played from exile as a land.
// (4) An engine seat casts Brazen Borrower's Petty Theft by naming the face,
// bouncing the human's Sol Ring; the Borrower goes on an adventure and the
// seat then casts the Faerie from exile. (5) The card menu offers each face
// of Bonecrusher Giant with its own cost.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/other-face.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-other-face')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,timeout,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingZoneTarget','resolved stack');
const names=cards=>(cards||[]).map(c=>c.name).sort();
const many=(name,n)=>Array(n).fill(name);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
const faceButtons=()=>cdp.evaluate("return [...document.querySelectorAll('[id^=\"btn-split-face-\"]')].map(b=>[b.id,b.textContent.trim().slice(0,70)]);");
const RIDER='Murderous Rider // Swift End',BIRGI='Birgi, God of Storytelling // Harnfel, Horn of Bounty',MIDGAR='Midgar, City of Mako // Reactor Raid',BORROWER='Brazen Borrower // Petty Theft';
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Murderous Rider: Swift End, then the Rider from exile.
 await load({battlefield:many('Swamp',6),hand:[RIDER],life:40},{ai:{battlefield:['Shivan Dragon'],library:base.ai.library}});
 await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(RIDER)});`);
 await cdp.until("return !!document.querySelector('#btn-split-face-1');",5000,'the face question');
 let buttons=await faceButtons();
 assert.deepEqual(buttons.map(b=>b[0]).sort(),['btn-split-face-0','btn-split-face-1','btn-split-face-cancel'],'both faces and Cancel');
 assert.match(buttons.find(b=>b[0]==='btn-split-face-1')[1],/^Swift End \(Adventure\)/,'the second button is the Adventure');
 assert.equal((await cdp.evaluate('return window.__chuckle.do.prompt();')).kind,'faceChoice','the dev harness sees the face question');
 await cdp.evaluate("document.querySelector('#btn-split-face-1').click();");
 await cdp.until("const p=window.__chuckle.do.prompt();return p&&['targeting','zoneTarget'].includes(p.kind);",5000,'Swift End asks for its target');
 await cdp.evaluate("window.__chuckle.do.target('Shivan Dragon','ai');");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Swift End');",5000,'Swift End on the stack');
 let s=await raw();
 assert.equal(s.stack[0].card.manaCost,'{1}{B}{B}');
 await finish();
 s=await raw();
 assert.deepEqual(names(s.aiGraveyard),['Shivan Dragon'],'the dragon died');
 assert.equal(s.playerLife,38,'Swift End cost 2 life');
 assert.ok(!s.playerGraveyard.some(c=>c.name===RIDER),'the card is not in the graveyard');
 const exiled=s.playerExile.find(c=>c.name===RIDER);
 assert.ok(exiled?.castPermission?.adventure,'the card is on an adventure');
 assert.ok(s.logHistory.some(l=>/goes on an adventure/.test(l)),'the log says so');
 noFallback(s);
 // Cast again, from exile: the creature, no question.
 await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(RIDER)});`);
 await cdp.until("return window.__chuckle.state.stack.some(i=>/Murderous Rider/.test(i.card.name))||!!document.querySelector('#btn-split-face-1');",5000,'the creature cast');
 assert.equal(await cdp.evaluate("return !!document.querySelector('#btn-split-face-1');"),false,'no face question from exile');
 await finish();
 s=await raw();
 assert.ok(s.playerBattlefield.some(c=>c.name===RIDER),'the Rider entered');
 assert.ok(!s.playerExile.some(c=>c.name===RIDER),'it left exile');
 noFallback(s);
 console.log('PASS: Murderous Rider — the table asks which face; Swift End kills the Dragon for 2 life and the card goes on an adventure; cast from exile it is the Rider, unasked.');

 // 2. Birgi as Harnfel.
 await load({battlefield:many('Mountain',5),hand:[BIRGI]});
 await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(BIRGI)});`);
 await cdp.until("return !!document.querySelector('#btn-split-face-1');",5000,'the face question');
 buttons=await faceButtons();
 assert.match(buttons.find(b=>b[0]==='btn-split-face-1')[1],/^Harnfel, Horn of Bounty/);
 await cdp.evaluate("document.querySelector('#btn-split-face-1').click();");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Harnfel, Horn of Bounty');",5000,'Harnfel on the stack');
 s=await raw();
 assert.equal(s.playerBattlefield.filter(c=>c.tapped).length,5,'five lands paid for Harnfel');
 await finish();
 s=await raw();
 const harnfel=s.playerBattlefield.find(c=>c.name==='Harnfel, Horn of Bounty');
 assert.ok(harnfel&&harnfel.modalFront,'Harnfel entered as the back face');
 noFallback(s);
 console.log('PASS: Birgi — cast as Harnfel, Horn of Bounty for {4}{R}, it enters as Harnfel.');

 // 3. A Town on an adventure is played from exile.
 await load({battlefield:[],hand:[],exile:[{name:MIDGAR,castPermission:{by:'player',adventure:true,includeLands:true,sourceName:'Reactor Raid'}}]});
 await cdp.evaluate(`window.__chuckle.do.playLand(${JSON.stringify(MIDGAR)});`);
 await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name===${JSON.stringify(MIDGAR)});`,5000,'the Town played');
 s=await raw();
 assert.ok(!s.playerExile.some(c=>c.name===MIDGAR));
 console.log('PASS: Midgar, City of Mako — on an adventure, its land is played from exile.');

 // 4. An engine seat: Petty Theft, then the Faerie from exile.
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');
 await load({battlefield:['Sol Ring','Plains']},{activePlayer:'ai',priority:'ai',ai:{battlefield:['Island'],hand:[BORROWER],mana:{U:3,C:3},library:base.ai.library}});
 s=await raw();
 const borrower=s.aiHand.find(c=>c.name===BORROWER),ring=s.playerBattlefield.find(c=>c.name==='Sol Ring');
 await cdp.evaluate(`return window.__chuckle.do.aiActions('ai',[{type:'CAST_SPELL',cardId:${JSON.stringify(borrower.instanceId)},castFace:1,targetCardId:${JSON.stringify(ring.instanceId)}}]);`);
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Petty Theft'&&i.controller==='ai');",5000,"the AI's Petty Theft on the stack");
 await finish();
 s=await raw();
 assert.ok(s.playerHand.some(c=>c.name==='Sol Ring'),'Sol Ring bounced');
 assert.ok(s.aiExile.find(c=>c.name===BORROWER)?.castPermission?.adventure,'the Borrower is on an adventure');
 const refused=await cdp.evaluate(`return window.__chuckle.do.aiActions('ai',[{type:'CAST_SPELL',cardId:${JSON.stringify(borrower.instanceId)},castFace:1,targetCardId:${JSON.stringify(ring.instanceId)}}]);`).catch(()=>null);
 void refused;
 await cdp.evaluate('await new Promise(r=>setTimeout(r,400));');
 s=await raw();
 assert.ok(!s.stack.some(i=>i.card.name==='Petty Theft'),'the Adventure is not cast again from exile');
 await cdp.evaluate(`return window.__chuckle.do.aiActions('ai',[{type:'CAST_SPELL',cardId:${JSON.stringify(borrower.instanceId)}}]);`);
 await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(BORROWER)})||window.__chuckle.state.aiBattlefield.some(c=>c.name===${JSON.stringify(BORROWER)});`,5000,'the Faerie cast');
 await finish();
 s=await raw();
 assert.ok(s.aiBattlefield.some(c=>c.name===BORROWER),'the Faerie entered');
 console.log("PASS: an engine seat's Brazen Borrower — Petty Theft named on the action bounces Sol Ring; the Adventure is refused from exile; the Faerie is cast from there.");
 await cdp.evaluate('window.__chuckle.do.holdAi(false);');

 // 5. The card menu offers each face with its own cost.
 await load({battlefield:many('Mountain',3),hand:['Bonecrusher Giant // Stomp']});
 const items=await cdp.evaluate(`
  const el=[...document.querySelectorAll('.hand-fan .mtg-card-container')].find(e=>e.querySelector('img')?.alt==='Bonecrusher Giant // Stomp'||/Bonecrusher/.test(e.textContent));
  if(!el)return 'no card';
  el.click();
  await new Promise(r=>setTimeout(r,300));
  return [...document.querySelectorAll('[id^="btn-cast-"]')].map(b=>[b.id.replace(/-[^-]*_[^-]*$/,''),b.textContent.trim().slice(0,60)]);`);
 assert.ok(Array.isArray(items),'the menu opened: '+JSON.stringify(items));
 assert.ok(items.some(i=>/Cast Bonecrusher Giant/.test(i[1])),'the creature is offered: '+JSON.stringify(items));
 assert.ok(items.some(i=>/Cast Stomp — Adventure/.test(i[1])&&/1.*R|\{1\}\{R\}/.test(i[1])),'the Adventure is offered with its cost: '+JSON.stringify(items));
 console.log('PASS: the card menu offers Bonecrusher Giant and "Stomp — Adventure", each with its own cost.');
}finally{await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(()=>{});cdp.close();}
