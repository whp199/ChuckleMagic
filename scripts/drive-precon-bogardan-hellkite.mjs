import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),name='Bogardan Hellkite',opp={library:['Forest','Swamp','Island','Mountain']};
const load=()=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'bogardan-division',activePlayer:'ai2',priority:'player',player:{...opp,hand:[name,'Swords to Plowshares'],mana:{C:12,R:10,W:10}},ai:opp,ai2:opp,ai3:{...opp,battlefield:['Steel Hellkite',{name:'Daretti, Scrap Savant',counters:{loyalty:5}}]}})});`);
const waitFor=(condition,label)=>cdp.until(`const s=window.__chuckle.state;if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,20000,label);
const resolveAll=()=>waitFor('!s.stack.length&&!s.pendingZoneTarget','stack resolves');
const begin=async()=>{await load();await cdp.evaluate(`window.__chuckle.do.cast('Bogardan Hellkite');`);await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Bogardan Hellkite');`,5000,'flash spell');await waitFor('!!s.pendingZoneTarget','entry targets');};
const divide=async amounts=>{
 await cdp.until(`return !!document.getElementById('btn-divide-damage');`,5000,'division modal');
 for(let i=0;i<amounts.length;i++)await cdp.evaluate(`const el=document.querySelectorAll('input[data-divide-target]')[${i}];Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,${amounts[i]});el.dispatchEvent(new Event('input',{bubbles:true}));`);
};
const confirm=()=>cdp.evaluate(`const b=document.getElementById('btn-divide-damage');if(!b||b.disabled)throw Error('division confirmation unavailable');b.click();`);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
 await begin();await cdp.evaluate(`window.__chuckle.do.zoneTargets('Steel Hellkite','AI3','Daretti, Scrap Savant');`);
 await divide([0,1,2]);assert.equal(await cdp.evaluate(`return document.getElementById('btn-divide-damage').disabled;`),true);
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Life;`),40);
 await divide([2,1,2]);await confirm();await resolveAll();
 assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return [s.ai3Life,s.ai3Battlefield.find(c=>c.name==='Steel Hellkite').damageMarked,s.ai3Battlefield.find(c=>c.name==='Daretti, Scrap Savant').counters.loyalty];`),[39,2,3]);
 console.log('PASS: Human flashes in Bogardan Hellkite, rejects an invalid split, then divides five damage among AI3, its creature, and its planeswalker.');
 await begin();await cdp.evaluate(`window.__chuckle.do.zoneTargets('Steel Hellkite','AI3');`);await divide([3,2]);await confirm();
 await cdp.until(`return window.__chuckle.state.priorityPlayer==='player';`,10000,'response priority');
 await cdp.evaluate(`window.__chuckle.do.cast('Swords to Plowshares');`);await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`,5000,'removal target');
 await cdp.evaluate(`window.__chuckle.do.target('Steel Hellkite','ai3');`);await cdp.until(`return window.__chuckle.state.stack.length===2;`,5000,'removal response');await resolveAll();
 assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return [s.ai3Life,s.ai3Exile.map(c=>c.name)];`),[43,['Steel Hellkite']]);
 console.log('PASS: Removing one target in response loses its three assigned damage; AI3 receives only the original two.');
 await begin();await cdp.evaluate(`window.__chuckle.do.zoneTargets();`);await resolveAll();
 assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return [s.playerLife,s.aiLife,s.ai2Life,s.ai3Life,s.playerBattlefield[0].name];`),[40,40,40,40,name]);
 console.log('PASS: Human chooses zero targets and the entry ability resolves without damage or a division prompt.');
 await begin();await cdp.evaluate(`window.__chuckle.do.zoneTargets('PLAYER','AI','AI2','AI3','Steel Hellkite');`);await divide([1,1,1,1,1]);await confirm();await resolveAll();
 assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return [s.playerLife,s.aiLife,s.ai2Life,s.ai3Life,s.ai3Battlefield.find(c=>c.name==='Steel Hellkite').damageMarked];`),[39,39,39,39,1]);
 console.log('PASS: Human assigns one damage to each of five targets, including all four players.');
}finally{cdp.close();}
