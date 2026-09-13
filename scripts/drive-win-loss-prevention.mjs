import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const read=async path=>JSON.parse(await readFile(new URL(path,import.meta.url),'utf8'));
const base=await read('../scenarios/win-loss-prevention.json'),fixture=await read('../src/engine/__tests__/fixtures/edhrec-win-loss-prevention.json');
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture.cards)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra})});`);
const progress=(condition,label,advance=false)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p){if(s.stack.length||s.activePlayer!=='player')window.__chuckle.do.pass();else if(${advance})window.__chuckle.do.nextStep();}return false;`,30000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const clean=s=>assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
const choose=async label=>{await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(!b)throw Error('Missing choice');b.click();`);await cdp.until("return [...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Resolve (1 / 1)'&&!b.disabled);",5000,'choice selected');await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Resolve (1 / 1)').click();");};
const save=async condition=>{
 const saved=await cdp.evaluate("return window.__chuckle.do.capture('Continuous win and loss prevention');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);
 await cdp.until(`const {loadMatch}=await import('/src/services/matchPersistence.js');const s=await loadMatch();return s&&(${condition});`,10000,'autosaved protection');
 await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/.test(b.textContent));",10000,'Resume');await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/.test(b.textContent)).click();");await cdp.until(`const s=window.__chuckle?.state;return s&&(${condition});`,10000,'protection resumed');
};
const removeAngel=async(side='player')=>{
 await cdp.evaluate("window.__chuckle.do.cast('Naturalize');");await progress("p?.kind==='targeting'",'Naturalize target');await cdp.evaluate(`window.__chuckle.do.target('Platinum Angel',${JSON.stringify(side)});`);await progress("s.stack.some(i=>i.card.name==='Naturalize')",'Naturalize paid');await finish();
};
const nextMain=()=>progress("s.activePlayer==='player'&&s.currentPhase==='main1'&&!p&&!s.stack.length",'next main phase',true);
const lib=Array(16).fill('Forest');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load();await cdp.evaluate("window.__chuckle.do.cast('Platinum Angel');");await progress("s.stack.some(i=>i.card.name==='Platinum Angel')",'Angel paid');await finish();let s=await raw();assert.equal(s.playerBattlefield.filter(c=>c.tapped).length,7);assert.equal(s.playerBattlefield.some(c=>c.name==='Platinum Angel'),true);
 await cdp.evaluate("window.__chuckle.do.cast('Lightning Bolt');");await progress("p?.kind==='zoneTarget'",'Bolt target');await cdp.evaluate("window.__chuckle.do.zoneTarget('PLAYER','player');");await progress("s.stack.some(i=>i.card.name==='Lightning Bolt')",'Bolt paid');await finish();s=await raw();assert.equal(s.playerLife,-2);assert.equal(!!s.seats.player.eliminated,false);await save("s.playerLife===-2&&s.playerBattlefield.some(c=>c.name==='Platinum Angel')");
 await removeAngel();s=await raw();assert.equal(s.seats.player.eliminated.reason,'life');clean(s);
 console.log('PASS: Paid Angel and Bolt leave the player alive at -2 life through capture/Resume; paid Naturalize removes protection and immediately releases the life loss.');
 await load({phase:'upkeep',player:{life:40,battlefield:['Platinum Angel','Forest','Forest'],hand:['Naturalize'],library:[]}});await nextMain();s=await raw();assert.equal(!!s.seats.player.eliminated,false);assert.equal(!!s.playerDeckedOut,false);await removeAngel();s=await raw();assert.equal(!!s.seats.player.eliminated,false);
 await progress('!!s.seats.player.eliminated','next failed draw loses',true);s=await raw();assert.equal(s.seats.player.eliminated.reason,'decking');clean(s);
 console.log('PASS: A protected empty-library draw is consumed; removing the Angel is safe until the next actual failed draw.');
 await load({player:{life:40,battlefield:['Platinum Angel','Forest','Forest'],hand:['Giant Growth','Pact of Negation','Naturalize'],library:lib}});await cdp.evaluate("window.__chuckle.do.cast('Giant Growth');");await progress("p?.kind==='targeting'",'Growth target');await cdp.evaluate("window.__chuckle.do.target('Platinum Angel','player');");await progress("s.stack.some(i=>i.card.name==='Giant Growth')",'Growth paid');await cdp.evaluate("window.__chuckle.do.cast('Pact of Negation');");await progress("s.stack.some(i=>i.card.name==='Pact of Negation')",'Pact cast');await finish();assert.equal((await raw()).upkeepPayments.length,1);
 await progress("s.activePlayer==='player'&&s.stack.some(i=>i.card.upkeepPayment)",'next upkeep debt',true);await finish();s=await raw();assert.equal(s.upkeepPayments.length,0);assert.equal(!!s.seats.player.eliminated,false);await removeAngel();s=await raw();assert.equal(!!s.seats.player.eliminated,false);clean(s);
 console.log('PASS: An actual unpaid Pact resolves under Platinum Angel without eliminating the player or leaving a deferred loss after the Angel leaves.');
 await load({phase:'upkeep',player:{life:40,battlefield:['Laboratory Maniac','Forest','Forest'],hand:['Naturalize'],library:[]},ai3:{battlefield:['Platinum Angel'],library:lib}});
 await progress("s.pendingResolutionChoice?.resumeKey==='emptyLibraryDraw'",'Maniac draw replacement',true);await choose('Win the game with Laboratory Maniac');await finish();s=await raw();assert.equal(!!s.gameOver,false);assert.equal(!!s.seats.player.eliminated,false);assert.equal(!!s.playerDeckedOut,false);await nextMain();await removeAngel('ai3');
 await progress("s.pendingResolutionChoice?.resumeKey==='emptyLibraryDraw'",'next Maniac draw',true);await choose('Win the game with Laboratory Maniac');await cdp.until("return window.__chuckle.state.gameOver?.winner==='player';",10000,'unprotected effect win');s=await raw();clean(s);
 console.log('PASS: An opponent’s Angel prevents a real Laboratory Maniac win; after paid removal the next replacement draw wins normally.');
}catch(error){console.error(await cdp.evaluate('return {prompt:window.__chuckle?.do.prompt(),tail:window.__chuckle?.state.logHistory.slice(-12)};'));throw error;}finally{cdp.close();}
