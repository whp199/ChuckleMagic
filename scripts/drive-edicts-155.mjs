// scripts/drive-edicts-155.mjs — EDHREC cluster 155 (edicts and survivor
// wipes) through the REAL table.
// (1) The human activates Liliana of the Veil's −2 at ai3, who sacrifices its
//     weakest creature (the Bears) and keeps the Dreadmaw.
// (2) The human casts Crackling Doom: each opponent takes 2 and sacrifices its
//     greatest-power creature; the human's own board is untouched.
// (3) The human casts Single Combat and keeps the Dreadmaw through the
//     survivor question; each engine seat keeps its best; then a creature
//     spell is refused by the lock until the end of the human's next turn.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/edicts-155.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-edicts-155')])
 storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget&&s.stack.length)window.__chuckle.do.pass();return false;`,timeout,label);
const many=(name,n)=>Array(n).fill(name);
const names=cards=>(cards||[]).map(c=>c.name).sort();
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');

 // 1. Liliana of the Veil's −2 at ai3.
 await load({battlefield:[{name:'Liliana of the Veil',counters:{loyalty:3}}]},{ai3:{...base.ai3,battlefield:['Grizzly Bears','Colossal Dreadmaw']}});
 await cdp.evaluate("window.__chuckle.do.activate('Liliana of the Veil');");
 await cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>/sacrifices a creature/.test(b.textContent));if(!b)throw Error('no −2 button');b.click();return true;}return !!p&&p.kind!=='abilityPicker';`,10000,'the −2');
 await progress("p?.kind==='zoneTarget'||p?.kind==='targeting'",'the player target');
 let p=await cdp.evaluate('return window.__chuckle.do.prompt();');
 if(p.kind==='zoneTarget')await cdp.evaluate("window.__chuckle.do.zoneTarget('AI3');");
 else await cdp.evaluate("window.__chuckle.do.target('AI3','ai3');");
 await progress("!s.stack.length&&!p&&s.ai3Graveyard.length>0",'the edict resolves');
 let s=await raw();
 assert.deepEqual(names(s.ai3Battlefield),['Colossal Dreadmaw']);
 assert.deepEqual(names(s.ai3Graveyard),['Grizzly Bears']);
 noFallback(s);
 console.log('PASS: Liliana of the Veil −2 at AI3 — it sacrificed the Bears and kept the Dreadmaw.');

 // 2. Crackling Doom.
 await load({battlefield:['Mountain','Plains','Swamp','Shivan Dragon'],hand:['Crackling Doom']},
  {ai:{...base.ai,battlefield:['Serra Angel','Grizzly Bears']},ai2:{...base.ai2,battlefield:['Llanowar Elves']}});
 await cdp.evaluate("window.__chuckle.do.cast('Crackling Doom');");
 await progress("!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Crackling Doom')",'Crackling Doom resolves');
 s=await raw();
 assert.deepEqual([s.aiLife,s.ai2Life,s.ai3Life,s.playerLife],[38,38,38,40]);
 assert.deepEqual(names(s.aiBattlefield),['Grizzly Bears']);
 assert.deepEqual(names(s.ai2Battlefield),[]);
 assert.deepEqual(names(s.playerBattlefield),['Mountain','Plains','Shivan Dragon','Swamp']);
 noFallback(s);
 console.log('PASS: Crackling Doom — 2 to each opponent; AI lost the Angel (its greatest power), AI2 its Elves; the human kept the Dragon.');

 // 3. Single Combat.
 await load({battlefield:[...many('Plains',5),'Colossal Dreadmaw','Grizzly Bears'],hand:['Single Combat','Llanowar Elves']},
  {ai:{...base.ai,battlefield:['Serra Angel','Grizzly Bears','Forest']},ai3:{...base.ai3,battlefield:['Jace Beleren','Llanowar Elves']}});
 await cdp.evaluate("window.__chuckle.do.cast('Single Combat');");
 await progress("p?.kind==='resolutionChoice'",'the survivor question');
 p=await cdp.evaluate('return window.__chuckle.do.prompt();');
 s=await raw();
 assert.equal(s.pendingResolutionChoice.resumeKey,'survivorWipe');
 assert.deepEqual(names(s.pendingResolutionChoice.cards),['Colossal Dreadmaw','Grizzly Bears']);
 const maw=s.pendingResolutionChoice.cards.find(c=>c.name==='Colossal Dreadmaw').instanceId;
 await cdp.evaluate(`window.__chuckle.do.resolutionChoice([${JSON.stringify(maw)}]);`);
 await progress("!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Single Combat')",'Single Combat resolves');
 s=await raw();
 assert.deepEqual(names(s.playerBattlefield),['Colossal Dreadmaw',...many('Plains',5)].sort());
 assert.deepEqual(names(s.aiBattlefield),['Forest','Serra Angel']);
 assert.equal(s.ai3Battlefield.length,1,'AI3 keeps one creature or planeswalker');
 assert.equal(s.castLocksUntil?.[0]?.seat,'player');
 // The lock: a creature spell is refused.
 const before=s.playerHand.length;
 await cdp.evaluate("window.__chuckle.do.cast('Llanowar Elves');");
 await sleep(500);
 s=await raw();
 assert.equal(s.playerHand.length,before,'the Elves stay in hand');
 assert.ok(!s.stack.length,'nothing was cast');
 noFallback(s);
 console.log(`PASS: Single Combat — the human kept the Dreadmaw, AI its Angel, AI3 its ${s.ai3Battlefield[0].name}; the Elves cannot be cast until the end of the human's next turn.`);
}finally{await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(()=>{});cdp.close();await sleep(10);}
