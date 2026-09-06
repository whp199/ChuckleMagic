import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),name='Sludge Monster',opp={library:['Forest','Swamp','Island','Mountain']};
const load=spec=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'sludge-effects',player:{...opp,hand:[name,'Swords to Plowshares'],mana:{C:10,U:6,W:6}},ai:opp,ai2:opp,ai3:{...opp,battlefield:['Steel Hellkite','Phyrexian Rager']},...spec})});`);
const waitFor=(condition,label)=>cdp.until(`const s=window.__chuckle.state;if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,20000,label);
const resolveAll=()=>waitFor('!s.stack.length&&!s.pendingZoneTarget','stack resolves');
const cast=async card=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(card)});`);await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(card)});`,5000,'spell cast');};
const read=card=>cdp.evaluate(`const {effectiveStats,computeStatics,hasLostAllAbilities}=await import('/src/engine/statics.js');const {hasKeywordWithStatics}=await import('/src/services/rules.js');const s=window.__chuckle.state,c=[...s.playerBattlefield,...s.ai3Battlefield].find(c=>c.name===${JSON.stringify(card)}),m=computeStatics(s);return {power:effectiveStats(s,c).power,slime:c.counters?.slime||0,lost:hasLostAllAbilities(m,c),haste:hasKeywordWithStatics(c,'haste',m),shroud:hasKeywordWithStatics(c,'shroud',m)};`);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
 for(const target of ['Steel Hellkite','Phyrexian Rager',null]){
  await load({});await cast(name);await waitFor('!!s.pendingZoneTarget','optional entry target');
  assert.equal((await read('Steel Hellkite')).power,5);
  await cdp.evaluate(target?`window.__chuckle.do.zoneTarget(${JSON.stringify(target)},'ai3');`:`window.__chuckle.do.zoneTargets();`);await resolveAll();
  const result=await read(target||'Steel Hellkite');assert.equal(result.slime,target?1:0);assert.equal(result.lost,target==='Steel Hellkite');assert.equal(result.power,target==='Steel Hellkite'||target==='Phyrexian Rager'?2:5);
  const saved=await cdp.evaluate(`return window.__chuckle.do.save();`);await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);assert.deepEqual(await read(target||'Steel Hellkite'),result);
  if(target==='Steel Hellkite'){
   await cdp.evaluate(`window.__chuckle.do.cast('Swords to Plowshares');`);await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`,5000,'source removal target');
   await cdp.evaluate(`window.__chuckle.do.target('Sludge Monster','player');`);await cdp.until(`return window.__chuckle.state.stack.length===1;`,5000,'source removal cast');await resolveAll();
   const restored=await read(target);assert.equal(restored.power,5);assert.equal(restored.slime,1);assert.equal(restored.lost,false);
  }
  console.log('PASS: Human chooses '+(target||'no target')+' for the entry trigger, retains the correct counter and ability state through reload'+(target==='Steel Hellkite'?', and restores the creature by removing Sludge Monster.':'.'));
 }
 await load({phase:'declareAttackers',player:{...opp,battlefield:[name]},ai3:{...opp,battlefield:['Steel Hellkite']}});
 await cdp.evaluate(`window.__chuckle.do.attack('Sludge Monster','ai3');`);await cdp.evaluate(`window.__chuckle.do.confirmAttackers();`);
 await waitFor('!!s.pendingZoneTarget','attack target');await cdp.evaluate(`window.__chuckle.do.zoneTarget('Steel Hellkite','ai3');`);await resolveAll();
 assert.equal((await read('Steel Hellkite')).power,2);assert.equal((await read('Steel Hellkite')).lost,true);
 console.log('PASS: Human attacks AI3 and announces the slime target before the attack trigger resolves.');
 await load({player:{...opp,battlefield:[{name,enteredAt:2},{name:'Anger',enteredAt:1,counters:{slime:1}},{name:'Lightning Greaves',enteredAt:1,attachedAt:1,attachedToName:'Anger'}]}});
 assert.equal((await read('Anger')).haste,false);assert.equal((await read('Anger')).shroud,false);
 await cdp.evaluate(`window.__chuckle.do.activate('Lightning Greaves');`);await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`,5000,'equip target');
 await cdp.evaluate(`window.__chuckle.do.target('Anger','player');`);await cdp.until(`return window.__chuckle.state.playerBattlefield.find(c=>c.name==='Lightning Greaves').attachedAt>2;`,5000,'reattachment');
 assert.equal((await read('Anger')).haste,true);assert.equal((await read('Anger')).shroud,true);
 const saved=await cdp.evaluate(`return window.__chuckle.do.save();`);await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);assert.equal((await read('Anger')).haste,true);
 console.log('PASS: Re-equipping Lightning Greaves restores its later haste and shroud grants through scenario reload.');
}finally{cdp.close();}
