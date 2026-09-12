import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('cleanup-priority')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'end',player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p?.kind==='mayGate'){window.__chuckle.do.chooseModes(0);return false;}if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,25000,label);
const discardOne=async()=>{
 await cdp.until("return !!document.getElementById('btn-cost-confirm');",5000,'discard controls');
 await cdp.evaluate("const req=window.__chuckle.state.pendingResolutionChoice;document.getElementById('cost-pick-'+req.cards[0].instanceId).click();");
 await cdp.until("return !document.getElementById('btn-cost-confirm')?.disabled;",5000,'discard selected');
 await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({hand:Array(8).fill('Forest')},{ai3:{...empty,battlefield:['Nath of the Gilt-Leaf']}});await progress("s.pendingResolutionChoice?.resumeKey==='cleanupDiscard'",'human cleanup discard');
 assert.equal((await raw()).currentPhase,'cleanup');assert.equal(await cdp.evaluate("return document.querySelector('.phase-step.active')?.innerText;"),'CLEANUP');
 const saved=await cdp.evaluate("return window.__chuckle.do.capture('Cleanup discard');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);
 await discardOne();await cdp.until("return window.__chuckle.state.stack.length===1&&window.__chuckle.state.priorityPlayer==='player';",10000,'discard trigger response');let s=await raw();assert.equal(s.currentPhase,'cleanup');assert.equal(s.activePlayer,'player');assert.equal(s.playerHand.length,7);
 await progress("s.ai3Battlefield.some(c=>c.isToken)&&s.activePlayer!=='player'",'Nath token and next turn');s=await raw();assert.equal(s.playerHand.length,7);assert.equal(s.ai3Battlefield.filter(c=>c.isToken).length,1);
 console.log('PASS: The human discards through the saved cleanup picker; Nath resolves in the same turn and the game advances afterward.');
 await load({battlefield:['Nath of the Gilt-Leaf','Mountain'],hand:['Lightning Bolt']},{activePlayer:'ai3',priority:'ai3',ai3:{...empty,hand:Array(8).fill('Forest'),battlefield:['Grizzly Bears']}});
 await progress("s.currentPhase==='cleanup'&&s.stack.length===1&&s.priorityPlayer==='player'",'fourth-seat cleanup response');s=await raw();assert.equal(s.ai3Hand.length,7);
 await cdp.evaluate("window.__chuckle.do.cast('Lightning Bolt');");await cdp.until("return window.__chuckle.do.prompt()?.kind==='zoneTarget';",5000,'Bolt target');await cdp.evaluate("window.__chuckle.do.zoneTarget('Grizzly Bears','ai3');");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Lightning Bolt');",10000,'Bolt paid during cleanup');
 await progress("s.playerBattlefield.some(c=>c.isToken)&&s.ai3Graveyard.some(c=>c.name==='Grizzly Bears')&&!s.stack.length",'cleanup response and token');s=await raw();assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
 console.log('PASS: The fourth seat’s cleanup gives the human a real Lightning Bolt response; the spell and discard trigger resolve before the next turn.');
 await load({hand:Array(7).fill('Forest')});await progress("s.activePlayer!=='player'",'ordinary cleanup');s=await raw();assert.equal(s.playerHand.length,7);assert.equal(s.stack.length,0);
 console.log('PASS: A hand already at its maximum passes through ordinary cleanup without a forced discard or a stalled priority window.');
}finally{cdp.close();}
