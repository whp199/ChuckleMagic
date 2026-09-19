import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-mobilize.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture.cards)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),empty={library:Array(15).fill('Forest')};
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const choose=async label=>{
 await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.innerText.trim()===${JSON.stringify(label)});if(!b)throw Error('Missing defender');b.click();`);
 await cdp.evaluate("const b=[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Resolve (1 / 1)'));if(!b||b.disabled)throw Error('Cannot confirm defender');b.click();");
};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify({...base,phase:'declareAttackers',player:{...empty,battlefield:['Voice of Victory']},ai:empty,ai2:empty,ai3:empty})});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await cdp.evaluate("window.__chuckle.do.attack('Voice of Victory','ai');");await cdp.evaluate('window.__chuckle.do.confirmAttackers();');
 await progress("s.pendingAsEntersChoice?.kind==='attackingDefender'",'first Warrior choice');
 const saved=await cdp.evaluate("return window.__chuckle.do.capture('Mobilize defenders');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);
 await choose('Jace');await progress("s.pendingAsEntersChoice?.kind==='attackingDefender'",'second Warrior choice');await choose('Liliana');await progress("!s.stack.length&&!p",'Warriors enter');
 let s=await cdp.evaluate('return window.__chuckle.state;');assert.deepEqual(s.playerBattlefield.filter(c=>c.isToken).map(c=>c.attackingPlayer),['ai2','ai3']);assert.equal(s.delayedDepartures.length,1);
 await progress("s.stack.some(i=>i.card.delayedDeparture?.objects?.length===2)",'grouped end-step trigger');
 assert.equal(await cdp.evaluate('return window.__chuckle.state.playerBattlefield.filter(c=>c.isToken).length;'),2);
 await progress("!s.stack.length&&!p",'group sacrificed');s=await cdp.evaluate('return window.__chuckle.state;');assert.equal(s.playerBattlefield.filter(c=>c.isToken).length,0);assert.equal(s.delayedDepartures.length,0);
 console.log('PASS: Mobilize survives capture during defender selection, puts the Warriors against different opponents, and sacrifices both through one end-step trigger.');
}catch(e){console.error(await cdp.evaluate('return {prompt:window.__chuckle?.do?.prompt(),tail:window.__chuckle?.state?.logHistory?.slice(-12)};'));throw e;}finally{cdp.close();}
