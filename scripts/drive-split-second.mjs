import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const read=async path=>JSON.parse(await readFile(new URL(path,import.meta.url),'utf8'));
const base=await read('../scenarios/split-second.json'),fixture=await read('../src/engine/__tests__/fixtures/edhrec-split-second.json');
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture.cards)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&(s.stack.length||s.activePlayer!=='player'))window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const clean=s=>assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
const choose=async(name,side)=>{await progress("p?.kind==='targeting'||p?.kind==='zoneTarget'",'target choice');await cdp.evaluate(`const p=window.__chuckle.do.prompt();if(p.kind==='zoneTarget')window.__chuckle.do.zoneTarget(${JSON.stringify(name)},${JSON.stringify(side)});else window.__chuckle.do.target(${JSON.stringify(name)},${JSON.stringify(side)});`);};
const grip=async()=>{await cdp.evaluate("window.__chuckle.do.cast('Krosan Grip');");await choose('Viridian Longbow','player');await progress("s.stack.some(i=>i.card.name==='Krosan Grip')",'Grip paid');};
const save=async()=>{
 const saved=await cdp.evaluate("return window.__chuckle.do.capture('Split second on the stack');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);
 await cdp.until("const {loadMatch}=await import('/src/services/matchPersistence.js');const s=await loadMatch();return s?.stack.some(i=>i.card.name==='Krosan Grip');",10000,'autosaved Grip');
 await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/.test(b.textContent));",10000,'Resume');await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/.test(b.textContent)).click();");await cdp.until("return window.__chuckle?.state.stack.some(i=>i.card.name==='Krosan Grip');",10000,'Grip resumed');
};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load();await grip();await save();let before=await raw();
 await cdp.evaluate("window.__chuckle.do.cast('Giant Growth');");await cdp.until("return window.__chuckle.state.logHistory.some(l=>/split second/.test(l));",10000,'split refusal');await cdp.evaluate("window.__chuckle.do.activate('Glistener Elf');");
 let s=await raw();assert.equal(s.stack.length,1);assert.deepEqual(s.playerManaPool,before.playerManaPool);assert.deepEqual(s.playerHand,before.playerHand);assert.equal(s.playerBattlefield.find(c=>c.name==='Glistener Elf').tapped,false);assert.equal((await cdp.evaluate('return window.__chuckle.do.prompt();')),null);
 await cdp.evaluate("window.__chuckle.do.tap('Llanowar Elves');");await cdp.until("return window.__chuckle.state.playerBattlefield.find(c=>c.name==='Llanowar Elves').tapped;",10000,'mana ability');s=await raw();assert.equal(s.stack.length,1);assert.equal(s.playerManaPool.G,(before.playerManaPool.G||0)+1);
 await finish();await cdp.evaluate("window.__chuckle.do.cast('Giant Growth');");await choose('Glistener Elf','player');await progress("s.stack.some(i=>i.card.name==='Giant Growth')",'unlocked spell');await finish();s=await raw();assert.equal(s.playerGraveyard.some(c=>c.name==='Viridian Longbow'),true);assert.equal(s.playerGraveyard.some(c=>c.name==='Giant Growth'),true);clean(s);
 console.log('PASS: Paid Krosan Grip survives capture/Resume, rejects a spell and a granted nonmana ability without payment, allows a real mana ability, and unlocks casting after resolution.');
 await load();await cdp.evaluate("window.__chuckle.do.activate('Glistener Elf');");await choose('AI3','ai3');await progress('s.stack.length===1','paid damage ability');await grip();await finish();s=await raw();assert.equal(s.playerGraveyard.some(c=>c.name==='Viridian Longbow'),true);assert.equal(s.playerCounters.ai3.poison,1);assert.equal(s.ai3Life,40);clean(s);
 console.log('PASS: Krosan Grip removes the Equipment while the previously activated ability remains on the stack and subsequently deals infect damage.');
 await load({player:{...base.player,battlefield:[...base.player.battlefield,'Guttersnipe']}});await grip();await progress('s.stack.length===2','Guttersnipe trigger');s=await raw();assert.equal(s.stack.at(-1).card.isTrigger,true);await progress("s.stack.length===1&&s.ai3Life===38",'cast trigger resolved');await cdp.evaluate("window.__chuckle.do.cast('Giant Growth');");s=await raw();assert.equal(s.stack.length,1);assert.equal(s.playerHand.some(c=>c.name==='Giant Growth'),true);await finish();clean(await raw());
 console.log('PASS: A real Guttersnipe cast trigger resolves above Krosan Grip while split second continues to restrict new spells.');
}catch(error){console.error(await cdp.evaluate('return {prompt:window.__chuckle?.do.prompt(),tail:window.__chuckle?.state.logHistory.slice(-8)};'));throw error;}finally{cdp.close();}
