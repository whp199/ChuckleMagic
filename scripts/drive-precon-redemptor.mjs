import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),name='Redemptor Dreadnought',opp={library:['Forest','Swamp','Island']};
const load=graveyard=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'redemptor-cost',phase:'main1',player:{...opp,hand:[name],battlefield:['Mountain'],graveyard,mana:{C:5}},ai:opp,ai2:opp,ai3:opp})});`);
const button=text=>cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith(${JSON.stringify(text)}));if(!b||b.disabled)throw new Error('Button unavailable: '+${JSON.stringify(text)});b.click();`);
const resolveAll=()=>cdp.until(`const s=window.__chuckle.state;if(!s.stack.length)return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'resolve stack');
const stats=()=>cdp.evaluate(`const {effectiveStats}=await import('/src/engine/statics.js');const s=window.__chuckle.state;return effectiveStats(s,s.playerBattlefield.find(c=>c.name===${JSON.stringify(name)}));`);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
 for(const pay of [true,false]){
  await load(['Sun Titan','Anger','Sol Ring']);await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await cdp.until(`return window.__chuckle.do.prompt()?.kind==='castCost';`,5000,'optional cost');
  assert.deepEqual(await cdp.evaluate(`return window.__chuckle.do.prompt().candidates;`),['Sun Titan','Anger']);
  if(pay){
   assert.equal(await cdp.evaluate(`return [...document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith('Pay Cost')).disabled;`),true);
   await cdp.evaluate(`const id=window.__chuckle.state.playerGraveyard.find(c=>c.name==='Sun Titan').instanceId;document.querySelector('[data-choice-card-id="'+id+'"]').click();`);await button('Pay Cost');
  }else await button('Cast without exiling');
  await cdp.until(`return window.__chuckle.state.stack.length===1;`,5000,'paid creature spell');
  assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return [s.playerManaPool.C,s.playerExile.map(c=>c.name),s.playerBattlefield.some(c=>c.name===${JSON.stringify(name)})];`),[0,pay?['Sun Titan']:[],false]);
  await resolveAll();assert.deepEqual(await stats(),{power:4,toughness:4});
  const saved=await cdp.evaluate(`return window.__chuckle.do.save();`);await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);
  await cdp.until(`const s=window.__chuckle.state;if(s.currentPhase==='declareAttackers')return true;if(s.priorityPlayer==='player')window.__chuckle.do.nextStep();return false;`,15000,'declare attackers');
  await cdp.evaluate(`window.__chuckle.do.attack(${JSON.stringify(name)},'ai3');`);await cdp.evaluate(`window.__chuckle.do.confirmAttackers();`);
  if(pay){await cdp.until(`return window.__chuckle.state.stack.length===1;`,5000,'linked attack trigger');assert.deepEqual(await stats(),{power:4,toughness:4});await resolveAll();}
  else assert.equal(await cdp.evaluate(`return window.__chuckle.state.stack.length;`),0);
  assert.deepEqual(await stats(),{power:pay?10:4,toughness:pay?10:4});
  console.log('PASS: Human '+(pay?'exiles Sun Titan while casting, reloads the linked card, and resolves a +6/+6 attack trigger':'declines the optional cost, reloads, and attacks without a phantom trigger')+'.');
 }
 await load(['Sun Titan']);await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await cdp.until(`return window.__chuckle.do.prompt()?.kind==='castCost';`,5000,'cancelable cost');await button('Cancel Cast');
 assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return [s.playerHand[0].name,s.playerGraveyard[0].name,s.playerExile.length,s.playerManaPool.C,s.stack.length];`),[name,'Sun Titan',0,5,0]);
 console.log('PASS: Canceling the optional cost keeps the creature in hand, its graveyard card available, and all mana unspent.');
 await load([]);await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await cdp.until(`return window.__chuckle.state.stack.length===1;`,5000,'cast with empty graveyard');await resolveAll();assert.deepEqual(await stats(),{power:4,toughness:4});
 console.log('PASS: An empty graveyard permits a normal cast without an unnecessary cost picker.');
}finally{cdp.close();}
