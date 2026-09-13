import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const read=async path=>JSON.parse(await readFile(new URL(path,import.meta.url),'utf8'));
const base=await read('../scenarios/infect.json'),fixture=await read('../src/engine/__tests__/fixtures/edhrec-infect.json');
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture.cards)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra})});`);
const progress=(condition,label,advance=false)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p){if(s.stack.length||s.activePlayer!=='player')window.__chuckle.do.pass();else if(${advance})window.__chuckle.do.nextStep();}return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const clean=s=>assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
const save=async condition=>{
 const saved=await cdp.evaluate("return window.__chuckle.do.capture('Infect damage');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);
 await cdp.until(`const {loadMatch}=await import('/src/services/matchPersistence.js');const s=await loadMatch();return s&&(${condition});`,10000,'autosaved infect');
 await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/.test(b.textContent));",10000,'Resume');await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/.test(b.textContent)).click();");await cdp.until(`const s=window.__chuckle?.state;return s&&(${condition});`,10000,'infect resumed');
};
const attack=async()=>{
 await progress("s.currentPhase==='declareAttackers'&&s.priorityPlayer==='player'",'attack step',true);await cdp.evaluate("window.__chuckle.do.attack('Glistener Elf','ai3');");await cdp.evaluate('window.__chuckle.do.confirmAttackers();');await progress("s.combatDamageComplete&&s.priorityPlayer==='player'",'combat complete',true);
};
const choose=async(name,side)=>{await progress("p?.kind==='targeting'||p?.kind==='zoneTarget'",'target choice');await cdp.evaluate(`const p=window.__chuckle.do.prompt();if(p.kind==='zoneTarget')window.__chuckle.do.zoneTarget(${JSON.stringify(name)},${JSON.stringify(side)});else window.__chuckle.do.target(${JSON.stringify(name)},${JSON.stringify(side)});`);await progress('s.stack.length>0','target paid');};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load();await cdp.evaluate("window.__chuckle.do.cast('Giant Growth');");await choose('Glistener Elf','player');await finish();let s=await raw();assert.equal(s.playerBattlefield.find(c=>c.name==='Forest').tapped,true);await attack();s=await raw();assert.equal(s.ai3Life,40);assert.equal(s.playerCounters.ai3.poison,4);assert.equal(s.lifeLostThisTurn.ai3||0,0);assert.equal(s.damageToPlayersThisTurn.ai3,4);await save('s.playerCounters?.ai3?.poison===4');assert.match(await cdp.evaluate("return document.querySelector('[data-cm-poison=ai3]')?.textContent;"),/Poison 4\/10/);clean(await raw());
 console.log('PASS: Paid Giant Growth makes Glistener Elf deal four actual combat damage as poison, with no life loss; display, capture and ordinary Resume preserve it.');
 await load({player:{battlefield:['Glistener Elf'],library:Array(8).fill('Forest')},ai3:{battlefield:['Grizzly Bears'],library:Array(8).fill('Forest')}});await attack();s=await raw();assert.equal(s.playerGraveyard.some(c=>c.name==='Glistener Elf'),true);const survivor=s.ai3Battlefield.find(c=>c.name==='Grizzly Bears');assert.equal(survivor.counters['-1/-1'],1);assert.equal(survivor.damageMarked||0,0);await save("s.ai3Battlefield.some(c=>c.name==='Grizzly Bears'&&c.counters?.['-1/-1']===1)");clean(await raw());
 console.log('PASS: A real defending Practice blocker kills the Elf but retains a -1/-1 counter instead of marked damage, including after capture and Resume.');
 await load({player:{battlefield:['Warstorm Surge','Forest','Swamp'],hand:['Flensermite'],library:Array(8).fill('Forest')}});await cdp.evaluate("window.__chuckle.do.cast('Flensermite');");await progress("s.stack.some(i=>i.card.name==='Flensermite')",'Flensermite paid');
 await progress("p?.kind==='chooseOne'",'Surge damage choice');await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Deal 1 to Liliana').click();");await cdp.until("return [...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Resolve (1 / 1)'&&!b.disabled);",5000,'damage choice selected');await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Resolve (1 / 1)').click();");await finish();s=await raw();assert.equal(s.ai3Life,40);assert.equal(s.playerCounters.ai3.poison,1);assert.equal(s.playerLife,41);assert.equal(s.playerBattlefield.filter(c=>['Forest','Swamp'].includes(c.name)&&c.tapped).length,2);clean(s);
 console.log('PASS: Paid Flensermite casting triggers Warstorm Surge; its real noncombat damage gives poison and lifelink gains life without lowering the target’s life.');
}catch(error){console.error(await cdp.evaluate('return {prompt:window.__chuckle?.do.prompt(),tail:window.__chuckle?.state.logHistory.slice(-8)};'));throw error;}finally{cdp.close();}
