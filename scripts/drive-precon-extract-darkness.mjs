import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),name='Extract from Darkness',opp={library:['Forest','Anger','Swamp']};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
 for(const preexisting of [false,true]){
  const scenario={...base,name:'extract-darkness-'+preexisting,phase:'main1',player:{...opp,hand:[name],mana:{C:3,U:1,B:1}},ai:opp,ai2:opp,ai3:{...opp,graveyard:preexisting?['Triplicate Titan']:[]}};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);await cdp.evaluate(`window.__chuckle.do.cast('Extract from Darkness');`);
  await cdp.until(`return window.__chuckle.state.stack.length===1;`,5000,'untargeted spell cast');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Library.length;`),3);
  await cdp.until(`const s=window.__chuckle.state;if(s.pendingResolutionChoice)return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'post-mill creature choice');
  assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return ['player','ai','ai2','ai3'].map(side=>s[side+'Library'].map(c=>c.name));`),[['Swamp'],['Swamp'],['Swamp'],['Swamp']]);
  assert.equal(await cdp.evaluate(`return document.getElementById('btn-cost-confirm').disabled;`),true);
  const selected=preexisting?'Triplicate Titan':'Anger';
  await cdp.evaluate(`const c=window.__chuckle.state.ai3Graveyard.find(c=>c.name===${JSON.stringify(selected)});document.getElementById('cost-pick-'+c.instanceId).click();`);
  await cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
  await cdp.until(`return !window.__chuckle.state.pendingResolutionChoice&&window.__chuckle.state.stack.length===0;`,5000,'creature returned');
  const result=await cdp.evaluate(`const s=window.__chuckle.state;return {creature:s.playerBattlefield.find(c=>c.name===${JSON.stringify(selected)}),spell:s.playerGraveyard.filter(c=>c.name==='Extract from Darkness').length,library:s.ai3Library.length};`);
  assert.equal(result.creature.owner,'ai3');assert.equal(result.spell,1);assert.equal(result.library,1);
  console.log('PASS: Human mills all four seats before choosing '+(preexisting?'an existing Triplicate Titan':'a newly milled Anger')+' from AI3’s graveyard and returns it under human control.');
 }
}finally{cdp.close();}
