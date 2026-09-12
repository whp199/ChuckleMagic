import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-counter-replacements')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'main1',player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const activate=async()=>{await cdp.evaluate("window.__chuckle.do.activate('Ozolith, the Shattered Spire');");await progress("p?.kind==='targeting'||p?.kind==='abilityPicker'||s.stack.length>0",'Ozolith target');};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({battlefield:['Ozolith, the Shattered Spire','Sol Ring'],mana:{G:2}});await activate();await cdp.evaluate("window.__chuckle.do.target('Sol Ring','player');");await progress('s.stack.length>0','Ozolith paid');
 const capture=await cdp.evaluate("return window.__chuckle.do.capture('Ozolith counter');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(capture)});`)).ok,true);await finish();let s=await raw();assert.equal(s.playerBattlefield.find(c=>c.name==='Sol Ring').counters['+1/+1'],2);assert.equal(s.playerBattlefield[0].tapped,true);assert.equal(s.playerManaPool.G,0);
 console.log('PASS: Ozolith pays its mana and tap cost, then adds two counters to an artifact after capture/restore.');
 await load({battlefield:['Ozolith, the Shattered Spire','Hardened Scales','Doubling Season','Grizzly Bears'],mana:{G:2}});await activate();await cdp.evaluate("window.__chuckle.do.target('Grizzly Bears','player');");await progress('s.stack.length>0','counter activation paid');await finish();s=await raw();assert.equal(s.playerBattlefield.find(c=>c.name==='Grizzly Bears').counters['+1/+1'],6);
 console.log('PASS: Ozolith and Hardened Scales add before Doubling Season, placing six counters on the Bear.');
 await load({battlefield:['Ozolith, the Shattered Spire'],hand:['Walking Ballista'],mana:{C:4}});await cdp.evaluate("window.__chuckle.do.cast('Walking Ballista');");await progress("p?.kind==='manaPayment'",'Ballista X');await cdp.evaluate('window.__chuckle.do.payX(2);');await progress('s.stack.length>0','Ballista paid');await finish();s=await raw();assert.equal(s.playerBattlefield.find(c=>c.name==='Walking Ballista').counters['+1/+1'],3);assert.equal(s.playerManaPool.C,0);
 console.log('PASS: Casting Walking Ballista with X=2 spends four mana and enters with three counters.');
}finally{cdp.close();}
