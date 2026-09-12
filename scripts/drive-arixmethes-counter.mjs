import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('arixmethes-counter-removal')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const choose=async label=>{
 await progress("s.pendingResolutionChoice?.resumeKey==='counterChange'",'counter-removal choice');
 await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.innerText===${JSON.stringify(label)});if(!b)throw Error('Missing counter-removal choice');b.click();`);
 await cdp.until("return [...document.querySelectorAll('button')].some(b=>b.innerText.startsWith('Resolve (1 / 1)')&&!b.disabled);",5000,'choice selected');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Resolve (1 / 1)')).click();");
};
const name='Arixmethes, Slumbering Isle';
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({hand:[name,'Sol Ring'],mana:{G:3,U:1,C:1}});await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await progress('s.stack.length>0','Arixmethes paid');await finish();let s=await raw();assert.equal(s.playerBattlefield[0].counters.slumber,5);assert.equal(s.playerBattlefield[0].tapped,true);
 await cdp.evaluate("window.__chuckle.do.cast('Sol Ring');");await progress("s.pendingResolutionChoice?.resumeKey==='counterChange'",'counter choice');
 const capture=await cdp.evaluate("return window.__chuckle.do.capture('arixmethes-counter-choice');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(capture)});`)).ok,true);
 await choose('Leave counters');await finish();assert.equal((await raw()).playerBattlefield.find(c=>c.name===name).counters.slumber,5);
 console.log('PASS: Arixmethes enters tapped with five counters; the next cast offers a counter choice, and declining survives capture and restore.');
 await load({battlefield:[{name,counters:{slumber:1},summoningSickness:false}],hand:['Sol Ring'],mana:{C:1}});await cdp.evaluate("window.__chuckle.do.cast('Sol Ring');");await choose('Remove a counter');await finish();s=await raw();assert.equal(s.playerBattlefield.find(c=>c.name===name).counters.slumber||0,0);
 console.log('PASS: Removing the last slumber counter resolves before the newly cast spell.');
 await load({battlefield:[{name,counters:{slumber:0}}],hand:['Sol Ring'],mana:{C:1}});await cdp.evaluate("window.__chuckle.do.cast('Sol Ring');");await progress('s.stack.length>0','cast while awake');await finish();s=await raw();assert.ok(!s.logHistory.some(line=>line.includes('Could not resolve')));assert.equal(s.playerBattlefield.length,2);
 console.log('PASS: Further casts with no slumber counters finish without a redundant choice or enactor fallback.');
}finally{cdp.close();}
