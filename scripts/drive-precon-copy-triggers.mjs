import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),opp={library:['Forest','Swamp','Island']},bracers="Battlemage's Bracers",osgir='Osgir, the Reconstructor';
const load=async(s)=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'main1',ai:opp,ai2:opp,ai3:opp,...s})});`);
const choice=async(label)=>{
 await cdp.until(`return window.__chuckle.state.pendingResolutionChoice?.labels.some(l=>l.includes(${JSON.stringify(label)}));`,5000,'choice '+label);
 await cdp.evaluate(`const labels=window.__chuckle.state.pendingResolutionChoice.labels;const label=labels.find(l=>l.includes(${JSON.stringify(label)}));const button=[...document.querySelectorAll('button')].find(b=>b.innerText===label);if(!button)throw new Error('Choice button unavailable: '+label);button.click();`);
 await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Resolve (1 / 1)'));if(!b||b.disabled)throw new Error('Choice confirmation unavailable');b.click();`);
};
const toChoice=()=>cdp.until(`const s=window.__chuckle.state;if(s.pendingResolutionChoice)return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'copy choice');
const resolveAll=()=>cdp.until(`const s=window.__chuckle.state;if(!s.stack.length&&!s.pendingResolutionChoice)return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,25000,'all copies resolve');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
 for(const accept of [true,false]){
  await load({name:'bracers-osgir-'+accept,player:{...opp,battlefield:[{name:osgir,summoningSickness:true},{name:bracers,attachedToName:osgir}],graveyard:['Sol Ring'],mana:{C:2}}});
  await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(osgir)});`);await cdp.until(`return window.__chuckle.do.prompt()?.kind==='abilityPicker';`,5000,'Osgir abilities');
  await cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.id.startsWith('btn-ability-')&&b.innerText.includes('copies of the exiled card')).click();`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='abilityCost';`,5000,'exile cost');await cdp.evaluate(`window.__chuckle.do.payCost('Sol Ring');`);
  await cdp.until(`return window.__chuckle.state.stack.length===2;`,5000,'ability plus Bracers trigger');await toChoice();await choice(accept?'Pay {1}':'Do not copy');
  await cdp.until(`return !window.__chuckle.state.pendingResolutionChoice;`,5000,'copy decision completed');await resolveAll();
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.filter(c=>c.name==='Sol Ring').length;`),accept?4:2);
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerExile.filter(c=>c.name==='Sol Ring').length;`),1);
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerManaPool.C;`),accept?0:1);
  console.log('PASS: Human uses Bracers haste on Osgir, pays one exile cost, and '+(accept?'pays for four artifact tokens.':'declines the copy without spending its mana.'));
 }
 await load({name:'bracers-feldon-target',player:{...opp,battlefield:['Feldon of the Third Path',{name:bracers,attachedToName:'Feldon of the Third Path'}],graveyard:['Anger','Sun Titan'],mana:{R:1,C:3}}});
 await cdp.evaluate(`window.__chuckle.do.activate('Feldon of the Third Path');`);await cdp.until(`return window.__chuckle.do.prompt()?.kind==='zoneTarget';`,5000,'Feldon graveyard target');await cdp.evaluate(`window.__chuckle.do.zoneTarget('Anger','player');`);
 await cdp.until(`return window.__chuckle.state.stack.length===2;`,5000,'Feldon trigger');await toChoice();await choice('Pay {1}');await choice('Target Sun Titan');
 await cdp.until(`return !window.__chuckle.state.pendingResolutionChoice;`,5000,'new target committed');
 assert.deepEqual(await cdp.evaluate(`return window.__chuckle.state.stack.map(i=>window.__chuckle.state.playerGraveyard.find(c=>c.instanceId===i.targetCardId)?.name);`),['Anger','Sun Titan']);
 console.log('PASS: Human pays for a Feldon ability copy and gives the copy a different graveyard target.');
 for(const accept of [false,true]){
  const board={...opp,battlefield:['Sol Ring','Arcane Signet']};
  await load({name:'excavation-demonstrate-'+accept,player:{...board,hand:['Excavation Technique'],mana:{W:4}},ai:board,ai2:board,ai3:board});
  await cdp.evaluate(`window.__chuckle.do.cast('Excavation Technique');`);await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`,5000,'original target');await cdp.evaluate(`window.__chuckle.do.target('Sol Ring','ai');`);
  await cdp.until(`return window.__chuckle.state.stack.length===2;`,5000,'Demonstrate stack');await toChoice();await choice(accept?'Copy this spell':'Do not copy');
  if(accept){await choice('Target Arcane Signet (AI2)');await choice('AI3');}
  await cdp.until(`return !window.__chuckle.state.pendingResolutionChoice;`,5000,'Demonstrate complete');
  const items=await cdp.evaluate(`return window.__chuckle.state.stack.map(i=>({controller:i.controller,isCopy:!!i.isCopy}));`);
  assert.equal(items.length,accept?3:1);if(accept)assert.deepEqual(items.map(i=>i.controller),['player','player','ai3']);
  await resolveAll();const total=await cdp.evaluate(`const s=window.__chuckle.state;return ['player','ai','ai2','ai3'].flatMap(side=>s[side+'Battlefield']).filter(c=>c.name.includes('Treasure')).length;`);
  assert.equal(total,accept?6:2);
  console.log('PASS: Human casts Excavation Technique and '+(accept?'chooses a new copy target and AI3; three removals create six Treasures.':'declines Demonstrate; one removal creates two Treasures.'));
 }
}finally{cdp.close();}
