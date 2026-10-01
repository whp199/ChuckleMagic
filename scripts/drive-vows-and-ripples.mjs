// scripts/drive-vows-and-ripples.mjs — vows and ripples (EDHREC cluster 111)
// through the REAL table. The human casts Promise of Loyalty: every seat
// keeps one creature with a vow counter and sacrifices the rest (the human
// picks in the keep-sacrifice modal, worded for the counter), and the vowed
// creatures cannot attack the human afterwards — the human's own vowed Angel
// cannot attack the caster either, which here is the human, so the check is
// made from the other side: an engine seat's Promise. Then Ripples of
// Potential: the human proliferates, is offered exactly the own permanents
// that grew, phases one out, and gets it back at the next untap step.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/vows-and-ripples.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-vows-and-ripples')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,timeout,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingZoneTarget&&!s.pendingKeepSacrifice&&!s.pendingResolutionChoice','resolved stack');
const onField=(s,name,side='player')=>(s[side+'Battlefield']||[]).find(c=>c.name===name);
const pick=async ids=>{for(const id of ids)await cdp.evaluate(`document.getElementById(${JSON.stringify('cost-pick-'+id)}).click();`);await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");};
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
const ai={battlefield:['Llanowar Elves','Serra Angel',{name:'Jace Beleren',counters:{loyalty:3}}],library:base.ai.library};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Promise of Loyalty from the human's hand: the keep choice in the modal, every seat vowed, the rest sacrificed.
 await load({battlefield:['Grizzly Bears','Serra Angel','Plains','Plains','Plains','Plains','Plains'],hand:['Promise of Loyalty']},{ai,ai2:{battlefield:['Grizzly Bears'],library:base.ai2.library}});
 await cdp.evaluate("window.__chuckle.do.cast('Promise of Loyalty');");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Promise of Loyalty');",5000,'Promise cast');
 await progress('!!s.pendingKeepSacrifice','the keep choice');
 const heading=await cdp.evaluate("return document.querySelector('[role=dialog]')?.textContent||'';");
 assert.match(heading,/choose 1 to put a vow counter on; the rest are sacrificed/,'the modal is worded for the vow');
 let s=await raw();
 await pick([onField(s,'Serra Angel').instanceId]);
 await cdp.until('return !window.__chuckle.state.pendingKeepSacrifice;',5000,'the keep answered');
 await finish();
 s=await raw();
 const angel=onField(s,'Serra Angel');
 assert.equal(angel.counters.vow,1,'the kept Angel is vowed');
 assert.deepEqual(angel.counterAttackLocks,[{counterType:'vow',seat:'player',sourceName:'Promise of Loyalty'}],'the lock names the caster');
 assert.ok(!onField(s,'Grizzly Bears'),'the Bears went');
 assert.ok(s.playerGraveyard.some(c=>c.name==='Grizzly Bears')&&s.playerGraveyard.some(c=>c.name==='Promise of Loyalty'),'the Bears and the spell are in the graveyard');
 assert.equal(onField(s,'Serra Angel','ai').counters.vow,1,'the engine seat kept its Angel');
 assert.ok(!onField(s,'Llanowar Elves','ai')&&s.aiGraveyard.some(c=>c.name==='Llanowar Elves'),'and sacrificed its Elves');
 assert.ok(onField(s,'Jace Beleren','ai'),'its planeswalker is no creature');
 assert.equal(onField(s,'Grizzly Bears','ai2').counters.vow,1,'a lone creature is simply vowed');
 for(const name of ['Serra Angel','Grizzly Bears'])assert.ok(s.logHistory.some(l=>l.includes(`"Promise of Loyalty": "${name}" can't attack PLAYER or their planeswalkers for as long as it has a vow counter.`)),`the lock on ${name} is logged`);
 noFallback(s);
 console.log('PASS: Promise of Loyalty — the human vows its Angel in the modal; every seat keeps one creature and sacrifices the rest.');

 // 2. The lock from the other side: an engine seat's Promise leaves the human's Angel unable to attack that seat. A
 //    declaration naming an illegal defender drops that attacker and commits (the table's rule), so the legal attack
 //    is made from a fresh declaration of the same scene.
 const vowed=[{battlefield:[{name:'Serra Angel',counters:{vow:1},counterAttackLocks:[{counterType:'vow',seat:'ai',sourceName:'Promise of Loyalty'}]},'Plains']},{ai,ai2:{battlefield:['Grizzly Bears'],library:base.ai2.library}}];
 const toAttackers=()=>cdp.until("const s=window.__chuckle.state;if(s.currentPhase==='declareAttackers'&&s.priorityPlayer==='player'&&!s.attackersDeclared)return true;if(s.priorityPlayer==='player'&&!window.__chuckle.do.prompt()){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;",20000,'declare attackers');
 await load(...vowed);await toAttackers();
 await cdp.evaluate("window.__chuckle.do.attack('Serra Angel','ai');");
 await cdp.until("return window.__chuckle.state.logHistory.some(l=>/Combat: PLAYER declares no attackers\\./.test(l));",5000,'the declaration settles');
 s=await raw();
 assert.ok(s.logHistory.some(l=>l===`Combat: "Serra Angel" can't attack AI.`),'the vowed Angel is refused against the seat that cast the Promise');
 assert.ok(!onField(s,'Serra Angel').attacking,'and stays home');
 await load(...vowed);await toAttackers();
 await cdp.evaluate("window.__chuckle.do.attack('Serra Angel','ai2');");
 await cdp.until("const c=window.__chuckle.state.playerBattlefield.find(c=>c.name==='Serra Angel');return !!c?.attacking;",5000,'the Angel attacks another seat');
 s=await raw();
 assert.equal(onField(s,'Serra Angel').attackingPlayer,'ai2','it may attack anyone else');
 noFallback(s);
 console.log('PASS: the vowed Angel is refused against the caster and attacks another seat freely.');

 // 3. Ripples of Potential: proliferate, then only the own grown permanents are offered; the Bears phase out and return at the next untap.
 await load({battlefield:[{name:'Grizzly Bears',counters:{'+1/+1':2}},{name:'Llanowar Elves',counters:{'+1/+1':1}},'Sol Ring','Island','Island'],hand:['Ripples of Potential']},{ai:{battlefield:[{name:'Jace Beleren',counters:{loyalty:3}}],library:base.ai.library}});
 s=await raw();const startTurn=s.turnNumber;
 const bearsId=onField(s,'Grizzly Bears').instanceId,jaceId=onField(s,'Jace Beleren','ai').instanceId;
 await cdp.evaluate("window.__chuckle.do.cast('Ripples of Potential');");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Ripples of Potential');",5000,'Ripples cast');
 await progress("p?.resumeKey==='proliferate'",'proliferate choices');
 await pick([bearsId,jaceId]);
 await progress("p?.resumeKey==='phaseOutProliferated'",'the phase-out choice');
 const offered=await cdp.evaluate("return [...document.querySelectorAll('[id^=\"cost-pick-\"]')].map(el=>el.id.replace('cost-pick-',''));");
 assert.deepEqual(offered,[bearsId],'only the own permanent that grew is offered — not the Elves, not the opponent\'s Jace');
 await pick([bearsId]);
 await finish();
 s=await raw();
 assert.ok(!onField(s,'Grizzly Bears'),'the Bears left the battlefield');
 assert.equal(s.playerPhasedOut?.find(c=>c.name==='Grizzly Bears')?.counters['+1/+1'],3,'phased out with the grown counter');
 assert.equal(onField(s,'Llanowar Elves').counters['+1/+1'],1,'the Elves were not proliferated');
 assert.equal(onField(s,'Jace Beleren','ai').counters.loyalty,4,'Jace grew');
 assert.ok(s.playerGraveyard.some(c=>c.name==='Ripples of Potential'),'the spell is filed');
 noFallback(s);
 // Around the table to the human's next untap step: the Bears phase back in.
 await cdp.until(`const s=window.__chuckle.state;if(s.activePlayer==='player'&&s.turnNumber>${startTurn})return true;if(s.priorityPlayer==='player'&&!window.__chuckle.do.prompt()){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`,120000,"the human's next turn");
 s=await raw();
 assert.equal(onField(s,'Grizzly Bears')?.counters['+1/+1'],3,'the Bears are back with their counters');
 assert.equal((s.playerPhasedOut||[]).length,0,'nothing stays phased out');
 noFallback(s);
 console.log('PASS: Ripples of Potential — proliferate, then the grown Bears phase out and return at the next untap step.');
}finally{cdp.close();}
