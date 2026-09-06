import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const opp={library:['Forest','Swamp','Island']},name='Duplicant';
const cdp=await connect();
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
 for(const exile of [true,false]){
  const scenario={...base,name:'duplicant-'+exile,phase:'main1',player:{...opp,hand:[name],mana:{C:6}},ai:opp,ai2:opp,ai3:{...opp,battlefield:['Triplicate Titan']}};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);await cdp.evaluate(`window.__chuckle.do.cast('Duplicant');`);
  await cdp.until(`const s=window.__chuckle.state;if(s.pendingZoneTarget)return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'announced imprint target');
  await cdp.evaluate(`window.__chuckle.do.zoneTarget('Triplicate Titan','ai3');`);
  await cdp.until(`const s=window.__chuckle.state;if(s.pendingResolutionChoice?.resumeKey==='imprintExile')return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'optional exile');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Exile.length;`),0);
  await cdp.evaluate(`window.__chuckle.do.resolutionChoice(${exile?0:1});`);
  await cdp.until(`return !window.__chuckle.state.pendingResolutionChoice && !window.__chuckle.state.stack.length;`,10000,'imprint resolved');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Exile.length;`),exile?1:0);
  const readStats=`const {effectiveStats}=await import('/src/engine/statics.js');const s=window.__chuckle.state;return effectiveStats(s,s.playerBattlefield.find(c=>c.name==='Duplicant'));`;
  assert.deepEqual(await cdp.evaluate(readStats),{power:exile?9:2,toughness:exile?9:4});
  const saved=await cdp.evaluate(`return window.__chuckle.do.save();`);await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);
  assert.deepEqual(await cdp.evaluate(readStats),{power:exile?9:2,toughness:exile?9:4});
  console.log('PASS: Human casts Duplicant, announces AI3’s Titan, '+(exile?'exiles it and becomes 9/9':'declines exile and remains 2/4')+', with the result retained through scenario save/reload.');
 }
}finally{cdp.close();}
