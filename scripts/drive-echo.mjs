import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-echo.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture.cards)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const empty={library:Array(20).fill('Forest')},scenario={...base,phase:'untap',player:{...empty,battlefield:['Karmic Guide',...Array(5).fill('Plains')]},ai:empty,ai2:empty,ai3:empty};
const cdp=await connect(),read=()=>cdp.evaluate('return window.__chuckle.state;');
const progress=(condition,label,advance=false)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p){if(s.stack.length||s.activePlayer!=='player')window.__chuckle.do.pass();else if(${advance})window.__chuckle.do.nextStep();}return false;`,25000,label);
const choose=async label=>{
 await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(!b)throw Error('Missing payment choice');b.click();`);
 await cdp.evaluate("const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Resolve (1 / 1)');if(!b||b.disabled)throw Error('Cannot confirm payment');b.click();");
};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(scenario)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await progress("s.pendingResolutionChoice?.resumeKey==='upkeepPayment'",'echo payment',true);
 const saved=await cdp.evaluate("return window.__chuckle.do.capture('Echo payment');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);
 await cdp.until("const {loadMatch}=await import('/src/services/matchPersistence.js');const s=await loadMatch();return s?.pendingResolutionChoice?.resumeKey==='upkeepPayment';",10000,'saved echo');
 await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/.test(b.textContent));",10000,'Resume');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/.test(b.textContent)).click();");await cdp.until("return window.__chuckle?.state?.pendingResolutionChoice?.resumeKey==='upkeepPayment';",10000,'resumed echo');
 await choose('Pay {3}{W}{W}');await progress('!s.stack.length&&!p','echo paid');let s=await read();assert.equal(s.playerBattlefield.length,6);assert.equal(s.playerBattlefield.filter(c=>c.tapped).length,5);
 await progress('(s.upkeepsBegun?.player||0)===2','second upkeep',true);s=await read();assert.equal(s.stack.some(i=>i.card.upkeepPayment?.kind==='echo'),false);assert.equal(s.playerBattlefield.some(c=>c.name==='Karmic Guide'),true);
 console.log('PASS: Echo’s choice survives capture and ordinary Resume; five lands pay, and the next upkeep does not charge again.');
 assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);await choose('Do not pay — sacrifice it');await progress('!s.stack.length&&!p','echo declined');s=await read();assert.equal(s.playerGraveyard.some(c=>c.name==='Karmic Guide'),true);assert.equal(!!s.seats.player.eliminated,false);assert.equal(s.playerBattlefield.every(c=>!c.tapped),true);
 console.log('PASS: Declining affordable echo sacrifices Karmic Guide without spending mana or losing the game.');
}catch(e){console.error(await cdp.evaluate('return {prompt:window.__chuckle?.do?.prompt(),tail:window.__chuckle?.state?.logHistory?.slice(-12)};'));throw e;}finally{cdp.close();}
