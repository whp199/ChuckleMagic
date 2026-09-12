import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('halimar-depths')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'main1',player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const choose=async names=>{
 for(const name of names)await cdp.evaluate(`const req=window.__chuckle.state.pendingResolutionChoice,c=req.cards.find(c=>c.name===${JSON.stringify(name)});document.querySelector('[data-choice-card-id="'+c.instanceId+'"]').click();`);
 await cdp.until("return [...document.querySelectorAll('button')].some(b=>b.innerText.startsWith('Confirm Order')&&!b.disabled);",5000,'chosen order');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Confirm Order')).click();");
};
const play=()=>cdp.evaluate("window.__chuckle.do.playLand('Halimar Depths');");
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({hand:['Halimar Depths','Explore'],mana:{G:2},library:['Forest','Island','Swamp','Sol Ring']});await play();await progress("s.pendingResolutionChoice?.resumeKey==='libraryOrder'",'Depths ordering');assert.equal((await raw()).playerBattlefield[0].tapped,true);assert.equal(await cdp.evaluate("return document.querySelectorAll('[data-choice-card-id]').length;"),3);
 const capture=await cdp.evaluate("return window.__chuckle.do.capture('Halimar ordering');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(capture)});`)).ok,true);await choose(['Swamp','Island','Forest']);await finish();let s=await raw();assert.deepEqual(s.playerLibrary.map(c=>c.name),['Swamp','Island','Forest','Sol Ring']);assert.equal(s.playerHand.length,1);
 await cdp.evaluate("window.__chuckle.do.cast('Explore');");await progress('s.stack.length>0','Explore paid');await finish();s=await raw();assert.equal(s.playerHand[0].name,'Swamp');assert.deepEqual(s.playerLibrary.map(c=>c.name),['Island','Forest','Sol Ring']);
 console.log('PASS: Playing Depths opens a private three-card ordering choice; capture/restore preserves it and the next actual draw takes the chosen top card.');
 await load({},{activePlayer:'ai3',priority:'ai3',ai3:{hand:['Halimar Depths'],library:['Forest','Island','Swamp','Sol Ring']}});
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.originalCard?.name==='Halimar Depths')&&window.__chuckle.state.priorityPlayer==='player';",15000,'fourth-seat land trigger');await finish();s=await raw();assert.equal(s.ai3Battlefield[0].tapped,true);assert.deepEqual(s.ai3Library.map(c=>c.name),['Forest','Island','Swamp','Sol Ring']);assert.equal(s.ai3Hand.length,0);assert.equal(s.logHistory.some(l=>/could not resolve|enactor/i.test(l)),false);
 console.log('PASS: The fourth seat plays Depths and resolves its ordering through Practice without a fallback or an extra draw.');
 await load({hand:['Halimar Depths'],library:['Forest']});await play();await progress("s.pendingResolutionChoice?.resumeKey==='libraryOrder'",'one-card look');assert.equal((await raw()).pendingResolutionChoice.cards.length,1);await choose(['Forest']);await finish();assert.equal((await raw()).playerLibrary.length,1);
 console.log('PASS: A one-card library still shows its card for inspection and keeps it in the library.');
 await load({hand:['Halimar Depths'],library:[]});await play();await cdp.until("return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Halimar Depths');",5000,'empty-library land');await finish();s=await raw();assert.equal(s.playerDeckedOut||false,false);assert.equal(s.playerLibrary.length,0);
 console.log('PASS: Looking at an empty library completes without a choice or a draw-loss condition.');
}finally{cdp.close();}
