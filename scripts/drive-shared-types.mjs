import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-shared-types')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),empty={library:Array(12).fill('Forest')};
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'main1',player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const power=(name,side='player')=>cdp.evaluate(`const s=window.__chuckle.state,c=s[${JSON.stringify(side+'Battlefield')}].find(c=>c.name===${JSON.stringify(name)});const {effectiveStats}=await import('/src/engine/statics.js');return effectiveStats(s,c).power;`);
const cast=async name=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await progress('s.stack.length>0','paid spell');};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({hand:['Coat of Arms'],battlefield:['Elvish Mystic','Llanowar Elves'],mana:{C:5}},{ai:{...empty,battlefield:['Elvish Mystic']},ai2:{...empty,battlefield:['Grizzly Bears']},ai3:{...empty,battlefield:['Elvish Mystic']}});
 await cast('Coat of Arms');assert.equal(await power('Elvish Mystic'),1);await finish();assert.equal(await power('Elvish Mystic'),4);assert.equal(await power('Llanowar Elves'),4);assert.equal(await power('Elvish Mystic','ai3'),4);assert.equal(await power('Grizzly Bears','ai2'),2);
 const capture=await cdp.evaluate("return window.__chuckle.do.capture('Coat of Arms global bonus');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(capture)});`)).ok,true);assert.equal(await power('Elvish Mystic','ai'),4);
 console.log('PASS: A paid Coat buffs four Elf Druids across three seats once per creature, leaves the Bear alone, and preserves the result after capture.');
 await load({battlefield:['Coat of Arms','Changeling Outcast','Grizzly Bears']},{ai3:{...empty,battlefield:['Elvish Mystic']}});assert.equal(await power('Changeling Outcast'),3);assert.equal(await power('Grizzly Bears'),3);assert.equal(await power('Elvish Mystic','ai3'),2);
 console.log('PASS: Changeling shares with both tribes, while the Elf and Bear share only with the changeling.');
 await load({battlefield:['Coat of Arms','Grizzly Bears'],hand:["Nature's Claim"],mana:{G:1}},{ai3:{...empty,battlefield:['Grizzly Bears']}});
 await cdp.evaluate("window.__chuckle.do.cast(\"Nature's Claim\");");await progress("p?.kind==='targeting'",'Claim target');await cdp.evaluate("window.__chuckle.do.target('Coat of Arms','player');");await progress('s.stack.length>0','Claim paid');await finish();assert.equal(await power('Grizzly Bears'),2);assert.equal(await power('Grizzly Bears','ai3'),2);
 console.log('PASS: Destroying Coat with a real spell immediately removes the shared bonus on both sides.');
}finally{cdp.close();}
