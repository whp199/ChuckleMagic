import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),name='Callidus Assassin',opp={library:['Forest','Swamp','Island']};
const waitFor=(condition,label)=>cdp.until(`const s=window.__chuckle.state;if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,label);
const resolveAll=()=>waitFor('!s.stack.length&&!s.pendingResolutionChoice&&!s.pendingCardPick&&!s.pendingZoneTarget','stack resolves');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
 for(const action of ['destroy','no target','no copy']){
  const scenario={...base,name:'callidus-'+action,phase:'main1',activePlayer:'ai3',priority:'player',player:{...opp,hand:[name],mana:{C:4,U:1,B:1}},ai:opp,ai2:opp,ai3:{...opp,battlefield:['Steel Hellkite']}};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
  await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);
  await waitFor("s.pendingCardPick?.action==='enterAsCopy'",'optional copy as the flash spell resolves');
  await cdp.evaluate(action==='no copy'?`window.__chuckle.do.declinePick();`:`window.__chuckle.do.pickCards('Steel Hellkite');`);
  if(action!=='no copy'){
   await waitFor('!!s.pendingZoneTarget','announce same-name target');
   assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Graveyard.length;`),0);
   await cdp.evaluate(action==='destroy'?`window.__chuckle.do.zoneTarget('Steel Hellkite','ai3');`:`window.__chuckle.do.zoneTargets();`);
  }
  await resolveAll();
  assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state,c=s.playerBattlefield[0];return [c.name,c.tapped,s.ai3Graveyard.map(c=>c.name)];`),[action==='no copy'?name:'Steel Hellkite',action!=='no copy',action==='destroy'?['Steel Hellkite']:[]]);
  const saved=await cdp.evaluate(`return window.__chuckle.do.save();`);await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield[0].name;`),action==='no copy'?name:'Steel Hellkite');
  console.log('PASS: Human flashes in Callidus during AI3’s turn, chooses '+action+', and retains the result through scenario save/reload.');
 }
 for(const destroyFirst of [true,false]){
  const scenario={...base,name:'callidus-order-'+destroyFirst,phase:'main1',player:{...opp,hand:[name],mana:{C:4,U:1,B:1}},ai:opp,ai2:opp,ai3:{...opp,battlefield:['Phyrexian Rager']}};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);
  await waitFor("s.pendingCardPick?.action==='enterAsCopy'",'copy choice');await cdp.evaluate(`window.__chuckle.do.pickCards('Phyrexian Rager');`);
  await waitFor("s.pendingResolutionChoice?.resumeKey==='triggerOrder'",'order copied and added ETBs');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerHand.length;`),0);
  await cdp.evaluate(`const i=window.__chuckle.state.stack.find(i=>(i.card.ability?.effects?.[0]?.kind==='destroySameName')===${destroyFirst});document.getElementById('cost-pick-'+i.instanceId).click();`);
  await cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
  await waitFor('!!s.pendingZoneTarget','announce destruction target');await cdp.evaluate(`window.__chuckle.do.zoneTarget('Phyrexian Rager','ai3');`);
  await resolveAll();
  assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return [s.playerHand.map(c=>c.name),s.playerLife,s.ai3Graveyard.map(c=>c.name)];`),[['Forest'],39,['Phyrexian Rager']]);
  console.log('PASS: Human orders '+(destroyFirst?'destruction':'the copied draw/life-loss ability')+' first; both distinct entry triggers resolve exactly once.');
 }
}finally{cdp.close();}
