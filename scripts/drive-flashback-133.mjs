// scripts/drive-flashback-133.mjs — flashback grants (EDHREC cluster 133)
// through the REAL table. (1) Snapcaster Mage's entry targets Lightning Bolt
// (not Grizzly Bears); Bolt shows in the hand fan as a graveyard ghost, is
// cast by its granted flashback at an engine seat's creature, and ends in
// exile. (2) Think Twice under Snapcaster's grant offers both routes; the
// granted {1}{U} is chosen. (3) Deep Analysis from the graveyard pays {1}{U}
// and 3 life, draws two, and is exiled. (4) Dread Return's flashback
// sacrifices three creatures through the cost picker and reanimates. (5) Under
// Lier, Disciple of the Drowned, Bolt cast from the graveyard can't be
// countered by the engine seat's Counterspell and is exiled. (6) Torrential
// Gearhulk casts Bolt from the graveyard for free and it is exiled.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/flashback-133.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-flashback-133')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget&&s.stack.length)window.__chuckle.do.pass();return false;`,timeout,label);
const many=(name,n)=>Array(n).fill(name);
const names=cards=>(cards||[]).map(c=>c.name);
const prompt=()=>cdp.evaluate('return window.__chuckle.do.prompt();');
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
const aimAt=async (name,spell='Lightning Bolt')=>{
 await progress(`['targeting','zoneTarget'].includes(window.__chuckle.do.prompt()?.kind)||s.stack.some(i=>i.card?.name===${JSON.stringify(spell)})`,'announced');
 const k=(await prompt())?.kind;
 if(k==='zoneTarget')await cdp.evaluate(`window.__chuckle.do.zoneTarget(${JSON.stringify(name)});`);
 else if(k==='targeting')await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(name)},'ai');`);
};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Snapcaster Mage grants Bolt flashback.
 await load({battlefield:[...many('Island',2),'Mountain'],hand:['Snapcaster Mage'],graveyard:['Lightning Bolt','Grizzly Bears'],library:many('Island',6)},
  {ai:{...base.ai,battlefield:['Hill Giant']}});
 await cdp.evaluate("window.__chuckle.do.cast('Snapcaster Mage');");
 await progress("window.__chuckle.do.prompt()?.kind==='zoneTarget'",'the Snapcaster target');
 assert.deepEqual((await prompt()).candidates,['Lightning Bolt'],'only the instant is a legal target');
 await cdp.evaluate("window.__chuckle.do.zoneTarget('Lightning Bolt');");
 await progress("!s.stack.length&&s.playerGraveyard.find(c=>c.name==='Lightning Bolt')?.flashbackGrant",'the grant');
 assert.ok(await cdp.evaluate("return [...document.querySelectorAll('.hand-fan-card')].some(e=>e.textContent.includes('Lightning Bolt'));"),'Bolt shows as a ghost in the hand fan');
 await cdp.evaluate("window.__chuckle.do.cast('Lightning Bolt');");
 await aimAt('Hill Giant');
 await progress("!s.stack.length&&s.playerExile.some(c=>c.name==='Lightning Bolt')",'Bolt resolves and is exiled',30000);
 let s=await raw();
 assert.ok(!names(s.playerGraveyard).includes('Lightning Bolt'),'not back in the graveyard');
 noFallback(s);
 console.log('PASS: Snapcaster Mage — Bolt (not the Bears) gains flashback, is cast from the graveyard and ends in exile.');

 // 2. Think Twice: printed and granted routes.
 await load({battlefield:many('Island',3),hand:['Snapcaster Mage'],graveyard:['Think Twice'],library:many('Island',6),mana:{U:2}});
 await cdp.evaluate("window.__chuckle.do.cast('Snapcaster Mage');");
 await progress("window.__chuckle.do.prompt()?.kind==='zoneTarget'",'the target');
 await cdp.evaluate("window.__chuckle.do.zoneTarget('Think Twice');");
 await progress("!s.stack.length&&s.playerGraveyard.find(c=>c.name==='Think Twice')?.flashbackGrant",'the grant');
 await cdp.evaluate("window.__chuckle.do.cast('Think Twice');");
 await cdp.until("return document.querySelectorAll('[data-additional-cost-option]').length===2;",10000,'two routes');
 const labels=await cdp.evaluate("return [...document.querySelectorAll('[data-additional-cost-option]')].map(b=>b.textContent);");
 assert.ok(labels.some(l=>/Granted flashback/i.test(l)),'the granted route is offered: '+labels.join(' | '));
 await cdp.evaluate("[...document.querySelectorAll('[data-additional-cost-option]')].find(b=>/Granted flashback/i.test(b.textContent)).click();");
 await progress("s.stack.some(i=>i.card.name==='Think Twice')||!s.playerGraveyard.some(c=>c.name==='Think Twice')",'Think Twice cast');
 s=await raw();
 assert.equal(s.stack.find(i=>i.card.name==='Think Twice')?.graveyardMode,'granted-flashback');
 await progress("!s.stack.length&&s.playerExile.some(c=>c.name==='Think Twice')",'Think Twice resolves and is exiled');
 console.log('PASS: Think Twice — the printed and the granted routes are offered; the granted one is cast and the card is exiled.');

 // 3. Deep Analysis pays life.
 await load({battlefield:many('Island',2),graveyard:['Deep Analysis'],library:many('Island',6)});
 await cdp.evaluate("window.__chuckle.do.cast('Deep Analysis');");
 await progress("window.__chuckle.do.prompt()?.kind==='playerChoice'||window.__chuckle.do.prompt()?.kind==='targeting'||s.stack.length",'announced');
 const dk=(await prompt())?.kind;
 if(dk==='targeting')await cdp.evaluate("window.__chuckle.do.target('PLAYER','player');").catch(()=>{});
 await progress("!s.stack.length&&s.playerExile.some(c=>c.name==='Deep Analysis')",'Deep Analysis resolves',30000);
 s=await raw();
 assert.equal(s.playerLife,37,'3 life paid');
 assert.equal(s.playerHand.length,2,'two drawn');
 noFallback(s);
 console.log('PASS: Deep Analysis — flashback for {1}{U} and 3 life; two cards drawn; exiled.');

 // 4. Dread Return sacrifices three creatures.
 await load({battlefield:['Grizzly Bears','Snapcaster Mage','Hill Giant'],graveyard:['Dread Return','Serra Angel'],library:many('Island',6)});
 await cdp.evaluate("window.__chuckle.do.cast('Dread Return');");
 await cdp.until("const p=window.__chuckle.do.prompt();return p&&['castCost','zoneTarget'].includes(p.kind);",10000,'the cost or target prompt');
 for(let i=0;i<3;i++){
  const p=await prompt();
  if(p?.kind==='zoneTarget'){await cdp.evaluate("window.__chuckle.do.zoneTarget('Serra Angel');");await sleep(200);continue;}
  if(p?.kind==='castCost'){await cdp.evaluate("window.__chuckle.do.payCost('Grizzly Bears','Snapcaster Mage','Hill Giant');");await sleep(200);continue;}
 }
 // The registry's reanimation pick is the zone-browser modal (drive-reanimation-auras.mjs).
 await cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();const img=document.querySelector('img[alt="Serra Angel"]');const byText=[...document.querySelectorAll('div')].find(d=>d.style&&d.style.cursor==='pointer'&&/Serra Angel/.test(d.textContent||''));const el=(img&&img.closest('div[style*="cursor: pointer"]'))||byText;if(el){el.click();return true;}if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`,25000,'the reanimation pick');
 await progress("!s.stack.length&&s.playerBattlefield.some(c=>c.name==='Serra Angel')",'Dread Return resolves',30000);
 s=await raw();
 assert.deepEqual(names(s.playerBattlefield),['Serra Angel'],'the three creatures sacrificed, the Angel returned');
 assert.ok(names(s.playerExile).includes('Dread Return'),'exiled');
 console.log('PASS: Dread Return — flashback by sacrificing three creatures; Serra Angel returns; exiled.');

 // 5. Lier: an uncounterable Bolt from the graveyard.
 await load({battlefield:['Mountain','Lier, Disciple of the Drowned'],graveyard:['Lightning Bolt'],library:many('Island',6)},
  {ai:{...base.ai,battlefield:[...many('Island',2),'Hill Giant'],hand:['Counterspell']}});
 await cdp.evaluate("window.__chuckle.do.cast('Lightning Bolt');");
 await aimAt('Hill Giant');
 await progress("!s.stack.length&&s.playerExile.some(c=>c.name==='Lightning Bolt')",'Bolt resolves',30000);
 s=await raw();
 assert.ok(names(s.aiGraveyard).includes('Hill Giant'),'the Giant died');
 assert.ok(!s.logHistory.some(l=>/Counterspell.*counters "Lightning Bolt"/i.test(l)),'not countered');
 console.log('PASS: Lier, Disciple of the Drowned — Bolt cast by the granted flashback is not countered and is exiled.');

 // 6. Torrential Gearhulk.
 await load({battlefield:[...many('Island',5),'Mountain'],hand:['Torrential Gearhulk'],graveyard:['Lightning Bolt'],library:many('Island',6)},
  {ai:{...base.ai,battlefield:['Hill Giant']}});
 await cdp.evaluate("window.__chuckle.do.cast('Torrential Gearhulk');");
 await progress("window.__chuckle.do.prompt()?.kind==='zoneTarget'",'the Gearhulk target');
 await cdp.evaluate("window.__chuckle.do.zoneTarget('Lightning Bolt');");
 await progress("window.__chuckle.do.prompt()?.kind==='resolutionCast'",'the free cast offer');
 await cdp.until("const b=[...document.querySelectorAll('button[aria-pressed]')].find(b=>/Cast Lightning Bolt without paying its mana cost/.test(b.innerText));if(!b)return false;b.click();return true;",8000,'the free cast option');
 await cdp.until("const d=[...document.querySelectorAll('[role=dialog]')].find(d=>/without paying its mana cost/.test(d.innerText));const b=d&&[...d.querySelectorAll('button')].filter(b=>!b.hasAttribute('aria-pressed')).pop();if(!b||b.disabled)return false;b.click();return true;",5000,'confirm the free cast');
 await aimAt('Hill Giant');
 await progress("!s.stack.length&&!s.pendingResolutionCast&&s.playerExile.some(c=>c.name==='Lightning Bolt')",'Bolt resolves',30000);
 s=await raw();
 assert.ok(names(s.aiGraveyard).includes('Hill Giant'));
 assert.equal(s.playerBattlefield.filter(c=>/Island|Mountain/.test(c.name)&&c.tapped).length,6,'only the Gearhulk was paid for');
 console.log('PASS: Torrential Gearhulk — Bolt cast free from the graveyard, then exiled.');
}finally{cdp.close();}
