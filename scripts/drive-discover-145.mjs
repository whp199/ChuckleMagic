// scripts/drive-discover-145.mjs — discover (EDHREC cluster 145) through the
// REAL table, four seats. (1) The human casts Trumpeting Carnosaur: its entry
// discovers 5, exiling down to Opt, and the human puts Opt into their hand.
// (2) The human casts Hit the Mother Lode: it discovers 10, the human casts the
// found Opt free, and nine tapped Treasures arrive. (3) With Pantlaza out, the
// human casts Regisaur Alpha: its entry and its Dinosaur token's each trigger
// Pantlaza; the human declines the first "Discover N" on the table's own
// buttons and takes the second, and Opt goes to the hand.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/discover-145.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-discover-145')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(extra)=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...(extra.player||{})}})});`);
// Walk the table: answer the discover window with `pick` ('hand' or 'cast'),
// keep a scry on top, and pass whenever the human holds priority.
const walk=(until,label,pick)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt(),d=window.__chuckle.do;
 if(${until})return true;
 if(s.pendingResolutionCast?.controller==='player'){d.chooseModes(${pick==='hand'?'s.pendingResolutionCast.cardIds.length':'0'});return false;}
 if(p?.kind==='resolutionChoice'){d.resolutionChoice([]);return false;}
 if(s.priorityPlayer==='player'&&!p)d.pass();return false;`,60000,label);
const field=(s,seat='player')=>s[seat+'Battlefield']||[];
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
const mountains=n=>Array.from({length:n},()=>'Mountain');
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Trumpeting Carnosaur, the found card to the hand.
 await load({player:{hand:['Trumpeting Carnosaur'],library:['Forest','Colossal Dreadmaw','Opt','Island','Island'],battlefield:mountains(6)}});
 await cdp.evaluate("window.__chuckle.do.cast('Trumpeting Carnosaur');");
 await walk("!s.stack.length&&!s.pendingResolutionCast&&s.playerBattlefield.some(c=>c.name==='Trumpeting Carnosaur')&&s.playerHand.some(c=>c.name==='Opt')",'the discover','hand');
 let s=await raw();
 assert.ok(s.playerHand.some(c=>c.name==='Opt'),'Opt went to the hand');
 assert.ok(s.logHistory.some(l=>/\[Discover\].*puts "Opt" into their hand/.test(l)),'logged');
 noFallback(s);
 console.log('PASS: Trumpeting Carnosaur — discover 5 exiles down to Opt, and the human puts it into their hand.');

 // 2. Hit the Mother Lode, the found card cast free.
 await load({player:{hand:['Hit the Mother Lode'],library:['Forest','Opt','Island','Island','Island'],battlefield:mountains(7)}});
 await cdp.evaluate("window.__chuckle.do.cast('Hit the Mother Lode');");
 await walk("!s.stack.length&&!s.pendingResolutionCast&&s.playerGraveyard.some(c=>c.name==='Hit the Mother Lode')&&s.playerGraveyard.some(c=>c.name==='Opt')",'the discover and Opt','cast');
 s=await raw();
 const treasures=field(s).filter(c=>/Treasure/.test(c.typeLine||''));
 assert.equal(treasures.length,9,'nine Treasures');
 assert.ok(treasures.every(t=>t.tapped),'tapped');
 noFallback(s);
 console.log('PASS: Hit the Mother Lode — discover 10 finds Opt, the human casts it free, and nine tapped Treasures arrive.');

 // 3. Pantlaza's may, answered on the table's buttons: decline one, take one.
 await load({player:{hand:['Regisaur Alpha'],library:['Forest','Opt','Island','Island','Island'],battlefield:['Pantlaza, Sun-Favored',...mountains(3),'Forest','Forest']}});
 await cdp.evaluate("window.__chuckle.do.cast('Regisaur Alpha');");
 const asked="/^Discover \\d$/.test((s.pendingResolutionChoice?.labels||[])[0]||'')";
 // The options modal (the box around "You may discover"): pick the label,
 // then press its own "Resolve (1 / 1)".
 const inModal=`const t=[...document.querySelectorAll('*')].filter(e=>/You may discover/.test(e.textContent||'')&&e.children.length<40).at(-1);
  let box=t;for(let i=0;i<8&&box&&box.querySelectorAll('button').length<3;i++)box=box.parentElement;const bs=[...(box?box.querySelectorAll('button'):[])];`;
 const click=async label=>{
  const pick=await cdp.evaluate(`${inModal}const b=bs.find(b=>b.textContent.trim()===${JSON.stringify(label)});if(b)b.click();return !!b;`);
  await new Promise(r=>setTimeout(r,300));
  return pick&&await cdp.evaluate(`${inModal}const b=bs.find(b=>/^Resolve \\(/.test(b.textContent.trim())&&!b.disabled);if(b)b.click();return !!b;`);
 };
 await walk(asked,'the first may','hand');
 s=await raw();
 const first=s.pendingResolutionChoice.labels[0];
 assert.deepEqual(s.pendingResolutionChoice.labels,[first,'Decline']);
 assert.ok(await click('Decline'),'the Decline button is on the table');
 await walk(`${asked}&&s.pendingResolutionChoice.labels[0]!==${JSON.stringify(first)}`,'the second may','hand');
 s=await raw();
 const second=s.pendingResolutionChoice.labels[0];
 assert.ok(await click(second),`the ${second} button is on the table`);
 await walk("!s.stack.length&&!s.pendingResolutionCast&&!s.pendingResolutionChoice&&s.playerHand.some(c=>c.name==='Opt')",'the discover','hand');
 s=await raw();
 assert.deepEqual([first,second].sort(),['Discover 3','Discover 4'],'the token\'s toughness and Regisaur Alpha\'s');
 assert.ok(s.logHistory.some(l=>l.includes(`declines — ${first.toLowerCase()}`)),'the decline is logged');
 assert.ok(s.logHistory.some(l=>new RegExp(`\\[Discover\\].*discovers ${second.slice(-1)}`).test(l)),'the discover is logged');
 assert.ok(s.playerHand.some(c=>c.name==='Opt'),'Opt went to the hand');
 noFallback(s);
 console.log(`PASS: Pantlaza — Regisaur Alpha and its token each trigger; the human declines "${first}" and takes "${second}", and Opt goes to the hand.`);
}finally{cdp.close();}
