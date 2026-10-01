// scripts/drive-ring-131.mjs — the Ring tempts you (EDHREC cluster 131)
// through the REAL table. (1) The human casts Birthday Escape with two
// creatures: the Ring-bearer question opens, the human clicks Grizzly Bears
// and confirms; the Ring is at level 1, the Bears wear the RING badge and the
// scoreboard shows the chip. (2) An engine seat's Ring-bearer (level 3)
// attacks the human: Hill Giant (greater power) is refused as its blocker,
// Nazgûl blocks, and at end of combat the human sacrifices Nazgûl. (3) The
// human's Ring-bearer (level 4) attacks through Confirm Attackers: it loots
// (draw, then the human discards), connects, and each opponent loses 3 life.
// (4) The human casts Nazgûl beside another Nazgûl: the tempt asks, the human
// orders the two "whenever the Ring tempts you" triggers, and each puts a
// counter on each Wraith.
// (5) Boromir is sacrificed: its controller's lone creature becomes the
// Ring-bearer without a question, and gains indestructible. (6) Call of the
// Ring: choosing the bearer offers 2 life for a card, and the human pays
// through the pay-gate modal.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/ring-131.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-ring-131')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget&&(s.stack.length||s.currentPhase!=='main1'))window.__chuckle.do.pass();return false;`,timeout,label);
const ring=(seat='player')=>cdp.evaluate(`return window.__chuckle.do.ring(${JSON.stringify(seat)});`);
const emblem=(controller,tempted)=>({id:'ring_'+controller,controller,kind:'theRing',name:'The Ring',tempted});
const onField=(s,seat,name)=>s[(seat==='player'?'player':seat)+'Battlefield'].find(c=>c.name===name);
const many=(name,n)=>Array(n).fill(name);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
const pickInModal=async name=>{
 await cdp.until(`return !!document.querySelector('[role=button][aria-label=${JSON.stringify(name)}]');`,5000,'the '+name+' choice');
 await cdp.evaluate(`document.querySelector('[role=button][aria-label=${JSON.stringify(name)}]').click();`);
 await cdp.until("const b=document.getElementById('btn-cost-confirm');return b&&!b.disabled;",3000,'Confirm enabled');
 await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Birthday Escape with two creatures: the human is asked.
 await load({battlefield:['Island','Hill Giant','Grizzly Bears'],hand:['Birthday Escape']});
 await cdp.evaluate("window.__chuckle.do.cast('Birthday Escape');");
 await progress("s.pendingResolutionChoice?.resumeKey==='ringBearer'",'the Ring-bearer question');
 let s=await raw();
 assert.deepEqual(s.pendingResolutionChoice.cards.map(c=>c.name),['Hill Giant','Grizzly Bears'],'both creatures offered, the stronger first');
 assert.match(await cdp.evaluate('return document.body.innerText;'),/The Ring tempts you\. Choose a creature you control as your Ring-bearer\./i);
 await pickInModal('Grizzly Bears');
 await progress("!s.stack.length&&!p&&!s.pendingResolutionChoice",'Birthday Escape resolves');
 s=await raw();
 assert.deepEqual(await ring(),{tempted:1,level:1,bearer:'Grizzly Bears'});
 assert.equal(s.playerHand.length,1,'a card drawn');
 assert.equal(await cdp.evaluate("return document.querySelectorAll('[data-ring-bearer]').length;"),1,'the RING badge on one creature');
 assert.equal(await cdp.evaluate("return document.querySelector('[data-ring-seat=\"player\"]')?.getAttribute('data-ring-level');"),'1','the scoreboard chip');
 assert.ok(s.logHistory.some(l=>/\[Ring\] The Ring tempts PLAYER \("Birthday Escape"\) — level 1: .*"Grizzly Bears" is PLAYER's Ring-bearer\./i.test(l)),'the log names the level and the bearer');
 noFallback(s);
 console.log('PASS: Birthday Escape — the Ring-bearer question opens with both creatures; the human picks Grizzly Bears; level 1, badge and chip shown.');

 // 2. An engine seat's Ring-bearer (level 3) attacks; greater power can't block it; the blocker is sacrificed at end of combat.
 await load({battlefield:['Hill Giant','Nazgûl']},{phase:'declareBlockers',activePlayer:'ai',priority:'player',emblems:[emblem('ai',3)],
  ai:{...base.ai,battlefield:[{name:'Llanowar Elves',attacking:'player',tapped:true,ringBearer:{controller:'ai'}}]}});
 await cdp.evaluate("window.__chuckle.do.block('Hill Giant','Llanowar Elves');");
 s=await raw();
 assert.ok(!onField(s,'player','Hill Giant').blocking,'Hill Giant is refused');
 assert.match(await cdp.evaluate('return document.body.innerText;'),/is a Ring-bearer and can.t be blocked by "Hill Giant"/,'the refusal names the Ring');
 await cdp.evaluate("window.__chuckle.do.block('Nazgûl','Llanowar Elves');");
 await cdp.until("return !!window.__chuckle.state.playerBattlefield.find(c=>c.name==='Nazgûl')?.blocking;",5000,'Nazgûl blocks');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Confirm Blocks/i.test(b.textContent)).click();");
 await progress("s.blocksDeclaredBy?.player&&s.stack.some(i=>i.card?.ringBlockSacrifice)",'the Ring\'s block trigger');
 await progress("s.playerGraveyard.some(c=>c.name==='Nazgûl')",'Nazgûl sacrificed at end of combat',40000);
 s=await raw();
 assert.ok(s.logHistory.some(l=>/\[Ring\] "Nazgûl" is sacrificed at end of combat — it blocked the Ring-bearer\./.test(l)),'the end-of-combat sacrifice is logged');
 assert.ok(!s.logHistory.some(l=>/Nazgûl.*dies.*combat damage/i.test(l)));
 noFallback(s);
 console.log('PASS: an engine seat\'s level-3 Ring-bearer — Hill Giant (greater power) is refused as its blocker; Nazgûl blocks and is sacrificed at end of combat.');

 // 3. The human's Ring-bearer (level 4) attacks: loot, connect, each opponent loses 3.
 await load({battlefield:[{name:'Grizzly Bears',ringBearer:{controller:'player'}}],hand:['Swamp'],library:many('Island',6)},
  {phase:'declareAttackers',emblems:[emblem('player',4)]});
 await cdp.evaluate("window.__chuckle.do.mark('Grizzly Bears','ai');");
 await cdp.until("return !!document.getElementById('btn-confirm-attackers');",8000,'Confirm Attackers');
 await cdp.evaluate("document.getElementById('btn-confirm-attackers').click();");
 await progress("window.__chuckle.do.prompt()?.kind==='discard'",'the loot discard');
 s=await raw();
 assert.equal(s.playerHand.length,2,'drew first');
 await cdp.evaluate("window.__chuckle.do.discard('Swamp');");
 await progress("s.combatDamageComplete&&!s.stack.length&&s.ai2Life<40",'combat damage and the drain',40000);
 s=await raw();
 assert.equal(s.aiLife,40-2-3,'2 combat damage and 3 life');
 assert.equal(s.ai2Life,37);assert.equal(s.ai3Life,37);
 assert.ok(s.playerGraveyard.some(c=>c.name==='Swamp'),'the discard');
 noFallback(s);
 console.log('PASS: the human\'s level-4 Ring-bearer attacks — it loots (draw, then discard Swamp), connects for 2, and each opponent loses 3 life.');

 // 4. Nazgûl beside another Nazgûl: both "whenever the Ring tempts you" triggers grow each Wraith.
 await load({battlefield:[...many('Swamp',3),'Nazgûl','Grizzly Bears'],hand:['Nazgûl']});
 await cdp.evaluate("window.__chuckle.do.cast('Nazgûl');");
 await progress("s.pendingResolutionChoice?.resumeKey==='ringBearer'",'the Ring-bearer question');
 s=await raw();
 assert.equal(s.pendingResolutionChoice.cards.length,3,'three creatures offered');
 await pickInModal('Grizzly Bears');
 // Two "whenever the Ring tempts you" triggers at once: the human orders them.
 await progress("s.pendingResolutionChoice?.resumeKey==='triggerOrder'",'the trigger order question');
 assert.deepEqual((await raw()).pendingResolutionChoice.cards.map(c=>c.name),['Nazgûl Ring Trigger','Nazgûl Ring Trigger']);
 await pickInModal('Nazgûl Ring Trigger');
 await progress("!s.stack.length&&!p&&s.playerBattlefield.filter(c=>c.name==='Nazgûl').every(c=>(c.counters?.['+1/+1']||0)===2)",'both Nazgûl triggers',30000);
 s=await raw();
 assert.deepEqual(await ring(),{tempted:1,level:1,bearer:'Grizzly Bears'});
 assert.equal(onField(s,'player','Grizzly Bears').counters?.['+1/+1']||0,0,'the Bears are no Wraith');
 noFallback(s);
 console.log('PASS: Nazgûl beside another Nazgûl — the human picks the Bears; each Nazgûl hears the tempt and every Wraith gets two +1/+1 counters.');

 // 5. Boromir sacrificed: the lone creature becomes the bearer without a question.
 await load({battlefield:['Boromir, Warden of the Tower','Grizzly Bears']});
 await cdp.evaluate("window.__chuckle.do.activate('Boromir, Warden of the Tower');");
 await progress("!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Boromir, Warden of the Tower')&&(s.emblems||[]).some(e=>e.kind==='theRing')",'Boromir resolves');
 s=await raw();
 assert.ok(!s.pendingResolutionChoice,'no question with one creature');
 assert.deepEqual(await ring(),{tempted:1,level:1,bearer:'Grizzly Bears'});
 const indestructible=await cdp.evaluate("const {computeStatics}=await import('/src/engine/statics.js');const {hasKeywordWithStatics}=await import('/src/services/rules.js');const s=window.__chuckle.state;return hasKeywordWithStatics(s.playerBattlefield.find(c=>c.name==='Grizzly Bears'),'indestructible',computeStatics(s));");
 assert.equal(indestructible,true,'the Bears gained indestructible');
 noFallback(s);
 console.log('PASS: Boromir sacrificed — the Bears gain indestructible and become the Ring-bearer with no question asked.');
 // 6. Call of the Ring: choosing the bearer offers 2 life for a card; the human pays through the modal.
 await load({battlefield:['Island','Call of the Ring','Grizzly Bears'],hand:['Birthday Escape']});
 await cdp.evaluate("window.__chuckle.do.cast('Birthday Escape');");
 await progress("window.__chuckle.do.prompt()?.kind==='payGate'",'the Call of the Ring pay-gate');
 assert.equal((await cdp.evaluate('return window.__chuckle.do.prompt();')).cost,'pay 2 life');
 await cdp.evaluate(`const d=document.querySelector('[role=dialog][aria-label="Call of the Ring"]');[...d.querySelectorAll('button[aria-pressed]')].find(b=>/Pay 2 life/.test(b.textContent)).click();`);
 await cdp.until(`const d=document.querySelector('[role=dialog][aria-label="Call of the Ring"]');const b=[...d.querySelectorAll('button')].filter(b=>!b.hasAttribute('aria-pressed')).pop();if(!b||b.disabled)return false;b.click();return true;`,3000,'confirm the payment');
 await progress("!s.stack.length&&!p",'Call of the Ring resolves');
 s=await raw();
 assert.equal(s.playerLife,38,'2 life paid');
 assert.equal(s.playerHand.length,2,'Birthday Escape drew one, Call of the Ring another');
 assert.equal((await ring()).bearer,'Grizzly Bears');
 assert.ok(s.logHistory.some(l=>/\[Pay-gate\] PLAYER pays 2 life for "Call of the Ring"\./.test(l)));
 noFallback(s);
 console.log('PASS: Call of the Ring — the lone creature becomes the bearer; the human pays 2 life through the pay-gate modal and draws.');
}finally{cdp.close();}
