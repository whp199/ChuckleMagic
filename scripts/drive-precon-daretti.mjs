import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const opp={library:['Forest','Swamp','Island']},name='Daretti, Scrap Savant';
const cdp=await connect();
const activate=async(text)=>{
 await cdp.evaluate(`window.__chuckle.do.activate('Daretti, Scrap Savant');`);await cdp.until(`return window.__chuckle.do.prompt()?.kind==='abilityPicker';`,5000,'loyalty picker');
 await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.id.startsWith('btn-ability-')&&b.innerText.includes(${JSON.stringify(text)}));if(!b)throw new Error('Missing loyalty ability');b.click();`);
};
const resolveAll=()=>cdp.until(`const s=window.__chuckle.state;if(!s.stack.length)return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'stack resolves');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
 for(const count of [0,2]){
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'daretti-rummage-'+count,phase:'main1',player:{battlefield:[name],hand:['Forest','Swamp','Mountain'],library:['Island','Plains','Arcane Signet']},ai:opp,ai2:opp,ai3:opp})});`);
  await activate('Discard up to');await cdp.until(`const s=window.__chuckle.state;if(s.pendingResolutionChoice)return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'rummage choice');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield[0].counters.loyalty;`),5);
  if(count)await cdp.evaluate(`for(const c of window.__chuckle.state.playerHand.slice(0,2))document.getElementById('cost-pick-'+c.instanceId).click();`);
  await cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);await resolveAll();
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerGraveyard.length;`),count);assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerHand.length;`),3);
  console.log('PASS: Human pays +2, waits for resolution, and chooses '+count+' cards to discard and replace.');
 }
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'daretti-recur',phase:'main1',player:{...opp,battlefield:[name,'Sol Ring'],graveyard:['Triplicate Titan']},ai:opp,ai2:opp,ai3:opp})});`);
 await activate('Sacrifice an artifact');await cdp.until(`return window.__chuckle.do.prompt()?.kind==='zoneTarget';`,5000,'graveyard target');await cdp.evaluate(`window.__chuckle.do.zoneTarget('Triplicate Titan','player');`);
 await cdp.until(`const s=window.__chuckle.state;if(s.pendingResolutionChoice)return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'sacrifice on resolution');
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Sol Ring');`),true);
 await cdp.evaluate(`const id=window.__chuckle.state.playerBattlefield.find(c=>c.name==='Sol Ring').instanceId;document.getElementById('cost-pick-'+id).click();`);
 await cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);await resolveAll();
 assert.deepEqual(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.map(c=>c.name);`),[name,'Triplicate Titan']);
 console.log('PASS: Human announces the graveyard artifact before -2 and sacrifices Sol Ring only when the ability resolves.');
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'daretti-emblem',phase:'main1',player:{battlefield:[{name,counters:{loyalty:10}},'Audacious Reshapers','Sol Ring'],library:['Arcane Signet','Forest','Swamp','Island']},ai:opp,ai2:opp,ai3:opp})});`);
 await activate('You get an emblem');await cdp.until(`return window.__chuckle.state.stack.length===1;`,5000,'ultimate stack');assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Daretti, Scrap Savant');`),false);await resolveAll();
 assert.equal(await cdp.evaluate(`return document.querySelectorAll('[data-emblem-seat="player"]').length>0;`),true);
 await cdp.evaluate(`window.__chuckle.do.activate('Audacious Reshapers');`);await cdp.until(`return window.__chuckle.do.prompt()?.kind==='abilityCost';`,5000,'artifact sacrifice');await cdp.evaluate(`window.__chuckle.do.payCost('Sol Ring');`);await cdp.until(`return window.__chuckle.state.stack.length===2;`,5000,'activated ability and emblem trigger');await resolveAll();
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.delayedDepartures.filter(r=>r.action==='return').length;`),1);
 const saved=await cdp.evaluate(`return window.__chuckle.do.save();`);await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);
 await cdp.until(`const s=window.__chuckle.state;if(s.playerBattlefield.some(c=>c.name==='Sol Ring'))return true;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`,30000,'delayed return after reload');
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.emblems.length;`),1);
 console.log('PASS: Human spends the last ten loyalty for a visible emblem, sacrifices an artifact later, saves/reloads, and gets it back at the next end step.');
}finally{cdp.close();}
