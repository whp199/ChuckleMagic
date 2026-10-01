// scripts/drive-nth-146.mjs — "If this is the second time this ability has
// resolved this turn" (EDHREC cluster 146) through the REAL table, four seats.
// (1) The human's Tannuk, with Exploration for a second land drop: each land
// pings each opponent, and the second draws a card. (2) Scythecat Cub: a
// counter on the targeted Cub, then its counters doubled. (3) Nissa: mana each
// time, and the second time an Elf from the library into the hand. (4) Ashling:
// casting Opt rummages — the human picks the discard on the real picker before
// the draw — and her red mana stays as the step ends. (5) Rumor Gatherer: two
// creature spells resolve (their triggers are not forced onto the stack) — a
// scry, then a draw instead.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/nth-146.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-nth-146')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(extra)=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...(extra.player||{})}})});`);
// Walk the table: aim a target at `aim`, pick Green for "any color", keep a
// scry on top, and pass whenever the human holds priority with no question.
const walk=(until,label,aim='Scythecat Cub',ms=60000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt(),d=window.__chuckle.do;
 if(${until})return true;
 if(p?.kind==='targeting'){d.target(${JSON.stringify(aim)},'player');return false;}
 if(p?.kind==='chooseOne'){const i=(p.labels||[]).findIndex(l=>/Green/.test(l));d.choose(i<0?0:i);return false;}
 if(p?.kind==='resolutionChoice'){d.resolutionChoice([]);return false;}
 if(s.priorityPlayer==='player'&&!p&&!s.pendingDiscardRequest)d.pass();return false;`,ms,label);
const field=(s,seat='player')=>s[seat+'Battlefield']||[];
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve|cannot read/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
const settled="!s.stack.length&&!window.__chuckle.do.prompt()&&!s.pendingDiscardRequest";
const lives=s=>[s.aiLife,s.ai2Life,s.ai3Life];
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Tannuk: two landfalls in a turn.
 await load({player:{hand:['Forest','Mountain'],library:['Opt','Opt','Opt'],battlefield:['Tannuk, Memorial Ensign','Exploration']}});
 let s=await raw();const before=lives(s),hand0=s.playerHand.length;
 await cdp.evaluate("window.__chuckle.do.playLand('Forest');");
 await walk(`${settled}&&s.aiLife<${before[0]}`,'the first landfall');
 await cdp.evaluate("window.__chuckle.do.playLand('Mountain');");
 await walk(`${settled}&&s.aiLife<${before[0]-1}`,'the second landfall');
 s=await raw();
 assert.deepEqual(lives(s),before.map(n=>n-2),'each opponent took 1 twice');
 assert.equal(s.playerHand.length,hand0-2+1,'the second landfall drew a card');
 assert.ok(s.logHistory.some(l=>/Tannuk.*the second time this ability has resolved this turn/.test(l)),'counted');
 noFallback(s);
 console.log('PASS: Tannuk — two landfalls ping every opponent twice, and the second draws a card.');

 // 2. Scythecat Cub: a counter, then the counters doubled.
 await load({player:{hand:['Forest','Forest'],battlefield:[{name:'Scythecat Cub',counters:1},'Exploration']}});
 const cub=s2=>field(s2).find(c=>c.name==='Scythecat Cub').counters?.['+1/+1'];
 await cdp.evaluate("window.__chuckle.do.playLand('Forest');");
 await walk(`${settled}&&(s.playerBattlefield.find(c=>c.name==='Scythecat Cub').counters?.['+1/+1']||0)===2`,'the counter');
 await cdp.evaluate("window.__chuckle.do.playLand('Forest');");
 await walk(`${settled}&&(s.playerBattlefield.find(c=>c.name==='Scythecat Cub').counters?.['+1/+1']||0)===4`,'the doubling');
 s=await raw();
 assert.equal(cub(s),4);
 noFallback(s);
 console.log('PASS: Scythecat Cub — the human aims both landfalls at the Cub: 1 → 2 counters, then doubled to 4.');

 // 3. Nissa: mana each time, an Elf the second time.
 await load({player:{hand:['Forest','Forest'],library:['Opt','Divination','Llanowar Elves','Island'],battlefield:['Nissa, Resurgent Animist','Exploration']}});
 await cdp.evaluate("window.__chuckle.do.playLand('Forest');");
 await walk(`${settled}&&s.logHistory.some(l=>/Nissa.*the first time/.test(l))`,'the first landfall');
 await cdp.evaluate("window.__chuckle.do.playLand('Forest');");
 await walk(`${settled}&&s.playerHand.some(c=>c.name==='Llanowar Elves')`,'the Elf');
 s=await raw();
 assert.ok(s.playerHand.some(c=>c.name==='Llanowar Elves'),'the Elf went to the hand');
 assert.ok(s.playerManaPool.G>=2,'green mana from both landfalls');
 noFallback(s);
 console.log('PASS: Nissa — mana from both landfalls, and the second reveals down to Llanowar Elves into the hand.');

 // 4. Ashling: the rummage on the real picker, and the red mana kept.
 await load({player:{mana:{R:2},hand:['Opt','Mountain','Plains'],library:['Divination','Island','Island'],battlefield:['Ashling, Flame Dancer','Island']}});
 await cdp.evaluate("window.__chuckle.do.cast('Opt');");
 await walk('!!s.pendingDiscardRequest','the discard picker');
 s=await raw();
 assert.deepEqual(s.playerHand.map(c=>c.name).sort(),['Mountain','Plains'],'the draw waits for the discard');
 const picked=await cdp.evaluate(`const h=[...document.querySelectorAll('h2')].find(e=>/— Discard/.test(e.textContent));
  let box=h;for(let i=0;i<8&&box&&!box.querySelector('.mtg-card-container');i++)box=box.parentElement;
  const card=[...(box?box.querySelectorAll('.mtg-card-container'):[])].find(e=>/^Plains/.test(e.textContent.trim()));
  if(card)card.click();return !!card;`);
 assert.ok(picked,'the Plains is on the picker');
 await new Promise(r=>setTimeout(r,300));
 assert.ok(await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>/^Discard\\b/.test(b.textContent.trim())&&!b.disabled);if(b)b.click();return !!b;`),'the Discard button');
 await walk(`${settled}&&s.playerGraveyard.some(c=>c.name==='Plains')&&s.playerGraveyard.some(c=>c.name==='Opt')`,'the rummage and Opt');
 s=await raw();
 const drawn=s.logHistory.findIndex(l=>/PLAYER discards 1 card\(s\): "Plains"/.test(l));
 assert.ok(drawn>=0&&/PLAYER draws a card/.test(s.logHistory[drawn+1]),'the draw came after the discard');
 assert.deepEqual(s.playerHand.map(c=>c.name).sort(),['Divination','Island','Mountain'],'discarded the Plains, drew Divination, and Opt drew an Island');
 assert.equal(s.playerManaPool.R,2,'the red mana is still there');
 // The step ends: the red mana stays.
 await walk("s.currentPhase!=='main1'",'the next step');
 s=await raw();
 assert.equal(s.playerManaPool.R,2,'red mana kept as the step ended');
 noFallback(s);
 console.log('PASS: Ashling — Opt rummages: the human discards Plains on the picker, then draws; her two red mana outlast main phase 1.');

 // 5. Rumor Gatherer: a scry, then a draw instead, off resolving creature spells.
 await load({player:{hand:['Grizzly Bears','Grizzly Bears'],library:['Opt','Island','Divination'],battlefield:['Rumor Gatherer','Forest','Forest','Forest','Forest']}});
 const handAt=async()=>(await raw()).playerHand.length;
 await cdp.evaluate("window.__chuckle.do.cast('Grizzly Bears');");
 await walk(`${settled}&&s.playerBattlefield.filter(c=>c.name==='Grizzly Bears').length===1&&s.logHistory.some(l=>/Rumor Gatherer.*the first time/.test(l))`,'the first Bears');
 const afterFirst=await handAt();
 await cdp.evaluate("window.__chuckle.do.cast('Grizzly Bears');");
 await walk(`${settled}&&s.playerBattlefield.filter(c=>c.name==='Grizzly Bears').length===2&&s.logHistory.some(l=>/Rumor Gatherer.*the second time/.test(l))`,'the second Bears');
 s=await raw();
 assert.equal(s.playerHand.length,afterFirst-1+1,'the second creature drew a card instead of scrying');
 noFallback(s);
 console.log('PASS: Rumor Gatherer — two Grizzly Bears resolve: a scry, then a card drawn instead.');
}finally{cdp.close();}
