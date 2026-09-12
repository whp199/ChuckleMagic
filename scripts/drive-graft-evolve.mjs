import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-graft-evolve')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const choose=async label=>{
 await progress("s.pendingResolutionChoice?.resumeKey==='graft'",'Graft choice');
 await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.innerText===${JSON.stringify(label)});if(!b)throw Error('Missing Graft choice');b.click();`);
 await cdp.until("return [...document.querySelectorAll('button')].some(b=>b.innerText.startsWith('Resolve (1 / 1)')&&!b.disabled);",5000,'choice selected');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Resolve (1 / 1)')).click();");
};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({hand:['Plaxcaster Frogling','Grizzly Bears'],mana:{G:4,U:1}});
 await cdp.evaluate("window.__chuckle.do.cast('Plaxcaster Frogling');");await progress('s.stack.length>0','Frogling paid');await finish();let s=await raw();assert.equal(s.playerBattlefield[0].counters['+1/+1'],3);
 await cdp.evaluate("window.__chuckle.do.cast('Grizzly Bears');");await progress("s.pendingResolutionChoice?.resumeKey==='graft'",'Graft offered');
 const capture=await cdp.evaluate("return window.__chuckle.do.capture('graft-counter-choice');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(capture)});`)).ok,true);
 await choose('Move a counter');await finish();s=await raw();assert.equal(s.playerBattlefield.find(c=>c.name==='Plaxcaster Frogling').counters['+1/+1'],2);assert.equal(s.playerBattlefield.find(c=>c.name==='Grizzly Bears').counters['+1/+1'],1);
 console.log('PASS: Frogling enters with three counters; its optional transfer to a newly cast creature survives capture and restore.');
 await load({battlefield:[{name:'Plaxcaster Frogling',counters:{'+1/+1':3}}]},{activePlayer:'ai3',priority:'ai3',ai3:{...empty,hand:['Grizzly Bears'],mana:{G:2}}});
 await choose('Leave counters');await finish();s=await raw();assert.equal(s.playerBattlefield[0].counters['+1/+1'],3);assert.equal(s.ai3Battlefield[0].counters['+1/+1']||0,0);
 console.log('PASS: An opposing creature triggers Graft, and declining leaves both counter totals unchanged.');
 await load({battlefield:[{name:'Gyre Sage',summoningSickness:false}],hand:['Grizzly Bears'],mana:{G:2}});
 await cdp.evaluate("window.__chuckle.do.cast('Grizzly Bears');");await progress('s.stack.length>0','Bear paid');await finish();s=await raw();assert.equal(s.playerBattlefield.find(c=>c.name==='Gyre Sage').counters['+1/+1'],1);
 await cdp.evaluate("window.__chuckle.do.tap('Gyre Sage');");await cdp.until('return window.__chuckle.state.playerManaPool.G===1;',10000,'Sage mana');
 console.log('PASS: Gyre Sage evolves from a real cast, then taps for mana equal to its counter count.');
 await load({battlefield:[{name:'Plaxcaster Frogling',counters:{'+1/+1':3}},'Grizzly Bears'],mana:{C:2}});
 await cdp.evaluate("window.__chuckle.do.activate('Plaxcaster Frogling');");await progress("p?.kind==='targeting'",'shroud target');await cdp.evaluate("window.__chuckle.do.target('Grizzly Bears','player');");assert.equal((await raw()).playerManaPool.C,2);
 await cdp.evaluate("window.__chuckle.do.target('Plaxcaster Frogling','player');");await progress('s.stack.length>0','shroud paid');await finish();s=await raw();assert.equal(s.playerBattlefield.find(c=>c.name==='Plaxcaster Frogling').shroud,true);assert.equal(s.playerManaPool.C,0);
 console.log('PASS: Frogling refuses a creature without the required counter, then pays and grants shroud to a legal target.');
}finally{cdp.close();}
