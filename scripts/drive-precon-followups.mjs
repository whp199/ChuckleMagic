// Local browser regressions for animation, ritual exile, and crew attack triggers.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const vrondiss=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect();
try{await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(vrondiss)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');

{
  const opp={battlefield:[],library:['Forest','Swamp']};
  const scenario={...vrondiss,name:'keyrune-animation',phase:'main1',player:{battlefield:['Dimir Keyrune'],mana:{U:1,B:1},library:['Forest','Swamp']},ai:opp,ai2:opp,ai3:{...opp,battlefield:['Bogardan Hellkite']}};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Dimir Keyrune');`,10000,'Keyrune load');
  await cdp.evaluate(`window.__chuckle.do.activate('Dimir Keyrune');`);
  await cdp.until(`return window.__chuckle.state.stack.length===1||window.__chuckle.do.prompt()?.kind==='abilityPicker';`,5000,'Keyrune abilities');
  await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.id.startsWith('btn-ability-')&&b.innerText.includes('becomes a 2/2'));if(b)b.click();`);
  await cdp.until(`return window.__chuckle.state.stack.length===1;`,5000,'Keyrune on stack');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield[0].typeLine;`),'Artifact');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield[0].typeLine==='Artifact Creature — Horror';`,15000,'Keyrune animation resolves');
  assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state,c=s.playerBattlefield[0];return {colors:c.tempColors,power:c.power,toughness:c.toughness,mana:s.playerManaPool.U+s.playerManaPool.B,unblockable:c.unblockable};`),{colors:['U','B'],power:2,toughness:2,mana:0,unblockable:true});
  await cdp.until(`const s=window.__chuckle.state;if(s.currentPhase==='declareAttackers')return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'Keyrune attack phase');
  await cdp.evaluate(`window.__chuckle.do.attack('Dimir Keyrune','ai3');`);
  await cdp.until(`const s=window.__chuckle.state;if(s.currentPhase==='main2')return true;const b=document.querySelector('[data-cm-combat-primary=passToDamage] .combat-bar__btn--primary,[data-cm-combat-primary=resolveDamage] .combat-bar__btn--primary');if(s.currentPhase==='declareBlockers'&&b&&!b.disabled)b.click();else if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,30000,'Keyrune unblocked combat');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Life;`),38);
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Battlefield[0].name;`),'Bogardan Hellkite');
  console.log('PASS: Keyrune UI pays UB, resolves as blue/black Horror, and attacks through an opposing blocker for two.');
}
{
  const opp={battlefield:[],library:['Forest','Swamp']};
  const scenario={...vrondiss,name:'apex-hand-mana',phase:'main1',player:{hand:['Apex of Power'],mana:{R:3,C:7},library:['Forest','Sol Ring','Anger','Swamp','Phyrexian Rager','Island','Mountain','Plains']},ai:opp,ai2:opp,ai3:opp};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Apex of Power');`,10000,'Apex load');
  await cdp.evaluate(`window.__chuckle.do.cast('Apex of Power');`);
  await cdp.until(`const s=window.__chuckle.state;if(window.__chuckle.do.prompt()?.kind==='chooseOne')return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'Apex mana color');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerExile.length;`),7);
  assert.equal(await cdp.evaluate(`return window.__chuckle.do.prompt().labels.length;`),5);
  await cdp.evaluate(`window.__chuckle.do.choose(1);`);
  await cdp.until(`return window.__chuckle.state.playerManaPool.U===10&&!window.__chuckle.do.prompt();`,5000,'Apex blue mana');
  assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return {exile:s.playerExile.length,library:s.playerLibrary.length,graveyard:s.playerGraveyard.map(c=>c.name)};`),{exile:7,library:1,graveyard:['Apex of Power']});
  await cdp.evaluate(`window.__chuckle.do.cast('Sol Ring');`);
  await cdp.until(`const s=window.__chuckle.state;if(s.playerBattlefield.some(c=>c.name==='Sol Ring'))return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'Apex casts exiled Ring');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerManaPool.U;`),9);
  console.log('PASS: Apex exiles seven before its color choice, grants ten blue mana, and spends one to cast the exiled Sol Ring.');
}
{
  const opp={battlefield:[],library:['Forest','Swamp']};
  const scenario={...vrondiss,name:'gunship-flight',phase:'main1',player:{battlefield:['Thunderhawk Gunship','Anger','Phyrexian Rager'],library:['Forest','Swamp']},ai:opp,ai2:opp,ai3:{...opp,battlefield:['Earth-Cult Elemental']}};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Thunderhawk Gunship');`,10000,'Gunship load');
  await cdp.evaluate(`window.__chuckle.do.activate('Thunderhawk Gunship');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='abilityCost';`,5000,'crew cost');
  await cdp.evaluate(`window.__chuckle.do.payCost('Phyrexian Rager');`);
  await cdp.until(`return window.__chuckle.state.stack.length===1;`,5000,'crew ability');
  await cdp.evaluate(`window.__chuckle.do.passUntilResolved();`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield[0].typeLine.includes('Creature');`,15000,'crew resolves');
  await cdp.until(`const s=window.__chuckle.state;if(s.currentPhase==='declareAttackers')return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'Gunship attack phase');
  await cdp.evaluate(`window.__chuckle.do.attack('Thunderhawk Gunship','Anger','ai3');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.originalCard?.name==='Thunderhawk Gunship');`,5000,'flight trigger');
  assert.equal(await cdp.evaluate(`return !!window.__chuckle.state.playerBattlefield.find(c=>c.name==='Anger').flying;`),false);
  await cdp.until(`const s=window.__chuckle.state;if(s.playerBattlefield.find(c=>c.name==='Anger').flying)return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'flight resolves');
  await cdp.until(`const s=window.__chuckle.state;if(s.currentPhase==='main2')return true;const b=document.querySelector('[data-cm-combat-primary=passToDamage] .combat-bar__btn--primary,[data-cm-combat-primary=resolveDamage] .combat-bar__btn--primary');if(s.currentPhase==='declareBlockers'&&b&&!b.disabled)b.click();else if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,30000,'flying attack combat');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Life;`),32);
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Battlefield[0].name;`),'Earth-Cult Elemental');
  console.log('PASS: Gunship crews with a chosen creature, stacks its flying grant, and lets both attackers fly over a ground blocker.');
}
} finally {cdp.close();}
