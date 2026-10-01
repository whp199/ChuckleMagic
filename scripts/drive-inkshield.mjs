import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-combat-prevention')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=(player={},extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'declareBlockers',activePlayer:'ai3',priority:'player',blocksDeclared:true,blockTriggersFired:true,blocksDeclaredBy:{player:true},player:{...empty,hand:['Inkshield'],mana:{W:1,B:1,C:3,G:4},...player},ai:empty,ai2:empty,ai3:{...empty,battlefield:[{name:'Grizzly Bears',attacking:'player',tapped:true}]},...extra})});`);
const cast=async(name,count)=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await cdp.until(`const s=window.__chuckle.state;if(s.combatPreventionEffects?.length===${count}&&!s.stack.length)return true;if(s.priorityPlayer==='player'&&!window.__chuckle.do.prompt())window.__chuckle.do.pass();return false;`,25000,name+' resolves');};
const damage=()=>cdp.until("const b=document.querySelector('[data-cm-combat-primary=passToDamage] .combat-bar__btn--primary,[data-cm-combat-primary=resolveDamage] .combat-bar__btn--primary');if(!b||b.disabled)return false;b.click();return true;",10000,'combat damage button');
const tokenCount=s=>s.playerBattlefield.filter(c=>c.isToken).length;
const choose=async name=>{await cdp.until(`const b=[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith(${JSON.stringify(name+' —')}));if(!b)return false;b.click();return true;`,5000,'prevention choice');await cdp.until("const b=[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Resolve (1')&&!b.disabled);if(!b)return false;b.click();return true;",5000,'resolve choice');};
const complete=()=>cdp.until('return window.__chuckle.state.combatDamageComplete&&!window.__chuckle.state.pendingResolutionChoice;',10000,'damage completes');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load();await cast('Inkshield',1);await damage();await complete();let s=await raw();assert.equal(s.playerLife,40);assert.equal(tokenCount(s),2);assert.ok(s.playerBattlefield.filter(c=>c.isToken).every(c=>Number(c.power)===2&&Number(c.toughness)===1&&/flying/i.test(c.rulesText)));
 console.log('PASS: Inkshield casts and prevents the fourth seat’s combat damage, creating two flying 2/1 Inklings.');
 await load({battlefield:['Parallel Lives']});await cast('Inkshield',1);await damage();await complete();assert.equal(tokenCount(await raw()),4);
 console.log('PASS: Inkshield’s actual prevented damage feeds the normal token-doubling pipeline.');
 for(const [name,count] of [['Inkshield',2],['Fog',0]]){
  await load({hand:['Inkshield','Fog']});await cast('Inkshield',1);await cast('Fog',2);await damage();await cdp.until("return window.__chuckle.state.pendingResolutionChoice?.resumeKey==='combatPreventionOrder';",5000,'overlapping shields');s=await raw();assert.equal(tokenCount(s),0);assert.equal(s.playerLife,40);
  const capture=await cdp.evaluate("return window.__chuckle.do.capture('Inkshield replacement choice');");assert.ok(capture);await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(capture)});`);await choose(name);await complete();assert.equal(tokenCount(await raw()),count);
  console.log(`PASS: Captured prevention choice resumes through real controls; ${name} first creates ${count} tokens.`);
 }
 await load({}, {ai3:{...empty,battlefield:[{name:'Grizzly Bears',attacking:'player',tapped:true},'Gisela, Blade of Goldnight']}});await cast('Inkshield',1);await damage();await choose('Gisela, Blade of Goldnight');await complete();assert.equal(tokenCount(await raw()),4);
 console.log('PASS: The affected player can double the damage with Gisela before preventing it with Inkshield.');
}finally{cdp.close();}
