// scripts/drive-hover-peek.mjs — 0.51.0: the hover zoom inside choice
// dialogs, a preview that cannot stick, and "View battlefield" from a choice,
// through the REAL table with real input (CDP Input.dispatchMouseEvent and
// dispatchKeyEvent — trusted mouseover/mouseout, the events React builds
// onMouseEnter/onMouseLeave from, not a synthetic dispatch).
//
// Reported: the hover zoom did nothing in the discard-to-hand-size window,
// and sometimes stayed up after the pointer had left a card until another
// card was hovered and left. Checked here:
//   1. the cleanup discard picker (nine cards at the end step): hovering a
//      card in the dialog shows the preview above it, leaving clears it;
//   2. a stack item: hover it, move to empty space, the preview is gone; a
//      stack item resolving under a still pointer; a hand card cast by
//      double-click under a still pointer.
// And: a choice dialog covered the whole table, so "which permanent" was
// answered without seeing the board.
//   3. an Annihilator sacrifice: the View battlefield handle (and Space) hide
//      the dialog — still mounted — ring the candidates, let a board card be
//      hovered, swallow board clicks, and Esc / Space / Back return to the
//      same question with its pick and focus; a library search keeps its
//      typed text, and Space in its search box types;
//   4. the overload prompt's Cancel Cast closes it.
// And, from the 0.51.0 review: a tile (3) and a checkbox (3b) the player TABBED
// to keep Space as their own key — it toggles them, never peeks — while a
// clicked or restored focus still peeks; and (3c) a choice that opens during
// a peek ends it with focus inside that choice, not in the older dialog it
// covers.
// And, from the final review: (5) a sacrifice dialog draws a tapped
// candidate upright and centred in its tile with a TAPPED chip, and the
// focused first tile's ring is not clipped by the scroll box.
// Screenshots go to output/hover-peek/ (09/10 at 1366x768).
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',
 priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
const casualties=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-casualties-139.json',import.meta.url),'utf8'));
// The Annihilator attacker drive-annihilator.mjs uses: its trigger makes the
// human sacrifice two permanents, a choice with no Cancel.
const ELDRAZI={name:'It That Betrays',typeLine:'Creature — Eldrazi',manaCost:'{12}',cmc:12,power:'11',toughness:'11',
 rulesText:'Annihilator 2 (Whenever this creature attacks, defending player sacrifices two permanents.)\nWhenever an opponent sacrifices a nontoken permanent, put that card onto the battlefield under your control.'};
for(const card of [...corpus.cards,...casualties.cards.filter(c=>c.name==='Damn'),ELDRAZI])storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const W=1600,H=1000;
const cdp=await connect(),empty={library:Array(12).fill('Forest')};
const raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=async(player,extra={})=>{const r=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'hover-peek',phase:'main1',activePlayer:'player',priority:'player',
 player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);assert.equal(r.ok,true);await sleep(300);};
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget&&!s.pendingResolutionChoice)window.__chuckle.do.pass();return false;`,timeout,label);
const shot=async name=>{await mkdir('output/hover-peek',{recursive:true});const r=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile(`output/hover-peek/${name}.png`,Buffer.from(r.result.data,'base64'));};

// Real pointer input. The pointer's last position is kept, so a "1px move"
// is a move from wherever it rests.
let at={x:5,y:5};
const move=async(x,y)=>{at={x:Math.round(x),y:Math.round(y)};await cdp.send('Input.dispatchMouseEvent',{type:'mouseMoved',x:at.x,y:at.y,button:'none',buttons:0});await sleep(60);};
const press=async(clickCount=1)=>{
 await cdp.send('Input.dispatchMouseEvent',{type:'mousePressed',x:at.x,y:at.y,button:'left',buttons:1,clickCount});
 await cdp.send('Input.dispatchMouseEvent',{type:'mouseReleased',x:at.x,y:at.y,button:'left',buttons:0,clickCount});
 await sleep(60);
};
const dblclick=async()=>{await press(1);await press(2);};
const keyDown=(k,code,vk,text)=>cdp.send('Input.dispatchKeyEvent',{type:'keyDown',key:k,code,windowsVirtualKeyCode:vk,nativeVirtualKeyCode:vk,...(text?{text}:{})});
const keyUp=(k,code,vk)=>cdp.send('Input.dispatchKeyEvent',{type:'keyUp',key:k,code,windowsVirtualKeyCode:vk,nativeVirtualKeyCode:vk});
const key=async(k,code,vk,text)=>{await keyDown(k,code,vk,text);await keyUp(k,code,vk);await sleep(80);};
const nudge=()=>move(at.x+1,at.y);
const center=async selector=>{const r=await cdp.evaluate(`const el=document.querySelector(${JSON.stringify(selector)});if(!el)return null;const b=el.getBoundingClientRect();return {x:b.left+b.width/2,y:b.top+b.height/2,w:b.width,h:b.height};`);
 assert.ok(r&&r.w>0,`${selector} is on screen`);return r;};
// The preview element (CardPreview's root), its card, its key and its layer.
const preview=()=>cdp.evaluate("const p=document.querySelector('[data-cm-card-preview]');return p?{name:p.dataset.cmCardPreview,key:p.dataset.cmPreviewKey,z:getComputedStyle(p).zIndex}:null;");
const previewShows=(name,label)=>cdp.until(`return document.querySelector('[data-cm-card-preview]')?.dataset.cmCardPreview===${JSON.stringify(name)};`,4000,label,{every:100});
const previewGone=(label,timeout=3000)=>cdp.until("return !document.querySelector('[data-cm-card-preview]');",timeout,label,{every:100});
// The hover key the browser's hit test puts under the pointer right now.
const keyUnderPointer=()=>cdp.evaluate(`return document.elementFromPoint(${at.x},${at.y})?.closest('[data-cm-hover]')?.getAttribute('data-cm-hover')||null;`);
// After the hovered element went away under a still pointer: gone at once, or
// — when the same card is still drawn elsewhere — gone after the first pixel
// of movement, unless the pointer now rests on another card (then that one).
const settledAfterUnmount=async label=>{
 await sleep(400);
 let p=await preview();if(!p)return 'cleared at once';
 await nudge();await sleep(250);p=await preview();
 const under=await keyUnderPointer();
 assert.ok(!p||(under&&p.key===under),`${label}: the preview is gone, or shows the card now under the pointer (preview ${JSON.stringify(p)}, under ${under})`);
 return p?`now shows ${p.name}, the card under the pointer`:'cleared on the first pixel of movement';
};

try{
 // A reused profile can serve a module from its memory cache across the
 // reload, so the drive would test the build before the last edit.
 await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:W,height:H,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. The cleanup discard: nine cards in hand at the end step.
 await load({battlefield:['Forest','Island'],hand:['Llanowar Elves','Grizzly Bears','Counterspell','Ponder','Forest','Island','Swamp','Mountain','Plains']},{phase:'end'});
 await progress("s.pendingResolutionChoice?.resumeKey==='cleanupDiscard'",'the cleanup discard picker');
 const req=(await raw()).pendingResolutionChoice;
 const first=req.cards[0],second=req.cards[1];
 let c=await center(`#cost-pick-${first.instanceId} .mtg-card-container`);
 await move(c.x,c.y);
 await previewShows(first.name,'the preview of a card in the discard picker');
 let p=await preview();assert.equal(p.z,'6000','the preview sits above the picker');
 assert.equal(await cdp.evaluate(`return !!document.elementFromPoint(${at.x},${at.y})?.closest('#cost-pick-${first.instanceId}');`),true,'the preview never steals the hit test');
 await shot('01-cleanup-discard-hover');
 c=await center(`#cost-pick-${second.instanceId} .mtg-card-container`);
 await move(c.x,c.y);await previewShows(second.name,'the next card replaces it');
 await move(20,H-20);await previewGone('leaving the card clears the preview');
 console.log(`PASS: the cleanup discard picker previews ${first.name} and ${second.name} on hover (z 6000, above the dialog), and clears on leave.`);
 // Answer it with real clicks; the picker closes under the pointer.
 for(const card of [first,second]){c=await center(`#cost-pick-${card.instanceId} .mtg-card-container`);await move(c.x,c.y);await press();}
 await cdp.until("return !document.getElementById('btn-cost-confirm').disabled;",3000,'two picked');
 await previewShows(second.name,'the last hovered card is still previewed');
 await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
 await cdp.until("return !window.__chuckle.state.pendingResolutionChoice;",5000,'the discard is answered');
 console.log(`PASS: the picker closed under a still pointer — ${await settledAfterUnmount('closed picker')}.`);

 // 2a. A stack item: it had an enter and no leave.
 await load({battlefield:['Forest','Island','Mountain'],hand:[]},{stack:[{card:'Llanowar Elves',controller:'ai'}]});
 await cdp.until("return !!document.querySelector('[data-cm-stack-item]');",5000,'the stack item');
 c=await center('[data-cm-stack-item]');
 await move(c.x,c.y);await previewShows('Llanowar Elves','the stack item previews');
 await shot('02-stack-item-hover');
 // Empty space in the stack panel, right of the cascade.
 const gap=await cdp.evaluate("const it=document.querySelector('[data-cm-stack-item]').getBoundingClientRect();return {x:it.right+160,y:it.top+it.height/2};");
 await move(gap.x,gap.y);
 assert.equal(await keyUnderPointer(),null,'the probe point is empty space');
 await previewGone('moving off the stack item clears the preview (it used to stay up)');
 await shot('03-stack-item-left');
 console.log('PASS: a stack item previews on hover and the preview clears when the pointer moves to empty space.');
 // 2b. …and when it resolves under a still pointer.
 await move(c.x,c.y);await previewShows('Llanowar Elves','the stack item previews again');
 await cdp.evaluate('window.__chuckle.do.pass();');
 await progress('!s.stack.length','the Elves resolve');
 console.log(`PASS: the stack item resolved under a still pointer — ${await settledAfterUnmount('resolved stack item')}.`);

 // 2c. A hand card cast by double-click under a still pointer.
 await load({battlefield:['Forest','Island'],hand:['Sol Ring']});
 c=await center('.hand-fan-card .mtg-card-container');
 await move(c.x,c.y);await previewShows('Sol Ring','the hand card previews');
 await dblclick();
 await cdp.until("const s=window.__chuckle.state;return !s.playerHand.some(c=>c.name==='Sol Ring');",5000,'Sol Ring leaves the hand');
 await shot('04-hand-cast');
 console.log(`PASS: a hand card cast by double-click under a still pointer — ${await settledAfterUnmount('cast hand card')}.`);
 await progress('!s.stack.length','Sol Ring resolves');

 // 3. The board peek: an Annihilator sacrifice, a choice with no Cancel and
 //    battlefield candidates.
 await load({battlefield:['Island','Sol Ring','Anger']},{ai2:{...empty,battlefield:[ELDRAZI.name]},stack:[{card:ELDRAZI.name,controller:'ai2',triggerEvent:'attack',defender:'player'}]});
 await progress("s.pendingResolutionChoice?.resumeKey==='annihilator'",'the annihilator sacrifice');
 const choice=(await raw()).pendingResolutionChoice;
 const ids=Object.fromEntries((await raw()).playerBattlefield.map(card=>[card.name,card.instanceId]));
 assert.equal(await cdp.evaluate("return document.querySelector('[data-cm-choice-overlay]')?.dataset.cmChoiceOverlay;"),'open');
 await cdp.until("return !!document.getElementById('btn-board-peek');",3000,'the View battlefield handle');
 // Pick the Island first, with a real click: the peek must keep it.
 c=await center(`#cost-pick-${ids.Island}`);await move(c.x,c.y);await press();
 assert.equal(await cdp.evaluate(`return document.getElementById('cost-pick-${ids.Island}').getAttribute('aria-pressed');`),'true');
 await shot('05-peek-handle');
 c=await center('#btn-board-peek');await move(c.x,c.y);await press();
 await cdp.until("return document.querySelector('[data-cm-choice-overlay]')?.dataset.cmChoiceOverlay==='peeking';",3000,'peeking');
 const hidden=await cdp.evaluate("const o=document.querySelector('[data-cm-choice-overlay]');return {visibility:getComputedStyle(o).visibility,inert:o.hasAttribute('inert'),bar:!!document.querySelector('[data-cm-board-peek=bar]'),focus:document.activeElement?.id,handle:!!document.getElementById('btn-board-peek')};");
 assert.deepEqual(hidden,{visibility:'hidden',inert:true,bar:true,focus:'btn-board-peek-back',handle:false},'the dialog hides (still mounted), the bar takes focus');
 await cdp.until("return document.querySelectorAll('[data-cm-peek-ring]').length===3;",3000,'a ring on each candidate');
 assert.equal(await cdp.evaluate(`return document.querySelector('[data-cm-peek-ring="${ids.Island}"]')?.dataset.picked;`),'1','the picked Island wears the rose ring');
 await shot('06-peeking');
 console.log('PASS: View battlefield hides the sacrifice dialog (visibility, inert, still mounted), focuses Back, and rings the three candidates — the picked one rose.');
 // Hover zoom on the board while looking.
 c=await center(`[data-cm-card="${ids['Sol Ring']}"] .mtg-card-container`);await move(c.x,c.y);
 assert.equal(await cdp.evaluate(`return !!document.elementFromPoint(${at.x},${at.y})?.closest('[data-cm-card="${ids['Sol Ring']}"]');`),true,'the board is hit-tested through the hidden dialog');
 await previewShows('Sol Ring','a board card previews while peeking');
 await shot('07-peek-hover');
 // The click shield: a click on the card, and on the stack panel's pass button.
 const facts=()=>cdp.evaluate("const s=window.__chuckle.state;return JSON.stringify([s.playerBattlefield.map(c=>[c.name,!!c.tapped]),s.stack.length,s.priorityPlayer,s.currentPhase,s.pendingResolutionChoice?.resumeKey]);");
 const before=await facts();
 await press();await press(2);
 const pass=await cdp.evaluate("const b=[...document.querySelectorAll('button')].find(b=>/Pass Priority|Next Step|End Step/i.test(b.textContent)&&b.getBoundingClientRect().width>0);if(!b)return null;const r=b.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,text:b.textContent.trim()};");
 if(pass){await move(pass.x,pass.y);await press();}
 await sleep(400);
 assert.equal(await cdp.evaluate("return !!document.querySelector('[data-cm-card-menu]');"),false,'no card menu opened');
 assert.equal(await facts(),before,'nothing on the board changed');
 assert.equal(await cdp.evaluate("return document.querySelector('[data-cm-choice-overlay]').dataset.cmChoiceOverlay;"),'peeking','still peeking');
 console.log(`PASS: while peeking, clicks on the board${pass?` and on "${pass.text}"`:''} do nothing; hover still zooms.`);
 // Esc comes back, with the pick and the focus kept.
 await key('Escape','Escape',27);
 await cdp.until("return document.querySelector('[data-cm-choice-overlay]')?.dataset.cmChoiceOverlay==='open';",3000,'back to the choice');
 const back=await cdp.evaluate(`return {pressed:document.getElementById('cost-pick-${ids.Island}').getAttribute('aria-pressed'),focus:document.activeElement?.id,resume:window.__chuckle.state.pendingResolutionChoice?.resumeKey,preview:!!document.querySelector('[data-cm-card-preview]')};`);
 assert.deepEqual(back,{pressed:'true',focus:`cost-pick-${ids.Island}`,resume:choice.resumeKey,preview:false},'the question, its pick and its focus are as they were');
 console.log('PASS: Esc returns to the same question — the Island still picked, focus back on it, the preview cleared.');
 // A Space tap toggles; a second tap returns; holding Space peeks only while held.
 await key(' ','Space',32);
 await cdp.until("return document.querySelector('[data-cm-choice-overlay]')?.dataset.cmChoiceOverlay==='peeking';",3000,'a Space tap peeks');
 await key(' ','Space',32);
 await cdp.until("return document.querySelector('[data-cm-choice-overlay]')?.dataset.cmChoiceOverlay==='open';",3000,'a second tap returns');
 await keyDown(' ','Space',32);await sleep(550);
 assert.match(await cdp.evaluate("return document.querySelector('[data-cm-board-peek=bar]')?.textContent||'';"),/Release Space/,'holding Space peeks in hold mode');
 await shot('08-peek-hold');
 await keyUp(' ','Space',32);
 await cdp.until("return document.querySelector('[data-cm-choice-overlay]')?.dataset.cmChoiceOverlay==='open';",3000,'releasing Space returns');
 assert.equal(await cdp.evaluate(`return document.getElementById('cost-pick-${ids.Island}').getAttribute('aria-pressed');`),'true','Space never toggled the focused tile');
 console.log('PASS: a Space tap toggles the peek, a second tap returns, holding Space peeks until it is released; the focused tile is never toggled.');
 // The same at a laptop's 1366×768.
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1366,height:768,deviceScaleFactor:1,mobile:false});await sleep(500);
 await shot('09-peek-handle-1366');
 await key(' ','Space',32);
 await cdp.until("return document.querySelector('[data-cm-choice-overlay]')?.dataset.cmChoiceOverlay==='peeking';",3000,'peeking at 1366×768');
 await sleep(300);
 // A ring is cut to what its card shows, so a lane squeezed off a short
 // window rings only what is on screen.
 // 0.51.0 (fix pass) — and NOT vacuously: with the stack panel up, my lane
 // was squeezed off this window and the check passed on zero rings. The hand
 // tray folds while peeking (body[data-cm-peeking]), so all three candidates
 // are on screen and ringed.
 await cdp.until("return document.querySelectorAll('[data-cm-peek-ring]').length===3;",3000,'a ring on each candidate at 1366×768');
 const fold=await cdp.evaluate("const t=document.querySelector('.cm-hand-tray');return {peeking:document.body.hasAttribute('data-cm-peeking'),tray:Math.round(t.getBoundingClientRect().height),lane:Math.round(document.querySelector('[data-cm-battlefield=\"player\"]').getBoundingClientRect().height)};");
 assert.ok(fold.peeking&&fold.tray<=44,`the hand tray folds while peeking (${JSON.stringify(fold)})`);
 const rings1366=await cdp.evaluate("return [...document.querySelectorAll('[data-cm-peek-ring]')].map(r=>{const b=r.getBoundingClientRect();return b.top>=-3&&b.bottom<=innerHeight+3&&b.right<=innerWidth+3&&b.height>=20;});");
 assert.ok(rings1366.length===3&&rings1366.every(Boolean),`every ring at 1366×768 is on screen and whole (${JSON.stringify(rings1366)})`);
 await shot('10-peeking-1366');
 await key(' ','Space',32);
 await cdp.until("return document.querySelector('[data-cm-choice-overlay]')?.dataset.cmChoiceOverlay==='open';",3000,'back at 1366×768');
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:W,height:H,deviceScaleFactor:1,mobile:false});await sleep(400);
 // A tile reached with Tab keeps Space: it toggles, it does not peek.
 const overlayState=()=>cdp.evaluate("return document.querySelector('[data-cm-choice-overlay]')?.dataset.cmChoiceOverlay;");
 const pressedOf=name=>cdp.evaluate(`return document.getElementById('cost-pick-${ids[name]}').getAttribute('aria-pressed');`);
 assert.equal(await cdp.evaluate('return document.activeElement?.id;'),`cost-pick-${ids.Island}`,'focus is back on the Island tile');
 await key('Tab','Tab',9);
 assert.equal(await cdp.evaluate('return document.activeElement?.id;'),`cost-pick-${ids['Sol Ring']}`,'Tab moves to the Sol Ring tile');
 await key(' ','Space',32);await sleep(150);
 assert.equal(await overlayState(),'open','Space on a tabbed-to tile does not peek');
 assert.equal(await pressedOf('Sol Ring'),'true','Space toggles the tabbed-to tile on');
 await shot('10b-tabbed-tile-toggled');
 await key(' ','Space',32);await sleep(150);
 assert.equal(await pressedOf('Sol Ring'),'false','and off again');
 assert.equal(await overlayState(),'open');
 // A click elsewhere in the dialog ends the keyboard's claim: Space peeks again.
 c=await center('[data-cm-choice-overlay] > div:first-child span');await move(c.x,c.y);await press();
 await key(' ','Space',32);
 await cdp.until("return document.querySelector('[data-cm-choice-overlay]')?.dataset.cmChoiceOverlay==='peeking';",3000,'Space peeks again after a click');
 await key(' ','Space',32);
 await cdp.until("return document.querySelector('[data-cm-choice-overlay]')?.dataset.cmChoiceOverlay==='open';",3000,'and returns');
 assert.equal(await pressedOf('Island'),'true','the Island is still picked');
 console.log('PASS: a tile reached with Tab keeps Space — it toggles on and off without peeking; after a click Space peeks again.');
 // Answer it: the peek never changed the answer.
 c=await center(`#cost-pick-${ids['Sol Ring']}`);await move(c.x,c.y);await press();
 c=await center('#btn-cost-confirm');await move(c.x,c.y);await press();
 await cdp.until("return !window.__chuckle.state.pendingResolutionChoice;",5000,'the sacrifice is answered');
 await progress('!s.stack.length','the stack resolves');
 assert.deepEqual((await raw()).playerBattlefield.map(card=>card.name),['Anger'],'Island and Sol Ring were sacrificed');
 assert.equal(await cdp.evaluate("return !!document.getElementById('btn-board-peek');"),false,'no handle without a choice open');
 console.log('PASS: the sacrifice answered after peeking takes exactly the Island and Sol Ring; the handle leaves with the dialog.');

 // 3b. A library search: typing a space in its search box is typing, and the
 //     typed text survives a peek.
 await load({battlefield:['Forest','Forest'],hand:['Rampant Growth'],library:['Island','Forest','Mountain','Swamp','Plains','Forest']});
 await cdp.evaluate("window.__chuckle.do.cast('Rampant Growth');");
 await progress("!!document.querySelector('[data-cm-choice-overlay] input')",'the library search');
 c=await center('[data-cm-choice-overlay] input');await move(c.x,c.y);await press();
 await cdp.send('Input.insertText',{text:'Is'});
 await key(' ','Space',32,' ');
 assert.equal(await cdp.evaluate("return document.querySelector('[data-cm-choice-overlay]').dataset.cmChoiceOverlay;"),'open','Space in the search box does not peek');
 c=await center('#btn-board-peek');await move(c.x,c.y);await press();
 await cdp.until("return document.querySelector('[data-cm-choice-overlay]')?.dataset.cmChoiceOverlay==='peeking';",3000,'peeking over the search');
 await shot('11-peek-library-search');
 c=await center('#btn-board-peek-back');await move(c.x,c.y);await press();
 await cdp.until("return document.querySelector('[data-cm-choice-overlay]')?.dataset.cmChoiceOverlay==='open';",3000,'back to the search');
 await cdp.until("return document.activeElement===document.querySelector('[data-cm-choice-overlay] input');",1500,'focus back in the search box',{every:50}).catch(()=>{});
 const typed=await cdp.evaluate("const i=document.querySelector('[data-cm-choice-overlay] input');return {value:i.value,focused:document.activeElement===i};");
 assert.deepEqual(typed,{value:'Is ',focused:true},'the typed search text and its focus survive the peek');
 console.log('PASS: a library search — Space typed into its search box, not a peek; the Back button returns to the same search with "Is " still typed.');
 // Its "Show Valid Search Targets Only" checkbox, reached with Tab, toggles on Space.
 await key('Tab','Tab',9);
 const box=()=>cdp.evaluate("const a=document.activeElement;return a?.type==='checkbox'?{checked:a.checked,label:a.parentElement?.textContent.trim()}:null;");
 const before3b=await box();
 assert.ok(before3b&&/Show Valid Search Targets Only/.test(before3b.label),`Tab reaches the checkbox (${JSON.stringify(before3b)})`);
 await key(' ','Space',32);await sleep(150);
 assert.equal(await cdp.evaluate("return document.querySelector('[data-cm-choice-overlay]').dataset.cmChoiceOverlay;"),'open','Space on the tabbed-to checkbox does not peek');
 assert.equal((await box())?.checked,!before3b.checked,'Space toggles the checkbox');
 await shot('11b-checkbox-toggled');
 await key(' ','Space',32);await sleep(150);
 assert.equal((await box())?.checked,before3b.checked,'and back');
 console.log('PASS: the library search\'s "Show Valid Search Targets Only" checkbox, reached with Tab, toggles on Space (it used to peek).');
 await cdp.evaluate("window.__chuckle.do.closeComponentPrompts?.();");

 // 3c. A choice that opens during a peek: the zone browser is open and the
 //     player is looking past it when the Annihilator trigger resolves.
 await load({battlefield:['Island','Sol Ring','Anger'],graveyard:['Forest']},{ai2:{...empty,battlefield:[ELDRAZI.name]},stack:[{card:ELDRAZI.name,controller:'ai2',triggerEvent:'attack',defender:'player'}]});
 await cdp.evaluate("window.__chuckle.do.openZone('graveyard');");
 await cdp.until("return document.querySelectorAll('[data-cm-choice-overlay]').length===1&&!!document.getElementById('btn-board-peek');",5000,'the zone browser, with the handle');
 await move(20,H-20);
 await key(' ','Space',32);
 await cdp.until("return document.querySelector('[data-cm-choice-overlay]')?.dataset.cmChoiceOverlay==='peeking';",3000,'peeking past the zone browser');
 await cdp.until("const s=window.__chuckle.state;if(s.pendingResolutionChoice?.resumeKey==='annihilator')return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;",25000,'the sacrifice opens mid-peek');
 await cdp.until("const o=[...document.querySelectorAll('[data-cm-choice-overlay]')];return o.length===2&&o.every(x=>x.dataset.cmChoiceOverlay==='open');",3000,'the new question ends the peek');
 await cdp.until("return /^cost-pick-/.test(document.activeElement?.id||'');",1500,'focus inside the new question',{every:50}).catch(()=>{});
 const focus3c=await cdp.evaluate("const a=document.activeElement;const o=a?.closest('[data-cm-choice-overlay]');return {id:a?.id||a?.tagName,z:o?Number(o.style.zIndex):null,top:Math.max(...[...document.querySelectorAll('[data-cm-choice-overlay]')].map(x=>Number(x.style.zIndex)||0))};");
 assert.ok(/^cost-pick-/.test(focus3c.id)&&focus3c.z===focus3c.top,`focus is on the new question's first tile, not in the zone browser under it (${JSON.stringify(focus3c)})`);
 await shot('11c-choice-opened-mid-peek');
 console.log(`PASS: a choice that opened during a peek ends it with focus on its own first tile (${focus3c.id}), not in the zone browser it covers.`);
 for(const name of ['Island','Sol Ring']){const id=(await raw()).playerBattlefield.find(card=>card.name===name).instanceId;c=await center(`#cost-pick-${id}`);await move(c.x,c.y);await press();}
 c=await center('#btn-cost-confirm');await move(c.x,c.y);await press();
 await cdp.until("return !window.__chuckle.state.pendingResolutionChoice;",5000,'the sacrifice is answered (3c)');
 await cdp.evaluate("window.__chuckle.do.closeComponentPrompts?.();");
 await key('Escape','Escape',27);
 await progress('!s.stack.length','the stack resolves (3c)');

 // 4. Overload's Cancel Cast closed the evoke prompt instead, so it did nothing.
 await load({battlefield:['Swamp','Swamp','Plains','Plains'],hand:['Damn']},{ai:{...empty,battlefield:['Grizzly Bears']}});
 await cdp.evaluate("window.__chuckle.do.cast('Damn');");
 await cdp.until("return [...document.querySelectorAll('[data-cm-choice-overlay] button')].some(b=>b.textContent.trim()==='Cancel Cast');",5000,'the overload choice');
 await shot('12-overload-choice');
 const cancel=await cdp.evaluate("const b=[...document.querySelectorAll('[data-cm-choice-overlay] button')].find(b=>b.textContent.trim()==='Cancel Cast');const r=b.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};");
 await move(cancel.x,cancel.y);await press();
 await cdp.until("return !document.querySelector('[data-cm-choice-overlay]');",3000,'the overload choice closes');
 assert.ok((await raw()).playerHand.some(card=>card.name==='Damn'),'Damn stays in hand');
 console.log('PASS: the overload prompt\'s Cancel Cast closes it and casts nothing.');

 // 5. (0.51.0, the final review) A sacrifice dialog with TAPPED candidates:
 //    each card upright and centred in its tile, a tapped one with a TAPPED
 //    chip (a tapped permanent was drawn landscape and clipped, its P/T cut
 //    off, every card at the left of its tile), and the focused first tile's
 //    ring not clipped by the scroll box — at 1600x1000 and 1366x768.
 for(const [w,h] of [[W,H],[1366,768]]){
  await cdp.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
  await load({battlefield:[{name:'Grizzly Bears',tapped:true},{name:'Sol Ring',tapped:true},'Island',{name:'Forest',tapped:true}]},{ai2:{...empty,battlefield:[ELDRAZI.name]},stack:[{card:ELDRAZI.name,controller:'ai2',triggerEvent:'attack',defender:'player'}]});
  await progress("s.pendingResolutionChoice?.resumeKey==='annihilator'",'the annihilator sacrifice (5)');
  await cdp.until("return document.querySelectorAll('[id^=\"cost-pick-\"]').length===4;",3000,'four tiles');
  const tiles=await cdp.evaluate(`const scroll=document.querySelector('[id^="cost-pick-"]').parentElement.getBoundingClientRect();
   return [...document.querySelectorAll('[id^="cost-pick-"]')].map(t=>{const b=t.getBoundingClientRect(),c=t.querySelector('.mtg-card').getBoundingClientRect();
    return {name:t.getAttribute('aria-label'),turned:!!t.querySelector('.mtg-card.tapped'),chip:!!t.querySelector('[data-cm-dialog-tapped]'),
     left:c.left-b.left,right:b.right-c.right,inset:{l:b.left-scroll.left,t:b.top-scroll.top},w:c.width,h:c.height};});`);
  for(const t of tiles){
   assert.equal(t.turned,false,`${w}x${h}: ${t.name} is drawn upright in its tile`);
   assert.ok(t.h>t.w,`${w}x${h}: ${t.name}'s card is portrait (${Math.round(t.w)}x${Math.round(t.h)})`);
   assert.ok(Math.abs(t.left-t.right)<=1.5,`${w}x${h}: ${t.name} is centred in its tile (${t.left.toFixed(1)} | ${t.right.toFixed(1)})`);
   assert.equal(t.chip,['Grizzly Bears','Sol Ring','Forest'].includes(t.name),`${w}x${h}: ${t.name} ${t.chip?'wears':'has no'} TAPPED chip`);
   assert.ok(t.inset.l>=6&&t.inset.t>=6,`${w}x${h}: ${t.name}'s tile sits clear of the scroll box's edge, so its focus ring shows whole (${JSON.stringify(t.inset)})`);
  }
  await shot(`13-sacrifice-tapped-tiles-${w}`);
  for(const name of ['Island','Forest']){const id=(await raw()).playerBattlefield.find(card=>card.name===name).instanceId;c=await center(`#cost-pick-${id}`);await move(c.x,c.y);await press();}
  c=await center('#btn-cost-confirm');await move(c.x,c.y);await press();
  await cdp.until("return !window.__chuckle.state.pendingResolutionChoice;",5000,'the sacrifice is answered (5)');
  await progress('!s.stack.length','the stack resolves (5)');
 }
 console.log('PASS: a sacrifice dialog draws its tapped candidates upright and centred with a TAPPED chip, its first tile\'s ring unclipped, at 1600x1000 and 1366x768.');

 console.log('ALL PASS');
}finally{cdp.close();}
