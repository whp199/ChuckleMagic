// scripts/drive-graveyard-family.mjs — the graveyard family (EDHREC cluster
// 109) through the REAL table. The human casts Life from the Loam and picks
// three different lands in its graveyard, one per slot; at its next draw
// step, with Loam in the graveyard, takes the dredge offer instead of the
// draw; casts Agadeem's Awakening at X=2 and picks two creature cards of
// different mana values through the zone-target choice; and activates Conduit
// of Worlds, picks Sol Ring, casts it from the graveyard through the
// once-only window, and is refused a second spell that turn — while a seat
// that already cast a spell gets no window at all.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/graveyard-family.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-graveyard-family')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingResolutionChoice)window.__chuckle.do.pass();return false;`,timeout,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingResolutionChoice','resolved stack');
const names=cards=>cards.map(c=>c.name);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Life from the Loam: three different lands, one per slot; the taken card is not offered again.
 await load({hand:['Life from the Loam'],graveyard:['Forest','Island','Swamp','Grizzly Bears'],mana:{G:2}});
 await cdp.evaluate("window.__chuckle.do.cast('Life from the Loam');");
 await progress("p&&/target/i.test(p.kind)",'the first land slot');
 let offered=await cdp.evaluate('return window.__chuckle.do.prompt().candidates;');
 assert.deepEqual(offered.sort(),['Forest','Island','Swamp'],'lands only');
 await cdp.evaluate("window.__chuckle.do.zoneTarget('Forest');");
 await progress("p?.kind==='zoneTarget'&&p.candidates.length===2",'the second land slot');
 offered=await cdp.evaluate('return window.__chuckle.do.prompt().candidates;');
 assert.deepEqual(offered.sort(),['Island','Swamp'],'the Forest is taken');
 await cdp.evaluate("window.__chuckle.do.zoneTarget('Island');");
 await progress("p?.kind==='zoneTarget'&&p.candidates.length===1",'the third land slot');
 await cdp.evaluate("window.__chuckle.do.zoneTarget('Swamp');");
 await progress("s.stack.some(i=>i.card.name==='Life from the Loam'&&i.targetGroups?.length===3)",'Loam on the stack with three groups');
 await finish();
 let s=await raw();
 assert.deepEqual(names(s.playerHand).sort(),['Forest','Island','Swamp'],'three lands in hand');
 assert.deepEqual(names(s.playerGraveyard).sort(),['Grizzly Bears','Life from the Loam'],'Loam in the graveyard, the Bears untouched');
 noFallback(s);
 console.log('PASS: Life from the Loam — three different lands, one per slot, return to hand.');

 // 2. Dredge at the draw step: the offer replaces the draw; taking it mills three and returns Loam.
 await load({graveyard:['Life from the Loam'],hand:['Grizzly Bears']},{phase:'upkeep'});
 await cdp.evaluate('window.__chuckle.do.nextStep();');
 await cdp.until("return window.__chuckle.state.pendingResolutionChoice?.resumeKey==='dredgeDraw';",10000,'the dredge offer at the draw step');
 s=await raw();
 assert.equal(s.currentPhase,'draw');
 assert.equal(s.playerLibrary.length,12,'nothing drawn yet');
 assert.equal(s.pendingResolutionChoice.labels.length,2);
 await cdp.evaluate('window.__chuckle.do.resolutionChoice(0);');
 await cdp.until("return !window.__chuckle.state.pendingResolutionChoice;",10000,'the dredge settles');
 s=await raw();
 assert.equal(s.playerLibrary.length,9,'three milled');
 assert.deepEqual(names(s.playerHand).sort(),['Grizzly Bears','Life from the Loam'],'Loam back in hand, nothing drawn');
 assert.equal(s.playerGraveyard.length,3,'the three milled cards');
 assert.ok(s.logHistory.some(l=>/\[Dredge\] PLAYER mills 3 cards instead of drawing and returns "Life from the Loam" to their hand\./.test(l)));
 noFallback(s);
 console.log('PASS: dredge — the human takes the offer at its draw step, mills three and returns Loam instead of drawing.');

 // 3. Agadeem's Awakening at X=2: two creature cards of different mana values through the zone-target choice.
 await load({hand:["Agadeem's Awakening // Agadeem, the Undercrypt"],graveyard:['Memnite','Grizzly Bears','Grizzly Bears','Trained Armodon'],mana:{B:5}});
 await cdp.evaluate(`window.__chuckle.do.cast("Agadeem's Awakening // Agadeem, the Undercrypt");`);
 await progress("p?.kind==='manaPayment'",'the X payment');
 await cdp.evaluate('window.__chuckle.do.payX(2);');
 await progress("p&&/target/i.test(p.kind)",'the graveyard picks');
 offered=await cdp.evaluate('return window.__chuckle.do.prompt().candidates;');
 assert.deepEqual(offered.sort(),['Grizzly Bears','Grizzly Bears','Memnite'],'creature cards with mana value 2 or less');
 await cdp.evaluate("window.__chuckle.do.zoneTargets('Memnite','Grizzly Bears');");
 await progress("s.stack.some(i=>/Agadeem/.test(i.card.name)&&i.targetCardIds?.length===2)",'Agadeem on the stack with two targets');
 await finish();
 s=await raw();
 assert.deepEqual(names(s.playerBattlefield).sort(),['Grizzly Bears','Memnite'],'both entered');
 assert.deepEqual(names(s.playerGraveyard).sort(),["Agadeem's Awakening // Agadeem, the Undercrypt",'Grizzly Bears','Trained Armodon']);
 noFallback(s);
 console.log("PASS: Agadeem's Awakening — X paid first, then two creature cards of different mana values picked from the graveyard and returned.");

 // 4. Conduit of Worlds: the once-only window — Sol Ring cast from the graveyard, then a second spell refused; a seat that cast already gets no window.
 await load({battlefield:['Conduit of Worlds'],graveyard:['Sol Ring','Forest'],hand:['Grizzly Bears'],mana:{C:1,G:2}});
 await cdp.evaluate("window.__chuckle.do.activate('Conduit of Worlds');");
 await progress("s.stack.some(i=>/Conduit/.test(i.card.name))",'the Conduit ability on the stack');
 await progress("p?.kind==='cardPick'||!!s.pendingCardPick",'the graveyard pick');
 offered=await cdp.evaluate('return (window.__chuckle.state.pendingCardPick?.candidateIds||[]).length;');
 await cdp.evaluate("window.__chuckle.do.pickCards('Sol Ring');");
 await finish();
 s=await raw();
 const ring=s.playerGraveyard.find(c=>c.name==='Sol Ring');
 assert.ok(ring?.castPermission?.lockAfter&&ring.castPermission.onlyIfNoSpellsCastThisTurn,'Sol Ring carries the once-only window');
 await cdp.evaluate("window.__chuckle.do.cast('Sol Ring');");
 await progress("s.stack.some(i=>i.card.name==='Sol Ring')",'Sol Ring cast from the graveyard');
 await finish();
 s=await raw();
 assert.ok(s.playerBattlefield.some(c=>c.name==='Sol Ring'),'Sol Ring on the battlefield');
 assert.deepEqual(s.castLockThisTurn,[{seat:'player',scope:'spells',source:'Conduit of Worlds',self:true}],'the self lock is stamped');
 await cdp.evaluate("try{window.__chuckle.do.cast('Grizzly Bears');}catch(e){}");
 await cdp.evaluate('await new Promise(r=>setTimeout(r,800));');
 s=await raw();
 assert.ok(!s.stack.some(i=>i.card.name==='Grizzly Bears')&&s.playerHand.some(c=>c.name==='Grizzly Bears'),'the second spell is refused this turn');
 noFallback(s);
 // …and a seat that already cast a spell this turn gets no window.
 await load({battlefield:['Conduit of Worlds'],graveyard:['Sol Ring'],hand:['Grizzly Bears'],mana:{G:2}});
 await cdp.evaluate("window.__chuckle.do.cast('Grizzly Bears');");
 await progress("s.stack.some(i=>i.card.name==='Grizzly Bears')",'the Bears cast');
 await finish();
 await cdp.evaluate("window.__chuckle.do.activate('Conduit of Worlds');");
 await progress("s.stack.some(i=>/Conduit/.test(i.card.name))",'the Conduit ability on the stack');
 await finish();
 s=await raw();
 assert.ok(!s.playerGraveyard.find(c=>c.name==='Sol Ring')?.castPermission,'no window after a spell this turn');
 assert.ok(s.logHistory.some(l=>/has already cast a spell this turn — no cast window opens/.test(l)));
 console.log('PASS: Conduit of Worlds — the once-only window casts Sol Ring from the graveyard, locks out a second spell, and does not open for a seat that already cast.');
}finally{cdp.close();}
