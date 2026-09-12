import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/pod-random-discard.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const NAME='Nath of the Gilt-Leaf',cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=async(player,ai3={})=>{const r=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'untap',player:{...empty,battlefield:[NAME],...player},ai:empty,ai2:empty,ai3:{...empty,...ai3}})});`);assert.equal(r.ok,true);};
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`,20000,label);
const save=async()=>{const saved=await cdp.evaluate("return window.__chuckle.do.capture('Nath random discard');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);};
const trigger=async()=>{await cdp.evaluate('window.__chuckle.do.nextStep();');await cdp.until("return !!window.__chuckle.state.pendingZoneTarget;",5000,'Nath upkeep target');};
const target=async()=>{await cdp.evaluate("const c=window.__chuckle.state.pendingZoneTarget;const s=window.__chuckle.state.stack.find(i=>i.instanceId===c.stackItemId);if(!s)throw Error('No trigger');window.__chuckle.do.zoneTarget('AI3','ai3');");};
const clean=s=>assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 for(const answer of [0,1]){
  await load({},{hand:['Grizzly Bears','Sol Ring','Forest']});await trigger();await save();await target();await progress("s.pendingResolutionChoice?.resumeKey==='randomDiscard'",'controller decides');await save();let s=await raw();assert.equal(s.ai3Hand.length,3);assert.equal(s.pendingResolutionChoice.cards,undefined);
  await cdp.evaluate(`window.__chuckle.do.resolutionChoice(${answer});`);await cdp.until("return !window.__chuckle.state.pendingResolutionChoice;",5000,'discard answered');
  if(answer===0){await progress("p?.kind==='mayGate'",'Elf trigger decision');await cdp.evaluate('window.__chuckle.do.chooseModes(0);');}
  await progress('!s.stack.length&&!p','Nath resolved');s=await raw();assert.equal(s.ai3Hand.length,answer===0?2:3);assert.equal(s.playerBattlefield.filter(c=>c.isToken).length,answer===0?1:0);assert.equal(s.pendingDiscardRequest,undefined);clean(s);
  console.log(`PASS: Real upkeep target announcement, saved controller decision and ${answer===0?'random discard followed by the optional Elf':'declining without discarding or creating a token'}.`);
 }
 await load();await trigger();await target();await progress('!s.stack.length&&!p','empty hand resolves');const s=await raw();assert.equal(s.playerBattlefield.filter(c=>c.isToken).length,0);clean(s);
 console.log('PASS: An empty target hand resolves normally without a fallback or extra choice.');
}finally{cdp.close();}
