// scripts/drive-card-menu.mjs — the card menu (0.28.0) through the REAL
// table: click a card, read what the menu offers, press it.
//
// Reported: the old menu — a row of tiny icons inside the card — "is ugly and
// doesn't respect context". Checked here, with the rules on: a hand land's
// Play land, then the same menu refusing the second land drop and saying why;
// a hand cycler's printed Cycling with its cost; a sorcery's Cast; a land's
// Tap for mana, then its Untap taking back the floated mana; a creature in a
// main phase opening nothing; another seat's permanent opening nothing;
// Daretti's loyalty abilities; Lightning Greaves' Equip; in the declare
// attackers step the creature's Attack and the summoning-sick one's reason;
// in the declare blockers step Block…, the attacker clicked, Cancel block;
// the menu drawn full size beside a card in a scaled pod lane; and, with
// sandbox mode on, another seat's permanent offering the manual tools.
// Screenshots go to output/card-menu/.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/card-menu.json',import.meta.url),'utf8'));
const storageFor=sandbox=>{
 const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:sandbox?'true':'false'};
 return storage;
};
const cards=[...await fixture('included-precons'),...await fixture('edhrec-ward-costs')];
const withCards=storage=>{for(const c of cards)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});return storage;};
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(extra)=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra})});`);
const shot=async name=>{await mkdir('output/card-menu',{recursive:true});const r=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile(`output/card-menu/${name}.png`,Buffer.from(r.result.data,'base64'));};
const idOf=async(zone,name,seat='player')=>cdp.evaluate(`return window.__chuckle.state[${JSON.stringify(seat+zone)}].find(c=>c.name===${JSON.stringify(name)})?.instanceId;`);
// Click a card: a permanent by its lane wrapper, a hand card by the fan. A
// pod seat's lane draws its cards as thumbnails until it is focused, so it
// is focused first (a click on its rail).
const clickCard=async(zone,name,seat='player')=>{
 const id=await idOf(zone==='hand'?'Hand':'Battlefield',name,seat);assert.ok(id,`${name} is in ${seat}'s ${zone}`);
 const sel=zone==='hand'?'.hand-fan-card':`[data-cm-card=${JSON.stringify(id)}]`;
 if(zone!=='hand'&&seat!=='player'){
  await cdp.evaluate(`document.querySelector('[data-cm-seat-lane=${JSON.stringify(seat)}][data-cm-seat-rail]')?.click();`);
  await cdp.until(`return !!document.querySelector(${JSON.stringify(sel+' .mtg-card-container:not([data-cm-card-lite])')});`,5000,`${seat}'s lane focused`);
 }
 await cdp.evaluate(`const el=${zone==='hand'
  ?`[...document.querySelectorAll(${JSON.stringify(sel)})].find(e=>e.textContent.includes(${JSON.stringify(name)}))?.querySelector('.mtg-card-container')`
  :`document.querySelector(${JSON.stringify(sel)})?.querySelector('.mtg-card-container')`};if(!el)throw Error('no card element for '+${JSON.stringify(name)});el.click();`);
 return id;
};
const menu=()=>cdp.evaluate(`const m=document.querySelector('[data-cm-card-menu]');if(!m)return null;return {title:m.dataset.cmCardMenu,items:[...m.querySelectorAll('button')].map(b=>({id:b.id,text:b.innerText.replace(/\\s+/g,' ').trim(),disabled:b.disabled}))};`);
const openMenu=async(zone,name,seat='player')=>{await clickCard(zone,name,seat);await cdp.until("return !!document.querySelector('[data-cm-card-menu]')&&document.querySelector('[data-cm-card-menu]').style.visibility!=='hidden';",5000,`${name}'s menu`);await sleep(300);return menu();};
const noMenu=async(zone,name,seat='player')=>{await clickCard(zone,name,seat);await sleep(400);assert.equal(await menu(),null,`${name} opens no menu`);};
const closeMenu=async()=>{await cdp.evaluate("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));");await cdp.until("return !document.querySelector('[data-cm-card-menu]');",3000,'menu closed');};
const press=async id=>{await cdp.evaluate(`const b=document.getElementById(${JSON.stringify(id)});if(!b)throw Error('no item '+${JSON.stringify(id)});if(b.disabled)throw Error('item disabled: '+${JSON.stringify(id)});b.click();`);};
const item=(m,prefix)=>m.items.find(i=>i.id.startsWith(prefix));
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,withCards(storageFor(false)));await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. The hand, in the human's own main phase.
 const main={player:{...base.player,hand:['Forest','Forgotten Cave','Rampant Growth'],battlefield:['Forest','Mountain','Grizzly Bears','Lightning Greaves','Daretti, Scrap Savant']},ai2:{...base.ai2,battlefield:['Grizzly Bears','Forest']}};
 await load(main);
 let m=await openMenu('hand','Forest');
 await shot('01-hand-land');
 assert.equal(m.title,'Forest');
 assert.match(item(m,'btn-cast-').text,/^Play land/);assert.equal(item(m,'btn-cast-').disabled,false);
 assert.ok(!m.items.some(i=>i.id.startsWith('btn-discard-')),'no manual discard with the rules on');
 await press(item(m,'btn-cast-').id);
 await cdp.until("return window.__chuckle.state.playerBattlefield.filter(c=>c.name==='Forest').length===2;",5000,'the Forest is played');
 m=await openMenu('hand','Forgotten Cave');
 await shot('02-hand-land-drop-used');
 assert.equal(item(m,'btn-cast-').disabled,true,'the second land drop is refused in the menu');
 assert.match(item(m,'btn-cast-').text,/already played a land this turn/);
 assert.match(item(m,'btn-cycle-').text,/^Cycling/);
 await closeMenu();
 m=await openMenu('hand','Rampant Growth');
 assert.match(item(m,'btn-cast-').text,/^Cast/);assert.equal(item(m,'btn-cast-').disabled,false);
 await closeMenu();
 console.log('PASS: the hand — Play land, then the used land drop named on the next land; Cycling with its cost; Cast.');

 // 2. Permanents in the main phase.
 const forestId=await idOf('Battlefield','Forest');
 await cdp.evaluate(`document.querySelector('[data-cm-card=${JSON.stringify(forestId)}] .mtg-card-container').click();`);
 await cdp.until("return !!document.querySelector('[data-cm-card-menu]');",5000,'the Forest menu');await sleep(300);
 m=await menu();
 assert.match(item(m,'btn-tap-').text,/Tap for mana/);
 await shot('03-land-tap');
 await press(item(m,'btn-tap-').id);
 await cdp.until("return window.__chuckle.state.playerManaPool.G===1;",5000,'the Forest floats {G}');
 await cdp.evaluate(`document.querySelector('[data-cm-card=${JSON.stringify(forestId)}] .mtg-card-container').click();`);
 await cdp.until("return !!document.querySelector('[data-cm-card-menu]');",5000,'the tapped Forest menu');await sleep(300);
 m=await menu();
 assert.match(item(m,'btn-tap-').text,/Untap.*take back/);
 await shot('04-land-untap');
 await press(item(m,'btn-tap-').id);
 await cdp.until("return window.__chuckle.state.playerManaPool.G===0;",5000,'the floated {G} is taken back');
 await noMenu('battlefield','Grizzly Bears');
 await noMenu('battlefield','Grizzly Bears','ai2');
 m=await openMenu('battlefield','Daretti, Scrap Savant');
 await shot('05-planeswalker');
 const loyalty=m.items.filter(i=>i.id.startsWith('btn-activate-'));
 assert.ok(loyalty.length>=2,'the walker lists its loyalty abilities');
 await closeMenu();
 m=await openMenu('battlefield','Lightning Greaves');
 assert.ok(m.items.some(i=>i.id.startsWith('btn-activate-')&&/Equip|\{0\}/.test(i.text)&&!i.disabled),'Equip is offered in the main phase');
 await closeMenu();
 console.log('PASS: permanents — Tap for mana then Untap taking the {G} back; a creature and another seat\'s permanent open nothing; the walker\'s loyalty abilities; Equip.');

 // 3. The declare attackers step.
 await load({...main,phase:'declareAttackers',player:{...main.player,hand:[],battlefield:['Grizzly Bears',{name:'Llanowar Elves',summoningSickness:true}]}});
 m=await openMenu('battlefield','Grizzly Bears');
 await shot('06-attack');
 assert.match(item(m,'btn-attack-').text,/^Attack/);assert.equal(item(m,'btn-attack-').disabled,false);
 await press(item(m,'btn-attack-').id);
 await cdp.until("return !!document.querySelector('[id^=btn-attack-target-]')||window.__chuckle.state.playerBattlefield.some(c=>c.proposedAttack);",5000,'the attack is marked or its target asked');
 if(await cdp.evaluate("return !!document.getElementById('btn-attack-target-ai2');"))await cdp.evaluate("document.getElementById('btn-attack-target-ai2').click();");
 await cdp.until("return window.__chuckle.state.playerBattlefield.find(c=>c.name==='Grizzly Bears').proposedAttack===true;",5000,'Grizzly Bears marked');
 m=await openMenu('battlefield','Grizzly Bears');
 assert.match(item(m,'btn-attack-').text,/Remove from attack/);
 await closeMenu();
 m=await openMenu('battlefield','Llanowar Elves');
 assert.equal(item(m,'btn-attack-').disabled,true);assert.match(item(m,'btn-attack-').text,/summoning sickness/);
 await shot('07-attack-sick');
 await closeMenu();
 console.log('PASS: declare attackers — Attack marks the creature, Remove from attack after it, and a summoning-sick creature says why it cannot.');

 // 4. The declare blockers step: an engine seat attacks the human.
 await load({...main,phase:'declareBlockers',activePlayer:'ai',priority:'player',player:{...main.player,hand:[],battlefield:['Grizzly Bears',{name:'Llanowar Elves',tapped:true}]},ai:{...base.ai,battlefield:[{name:'Llanowar Elves',attacking:'player',tapped:true}]}});
 // The attacking seat's lane is focused first, so the attacker is drawn as a
 // card (a collapsed rail's click focuses the lane rather than picking it).
 await cdp.evaluate("document.querySelector('[data-cm-seat-lane=\"ai\"][data-cm-seat-rail]')?.click();");
 const dragon=await idOf('Battlefield','Llanowar Elves','ai');
 await cdp.until(`return !!document.querySelector('[data-cm-card=${JSON.stringify(dragon)}] .mtg-card-container:not([data-cm-card-lite])');`,5000,"the attacker's lane focused");
 m=await openMenu('battlefield','Grizzly Bears');
 await shot('08-block');
 assert.match(item(m,'btn-block-').text,/^Block/);
 await press(item(m,'btn-block-').id);
 await cdp.evaluate(`document.querySelector('[data-cm-card=${JSON.stringify(dragon)}]').click();`);
 await cdp.until("return window.__chuckle.state.playerBattlefield.find(c=>c.name==='Grizzly Bears').blocking;",5000,'Grizzly Bears blocks');
 m=await openMenu('battlefield','Grizzly Bears');
 assert.match(item(m,'btn-block-').text,/Cancel block/);
 await closeMenu();
 m=await openMenu('battlefield','Llanowar Elves');
 assert.equal(item(m,'btn-block-').disabled,true);assert.match(item(m,'btn-block-').text,/tapped/);
 await closeMenu();
 noFallback(await raw());
 console.log('PASS: declare blockers — Block… then the attacker clicked assigns the block, Cancel block after it, and a tapped creature says why it cannot.');

 // 5. Sandbox mode: the manual tools, on any seat's permanent.
 await openApp(cdp,withCards(storageFor(true)));await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot (sandbox)');
 await load(main);
 m=await openMenu('battlefield','Grizzly Bears','ai2');
 await shot('09-sandbox');
 // Full size and beside the card, though the pod lane draws the card scaled down.
 const bearsId=await idOf('Battlefield','Grizzly Bears','ai2');
 const box=await cdp.evaluate(`const r=e=>{const b=e.getBoundingClientRect();return {l:b.left,r:b.right,t:b.top,b:b.bottom,w:b.width};};return {menu:r(document.querySelector('[data-cm-card-menu]')),card:r(document.querySelector('[data-cm-card=${JSON.stringify(bearsId)}] .mtg-card-container'))};`);
 assert.ok(box.card.w<125,`the lane draws the card scaled (${box.card.w}px wide)`);
 assert.ok(box.menu.w>=260,`the menu is drawn full size (${box.menu.w}px wide)`);
 assert.ok(box.menu.l>=box.card.r||box.menu.r<=box.card.l||box.menu.t>=box.card.b||box.menu.b<=box.card.t,'the menu does not cover its card');
 for(const prefix of ['btn-tap-','btn-counter-','btn-bounce-','btn-exile-','btn-destroy-'])assert.ok(item(m,prefix),`sandbox offers ${prefix}`);
 await press(item(m,'btn-counter-').id);
 await cdp.until("return (window.__chuckle.state.ai2Battlefield.find(c=>c.name==='Grizzly Bears').counters||{})['+1/+1']===1;",5000,'the counter is added');
 console.log('PASS: sandbox — another seat\'s permanent in a scaled pod lane gets the full-size menu beside it, with Tap, the counters and the moves; adding a counter lands on that seat\'s permanent.');
}finally{cdp.close();}
