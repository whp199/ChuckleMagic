import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),name='Warlock Class',opp={library:['Forest','Swamp','Island']};
const waitChoice=stage=>cdp.until(`const s=window.__chuckle.state;if(s.pendingResolutionChoice?.payload.stage===${JSON.stringify(stage)})return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,stage);
const resolveAll=()=>cdp.until(`const s=window.__chuckle.state;if(!s.stack.length&&!s.pendingResolutionChoice)return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'stack resolves');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'warlock-paid-levels',phase:'main1',player:{battlefield:[name],mana:{B:2,C:7},library:['Forest','Anger','Swamp','Island']},ai:opp,ai2:opp,ai3:opp})});`);
 assert.equal(await cdp.evaluate(`return document.querySelector('[data-class-level]')?.textContent.trim();`),'Level 1');
 await cdp.evaluate(`window.__chuckle.do.activate('Warlock Class');`);
 await cdp.until(`return window.__chuckle.state.stack.length===1;`,5000,'level-up activation');
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield[0].classLevel;`),1);
 await waitChoice('lookChoose');
 assert.equal(await cdp.evaluate(`return document.querySelector('[data-class-level]')?.textContent.trim();`),'Level 2');
 assert.equal(await cdp.evaluate(`return document.getElementById('btn-cost-confirm').disabled;`),true);
 await cdp.evaluate(`const id=window.__chuckle.state.playerLibrary.find(c=>c.name==='Forest').instanceId;document.getElementById('cost-pick-'+id).click();`);
 await cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);await resolveAll();
 assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return [s.playerHand.map(c=>c.name),s.playerGraveyard.map(c=>c.name),s.playerLibrary.map(c=>c.name)];`),[['Forest'],['Anger','Swamp'],['Island']]);
 // Restore precisely the paid level using the real scenario save/load surface.
 const saved=await cdp.evaluate(`return window.__chuckle.do.save();`);saved.player.mana={B:1,C:6};
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);
 await cdp.evaluate(`window.__chuckle.do.activate('Warlock Class');`);await cdp.until(`return window.__chuckle.state.stack.length===1;`,5000,'level-three activation');await resolveAll();
 assert.equal(await cdp.evaluate(`return document.querySelector('[data-class-level]')?.textContent.trim();`),'Level 3');
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerLibrary.length;`),1);
 console.log('PASS: Human pays for both Class levels, sees level badges, chooses one of the top three cards, and reloads the purchased level without repeating its trigger.');
 for(const oneFirst of [true,false]){
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'warlock-order-'+oneFirst,phase:'end',creatureDiedThisTurn:true,player:{...opp,battlefield:[{name,classLevel:3}]},ai:opp,ai2:opp,ai3:opp})});`);
  await waitChoice('triggerOrder');
  await cdp.evaluate(`const item=window.__chuckle.state.stack.find(i=>!!i.card.ability?.interveningIf===${oneFirst});document.getElementById('cost-pick-'+item.instanceId).click();`);
  await cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);await resolveAll();
  assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return ['ai','ai2','ai3'].map(w=>s[w+'Life']);`),Array(3).fill(oneFirst?38:39));
  console.log('PASS: Human chooses '+(oneFirst?'the one-life loss':'the life-loss doubling')+' first and all three opponents lose '+(oneFirst?2:1)+' life total.');
 }
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'barbarian-haste',phase:'main1',player:{...opp,battlefield:[{name:'Barbarian Class',classLevel:2},{name:'Vrondiss, Rage of Ancients',summoningSickness:true}],mana:{R:1,C:2}},ai:opp,ai2:opp,ai3:opp})});`);
 await cdp.evaluate(`window.__chuckle.do.activate('Barbarian Class');`);await cdp.until(`return window.__chuckle.state.stack.length===1;`,5000,'Barbarian level-three activation');await resolveAll();
 assert.equal(await cdp.evaluate(`return document.querySelector('[data-class-level]')?.textContent.trim();`),'Level 3');
 await cdp.until(`const s=window.__chuckle.state;if(s.currentPhase==='declareAttackers')return true;if(s.priorityPlayer==='player')window.__chuckle.do.nextStep();return false;`,10000,'declare attackers');
 await cdp.evaluate(`window.__chuckle.do.attack('Vrondiss, Rage of Ancients','ai3');`);
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.find(c=>c.name==='Vrondiss, Rage of Ancients').attacking;`),true);
 console.log('PASS: Human buys Barbarian Class level three and can attack with a creature that entered this turn.');
}finally{cdp.close();}
