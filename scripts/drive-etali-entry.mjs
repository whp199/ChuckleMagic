import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const read=async path=>JSON.parse(await readFile(new URL(path,import.meta.url),'utf8'));
const base=await read('../scenarios/etali-entry.json'),transform=await read('../src/engine/__tests__/fixtures/edhrec-transform.json'),precons=await read('../src/engine/__tests__/fixtures/included-precons.json');
const name=transform.cards[1].name;
const returnFixture=await read('../src/engine/__tests__/fixtures/edhrec-return-transformed.json');
const cards=[transform.cards[1],...returnFixture.cards.filter(c=>c.name==='Stifle'),...precons.cards.filter(c=>['Sol Ring','Forest','Island','Anger','Skyline Despot','Arcane Signet','Stifle'].includes(c.name))];
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of cards)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const cast=async()=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(name)});`,5000,'Etali paid');};
const offer=()=>progress("p?.kind==='resolutionCast'",'Etali casting choices');
const choose=async index=>{const n=(await raw()).pendingResolutionCast.cardIds.length;await cdp.evaluate(`window.__chuckle.do.chooseModes(${index});`);await cdp.until(`return (window.__chuckle.state.pendingResolutionCast?.cardIds.length??0)<${n};`,5000,'cast choice committed');};
const clean=s=>assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load();await cast();await offer();let s=await raw();assert.equal(s.playerBattlefield.some(c=>c.name===name),true);assert.equal(Object.values(s.playerManaPool).reduce((n,v)=>n+v,0),0);
 assert.deepEqual((await cdp.evaluate('return window.__chuckle.do.prompt();')).cards,['Sol Ring','Anger','Skyline Despot','Arcane Signet']);
 for(const [i,side] of ['player','ai','ai2','ai3'].entries()){assert.equal(s[side+'Exile'].length,i+1);assert.deepEqual(s[side+'Library'].map(c=>c.name),['Island']);}
 await choose(3);s=await raw();assert.equal(s.stack.at(-1).card.name,'Arcane Signet');assert.equal(s.stack.at(-1).card.owner,'ai3');
 const saved=await cdp.evaluate("return window.__chuckle.do.capture('Etali cast order');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);
 await cdp.until("const {loadMatch}=await import('/src/services/matchPersistence.js');return (await loadMatch())?.pendingResolutionCast?.cardIds.length===3;",10000,'cast window autosaved');
 await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/.test(b.textContent));",10000,'Resume');await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/.test(b.textContent)).click();");await cdp.until("return window.__chuckle?.state?.pendingResolutionCast?.cardIds.length===3;",10000,'cast window resumed');
 await choose(0);await choose(2);s=await raw();assert.deepEqual(s.stack.map(i=>i.card.name),['Arcane Signet','Sol Ring']);assert.equal(s.ai2Exile.at(-1).castPermission,undefined);assert.equal(s.aiExile.at(-1).castPermission,undefined);await finish();s=await raw();assert.deepEqual(s.playerBattlefield.map(c=>c.name),[name,'Sol Ring','Arcane Signet']);clean(s);
 console.log('PASS: Paid Etali exiles through all four first nonlands; human cast order, foreign ownership, declining the rest, capture and ordinary Resume work.');
 await load({player:{...base.player,mana:{C:5,R:2},battlefield:['Island'],hand:[name,'Stifle']}});await cast();await progress("s.stack.some(i=>i.card.isTrigger)&&s.priorityPlayer==='player'",'entry response');await cdp.evaluate("window.__chuckle.do.cast('Stifle');");await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Stifle');",5000,'Stifle cast');await finish();s=await raw();for(const side of ['player','ai','ai2','ai3'])assert.equal(s[side+'Exile'].length,0);clean(s);
 console.log('PASS: A real Stifle counters the entry trigger before any library card is exiled.');
 await load({player:{...base.player,library:[]},ai:{library:['Forest','Forest']},ai2:{library:['Forest']},ai3:{library:[]}});await cast();await finish();s=await raw();assert.equal(s.pendingResolutionCast,null);assert.equal(s.aiExile.length,2);assert.equal(s.ai2Exile.length,1);assert.equal(s.aiDecked,undefined);clean(s);
 console.log('PASS: Empty and all-land libraries finish without a cast request or a failed draw.');
}finally{cdp.close();}
