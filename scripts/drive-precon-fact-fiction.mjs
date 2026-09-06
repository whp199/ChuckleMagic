// Fact or Fiction opponent choice, pile selection, and human splitting.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const vrondiss=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect();
try{await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(vrondiss)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');


const revealed=['Forest','Sol Ring','Anger','Sun Titan','Swamp','Island'];
const opp={library:['Forest','Swamp','Island']};
{
 const scenario={...vrondiss,name:'fact-fiction-caster',player:{hand:['Fact or Fiction'],library:revealed,mana:{U:4}},ai:opp,ai2:opp,ai3:opp};
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
 await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Fact or Fiction');`,10000,'Fact load');
 await cdp.evaluate(`window.__chuckle.do.cast('Fact or Fiction');`);
 await cdp.until(`const s=window.__chuckle.state;if(s.pendingResolutionChoice?.payload.stage==='opponent')return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'choose splitter');
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerLibrary.length;`),6);
 await cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.innerText==='AI3').click();`);
 await cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Resolve (1 / 1)')).click();`);
 await cdp.until(`return window.__chuckle.state.pendingResolutionChoice?.payload.stage==='choosePile';`,5000,'choose pile');
 const ids=await cdp.evaluate(`return window.__chuckle.state.pendingResolutionChoice.payload.pile1Ids;`);
 await cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Pile 1 (')).click();`);
 await cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Resolve (1 / 1)')).click();`);
 await cdp.until(`return !window.__chuckle.state.pendingResolutionChoice&&window.__chuckle.state.stack.length===0;`,5000,'pile moved');
 assert.deepEqual((await cdp.evaluate(`return window.__chuckle.state.playerHand.map(c=>c.instanceId);`)).sort(),ids.sort());
 assert.deepEqual(await cdp.evaluate(`return window.__chuckle.state.playerLibrary.map(c=>c.name);`),['Island']);
 console.log('PASS: Human casts Fact or Fiction, chooses AI3 to split, and chooses a pile for hand.');
}
for(const count of [0,2]) {
 const scenario={...vrondiss,name:'fact-fiction-split-'+count,activePlayer:'player',priority:'player',player:opp,ai:opp,ai2:opp,
   ai3:{library:revealed},stack:[{card:'Fact or Fiction',controller:'ai3'}]};
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
 await cdp.until(`const s=window.__chuckle.state;if(s.pendingResolutionChoice?.payload.stage==='split')return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'human splits');
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.pendingResolutionChoice.who;`),'player');
 assert.equal(await cdp.evaluate(`return document.getElementById('btn-cost-confirm').disabled;`),false);
 const ids=await cdp.evaluate(`return window.__chuckle.state.pendingResolutionChoice.cards.slice(0,${count}).map(c=>c.instanceId);`);
 for(const id of ids)await cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(id)}).click();`);
 await cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
 await cdp.until(`return !window.__chuckle.state.pendingResolutionChoice&&window.__chuckle.state.stack.length===0;`,5000,'AI pile choice');
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Hand.length;`),5-count);
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Graveyard.length;`),count+1);
 assert.deepEqual(await cdp.evaluate(`return window.__chuckle.state.ai3Library.map(c=>c.name);`),['Island']);
 console.log('PASS: Human puts '+count+' cards in pile 1; AI3 chooses its pile and all revealed cards reach the correct zones.');
}
}finally{cdp.close();}
