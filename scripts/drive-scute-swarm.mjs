import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/pod-scute-swarm.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=(n,over={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'main1',player:{...empty,battlefield:['Scute Swarm',...Array(n).fill('Forest')],hand:['Forest'],...over},ai:empty,ai2:empty,ai3:empty})});`);
const progress=condition=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.pendingResolutionChoice?.resumeKey==='triggerOrder'){window.__chuckle.do.resolutionChoice([s.pendingResolutionChoice.cards[0].instanceId]);return false;}if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,20000,'stack progress');
const finish=()=>progress('!s.stack.length&&!p');
const play=async()=>{await cdp.evaluate("window.__chuckle.do.playLand('Forest');");await progress("s.stack.some(i=>i.card.ability?.effects?.[0]?.kind==='landThresholdTokenCopy')&&s.priorityPlayer==='player'");};
const clean=s=>assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load(3);await play();await finish();let s=await raw();assert.equal(s.playerBattlefield.filter(c=>c.isToken&&c.name==='Insect Token').length,1);clean(s);console.log('PASS: A real land play below six lands creates one green Insect through the stack.');
 await load(5,{battlefield:[{name:'Scute Swarm',counters:{'+1/+1':3}},...Array(5).fill('Forest')],hand:['Forest','Go for the Throat'],mana:{C:1,B:1}});await play();const saved=await cdp.evaluate("return window.__chuckle.do.capture('Scute landfall');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);
 await cdp.evaluate("window.__chuckle.do.cast('Go for the Throat');");await cdp.until("return window.__chuckle.do.prompt()?.kind==='targeting';",5000,'removal target');await cdp.evaluate("window.__chuckle.do.target('Scute Swarm','player');");await finish();s=await raw();let copies=s.playerBattlefield.filter(c=>c.name==='Scute Swarm');assert.equal(copies.length,1);assert.equal(copies[0].isToken,true);assert.equal(copies[0].cmc,3);assert.equal(Object.values(copies[0].counters||{}).reduce((n,v)=>n+v,0),0);clean(s);console.log('PASS: The sixth land trigger survives capture and real removal, creating a copy with its mana value and without the old counters.');
 await load(5,{battlefield:['Scute Swarm',{name:'Scute Swarm',isToken:true},...Array(5).fill('Forest')],hand:['Forest','Stifle'],mana:{U:1}});await play();assert.equal((await raw()).stack.length,2);await cdp.evaluate("window.__chuckle.do.cast('Stifle');");await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Stifle');",5000,'Stifle paid');await finish();s=await raw();copies=s.playerBattlefield.filter(c=>c.name==='Scute Swarm');assert.equal(copies.length,3);clean(s);console.log('PASS: Original and token each trigger once; a real Stifle stops one copy while the other resolves.');
}finally{cdp.close();}
