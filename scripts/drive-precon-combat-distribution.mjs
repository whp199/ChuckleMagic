import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),opp={library:['Forest','Swamp','Island']};
const scenario=(attacker,blockers,extra={})=>({...base,name:'combat-distribution',phase:'declareBlockers',blocksDeclared:true,blockTriggersFired:true,
 player:{...opp,battlefield:[{name:attacker,attacking:'ai3',blockedBy:blockers,...extra}]},ai:opp,ai2:opp,ai3:{...opp,battlefield:blockers}});
const openDamage=async()=>{
 await cdp.evaluate(`const b=document.querySelector('[data-cm-combat-primary=passToDamage] .combat-bar__btn--primary,[data-cm-combat-primary=resolveDamage] .combat-bar__btn--primary');if(!b)throw new Error('No damage button');b.click();`);
 await cdp.until(`return window.__chuckle.state.pendingResolutionChoice?.kind==='damage';`,10000,'damage allocation picker');
};
const setAmount=async(name,amount)=>{
 await cdp.evaluate(`const s=window.__chuckle.state;const id=${JSON.stringify(name)}==='defender'?'defender':s.ai3Battlefield.find(c=>c.name===${JSON.stringify(name)}).instanceId;
  const input=Array.from(document.querySelectorAll('[data-damage-target]')).find(i=>i.dataset.damageTarget===id);
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${amount});input.dispatchEvent(new Event('input',{bubbles:true}));`);
};
const confirm=async()=>{await cdp.evaluate(`document.getElementById('btn-damage-confirm').click();`);await cdp.until(`return !window.__chuckle.state.pendingResolutionChoice;`,5000,'allocation accepted');};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario('Sun Titan',['Steel Hellkite','Triplicate Titan']))});`);await openDamage();
 await setAmount('Steel Hellkite',3);
 assert.equal(await cdp.evaluate(`return document.getElementById('btn-damage-confirm').disabled;`),true);
 await setAmount('Triplicate Titan',3);await confirm();
 assert.deepEqual(await cdp.evaluate(`return window.__chuckle.state.ai3Battlefield.map(c=>[c.name,c.damageMarked]);`),[['Steel Hellkite',3],['Triplicate Titan',3]]);
 console.log('PASS: Human splits Sun Titan’s six damage 3/3 between two blockers without assigning lethal to either; incomplete totals cannot be confirmed.');
 for(const through of [true,false]){
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario('Triplicate Titan',['Steel Hellkite']))});`);await openDamage();
  await setAmount('Steel Hellkite',through?4:9);await setAmount('defender',through?5:0);
  if(through){
   assert.equal(await cdp.evaluate(`return document.getElementById('btn-damage-confirm').disabled;`),true);
   await setAmount('Steel Hellkite',5);await setAmount('defender',4);
  }
  await confirm();assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Life;`),through?36:40);
  console.log('PASS: Human assigns '+(through?'lethal to the blocker and four trample damage to AI3':'all nine damage to a lone blocker, declining trample damage')+'.');
 }
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario('Sun Titan',['Steel Hellkite','Triplicate Titan'],{permanentKeywords:['Double strike']}))});`);await openDamage();
 await setAmount('Steel Hellkite',3);await setAmount('Triplicate Titan',3);await confirm();
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.pendingCombatDamage?.step;`),'normal');
 await openDamage();await setAmount('Steel Hellkite',6);await setAmount('Triplicate Titan',0);await confirm();
 assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return [s.ai3Graveyard.map(c=>c.name),s.ai3Battlefield.map(c=>[c.name,c.damageMarked]),s.combatDamageComplete];`),[['Steel Hellkite'],[['Triplicate Titan',3]],true]);
 console.log('PASS: Human chooses a different split for regular damage after the first-strike damage step.');
}finally{cdp.close();}
