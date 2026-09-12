import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-look-choices.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const library=['Forest','Island','Swamp','Sol Ring','Grizzly Bears'];
const load=player=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'main1',player:{...empty,library,...player},ai:empty,ai2:empty,ai3:empty})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,20000,label);
const look=()=>progress("s.pendingResolutionChoice?.resumeKey==='lookOrder'",'library choice');
const cast=async name=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(name)});`,5000,'paid spell');await look();};
const pick=async names=>{
 const ordered=(await raw()).pendingResolutionChoice.orderCards;
 for(const name of names)await cdp.evaluate(`const req=window.__chuckle.state.pendingResolutionChoice,c=req.cards.find(c=>c.name===${JSON.stringify(name)});const b=req.orderCards?document.querySelector('[data-choice-card-id="'+c.instanceId+'"]'):document.getElementById('cost-pick-'+c.instanceId);if(!b)throw Error('Card missing');b.click();`);
 const expr=ordered?"[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Confirm Order'))":"document.getElementById('btn-cost-confirm')";
 await cdp.until(`const b=${expr};return !!b&&!b.disabled;`,5000,'choice ready');await cdp.evaluate(`(${expr}).click();`);
};
const save=async()=>{const saved=await cdp.evaluate("return window.__chuckle.do.capture('Scry and surveil choices');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);};
const finish=()=>progress('!s.pendingResolutionChoice&&!s.stack.length','resolution finished');
const names=cards=>cards.map(c=>c.name),clean=s=>assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({hand:['Preordain'],mana:{U:1}});await cast('Preordain');let s=await raw();assert.equal(s.playerHand.length,0);assert.equal(s.playerGraveyard.length,0);assert.equal(s.playerManaPool.U,0);await save();await pick([]);await cdp.until("return window.__chuckle.state.pendingResolutionChoice?.payload.stage==='top';",5000,'top order');await save();await writeFile('/tmp/chuckle-look-order.png',Buffer.from((await cdp.send('Page.captureScreenshot',{format:'png'})).result.data,'base64'));await pick(['Island','Forest']);await finish();s=await raw();assert.deepEqual(names(s.playerHand),['Island']);assert.deepEqual(names(s.playerLibrary),['Forest','Swamp','Sol Ring','Grizzly Bears']);assert.deepEqual(names(s.playerGraveyard),['Preordain']);clean(s);
 console.log('PASS: Paid Preordain saves both private choices, permits reordering kept cards, and draws only after the order is final.');
 await load({hand:['Preordain'],mana:{U:1}});await cast('Preordain');await pick(['Forest','Island']);await cdp.until("return window.__chuckle.state.pendingResolutionChoice?.payload.stage==='moved';",5000,'bottom order');await save();await pick(['Island','Forest']);await finish();s=await raw();assert.deepEqual(names(s.playerHand),['Swamp']);assert.deepEqual(names(s.playerLibrary),['Sol Ring','Grizzly Bears','Island','Forest']);clean(s);
 console.log('PASS: Both bottomed cards can be ordered, restored, and left in the chosen order after the draw.');
 await load({hand:['Read the Bones'],mana:{B:1,C:2}});await cast('Read the Bones');assert.equal((await raw()).playerLife,40);await pick(['Forest']);await finish();s=await raw();assert.deepEqual(names(s.playerHand),['Island','Swamp']);assert.equal(s.playerLife,38);clean(s);
 console.log('PASS: Read the Bones waits for scry before drawing two and losing life.');
 await load({hand:['Consider'],mana:{U:1}});await cast('Consider');await pick(['Forest']);await finish();s=await raw();assert.deepEqual(names(s.playerHand),['Island']);assert.deepEqual(names(s.playerGraveyard),['Forest','Consider']);clean(s);
 console.log('PASS: Consider surveils its chosen card before drawing the next card.');
 await load({hand:['Temple of Mystery','Opt'],mana:{U:1}});await cdp.evaluate("window.__chuckle.do.playLand('Temple of Mystery');");await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.originalCard?.name==='Temple of Mystery');",5000,'Temple trigger');assert.equal((await raw()).pendingResolutionChoice||null,null);await cast('Opt');await pick(['Forest']);await look();s=await raw();assert.equal(s.pendingResolutionChoice.sourceCardName,'Temple of Mystery');assert.deepEqual(names(s.playerHand),['Island']);assert.deepEqual(names(s.pendingResolutionChoice.cards),['Swamp']);await pick([]);await finish();clean(await raw());
 console.log('PASS: Opt resolves in response to a Temple trigger; the Temple then looks at the new top card.');
 await load({battlefield:['Doom Whisperer','The Gitrog Monster']});await cdp.evaluate("window.__chuckle.do.activate('Doom Whisperer');");await cdp.until('return window.__chuckle.state.stack.length>0;',5000,'surveil activation paid');assert.equal((await raw()).playerLife,38);await look();await pick(['Forest','Island']);await cdp.until("return window.__chuckle.state.pendingResolutionChoice?.payload.stage==='moved';",5000,'graveyard order');await save();await pick(['Island','Forest']);await cdp.until("return !window.__chuckle.state.pendingResolutionChoice;",5000,'surveil finished');s=await raw();assert.deepEqual(names(s.playerGraveyard),['Island','Forest']);assert.equal(s.stack.filter(i=>i.card.originalCard?.name==='The Gitrog Monster').length,1);await finish();s=await raw();assert.deepEqual(names(s.playerHand),['Swamp']);clean(s);
 console.log('PASS: Paid surveil 2 preserves the chosen graveyard order and creates one Gitrog draw trigger for the simultaneous land arrivals.');
}finally{cdp.close();}
