import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-land-activations')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({battlefield:['City of Brass'],hand:['Sol Ring']});await cdp.evaluate("window.__chuckle.do.cast('Sol Ring');");
 await progress('s.stack.length===2','City trigger above spell');let s=await raw();assert.equal(s.playerLife,40);assert.equal(s.stack[0].card.name,'Sol Ring');
 await finish();s=await raw();assert.equal(s.playerLife,39);assert.ok(s.playerBattlefield.some(c=>c.name==='Sol Ring'));
 console.log('PASS: Automatic payment with City of Brass stacks its damage above the spell and deals exactly one damage.');
 await load({battlefield:['War Room'],commander:'Inquisitor Greyfax',mana:{C:3}});await cdp.evaluate("window.__chuckle.do.activate('War Room');");await progress('s.stack.length>0','War Room paid');s=await raw();assert.equal(s.playerLife,37);assert.equal(s.playerManaPool.C,0);await finish();assert.equal((await raw()).playerHand.length,1);
 console.log('PASS: War Room pays three life for a three-color commander and then draws a card.');
 await load({battlefield:['Castle Locthwain'],hand:['Explore'],mana:{B:3}});await cdp.evaluate("window.__chuckle.do.activate('Castle Locthwain');");await progress('s.stack.length>0','Castle paid');assert.equal((await raw()).playerLife,40);await finish();s=await raw();assert.equal(s.playerHand.length,2);assert.equal(s.playerLife,38);
 console.log('PASS: Castle Locthwain counts the two-card hand after drawing and loses two life on resolution.');
 await load({battlefield:['Cephalid Coliseum'],graveyard:Array(6).fill('Forest'),mana:{U:1}});await cdp.evaluate("window.__chuckle.do.activate('Cephalid Coliseum');");s=await raw();assert.equal(s.stack.length,0);assert.equal(s.playerManaPool.U,1);assert.equal(s.playerBattlefield[0].tapped,false);
 await load({battlefield:['Cephalid Coliseum'],graveyard:Array(7).fill('Forest'),hand:['Explore'],mana:{U:1}});await cdp.evaluate("window.__chuckle.do.activate('Cephalid Coliseum');");await progress("p?.kind==='zoneTarget'",'Coliseum target');await cdp.evaluate("window.__chuckle.do.zoneTarget('PLAYER');");
 await progress("s.pendingResolutionChoice?.resumeKey==='drawAfterDiscard'",'draw then discard');s=await raw();assert.equal(s.playerHand.length,4);assert.equal(s.playerGraveyard.length,8);
 const capture=await cdp.evaluate("return window.__chuckle.do.capture('coliseum-discard');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(capture)});`)).ok,true);
 await cdp.evaluate("for(const c of window.__chuckle.state.playerHand.filter(c=>c.name==='Forest'))document.getElementById('cost-pick-'+c.instanceId).click();");
 await cdp.until("return !document.getElementById('btn-cost-confirm').disabled;",5000,'three chosen');await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");await finish();s=await raw();assert.equal(s.playerHand[0].name,'Explore');assert.equal(s.playerHand.length,1);assert.equal(s.playerLibrary.length,9);assert.equal(s.playerGraveyard.length,11);
 console.log('PASS: Coliseum refuses below threshold, targets the player after threshold, and restores its three-card discard without drawing twice.');
}finally{cdp.close();}
