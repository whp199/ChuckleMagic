// scripts/drive-hover-peek.mjs — 0.51.0: the hover zoom inside choice
// dialogs and a preview that cannot stick, through the REAL table with real
// pointer input (CDP Input.dispatchMouseEvent — trusted mouseover/mouseout,
// the events React builds onMouseEnter/onMouseLeave from, not a synthetic
// dispatch).
//
// Reported: the hover zoom did nothing in the discard-to-hand-size window,
// and sometimes stayed up after the pointer had left a card until another
// card was hovered and left. Checked here:
//   1. the cleanup discard picker (nine cards at the end step): hovering a
//      card in the dialog shows the preview above it, leaving clears it;
//   2. a stack item: hover it, move to empty space, the preview is gone; a
//      stack item resolving under a still pointer; a hand card cast by
//      double-click under a still pointer.
// Screenshots go to output/hover-peek/.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',
 priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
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

 console.log('ALL PASS');
}finally{cdp.close();}
