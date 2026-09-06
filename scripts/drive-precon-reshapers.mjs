import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const opp={library:['Forest','Swamp','Island']},name='Audacious Reshapers';
const cdp=await connect();
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
 for(const hit of ['Arcane Signet','copy Titan','decline copy']){
  const scenario={...base,name:'reshapers-'+hit,phase:'main1',player:{...opp,battlefield:[name,'Sol Ring'],library:['Forest',hit==='Arcane Signet'?hit:'Cursed Mirror','Island']},ai:opp,ai2:opp,ai3:{...opp,battlefield:['Triplicate Titan']}};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='abilityCost';`,5000,'sacrifice');await cdp.evaluate(`window.__chuckle.do.payCost('Sol Ring');`);
  await cdp.until(`return window.__chuckle.state.stack.length===1;`,5000,'activated');assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerGraveyard[0].name;`),'Sol Ring');assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerLibrary.length;`),3);
  if(hit!=='Arcane Signet'){
   await cdp.until(`const s=window.__chuckle.state;if(s.pendingResolutionChoice?.resumeKey==='revealEntry')return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'copy choice');
   assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerLife;`),40);assert.deepEqual(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.map(c=>c.name);`),[name]);
   if(hit==='copy Titan')await cdp.evaluate(`const id=window.__chuckle.state.pendingResolutionChoice.cards.find(c=>c.name==='Triplicate Titan').instanceId;document.getElementById('cost-pick-'+id).click();`);
   await cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
  }
  await cdp.until(`const s=window.__chuckle.state;if(s.playerLife===38&&!s.pendingResolutionChoice)return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'entry and damage');
  assert.deepEqual(await cdp.evaluate(`return window.__chuckle.state.playerLibrary.map(c=>c.name);`),['Island','Forest']);
  const expected=hit==='copy Titan'?'Triplicate Titan':hit==='decline copy'?'Cursed Mirror':hit;assert.ok((await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.map(c=>c.name);`)).includes(expected));
  console.log('PASS: Human sacrifices Sol Ring, reveals two, '+(hit==='Arcane Signet'?'puts Arcane Signet onto the battlefield':hit==='copy Titan'?'chooses Titan for Cursed Mirror before entry':'declines the Mirror copy')+', and takes two damage after entry.');
 }
}finally{cdp.close();}
