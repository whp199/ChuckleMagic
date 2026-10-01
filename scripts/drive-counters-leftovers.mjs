// scripts/drive-counters-leftovers.mjs — the counters leftovers (EDHREC
// cluster 110) through the REAL table. At the human's upkeep Forgotten
// Ancient's trigger asks for the other creatures, then how many of its +1/+1
// counters each gets (any number — the rest stay); the human picks two
// creatures, gives one and two, and keeps one. Then Elspeth, Storm Slayer's 0
// puts a counter on each creature the human controls and gives them flying
// that survives the end of the turn (the unit test covers its expiry at the
// human's next turn).
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/counters-leftovers.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-counters-leftovers')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,timeout,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingZoneTarget','resolved stack');
const onField=(s,name)=>s.playerBattlefield.find(c=>c.name===name);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Forgotten Ancient at the upkeep: two creatures picked, then one and two counters given; one stays.
 await load({battlefield:[{name:'Forgotten Ancient',counters:{'+1/+1':4}},'Grizzly Bears','Llanowar Elves','Forest']},{ai:{battlefield:['Serra Angel'],library:['Plains','Plains']}});
 await cdp.evaluate('window.__chuckle.do.nextStep();');
 await cdp.until("return window.__chuckle.state.currentPhase==='upkeep'&&!!window.__chuckle.state.pendingZoneTarget;",10000,'the upkeep trigger asks for the creatures');
 let offered=await cdp.evaluate('return window.__chuckle.do.prompt().candidates;');
 assert.deepEqual(offered.sort(),['Grizzly Bears','Llanowar Elves','Serra Angel'],'every other creature, on any side; not the Ancient, not the land');
 await cdp.evaluate("window.__chuckle.do.zoneTargets('Grizzly Bears','Llanowar Elves');");
 await cdp.until("const p=window.__chuckle.do.prompt();return p?.spec?.zone==='damageDivision'||!!document.querySelector('#btn-divide-damage');",10000,'the counter division');
 const title=await cdp.evaluate("return document.querySelector('#damage-division-title')?.textContent||'';");
 assert.match(title,/move up to 4 \+1\/\+1 counters/,'the division is worded for counters, any number');
 await cdp.evaluate(`const inputs=[...document.querySelectorAll('[data-divide-target]')];const set=(el,v)=>{const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;setter.call(el,String(v));el.dispatchEvent(new Event('input',{bubbles:true}));};set(inputs[0],1);set(inputs[1],2);`);
 await cdp.until("const b=document.querySelector('#btn-divide-damage');return !!b&&!b.disabled&&/3 \\/ 4/.test(document.querySelector('[role=status]')?.textContent||'');",5000,'three of four assigned, confirmable');
 await cdp.evaluate("document.querySelector('#btn-divide-damage').click();");
 await progress("s.stack.some(i=>/Forgotten Ancient/.test(i.card.name)&&i.damageAssignments?.length===2)",'the trigger locked with two shares');
 await finish();
 let s=await raw();
 assert.equal(onField(s,'Grizzly Bears').counters['+1/+1'],1,'the Bears got one');
 assert.equal(onField(s,'Llanowar Elves').counters['+1/+1'],2,'the Elves got two');
 assert.equal(onField(s,'Forgotten Ancient').counters['+1/+1'],1,'one stayed');
 assert.ok(s.logHistory.some(l=>/"Forgotten Ancient": moves 1 \+1\/\+1 counter onto "Grizzly Bears", 2 \+1\/\+1 counters onto "Llanowar Elves"\./.test(l)),'the movement is logged');
 noFallback(s);
 console.log('PASS: Forgotten Ancient — at the upkeep the human picks two creatures and moves one and two counters; one stays.');

 // 2. Elspeth's 0: a counter on each creature and flying that outlives the turn.
 await load({battlefield:[{name:'Elspeth, Storm Slayer',counters:{loyalty:5}},'Grizzly Bears','Llanowar Elves','Forest']},{phase:'main1'});
 await cdp.evaluate("window.__chuckle.do.activate('Elspeth, Storm Slayer');");
 await cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>/Put a \\+1\\/\\+1 counter on each creature/.test(b.textContent));if(!b)throw Error('ability button missing');b.click();return true;}return window.__chuckle.state.stack.length>0;`,10000,'the ability picker');
 await progress("s.stack.some(i=>/Elspeth/.test(i.card.name))",'the 0 on the stack');
 await finish();
 s=await raw();
 for(const name of ['Grizzly Bears','Llanowar Elves']){const c=onField(s,name);assert.equal(c.counters['+1/+1'],1,name+' got a counter');assert.ok(c.nextTurnGrants?.some(g=>g.keyword==='flying'&&g.seat==='player'),name+' has flying until the next turn');}
 assert.ok(!onField(s,'Forest').nextTurnGrants,'the land is untouched');
 assert.ok(s.logHistory.some(l=>/gain flying until PLAYER's next turn \("Elspeth, Storm Slayer"\)\./.test(l)));
 // Past the end of the human's turn the grant is still there.
 await cdp.until("const s=window.__chuckle.state;if(s.activePlayer!=='player')return true;if(s.priorityPlayer==='player'&&!window.__chuckle.do.prompt()){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;",60000,'the next seat\'s turn');
 s=await raw();
 assert.notEqual(s.activePlayer,'player');
 assert.ok(onField(s,'Grizzly Bears')?.nextTurnGrants?.some(g=>g.keyword==='flying'),'flying survives the end of the turn');
 noFallback(s);
 console.log("PASS: Elspeth, Storm Slayer — the 0 gives every creature a counter and flying that survives the end of the human's turn.");
}finally{cdp.close();}
