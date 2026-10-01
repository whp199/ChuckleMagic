import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),name='Hellish Rebuke',opp={library:['Forest','Swamp','Island']};
const load=hand=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'rebuke-combat',phase:'declareBlockers',activePlayer:'ai3',priority:'player',blocksDeclared:true,blockTriggersFired:true,blocksDeclaredBy:{player:true},player:{...opp,hand,mana:{C:8,B:6,W:4}},ai:opp,ai2:opp,ai3:{...opp,battlefield:[{name:'Anger',attacking:'player'},'Sol Ring']}})});`);
const resolveAll=()=>cdp.until(`const s=window.__chuckle.state;if(!s.stack.length)return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'resolve stack');
const cast=async spell=>{
 await cdp.until(`const s=window.__chuckle.state;if(s.priorityPlayer==='player')return true;return false;`,10000,'human priority');
 await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(spell)});`);await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(spell)});`,5000,'instant cast');await resolveAll();
};
const combat=async()=>{
 await cdp.evaluate(`const b=document.querySelector('[data-cm-combat-primary=passToDamage] .combat-bar__btn--primary,[data-cm-combat-primary=resolveDamage] .combat-bar__btn--primary');if(!b||b.disabled)throw new Error('Combat button unavailable');b.click();`);
 await cdp.until(`return window.__chuckle.state.combatDamageComplete;`,5000,'combat damage');
};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
 for(const count of [1,2]){
  await load(Array(count).fill(name));for(let i=0;i<count;i++)await cast(name);
  assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return [s.playerLife,s.ai3Life,s.ai3Battlefield.map(c=>c.tempTriggeredAbilities?.length)];`),[40,40,[count,count]]);
  if(count===1){const saved=await cdp.evaluate(`return window.__chuckle.do.save();`);await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);}
  await combat();assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return [s.playerLife,s.ai3Life,s.stack.map(i=>i.controller),s.ai3Battlefield.some(c=>c.name==='Anger')];`),[38,40,Array(count).fill('ai3'),true]);
  await resolveAll();assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return [s.ai3Life,s.ai3Battlefield.map(c=>c.name),s.ai3Graveyard.map(c=>c.name)];`),[40-count*2,['Sol Ring'],['Anger']]);
  console.log('PASS: Human casts '+count+' Hellish Rebuke'+(count===1?', reloads the granted abilities,':' spells,')+' takes combat damage, then resolves '+count+' separate sacrifice/life-loss trigger'+(count===1?'':'s')+'.');
 }
 await load([name,'Swords to Plowshares']);await cast(name);await combat();
 await cdp.until(`return window.__chuckle.state.priorityPlayer==='player';`,10000,'response priority');
 await cdp.evaluate(`window.__chuckle.do.cast('Swords to Plowshares');`);await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`,5000,'removal target');
 await cdp.evaluate(`window.__chuckle.do.target('Anger','ai3');`);await cdp.until(`return window.__chuckle.state.stack.length===2;`,5000,'removal response');await resolveAll();
 assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return [s.ai3Life,s.ai3Exile.map(c=>c.name),s.ai3Graveyard.length];`),[40,['Anger'],0]);
 console.log('PASS: Human exiles the attacker in response; its controller still loses two life when the granted trigger resolves.');
 await load([name,"Teferi's Protection"]);await cast(name);await cast("Teferi's Protection");await combat();
 assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return [s.playerLife,s.ai3Life,s.stack.length,s.ai3Battlefield.some(c=>c.name==='Anger')];`),[40,40,0,true]);
 console.log('PASS: Human prevents combat damage with Teferi’s Protection; Hellish Rebuke creates no damage trigger.');
}finally{cdp.close();}
