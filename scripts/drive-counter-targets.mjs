import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-counter-targets.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const NAME='Rishkar, Peema Renegade',ORAN='Oran-Rief, the Vastwood',cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=async(player,ai3={})=>{const r=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'main1',player:{...empty,hand:[NAME],mana:{G:1,C:2},...player},ai:empty,ai2:empty,ai3:{...empty,...ai3}})});`);assert.equal(r.ok,true);};
const finish=()=>cdp.until("const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p)return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;",20000,'resolved stack');
const cast=async()=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(NAME)});`);await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(NAME)});`,5000,'Rishkar paid');};
const clean=s=>assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
const save=async()=>{const saved=await cdp.evaluate("return window.__chuckle.do.capture('Counter targets');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 for(const n of [0,1,2]){
  await load({battlefield:['Grizzly Bears']});await cast();await cdp.until("const s=window.__chuckle.state;if(s.pendingZoneTarget)return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;",20000,'Rishkar enters');await save();
  await cdp.evaluate(`window.__chuckle.do.zoneTargets(...${JSON.stringify(['Grizzly Bears',NAME].slice(0,n))});`);await cdp.until("return !window.__chuckle.state.pendingZoneTarget;",5000,'targets announced');await save();await finish();let s=await raw();assert.deepEqual(s.playerBattlefield.map(c=>c.counters?.['+1/+1']||0),n===0?[0,0]:n===1?[1,0]:[1,1]);assert.equal(s.playerManaPool.C,0);assert.equal(s.playerManaPool.G,0);clean(s);
  if(n){await cdp.evaluate("window.__chuckle.do.tap('Grizzly Bears');");await cdp.until("return window.__chuckle.state.playerManaPool.G===1;",5000,'counter recipient produces mana');s=await raw();assert.equal(s.playerBattlefield[0].tapped,true);}
  console.log(`PASS: Paid Rishkar cast, saved target announcement, ${n} distinct targets and the recipient's mana grant.`);
 }
 await load({hand:['Grizzly Bears'],battlefield:[ORAN,'Grizzly Bears','Steel Overseer'],mana:{G:1,C:1}});await cdp.evaluate("window.__chuckle.do.cast('Grizzly Bears');");await cdp.until("return window.__chuckle.state.stack.length>0;",5000,'Bear paid');await finish();await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(ORAN)});`);await cdp.until("return window.__chuckle.state.stack.length>0;",5000,'Oran-Rief activated');await save();await finish();let s=await raw();assert.deepEqual(s.playerBattlefield.map(c=>c.counters?.['+1/+1']||0),[0,0,0,1]);assert.equal(s.playerBattlefield[0].tapped,true);clean(s);
 console.log('PASS: Oran-Rief saves its pending sweep and puts a counter only on the green creature cast this turn.');
}finally{cdp.close();}
