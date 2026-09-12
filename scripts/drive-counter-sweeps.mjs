import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/pod-counter-sweeps.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const NAME='Decree of Savagery',cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=async(player,ai3={})=>{const r=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'main1',player:{...empty,hand:[NAME],mana:{G:2,C:7},...player},ai:empty,ai2:empty,ai3:{...empty,...ai3}})});`);assert.equal(r.ok,true);};
const prompt=kind=>cdp.until(`return window.__chuckle.do.prompt()?.kind===${JSON.stringify(kind)};`,5000,kind);
const finish=()=>cdp.until("const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p)return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;",20000,'resolved stack');
const cast=async()=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(NAME)});`);await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(NAME)});`,5000,'Decree paid');};
const clean=s=>assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({battlefield:['Forest','Sol Ring']});await cast();const saved=await cdp.evaluate("return window.__chuckle.do.capture('Decree empty sweep');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);await finish();let s=await raw();assert.equal(s.playerManaPool.C,0);assert.equal(s.playerManaPool.G,0);assert.equal(s.playerGraveyard[0].name,NAME);assert.equal(s.playerBattlefield.some(c=>c.counters?.['+1/+1']),false);clean(s);
 console.log('PASS: Decree pays nine mana, survives capture and resolves normally with no creatures.');
 await load({battlefield:['Grizzly Bears','Steel Overseer','Hardened Scales','Forest']},{battlefield:[{name:'Song of the Dryads',attachedToName:'Grizzly Bears',attachedToSeat:'player'},'Grizzly Bears']});await cast();await finish();s=await raw();assert.equal(s.playerBattlefield.find(c=>c.name==='Steel Overseer').counters['+1/+1'],5);assert.equal(s.playerBattlefield.find(c=>c.name==='Grizzly Bears').counters?.['+1/+1']||0,0);assert.equal(s.ai3Battlefield.find(c=>c.name==='Grizzly Bears').counters?.['+1/+1']||0,0);clean(s);
 console.log('PASS: Decree applies Hardened Scales to the current creature, excludes the transformed Forest and leaves opposing creatures unchanged.');
 await load({battlefield:['Grizzly Bears'],mana:{G:2,C:4}});await cdp.evaluate(`window.__chuckle.do.cycle(${JSON.stringify(NAME)});`);await prompt('zoneTarget');await cdp.evaluate("window.__chuckle.do.zoneTarget('Grizzly Bears','player');");
 await cdp.until("const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.pendingResolutionChoice?.resumeKey==='cycleCounters')return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;",20000,'optional cycling counters');
 const cycleSave=await cdp.evaluate("return window.__chuckle.do.capture('Cycling counter decision');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(cycleSave)});`)).ok,true);
 await cdp.evaluate('window.__chuckle.do.resolutionChoice(0);');await finish();s=await raw();assert.equal(s.playerBattlefield[0].counters['+1/+1'],4);assert.equal(s.playerHand.length,1);assert.equal(s.playerGraveyard[0].name,NAME);assert.equal(s.playerManaPool.C,0);clean(s);
 console.log('PASS: Cycling still pays its separate cost, puts four counters on the chosen creature and draws a card.');
}finally{cdp.close();}
