// scripts/drive-stax-132.mjs — the stax statics (EDHREC cluster 132) through
// the REAL table. (1) Cursed Totem on an engine seat: the human's Llanowar
// Elves "Tap for mana" and Prodigal Sorcerer's ability are disabled in the
// card menu with the Totem named, and Angel of the Ruins can still
// plainscycle from the hand. (2) Damping Matrix: Mind Stone taps for {C} and
// its draw is refused; under Stony Silence Smuggler's Copter can't crew.
// (3) The Immortal Sun: the human's Teferi loyalty items are disabled.
// (4) Pithing Needle: the human names Mind Stone in the naming modal; the draw
// is refused and the tap still works. (5) Archon of Emeria: Opt resolves and
// Lightning Bolt is refused. (6) Teferi, Time Raveler on an engine seat: Bolt
// is refused on that seat's turn and resolves in the human's main phase.
// (7) Void Winnower: Grizzly Bears is refused; Mind Spring with X=2 (mana
// value 4) is refused at payment and with X=1 (mana value 3) resolves.
// (8) Silent Arbiter: the second attack mark and the second blocker are
// refused. (9) Pathrazer of Ulamog: Confirm Blocks with two blockers is
// refused. (10) Stormtide Leviathan stops the Bears attacking, not the Angel;
// Brazen Borrower can't block the Bears.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/stax-132.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-stax-132')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget&&s.stack.length)window.__chuckle.do.pass();return false;`,timeout,label);
const many=(name,n)=>Array(n).fill(name);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
const bodyText=()=>cdp.evaluate('return document.body.innerText;');
// The card menu (lib from drive-card-menu.mjs).
const idOf=(name,seat='player')=>cdp.evaluate(`return window.__chuckle.state[${JSON.stringify(seat+'Battlefield')}].find(c=>c.name===${JSON.stringify(name)})?.instanceId;`);
const menu=()=>cdp.evaluate(`const m=document.querySelector('[data-cm-card-menu]');if(!m)return null;return {title:m.dataset.cmCardMenu,text:m.innerText,items:[...m.querySelectorAll('button')].map(b=>({id:b.id,text:b.innerText.replace(/\\s+/g,' ').trim(),disabled:b.disabled,title:b.title||''}))};`);
const closeMenu=async()=>{await cdp.evaluate("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));");await cdp.until("return !document.querySelector('[data-cm-card-menu]');",3000,'menu closed');};
const openMenu=async(name,zone='battlefield')=>{
 if(zone==='hand')await cdp.evaluate(`const el=[...document.querySelectorAll('.hand-fan-card')].find(e=>e.textContent.includes(${JSON.stringify(name)}))?.querySelector('.mtg-card-container');if(!el)throw Error(${JSON.stringify('no hand card '+name)});el.click();`);
 else{const id=await idOf(name);assert.ok(id,`${name} on the battlefield`);
  await cdp.evaluate(`const el=document.querySelector(${JSON.stringify(`[data-cm-card="${id}"]`)})?.querySelector('.mtg-card-container');if(!el)throw Error(${JSON.stringify('no card element for '+name)});el.click();`);}
 await cdp.until("return !!document.querySelector('[data-cm-card-menu]')&&document.querySelector('[data-cm-card-menu]').style.visibility!=='hidden';",5000,`${name}'s menu`);
 await sleep(250);return menu();
};
const itemLike=(m,re)=>m.items.find(i=>re.test(i.text)||re.test(i.id));
const shows=(m,re)=>re.test(m.text)||m.items.some(i=>re.test(i.title)||re.test(i.text));
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Cursed Totem.
 await load({battlefield:['Llanowar Elves','Prodigal Sorcerer',...many('Plains',3)],hand:['Angel of the Ruins'],library:[...many('Plains',4)]},{ai:{...base.ai,battlefield:['Cursed Totem']}});
 let m=await openMenu('Llanowar Elves');
 let tap=itemLike(m,/Tap for mana|btn-tap-/);
 assert.ok(tap&&tap.disabled,'the Elves cannot tap for mana');
 assert.ok(shows(m,/Cursed Totem/),'the Totem is named');
 await closeMenu();
 m=await openMenu('Prodigal Sorcerer');
 const ping=m.items.find(i=>/damage/i.test(i.text)||/btn-ability/.test(i.id));
 assert.ok(ping&&ping.disabled,"the Sorcerer's ability is disabled");
 assert.ok(shows(m,/Cursed Totem/));
 await closeMenu();
 m=await openMenu('Angel of the Ruins','hand');
 const cycle=itemLike(m,/Plainscycling/i);
 assert.ok(cycle&&!cycle.disabled,'plainscycling from the hand stays legal');
 await closeMenu();
 console.log('PASS: Cursed Totem — the Elves\' mana and the Sorcerer\'s ping are disabled with the Totem named; Angel of the Ruins can still plainscycle.');

 // 2. Damping Matrix; Stony Silence.
 await load({battlefield:['Mind Stone','Prodigal Sorcerer'],library:many('Island',4)},{ai:{...base.ai,battlefield:['Damping Matrix']}});
 m=await openMenu('Mind Stone');
 tap=itemLike(m,/Tap for mana|btn-tap-/);
 assert.ok(tap&&!tap.disabled,'Mind Stone still taps for mana');
 const draw=m.items.find(i=>/draw/i.test(i.text));
 assert.ok(draw&&draw.disabled,'its draw is disabled');
 assert.ok(shows(m,/Damping Matrix/));
 await cdp.evaluate(`document.getElementById(${JSON.stringify(tap.id)}).click();`);
 await cdp.until("return (window.__chuckle.state.playerManaPool?.C||0)===1;",5000,'the colourless mana');
 await load({battlefield:["Smuggler's Copter",'Grizzly Bears']},{ai:{...base.ai,battlefield:['Stony Silence']}});
 m=await openMenu("Smuggler's Copter");
 const crew=itemLike(m,/Crew/i);
 assert.ok(crew&&crew.disabled,'crew is disabled');
 assert.ok(shows(m,/Stony Silence/));
 await closeMenu();
 console.log('PASS: Damping Matrix — Mind Stone taps for {C} and its draw is refused; Stony Silence refuses Copter\'s crew.');

 // 3. The Immortal Sun.
 await load({battlefield:['Teferi, Time Raveler']},{ai:{...base.ai,battlefield:['The Immortal Sun']}});
 m=await openMenu('Teferi, Time Raveler');
 const loyal=m.items.filter(i=>/^[+−-]\d/.test(i.text)||/loyalty/i.test(i.id));
 assert.ok(loyal.length>=2&&loyal.every(i=>i.disabled),'every loyalty item is disabled');
 assert.ok(shows(m,/The Immortal Sun/));
 await closeMenu();
 console.log('PASS: The Immortal Sun — the human\'s Teferi loyalty abilities are disabled with the Sun named.');

 // 4. Pithing Needle names Mind Stone.
 await load({battlefield:['Mind Stone','Plains'],hand:['Pithing Needle'],library:many('Island',4)});
 await cdp.evaluate("window.__chuckle.do.cast('Pithing Needle');");
 await progress("!!document.querySelector('[data-card-name-option]')",'the naming modal');
 await cdp.evaluate("const b=[...document.querySelectorAll('[data-card-name-option]')].find(b=>b.dataset.cardNameOption==='Mind Stone');if(!b)throw Error('Mind Stone option missing');b.click();");
 await cdp.evaluate("document.querySelector('#btn-card-name-confirm').click();");
 await progress("s.playerBattlefield.some(c=>c.name==='Pithing Needle'&&c.chosenCardName==='Mind Stone')&&!s.stack.length",'the Needle names Mind Stone');
 m=await openMenu('Mind Stone');
 assert.ok(!itemLike(m,/Tap for mana|btn-tap-/)?.disabled,'the tap still works');
 assert.ok(m.items.find(i=>/draw/i.test(i.text))?.disabled,'the draw is refused');
 assert.ok(shows(m,/Pithing Needle/));
 await closeMenu();
 noFallback(await raw());
 console.log('PASS: Pithing Needle — the human names Mind Stone; its draw is refused and its mana ability still works.');

 // 5. Archon of Emeria.
 await load({battlefield:[...many('Island',2),'Mountain'],hand:['Opt','Lightning Bolt'],library:many('Island',6)},{ai:{...base.ai,battlefield:['Archon of Emeria','Grizzly Bears']}});
 await cdp.evaluate("window.__chuckle.do.cast('Opt');");
 await progress("s.pendingResolutionChoice?.resumeKey==='lookOrder'",'the scry');
 await cdp.evaluate("window.__chuckle.do.resolutionChoice([]);");
 await progress("!s.stack.length&&!s.pendingResolutionChoice&&s.playerGraveyard.some(c=>c.name==='Opt')",'Opt resolves');
 await cdp.evaluate("window.__chuckle.do.cast('Lightning Bolt');");
 await sleep(400);
 let s=await raw();
 assert.ok(s.playerHand.some(c=>c.name==='Lightning Bolt')&&!s.stack.length,'Bolt stays in hand');
 assert.match(await bodyText(),/can.t cast more than one spell each turn/);
 noFallback(s);
 console.log('PASS: Archon of Emeria — Opt resolves, then Lightning Bolt is refused: one spell each turn.');

 // 6. Teferi, Time Raveler on an engine seat.
 await load({battlefield:['Mountain'],hand:['Lightning Bolt'],library:many('Island',6)},{activePlayer:'ai',phase:'upkeep',priority:'player',ai:{...base.ai,battlefield:['Teferi, Time Raveler','Grizzly Bears']}});
 await cdp.evaluate("window.__chuckle.do.cast('Lightning Bolt');");
 await sleep(400);
 s=await raw();
 assert.ok(s.playerHand.some(c=>c.name==='Lightning Bolt')&&!s.stack.length,'refused on the engine seat\'s turn');
 assert.match(await bodyText(),/only any time you could cast a sorcery/);
 await load({battlefield:['Mountain'],hand:['Lightning Bolt'],library:many('Island',6)},{ai:{...base.ai,battlefield:['Teferi, Time Raveler','Grizzly Bears']}});
 await cdp.evaluate("window.__chuckle.do.cast('Lightning Bolt');");
 await progress("['targeting','zoneTarget'].includes(window.__chuckle.do.prompt()?.kind)||s.stack.length",'Bolt announced');
 const kind=await cdp.evaluate('return window.__chuckle.do.prompt()?.kind;');
 if(kind==='zoneTarget')await cdp.evaluate("window.__chuckle.do.zoneTarget('Grizzly Bears');");
 else if(kind==='targeting')await cdp.evaluate("window.__chuckle.do.target('Grizzly Bears','ai');");
 await progress("!s.stack.length&&s.aiGraveyard.some(c=>c.name==='Grizzly Bears')",'Bolt resolves');
 noFallback(await raw());
 console.log('PASS: Teferi, Time Raveler — Bolt is refused on the engine seat\'s turn and resolves in the human\'s own main phase.');

 // 7. Void Winnower.
 await load({battlefield:['Forest'],hand:['Grizzly Bears','Mind Spring'],library:many('Island',6),mana:{U:6,G:1}},{ai:{...base.ai,battlefield:['Void Winnower']}});
 await cdp.evaluate("window.__chuckle.do.cast('Grizzly Bears');");
 await sleep(400);
 s=await raw();
 assert.ok(s.playerHand.some(c=>c.name==='Grizzly Bears')&&!s.stack.length,'the Bears are refused');
 assert.match(await bodyText(),/even mana value \(this one is 2\)/);
 const payX=async x=>{
  await cdp.evaluate("window.__chuckle.do.cast('Mind Spring');");
  await cdp.until(`return !!document.querySelector('input[type="number"]');`,5000,'X input');
  await cdp.evaluate(`const input=document.querySelector('input[type="number"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(String(x))});input.dispatchEvent(new Event('input',{bubbles:true}));`);
  await sleep(150);
  await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>/Pay & Cast/.test(b.innerText));if(!b)throw Error('no Pay & Cast');if(b.disabled)throw new Error('Payment disabled');b.click();`);
  await sleep(400);
 };
 await payX(2);
 s=await raw();
 assert.ok(s.playerHand.some(c=>c.name==='Mind Spring')&&!s.stack.length,'X=2 (mana value 4) is refused at payment');
 // Review of the play report 2026-10-27 fix — logged without the card's name
 // (a card in hand is named in the human's toast only; the AI seats read the log).
 assert.ok(s.logHistory.some(l=>/even mana value \(this one is 4\)/.test(l))&&!s.logHistory.some(l=>/^Rules:.*Mind Spring/.test(l)),'the refusal is logged, without naming the card in hand');
 await payX(1);
 await progress("!s.stack.length&&s.playerGraveyard.some(c=>c.name==='Mind Spring')",'Mind Spring resolves');
 s=await raw();
 assert.equal(s.playerHand.length,2,'Bears and one drawn card');
 console.log('PASS: Void Winnower — Grizzly Bears (2) is refused; Mind Spring with X=2 (4) is refused at payment and with X=1 (3) resolves.');
 // 8. Silent Arbiter: one attacker, one blocker.
 await load({battlefield:['Grizzly Bears','Hill Giant']},{phase:'declareAttackers',ai:{...base.ai,battlefield:['Silent Arbiter']}});
 await cdp.evaluate("window.__chuckle.do.mark('Grizzly Bears','ai');");
 await cdp.evaluate("window.__chuckle.do.mark('Hill Giant','ai');");
 await sleep(300);
 s=await raw();
 assert.deepEqual(s.playerBattlefield.filter(c=>c.proposedAttack).map(c=>c.name),['Grizzly Bears'],'the second mark is refused');
 assert.match(await bodyText(),/no more than 1 creature can attack each combat/);
 await cdp.until("return !!document.getElementById('btn-confirm-attackers');",8000,'Confirm Attackers');
 await cdp.evaluate("document.getElementById('btn-confirm-attackers').click();");
 await cdp.until("return window.__chuckle.state.playerBattlefield.some(c=>c.attacking);",8000,'the declaration');
 assert.deepEqual((await raw()).playerBattlefield.filter(c=>c.attacking).map(c=>c.name),['Grizzly Bears']);
 await load({battlefield:['Grizzly Bears','Serra Angel']},{phase:'declareBlockers',activePlayer:'ai',priority:'player',
  ai:{...base.ai,battlefield:['Silent Arbiter',{name:'Hill Giant',attacking:'player',tapped:true},{name:'Llanowar Elves',attacking:'player',tapped:true}]}});
 await cdp.evaluate("window.__chuckle.do.block('Serra Angel','Hill Giant');");
 await cdp.until("return !!window.__chuckle.state.playerBattlefield.find(c=>c.name==='Serra Angel')?.blocking;",5000,'the first block');
 await cdp.evaluate("window.__chuckle.do.block('Grizzly Bears','Llanowar Elves');");
 await sleep(300);
 s=await raw();
 assert.ok(!s.playerBattlefield.find(c=>c.name==='Grizzly Bears').blocking,'the second blocker is refused');
 assert.match(await bodyText(),/"Silent Arbiter": no more than 1 creature can block this combat/);
 noFallback(s);
 console.log('PASS: Silent Arbiter — the second attack mark and the second blocker are refused, naming the Arbiter.');

 // 9. Pathrazer of Ulamog: three or more blockers.
 await load({battlefield:['Grizzly Bears','Grizzly Bears','Hill Giant']},{phase:'declareBlockers',activePlayer:'ai',priority:'player',
  ai:{...base.ai,battlefield:[{name:'Pathrazer of Ulamog',attacking:'player',tapped:true}]}});
 await cdp.evaluate("window.__chuckle.do.block('Grizzly Bears','Pathrazer of Ulamog');");
 await cdp.until("return window.__chuckle.state.playerBattlefield.filter(c=>c.blocking).length>=1;",5000,'a Bears block');
 await cdp.evaluate("window.__chuckle.do.block('Hill Giant','Pathrazer of Ulamog');");
 await cdp.until("return window.__chuckle.state.playerBattlefield.filter(c=>c.blocking).length===2;",5000,'two blockers');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Confirm Blocks/i.test(b.textContent)).click();");
 await sleep(400);
 s=await raw();
 assert.ok(!s.blocksDeclaredBy?.player,'two blockers are not enough');
 assert.match(await bodyText(),/can.t be blocked except by 3 or more creatures/);
 const third=await cdp.evaluate("return window.__chuckle.state.playerBattlefield.find(c=>!c.blocking).instanceId;");
 assert.ok(third,'a third creature is free');
 await load({battlefield:['Grizzly Bears','Grizzly Bears','Hill Giant']},{phase:'declareBlockers',activePlayer:'ai',priority:'player',
  ai:{...base.ai,battlefield:['Silent Arbiter',{name:'Pathrazer of Ulamog',attacking:'player',tapped:true}]}});
 await cdp.evaluate("window.__chuckle.do.block('Grizzly Bears','Pathrazer of Ulamog');");
 await sleep(300);
 assert.equal((await raw()).playerBattlefield.filter(c=>c.blocking).length,0,'a block that can never be completed is refused at once');
 assert.match(await bodyText(),/needs 3 more blockers, and "Silent Arbiter" leaves room for 1 this combat/);
 console.log('PASS: Pathrazer of Ulamog — Confirm Blocks with two blockers is refused (three or more); under Silent Arbiter even the first blocker is refused.');

 // 10. Stormtide Leviathan; Brazen Borrower.
 await load({battlefield:['Grizzly Bears','Serra Angel']},{phase:'declareAttackers',ai:{...base.ai,battlefield:['Stormtide Leviathan']}});
 await cdp.evaluate("window.__chuckle.do.mark('Grizzly Bears','ai');");
 await sleep(300);
 s=await raw();
 assert.ok(!s.playerBattlefield.find(c=>c.name==='Grizzly Bears').proposedAttack,'the Bears cannot attack');
 assert.match(await bodyText(),/"Grizzly Bears" can.t attack \("Stormtide Leviathan"\)/);
 await cdp.evaluate("window.__chuckle.do.mark('Serra Angel','ai');");
 await cdp.until("return !!window.__chuckle.state.playerBattlefield.find(c=>c.name==='Serra Angel')?.proposedAttack;",5000,'the Angel may attack');
 await load({battlefield:['Brazen Borrower']},{phase:'declareBlockers',activePlayer:'ai',priority:'player',
  ai:{...base.ai,battlefield:[{name:'Grizzly Bears',attacking:'player',tapped:true}]}});
 await cdp.evaluate("window.__chuckle.do.block('Brazen Borrower // Petty Theft','Grizzly Bears');");
 await sleep(300);
 assert.ok(!(await raw()).playerBattlefield[0].blocking,'the Borrower cannot block the Bears');
 assert.match(await bodyText(),/can block only creatures with flying/);
 console.log('PASS: Stormtide Leviathan stops the Bears attacking and not the Angel; Brazen Borrower cannot block the Bears.');
}finally{cdp.close();}
