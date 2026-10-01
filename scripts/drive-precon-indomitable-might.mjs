import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),name='Indomitable Might',opp={library:['Forest','Swamp','Island']};
const resolveStack=()=>cdp.until(`const s=window.__chuckle.state;if(!s.stack.length)return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'stack resolves');
const choice=async index=>{
 await cdp.until(`return window.__chuckle.state.pendingResolutionChoice?.resumeKey==='combatAssignment';`,10000,'damage assignment');
 await cdp.evaluate(`const labels=window.__chuckle.state.pendingResolutionChoice.labels;const b=[...document.querySelectorAll('button')].find(b=>b.innerText.includes(labels[${index}]));if(!b)throw new Error('Missing assignment option');b.click();`);
 await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Resolve ('));if(!b||b.disabled)throw new Error('Assignment not ready');b.click();`);
};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
 for(const index of [0,1]){
  const scenario={...base,name:'might-flash-'+index,phase:'declareBlockers',blocksDeclared:true,blockTriggersFired:true,blocksDeclaredBy:{ai3:true},player:{...opp,hand:[name],mana:{G:1,C:3},battlefield:[{name:'Opportunistic Dragon',attacking:'ai3',blockedBy:['Steel Hellkite']}]},ai:opp,ai2:opp,ai3:{...opp,battlefield:['Steel Hellkite']}};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
  await cdp.evaluate(`window.__chuckle.do.cast('Indomitable Might');`);await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`,5000,'Aura target');
  await cdp.evaluate(`window.__chuckle.do.target('Opportunistic Dragon','player');`);await cdp.until(`return window.__chuckle.state.stack.length===1;`,5000,'flash Aura cast');await resolveStack();
  await cdp.evaluate(`const b=document.querySelector('[data-cm-combat-primary=passToDamage] .combat-bar__btn--primary,[data-cm-combat-primary=resolveDamage] .combat-bar__btn--primary');if(!b)throw new Error('Missing combat button');b.click();`);
  await cdp.until(`return !!window.__chuckle.state.pendingResolutionChoice;`,5000,'assignment prompt');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Life;`),40);await choice(index);
  await cdp.until(`return window.__chuckle.state.combatDamageComplete;`,5000,'combat completes');
  const done=await cdp.evaluate(`const s=window.__chuckle.state;return {life:s.ai3Life,attacker:s.playerBattlefield.find(c=>c.name==='Opportunistic Dragon'),blocker:s.ai3Battlefield.some(c=>c.name==='Steel Hellkite')};`);
  assert.equal(done.life,index===0?33:40);assert.equal(done.attacker.damageMarked,5);assert.equal(done.blocker,index===0);assert.equal(done.attacker.blockedBy.length,1);
  console.log('PASS: Human casts Indomitable Might with flash after blocks, '+(index===0?'assigns seven damage to AI3':'assigns damage normally and kills the blocker')+', and still receives five blocker damage.');
 }
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'might-double-strike',phase:'declareBlockers',blocksDeclared:true,blockTriggersFired:true,blocksDeclaredBy:{ai3:true},player:{...opp,battlefield:[{name:'Opportunistic Dragon',attacking:'ai3',blockedBy:['Steel Hellkite'],permanentKeywords:['Double strike']},{name,attachedToName:'Opportunistic Dragon',attachedToSeat:'player'}]},ai:opp,ai2:opp,ai3:{...opp,battlefield:['Steel Hellkite']}})});`);
 await cdp.evaluate(`const b=document.querySelector('[data-cm-combat-primary=passToDamage] .combat-bar__btn--primary,[data-cm-combat-primary=resolveDamage] .combat-bar__btn--primary');b.click();`);await choice(0);
 await cdp.until(`return !!window.__chuckle.state.pendingCombatDamage;`,5000,'first strike completed');
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Life;`),33);
 await cdp.until(`const s=window.__chuckle.state;if(s.pendingResolutionChoice)return true;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`,15000,'second damage choice');
 await choice(1);await cdp.until(`return window.__chuckle.state.combatDamageComplete;`,5000,'regular damage completed');
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Life;`),33);assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Battlefield.length;`),0);
 console.log('PASS: Human assigns first-strike damage through blockers, then chooses normal assignment for regular damage after the priority window.');
}finally{cdp.close();}
