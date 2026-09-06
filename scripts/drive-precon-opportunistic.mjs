import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const opp={library:['Forest','Swamp','Island']},name='Opportunistic Dragon';
const cdp=await connect();
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
 for(const victim of ['Sol Ring','Audacious Reshapers']){
  const scenario={...base,name:'dragon-'+victim,phase:'main1',player:{...opp,hand:[name,'Terminate'],mana:{C:2,R:4,B:3}},ai:opp,ai2:opp,ai3:{...opp,battlefield:[victim]}};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);await cdp.evaluate(`window.__chuckle.do.cast('Opportunistic Dragon');`);
  await cdp.until(`const s=window.__chuckle.state;if(s.pendingZoneTarget)return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'announced target');
  await cdp.evaluate(`window.__chuckle.do.zoneTarget(${JSON.stringify(victim)},'ai3');`);
  await cdp.until(`const s=window.__chuckle.state;if(!s.stack.length&&s.playerBattlefield.some(c=>c.name===${JSON.stringify(victim)}))return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'control gained');
  const read=`const {computeStatics}=await import('/src/engine/statics.js');const s=window.__chuckle.state,c=s.playerBattlefield.find(c=>c.name===${JSON.stringify(victim)});return {owner:c.owner,record:computeStatics(s).get(c.instanceId)};`;
  let record=await cdp.evaluate(read);assert.equal(record.owner,'ai3');assert.equal(record.record.losesAbilities,true);assert.equal(record.record.cantAttack,true);assert.equal(record.record.cantBlock,true);
  const saved=await cdp.evaluate(`return window.__chuckle.do.save();`);await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);
  record=await cdp.evaluate(read);assert.equal(record.owner,'ai3');assert.equal(record.record.losesAbilities,true);
  await cdp.evaluate(`window.__chuckle.do.cast('Terminate');`);await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`,5000,'removal target');await cdp.evaluate(`window.__chuckle.do.target('Opportunistic Dragon','player');`);
  await cdp.until(`const s=window.__chuckle.state;if(!s.stack.length&&s.ai3Battlefield.some(c=>c.name===${JSON.stringify(victim)}))return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'victim released');
  assert.equal(await cdp.evaluate(`const {computeStatics,hasLostAllAbilities}=await import('/src/engine/statics.js');const s=window.__chuckle.state;return hasLostAllAbilities(computeStatics(s),s.ai3Battlefield.find(c=>c.name===${JSON.stringify(victim)}));`),false);
  console.log('PASS: Human steals AI3’s '+victim+', keeps ownership and restrictions through save/reload, and destroys the Dragon to release it.');
 }
}finally{cdp.close();}
