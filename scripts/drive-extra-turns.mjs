// scripts/drive-extra-turns.mjs — extra turns (EDHREC cluster 122) through the
// REAL table. (1) The human casts Time Warp, picks themselves in the target
// choice, finishes the turn and begins the extra turn — the phase tracker
// says "Extra turn" — and when it ends the turn order resumes with the seat
// after the human. (2) An engine seat casts Time Warp at itself in its main
// phase and takes its own extra turn. (3) With the human's Trouble in Pairs on
// the battlefield, an engine seat's extra turn is skipped.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/extra-turns.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-extra-turns')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(extra)=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra})});`);
// Keep the table moving: pass whenever the human holds priority with nothing to answer.
const runUntil=(condition,label,timeout=45000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;
 if(!p&&s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`,timeout,label);
const islands=n=>Array.from({length:n},()=>'Island');
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. The human's Time Warp, at themselves.
 await load({player:{...base.player,battlefield:islands(5),hand:['Time Warp']}});
 await cdp.evaluate("window.__chuckle.do.cast('Time Warp');");
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='castModalChoice';",8000,'the target choice');
 const choice=await cdp.evaluate("return document.body.innerText;");
 assert.match(choice,/Target you/,'the human may target themselves');
 await cdp.evaluate("window.__chuckle.do.chooseModes(0);");
 await runUntil("(s.extraTurns||[]).length===1",'Time Warp resolves');
 let s=await raw();
 assert.deepEqual(s.extraTurns.map(r=>[r.seat,r.source]),[['player','Time Warp']]);
 assert.ok(s.logHistory.some(l=>/PLAYER will take an extra turn after this one \("Time Warp"\)/.test(l)),'the grant is logged');
 await runUntil("s.currentExtraTurn&&s.activePlayer==='player'&&s.currentPhase==='main1'",'the extra turn begins');
 s=await raw();
 assert.equal(s.turnNumber,5,'the extra turn keeps the round');
 assert.ok(s.logHistory.some(l=>l==='--- Turn 5 (extra turn): PLAYER\'s Turn ("Time Warp") ---'),'the new turn is announced as extra');
 const tracker=await cdp.evaluate("return document.body.innerText;");
 assert.match(tracker,/Turn 5 · Extra turn/i,'the tracker says Extra turn');
 await runUntil("s.activePlayer==='ai'",'the order resumes with the next seat');
 s=await raw();
 assert.ok(!s.currentExtraTurn,'the extra turn is over');
 noFallback(s);
 console.log('PASS: Time Warp — the human targets themselves, takes the extra turn (the tracker says so), then the AI\'s turn follows.');

 // 2. An engine seat's own Time Warp.
 await load({activePlayer:'ai',priority:'ai',ai:{...base.ai,battlefield:islands(5),hand:['Time Warp']}});
 await runUntil("s.currentExtraTurn&&s.activePlayer==='ai'",'the engine seat takes its extra turn',60000);
 s=await raw();
 assert.ok(s.logHistory.some(l=>/AI casts "Time Warp"/.test(l)),'the engine seat cast it');
 assert.ok(s.logHistory.some(l=>/--- Turn 5 \(extra turn\): AI's Turn \("Time Warp"\) ---/.test(l)),'its extra turn began');
 await runUntil("s.activePlayer==='ai2'",'then the next seat',60000);
 noFallback(await raw());
 console.log('PASS: an engine seat casts Time Warp at itself and takes the extra turn; the next seat follows.');

 // 3. Trouble in Pairs skips an engine seat's extra turn.
 await load({activePlayer:'ai',priority:'ai',player:{...base.player,battlefield:['Trouble in Pairs']},ai:{...base.ai,battlefield:islands(5),hand:['Time Warp']}});
 await runUntil("s.logHistory.some(l=>/skips the extra turn/.test(l))",'the extra turn is skipped',60000);
 s=await raw();
 assert.ok(s.logHistory.some(l=>/AI skips the extra turn from "Time Warp" \("Trouble in Pairs"\)/.test(l)));
 assert.equal(s.activePlayer,'ai2','the next seat takes the turn instead');
 assert.ok(!s.currentExtraTurn);
 noFallback(s);
 console.log('PASS: Trouble in Pairs — the engine seat\'s extra turn is skipped and the next seat takes its turn.');
}finally{cdp.close();}
